import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { featureConfig } from "../src/generated/feature-config.ts";

const frozenV4 = {
  "bot.ts": "148796ea06bd7637c6ea21f18cf82af13d7291d12298cbb91e2b3c4a9fbaecbb",
  "src/elf.ts": "8f78aa463f639f029932915bb9efcf2cd21ab3d38f6710442bc0c56720140739",
  "src/strategy.ts": "ff37053c389a29e608f4cce24f0462b1538dcd22b88aef3b83eac511aa288061",
  "src/draft.ts": "9c88beff2047713d0f462a5e2bd664aead67a38aaf34962f07495372bed60b8a",
  "src/graph.ts": "4475fa1f34b8137e7aca9c15a2ac26886af38947637f54a2773cc1abbef4f539",
  "src/assignment.ts": "64e8ee23030f8c10a81fa4191418a69b61443f3d24f57547220ab5e3adba6a78",
  "src/types.ts": "659ce7e3e4e3708a268c5827ee582c38cbd89882eff17084f146c08f24407f6d",
  "features/elf.feature": "a429dfbc5317eecbbcb770664a2be1e9b3c1b7867e291d715ec7eb6d25f93eaa"
};

test("every Elf execution file and feature is byte-identical to frozen V4", () => {
  for (const [file, digest] of Object.entries(frozenV4)) {
    assert.equal(createHash("sha256").update(readFileSync(new URL("../" + file, import.meta.url))).digest("hex"), digest, file);
  }
});
test("compiled Elf rules retain the exact V4 configuration", () => {
  assert.deepEqual(featureConfig.elf, {
    loadout: { policy: "balanced-insertion", balance: 0.55, sacrifice: 0.35 },
    slow_tiles: { policy: "concealed-clear" },
    elf_starts: { policy: "safe-burst", safety: 0.7 },
    movement: { policy: "all-goal", threat: 9, heavy: 8, endgame: 100, stalled: 14, candidates: 4, expansions: 1500, loss: 30 },
    cruise: { policy: "deliver", risk: 6, horizon: 20, reversal: 1 },
    evade: { policy: "preserve", risk: 10, horizon: 22, reversal: 1.5 },
    sprint: { policy: "cash-out", risk: 4, horizon: 12, reversal: 0.5 },
    recover: { policy: "break-loop", risk: 6, horizon: 14, reversal: 8 }
  });
});
