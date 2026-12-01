import test from "node:test";
import assert from "node:assert/strict";
import { featureConfig } from "../src/generated/feature-config.ts";

test("V7 selects public-danger Elf routing and public-only Goblin territory pursuit", () => {
  assert.equal(featureConfig.elf.movement.policy, "catch-budget");
  assert.equal(featureConfig.elf.decoy.policy, "adaptive-empty-cargo");
  assert.equal(featureConfig.goblin.movement.policy, "territory-assignment");
});
