import copy
import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("gate", pathlib.Path(__file__).with_name("verify-results.py"))
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)


def rows(candidate):
    output = []
    for seed in (0, 1):
        for side in ("elf", "goblin"):
            for bot in (candidate, "opponent"):
                delivered = 10 if (side == "elf") == (bot == candidate) else 5
                output.append({"seed": seed, "side": side, "bot": bot,
                               "result": {"delivered": delivered, "forfeit": None}, "forfeit": False,
                               "stderr_tail": [], "counts": {"observations": 20, "echoed_action_ticks": 20},
                               "max_response_ms": {"ready": 200, "action": 10}, "action_sha256": "same"})
    return output


class GateTests(unittest.TestCase):
    def compare(self, trial):
        return gate.compare(rows("v4"), trial, "v4", "v5", "opponent", [0, 1])

    def test_equivalent_halves_pass_comparison(self):
        self.assertEqual(sum(g["goblin_gain"] for g in self.compare(rows("v5"))), 0)

    def test_aggregate_gain_cannot_hide_one_seed_regression(self):
        trial = rows("v5")
        for row in trial:
            if (row["side"] == "elf") != (row["bot"] == "v5"):
                row["result"]["delivered"] = 1 if row["seed"] == 0 else 6
        with self.assertRaisesRegex(AssertionError, "Goblin regression"):
            self.compare(trial)

    def test_elf_delivery_parity_is_not_enough_when_actions_change(self):
        trial = rows("v5")
        next(row for row in trial if row["bot"] == "v5" and row["side"] == "elf")["action_sha256"] = "different"
        with self.assertRaisesRegex(AssertionError, "Elf actions changed"):
            self.compare(trial)

    def test_incomplete_and_duplicate_audits_fail(self):
        trial = rows("v5")
        for invalid in (trial[:-1], [*trial[:-1], copy.deepcopy(trial[0])]):
            with self.assertRaises(AssertionError):
                self.compare(invalid)

    def test_tick_timeout_stderr_and_dwell_faults_fail(self):
        for key, value in (("stderr_tail", ["error"]), ("counts", {"observations": 20, "echoed_action_ticks": 19}),
                           ("counts", {"observations": 20, "echoed_action_ticks": 20, "forced_dwell_move": 1}),
                           ("max_response_ms", {"action": 100})):
            trial = rows("v5")
            trial[0][key] = value
            with self.assertRaises(AssertionError):
                self.compare(trial)

    def test_source_drift_fails(self):
        with self.assertRaises(AssertionError):
            gate.check_manifest(pathlib.Path(__file__).parent, {"verify-results.py": "wrong"})


if __name__ == "__main__":
    unittest.main(verbosity=2)
