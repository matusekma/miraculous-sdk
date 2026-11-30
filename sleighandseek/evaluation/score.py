from __future__ import annotations

from fractions import Fraction
from typing import Iterable


def paired_score(rows: Iterable[dict]) -> dict:
    points2 = 0
    margin = Fraction(0, 1)
    count = 0
    for row in rows:
        candidate = row["candidate_elf"]["score"]
        opponent = row["opponent_elf"]["score"]
        gifts = row["candidate_elf"]["n_gifts"]
        if gifts <= 0:
            raise ValueError("gift count must be positive")
        points2 += 2 if candidate > opponent else 1 if candidate == opponent else 0
        margin += Fraction(candidate - opponent, gifts)
        count += 1
    if count == 0:
        raise ValueError("no paired rows")
    mean = margin / count
    return {"games": count, "points2": points2, "margin": {"numerator": str(mean.numerator), "denominator": str(mean.denominator)}}


def record_key(score: dict) -> tuple[int, Fraction]:
    margin = score["margin"]
    return score["points2"], Fraction(int(margin["numerator"]), int(margin["denominator"]))
