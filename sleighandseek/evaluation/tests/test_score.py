import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from score import paired_score, record_key


class ScoreTest(unittest.TestCase):
    def test_score_is_exact(self):
        score = paired_score([
            {"candidate_elf": {"score": 3, "n_gifts": 5}, "opponent_elf": {"score": 1}},
            {"candidate_elf": {"score": 1, "n_gifts": 3}, "opponent_elf": {"score": 1}},
        ])
        self.assertEqual(score["points2"], 3)
        self.assertEqual(score["margin"], {"numerator": "1", "denominator": "5"})
        self.assertGreater(record_key(score), (2, record_key({"points2": 0, "margin": {"numerator": "0", "denominator": "1"}})[1]))


if __name__ == "__main__":
    unittest.main()
