import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { compileFeature, compileFeatures, emitTypeScript } from "../tools/compiler.ts";
import { featureConfig } from "../src/generated/feature-config.ts";

const elf = readFileSync(new URL("../features/elf.feature", import.meta.url), "utf8");
const goblin = readFileSync(new URL("../features/goblin.feature", import.meta.url), "utf8");

test("features compile deterministically to the imported strategy config", () => {
  assert.deepEqual(compileFeatures(elf, goblin), featureConfig);
  assert.equal(emitTypeScript(compileFeatures(elf, goblin)),
    readFileSync(new URL("../src/generated/feature-config.ts", import.meta.url), "utf8"));
  assert.deepEqual(compileFeatures(elf.replaceAll("\n", "\r\n"), goblin), featureConfig);
});

test("compiler accepts distinct policy choices and boundary parameters", () => {
  const result = compileFeature(elf.replace("clustered-routes", "round-robin")
    .replace("secret-clear", "protected-spine").replace("temporal-evasion", "local-evasion")
    .replace("risk = 18", "risk = 0").replace("horizon = 24", "horizon = 100"), "elf");
  assert.equal(result.loadout.policy, "round-robin");
  assert.equal(result.slow_tiles.policy, "protected-spine");
  assert.equal(result.movement.risk, 0);
  assert.equal(result.movement.horizon, 100);
});

const invalid = [
  ["wrong header", elf.replace("Feature: Elf", "Feature: Goblin")],
  ["wrong side", elf.replace("Given side is elf", "Given side is goblin")],
  ["unknown phase", elf.replace("phase is loadout", "phase is teleport")],
  ["unknown policy", elf.replace("select clustered-routes", "select teleport")],
  ["unknown parameter", elf.replace("risk = 18", "unicorn = 18")],
  ["duplicate parameter", elf.replace("And risk = 18", "And risk = 18\nAnd risk = 19")],
  ["missing parameter", elf.replace("  And risk = 18\n", "")],
  ["fractional integer", elf.replace("horizon = 24", "horizon = 24.5")],
  ["out of range", elf.replace("risk = 18", "risk = 101")],
  ["negative number", elf.replace("risk = 18", "risk = -1")],
  ["nonfinite number", elf.replace("risk = 18", "risk = Infinity")],
  ["code injection", elf.replace("risk = 18", "risk = 18; process.exit()")],
  ["unsupported step", elf.replace("Then select", "But select")],
  ["out of order", elf.replace("Given side is elf\n  When phase is loadout", "When phase is loadout\n  Given side is elf")],
  ["missing phase", elf.slice(0, elf.indexOf("Scenario: Evade"))],
  ["duplicate phase", elf + "\nScenario: Duplicate phase\nGiven side is elf\nWhen phase is loadout\nThen select round-robin\n"],
  ["duplicate scenario", elf.replace("Scenario: Reveal no delivery spine through snow", "Scenario: Assign compact delivery routes")],
  ["trailing garbage", elf + "garbage\n"],
  ["empty feature", ""],
  ["unsupported comments", elf + "# comment\n"]
];
for (const [name, source] of invalid) test("compiler rejects " + name, () => {
  assert.throws(() => compileFeature(source, "elf"));
});

test("compiler rejects Goblin-specific parameter and policy errors", () => {
  assert.throws(() => compileFeature(goblin.replace("exits = 4", "exits = 0"), "goblin"));
  assert.throws(() => compileFeature(goblin.replace("crowd = 8", "crowd = 31"), "goblin"));
  assert.throws(() => compileFeature(goblin.replace("timed-interception", "temporal-evasion"), "goblin"));
});
