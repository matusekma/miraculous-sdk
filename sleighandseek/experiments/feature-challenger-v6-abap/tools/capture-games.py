"""Capture real protocol histories and compare independent complete engine games.

Uses the player-kit engine unchanged. Small maps use its normal deadlines;
league-sized probes explicitly relax transport deadlines to measure semantics
rather than silently substituting timeout moves. Evidence records that limit.
"""
from __future__ import annotations
import dataclasses
import gzip
import hashlib
import json
import pathlib
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]
KIT = ROOT.parents[1] / "sleigh-and-seek-player-kit"
sys.path.insert(0, str(KIT))
from game.config import GameConfig
from game.graph_gen import generate_scenario
from protocol.base import RandomPolicy
from protocol.game_loop import play_game
from protocol.runner import SubprocessBotPolicy


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"))


def digest(value):
    return hashlib.sha256(canonical(value).encode()).hexdigest()


class SnowRandom(RandomPolicy):
    def place_slow_tiles(self, view):
        return list(range(min(view["n_slow_tiles"], len(self.static["graph"]))))


class CapturedPolicy(SubprocessBotPolicy):
    STDERR_TAIL = 30

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.records = []
        self.timings = []

    def _send(self, message):
        self.records.append({"input": message, "reply": None})
        return super()._send(message)

    def _recv(self, timeout_ms, expect=None, tick=None):
        start = time.perf_counter()
        reply = super()._recv(timeout_ms, expect=expect, tick=tick)
        self.timings.append({"phase": expect, "ms": (time.perf_counter() - start) * 1000})
        if not isinstance(reply, dict):
            raise RuntimeError(f"missing/malformed {expect} reply: {reply!r}")
        self.records[-1]["reply"] = reply
        return reply

    def _noop(self, reason):
        raise RuntimeError(f"a timeout/fallback is not equivalence evidence: {reason}")

    def act(self, obs):
        moves = super().act(obs)
        assert all(move is None or move in unit["legal_targets"] for unit, move in zip(obs["my"], moves))
        return moves


def run(entry, side, config, scenario):
    candidate = CapturedPolicy(["node", str(entry)], side, config, cwd=str(entry.parent))
    opponent = SnowRandom(config.seed + 999)
    elf, goblin = (candidate, opponent) if side == "elf" else (opponent, candidate)
    result, replay = play_game(config, elf, goblin, scenario=scenario, record=True)
    assert result["forfeit"] is None, result
    assert not candidate.stderr_tail(), candidate.stderr_tail()
    return candidate, result, digest(replay)


def main():
    original = ROOT.parent / "feature-challenger-v6" / "bot.ts"
    port = ROOT / "bot.mjs"
    histories, games = [], []
    configurations = []
    for seed in range(6):
        configurations.append(GameConfig(
            seed=seed, n_nodes=18 + seed * 5, n_elves=1 + seed % 4,
            n_goblins=2 + seed % 5, n_gifts=10 + seed * 3,
            n_roadblocks=2, t_max=180 + seed * 7, graph_kind=["er", "spatial", "grid"][seed % 3],
            spatial_k=3, min_weight=1, max_weight=5,
            grid_snow=0.2, grid_walls=0.12 if seed % 3 == 2 else 0,
            n_slow_tiles=2, slow_ticks=8, slow_tiles_when="loadout"))
    # A 400-node probe is in the league's size range, not a claim of deadline compliance.
    configurations.append(GameConfig(seed=41, n_nodes=400, n_elves=2, n_goblins=4,
        n_gifts=30, n_roadblocks=3, t_max=120, graph_kind="grid", min_weight=1,
        max_weight=1, grid_snow=0.15, n_slow_tiles=4, slow_ticks=8,
        slow_tiles_when="loadout", handshake_timeout_ms=120000, tick_timeout_ms=30000))
    for config in configurations:
        scenario = generate_scenario(config)
        for side in ("elf", "goblin"):
            reference, reference_result, reference_hash = run(original, side, config, scenario)
            candidate, port_result, port_hash = run(port, side, config, scenario)
            if reference_result != port_result or reference_hash != port_hash or reference.records != candidate.records:
                (ROOT / "evidence" / "counterexample.json").write_text(json.dumps({"seed": config.seed, "side": side,
                    "reference": reference.records, "candidate": candidate.records, "config": dataclasses.asdict(config)}, indent=2) + "\n")
                raise AssertionError(f"full-game mismatch: seed={config.seed} side={side}; retained evidence/counterexample.json")
            histories.append({"id": f"engine-{config.seed}-{side}", "side": side,
                "config": dataclasses.asdict(config), "records": reference.records})
            games.append({"id": histories[-1]["id"], "config": dataclasses.asdict(config),
                "actual_nodes": len(scenario.graph), "result": port_result,
                "original_replay_sha256": reference_hash, "abap_replay_sha256": port_hash,
                "protocol_responses": sum(r["reply"] is not None for r in reference.records),
                "original_max_action_ms": max((t["ms"] for t in reference.timings if t["phase"] == "action"), default=0),
                "abap_max_action_ms": max((t["ms"] for t in candidate.timings if t["phase"] == "action"), default=0),
                "abap_max_handshake_ms": max((t["ms"] for t in candidate.timings if t["phase"] != "action"), default=0),
                "normal_deadlines": config.tick_timeout_ms == 100 and config.handshake_timeout_ms == 5000})
            print(f"{histories[-1]['id']}: {port_result['ticks']} ticks; full replay identical", flush=True)
    folder = ROOT / "evidence"
    folder.mkdir(exist_ok=True)
    (folder / "engine-histories.json.gz").write_bytes(gzip.compress(canonical(histories).encode(), mtime=0))
    (folder / "games.json").write_text(json.dumps(games, indent=2) + "\n")


if __name__ == "__main__":
    main()
