import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { featureConfig } from "../src/generated/feature-config.ts";

const inheritedPrimitives = {
  "src/draft.ts": "9c88beff2047713d0f462a5e2bd664aead67a38aaf34962f07495372bed60b8a",
  "src/graph.ts": "4475fa1f34b8137e7aca9c15a2ac26886af38947637f54a2773cc1abbef4f539",
  "src/assignment.ts": "64e8ee23030f8c10a81fa4191418a69b61443f3d24f57547220ab5e3adba6a78",
  "src/types.ts": "659ce7e3e4e3708a268c5827ee582c38cbd89882eff17084f146c08f24407f6d"
};
test("V6 retains the V5 graph draft and assignment primitives", () => {
  for (const [file, digest] of Object.entries(inheritedPrimitives)) {
    assert.equal(createHash("sha256").update(readFileSync(new URL("../" + file, import.meta.url))).digest("hex"), digest, file);
  }
});
test("both evolved controllers are selected through generated mode rules", () => {
  assert.equal(featureConfig.elf.movement.policy, "mode-routing");
  assert.equal(featureConfig.goblin.movement.policy, "mode-routing");
  assert.equal(featureConfig.elf.mode_selector.find(rule => rule.fallback)?.algorithm, "catch-budget");
  assert.equal(featureConfig.goblin.mode_selector.find(rule => rule.fallback)?.algorithm, "territory-assignment");
});
