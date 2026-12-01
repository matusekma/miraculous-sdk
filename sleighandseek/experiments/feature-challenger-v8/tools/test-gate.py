import copy
import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("gate", pathlib.Path(__file__).with_name("verify-results.py"))
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)


def rows():
    output = []
    for seed in (0, 1):
        for side in ("elf", "goblin"):
            for bot in ("candidate", "opponent"):
                delivered = 10 if (side == "elf") == (bot == "candidate") else 5
                output.append({"seed": seed, "side": side, "bot": bot, "result": {"delivered": delivered, "forfeit": None},
                               "forfeit": False, "stderr_tail": [], "counts": {"observations": 20, "echoed_action_ticks": 20},
                               "max_response_ms": {"ready": 200, "action": 10}, "action_sha256": "same"})
    return output


class GateTests(unittest.TestCase):
    def test_v6_v7_and_kit_fox_v2_are_required_in_fixed_and_held_out_matrices(self):
        for opponent in ("feature-challenger-v6", "feature-challenger-v7", "kit-fox-v2"):
            self.assertIn(opponent, gate.OPPONENTS)
            self.assertIn(opponent, gate.STRONG)
        self.assertNotIn("kit-fox", gate.OPPONENTS)
        self.assertNotIn("kit-fox", gate.STRONG)

    def test_v8_result_labels_keep_the_exact_opponent_label(self):
        self.assertEqual(gate.result_label("fixed", "kit-fox-v2"), "final-v8-fixed-kit-fox-v2")

    def test_strict_scores_require_positive_margin_on_every_seed(self):
        trial = rows()
        for value in (10, 11):
            for row in trial:
                if row["seed"] == 1 and (row["side"] == "elf") != (row["bot"] == "candidate"):
                    row["result"]["delivered"] = value
            games = gate.scores(trial, [0, 1], "candidate")
            self.assertGreater(sum(g["margin"] for g in games), 0)
            self.assertFalse(all(g["margin"] > 0 for g in games))

    def test_repeat_rejects_changed_actions_even_when_scores_match(self):
        trial = rows()
        self.assertEqual(gate.compare_repeat(rows(), trial, [0, 1], "candidate"), 8)
        trial[0]["action_sha256"] = "changed"
        with self.assertRaisesRegex(AssertionError, "repeat action"):
            gate.compare_repeat(rows(), trial, [0, 1], "candidate")

    def test_incomplete_duplicate_and_wrong_seed_audits_fail(self):
        trial = rows()
        for invalid in (trial[:-1], [*trial[:-1], copy.deepcopy(trial[0])]):
            with self.assertRaises(AssertionError):
                gate.audit(invalid, [0, 1], "candidate")
        with self.assertRaisesRegex(AssertionError, "wrong seed"):
            gate.audit(trial, [1, 2], "candidate")

    def test_faults_deadlines_and_missing_ticks_fail(self):
        for key, value in (("stderr_tail", ["error"]), ("forfeit", True),
                           ("counts", {"observations": 20, "echoed_action_ticks": 19}),
                           ("counts", {"observations": 20, "echoed_action_ticks": 20, "forced_dwell_move": 1}),
                           ("max_response_ms", {"action": 100})):
            trial = rows(); trial[0][key] = value
            with self.assertRaises(AssertionError):
                gate.audit(trial, [0, 1], "candidate")

    def test_result_disagreement_cannot_be_hidden(self):
        trial = rows(); trial[0]["result"]["delivered"] = 11
        with self.assertRaisesRegex(AssertionError, "inconsistent half"):
            gate.audit(trial, [0, 1], "candidate")

    def test_source_drift_fails(self):
        with self.assertRaises(AssertionError):
            gate.check_manifest(pathlib.Path(__file__).parent, {"verify-results.py": "wrong"})


if __name__ == "__main__":
    unittest.main(verbosity=2)
