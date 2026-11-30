import { deepEqual } from "node:assert/strict";
import { test } from "node:test";
import { chooseLoadout, chooseMoves } from "../src/generated/strategy.ts";

test("generated starter strategy preserves legal first-target moves", () => {
  deepEqual(chooseLoadout([4, 1, 2, 3], 2), { "0": [1, 3], "1": [2, 4] });
  deepEqual(chooseMoves({ side: "elf" }, { tick: 1, my: [
    { idx: 0, node: 1, transit: null, legal_targets: [4, 5] },
    { idx: 1, node: 2, transit: null, legal_targets: [] },
  ] }), [4, null]);
});
