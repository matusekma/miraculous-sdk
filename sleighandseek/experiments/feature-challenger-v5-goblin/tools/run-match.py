import collections
import json
import hashlib
import pathlib
import queue
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]
KIT = ROOT.parents[1] / "sleigh-and-seek-player-kit"
sys.path.insert(0, str(KIT))
import play
from game.engine import roadblocks_connected, slow_tiles_legal, starts_legal
from protocol.runner import SubprocessBotPolicy

instances = []
current_seed = None
original_game = play.game


def audited_game(*args, **kwargs):
    global current_seed
    current_seed = args[4] if len(args) > 4 else kwargs["seed"]
    return original_game(*args, **kwargs)


play.game = audited_game


class AuditedQueue(queue.Queue):
    def __init__(self, owner):
        super().__init__(maxsize=owner.QUEUED)
        self.owner = owner

    def get(self, *args, **kwargs):
        line = super().get(*args, **kwargs)
        if isinstance(line, bytes):
            try:
                reply = json.loads(line)
                if not isinstance(reply, dict):
                    self.owner.counts["nonobject_reply"] += 1
                elif reply.get("type") != self.owner.expect:
                    self.owner.counts["wrong_reply_type"] += 1
                elif self.owner.expected_tick is not None:
                    if type(reply.get("tick")) is not int:
                        self.owner.counts["missing_integer_tick"] += 1
                    elif reply["tick"] != self.owner.expected_tick:
                        self.owner.counts["stale_tick"] += 1
                    else:
                        self.owner.counts["echoed_action_ticks"] += 1
            except (ValueError, UnicodeError):
                self.owner.counts["malformed_json"] += 1
        return line


class AuditedPolicy(SubprocessBotPolicy):
    STDERR_TAIL = 20

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.seed = current_seed
        self.counts = collections.Counter()
        self.max_ms = collections.defaultdict(float)
        self.slow_actions = []
        self.action_hash = hashlib.sha256()
        self.expect, self.expected_tick = None, None
        self._q = AuditedQueue(self)
        instances.append(self)

    def _recv(self, timeout_ms, expect=None, tick=None):
        self.expect, self.expected_tick = expect, tick
        start = time.perf_counter()
        reply = super()._recv(timeout_ms, expect=expect, tick=tick)
        elapsed = (time.perf_counter() - start) * 1000
        self.max_ms[expect] = max(self.max_ms[expect], elapsed)
        if expect == "action" and elapsed >= 90:
            self.slow_actions.append({"tick": tick, "ms": elapsed})
        if reply is None:
            self.counts[expect + "_timeout"] += 1
        return reply

    def _noop(self, reason):
        self.counts[reason] += 1
        return super()._noop(reason)

    def act(self, obs):
        self.counts["observations"] += 1
        moves = super().act(obs)
        self.action_hash.update(json.dumps([obs["tick"], moves], separators=(",", ":")).encode())
        for unit, move in zip(obs["my"], moves):
            if move is not None and move not in unit["legal_targets"]:
                self.counts["illegal_move"] += 1
            if self.side == "goblin" and move is None and unit["node"] is not None:
                goblin = obs["goblins"][unit["idx"]]
                if goblin["destroy_timer"] == 0 and goblin["dwell"] >= self.config.goblin_max_dwell:
                    self.counts["forced_dwell_move"] += 1
        return moves

    def graph(self):
        return {int(u): {int(v): w for v, w in edges.items()} for u, edges in self.static["graph"].items()}

    def choose_loadout(self, view):
        result = super().choose_loadout(view)
        valid = isinstance(result, dict) and set(result) == set(range(view["n_elves"]))
        valid = valid and all(isinstance(gifts, list) and all(type(g) is int for g in gifts) for gifts in result.values())
        valid = valid and sorted(g for gifts in result.values() for g in gifts) == sorted(view["gift_ids"])
        if not valid:
            self.counts["invalid_loadout"] += 1
        return result

    def place_slow_tiles(self, view):
        result = super().place_slow_tiles(view)
        if not slow_tiles_legal(self.graph(), result, view["n_slow_tiles"]):
            self.counts["invalid_slow_tiles"] += 1
        return result

    def goblin_setup(self, view):
        result = super().goblin_setup(view)
        if not starts_legal(self.graph(), result.get("starts"), view["n_goblins"]):
            self.counts["invalid_goblin_starts"] += 1
        if not roadblocks_connected(self.graph(), result.get("roadblocks") or [], view["n_roadblocks"]):
            self.counts["invalid_roadblocks"] += 1
        return result

    def choose_elf_starts(self, view):
        result = super().choose_elf_starts(view)
        if not starts_legal(self.graph(), result, view["n_elves"], set(self.static["gift_dests"].values())):
            self.counts["invalid_elf_starts"] += 1
        return result

    def game_over(self, result):
        self.result = result
        super().game_over(result)


play.SubprocessBotPolicy = AuditedPolicy
if __name__ == "__main__":
    play.main()
    rows = []
    for policy in instances:
        rows.append({"bot": policy.cmd[-1], "side": policy.side, "seed": policy.seed,
                     "counts": dict(policy.counts), "max_response_ms": dict(policy.max_ms),
                     "forfeit": policy.forfeited, "stderr_tail": policy.stderr_tail(),
                     "slow_actions": policy.slow_actions, "action_sha256": policy.action_hash.hexdigest(),
                     "result": getattr(policy, "result", None)})
    folder = pathlib.Path(sys.argv[sys.argv.index("--log") + 1]).parent
    folder.mkdir(parents=True, exist_ok=True)
    output = folder / "protocol-audit.json"
    output.write_text(json.dumps(rows, indent=2) + "\n")
    print("protocol audit: " + str(output))
