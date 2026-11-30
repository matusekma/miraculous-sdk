"""The in-process policy interface and the random built-in bot: all of the built-in bots the player
kit ships (the reference and heuristic bots, protocol/policies.py, stay on the site)."""
from __future__ import annotations

import random


class Policy:
    """In-process policy interface. A subprocess bot (runner.SubprocessBotPolicy) implements the
    same surface by forwarding each call over stdio."""
    name = "policy"

    def reset(self, static):
        self.static = static
        self.side = static["side"]

    def place_roadblocks(self, view) -> list:
        """Goblin: the roadblocks goblin_setup places (none by default)."""
        return []

    # --- the draft pre-game (design 2.11) ---
    def choose_loadout(self, view) -> dict:
        """Elf: {elf_idx: [gid, ...]} — every gift once; list order = carry order (top first)."""
        return round_robin_loadout(view)

    def goblin_setup(self, view) -> dict:
        """Goblin: {"starts": [node per goblin], "roadblocks": [[u, v], ...]}."""
        return {"starts": list(view["default_starts"]), "roadblocks": self.place_roadblocks(view)}

    def choose_elf_starts(self, view) -> list:
        """Elf: one start node per elf, after seeing the goblins' starts + roadblocks."""
        return list(view["default_starts"])

    def place_slow_tiles(self, view) -> list:
        """Elf, only with elf-placed slow tiles (n_slow_tiles): the nodes to slow (none by default)."""
        return []

    def act(self, obs) -> list:
        raise NotImplementedError

    def game_over(self, result):
        pass

    def close(self):
        pass


class RandomPolicy(Policy):
    name = "random"

    def __init__(self, seed=0):
        self._rng = random.Random(seed)

    def act(self, obs) -> list:
        out = []
        for u in obs["my"]:
            lt = u["legal_targets"]
            out.append(self._rng.choice(lt) if lt and self._rng.random() < 0.8 else None)
        return out


def round_robin_loadout(view) -> dict:
    """Default loadout: gifts dealt round-robin in id order (same split as the 'free' default)."""
    gids = sorted(int(g) for g in view["gift_ids"])
    n = view["n_elves"]
    return {i: gids[i::n] for i in range(n)}
