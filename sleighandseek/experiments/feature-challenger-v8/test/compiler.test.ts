import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compileFeature, compileFeatures, emitTypeScript } from "../tools/compiler.ts";
import { featureConfig } from "../src/generated/feature-config.ts";
const elf = readFileSync(new URL("../features/elf.feature", import.meta.url), "utf8");
const goblin = readFileSync(new URL("../features/goblin.feature", import.meta.url), "utf8");
test("complete features compile exactly to checked-in imported TypeScript", () => {
  const config = compileFeatures(elf, goblin);
  assert.deepEqual(JSON.parse(JSON.stringify(config)), featureConfig);
  assert.equal(emitTypeScript(config), readFileSync(new URL("../src/generated/feature-config.ts", import.meta.url), "utf8"));
  assert.deepEqual(compileFeature(elf.replaceAll("\n", "\r\n"), "elf"), config.elf);
});
const invalid: [string, (text: string) => string][] = [
  ["header", x => x.replace("Feature: Elf", "Feature: Goblin")],
  ["side", x => x.replace("Given side is elf", "Given side is goblin")],
  ["phase", x => x.replace("phase is loadout", "phase is unknown")],
  ["prototype phase", x => x.replace("phase is loadout", "phase is __proto__")],
  ["policy", x => x.replace("balanced-insertion", "anything")],
  ["parameter", x => x.replace("And balance", "And unknown")],
  ["missing parameter", x => x.replace("  And balance = 0.55\n", "")],
  ["missing adaptive parameter", x => x.replace("  And territory_gain = 150\n", "")],
  ["missing territory cost", x => x.replace("  And territory_cost = 40\n", "")],
  ["duplicate parameter", x => x.replace("And balance = 0.55", "And balance = 0.55\nAnd balance = 1")],
  ["negative", x => x.replace("balance = 0.55", "balance = -1")],
  ["infinite", x => x.replace("balance = 0.55", "balance = Infinity")],
  ["NaN", x => x.replace("balance = 0.55", "balance = NaN")],
  ["exponent", x => x.replace("balance = 0.55", "balance = 1e0")],
  ["leading zero", x => x.replace("balance = 0.55", "balance = 01")],
  ["out of range", x => x.replace("balance = 0.55", "balance = 3")],
  ["fractional integer", x => x.replace(/expansions = [0-9]+/, "expansions = 480.5")],
  ["missing scenario", x => x.slice(0, x.indexOf("Scenario: Break"))],
  ["duplicate scenario", x => x + x.slice(x.indexOf("Scenario: Break"))],
  ["duplicate phase", x => x + x.slice(x.indexOf("Scenario: Break")).replace("Break repeated route traps", "Another name")],
  ["reordered steps", x => x.replace("Given side is elf\n  When phase is loadout", "When phase is loadout\n  Given side is elf")],
  ["comment", x => x + "\n# comment"],
  ["tag", x => x + "\n@tag"],
  ["code", x => x + "\nprocess.exit()"],
  ["outline", x => x.replace("Scenario:", "Scenario Outline:")],
  ["missing Then", x => x.replace("Then select balanced-insertion", "")]
];
for (const [name, mutate] of invalid) test("compiler rejects " + name, () => assert.throws(() => compileFeature(mutate(elf), "elf")));
test("compiler rejects missing solo heading", () => assert.throws(() => compileFeature(goblin.replace("  And solo_ahead = 2.5\n", ""), "goblin")));
test("compiler rejects missing heading span", () => assert.throws(() => compileFeature(goblin.replace("  And ahead_span = 3\n", ""), "goblin")));
test("mode selectors compile in priority order with their generated rules", () => {
  const config = compileFeatures(elf, goblin);
  for (const rules of [config.elf.mode_selector, config.goblin.mode_selector]) {
    assert.deepEqual(rules.map(rule => rule.priority), [...rules].map(rule => rule.priority).sort((a, b) => a - b));
    assert.equal(rules.filter(rule => rule.fallback).length, 1);
    assert.ok(rules.at(-1)!.fallback);
  }
  assert.match(emitTypeScript(config), /"mode_selector"/);
  const reordered = compileFeature(elf.replace("And priority = 20", "And priority = 31").replace("And priority = 30", "And priority = 20"), "elf");
  assert.deepEqual((reordered.mode_selector as { mode: string; priority: number }[]).slice(0, 4).map(rule => [rule.mode, rule.priority]),
    [["decoy", 10], ["recover", 20], ["sprint", 21], ["sprint", 31]]);
});
test("compiler rejects invalid selector metrics priorities algorithms and fallback", () => {
  for (const invalid of [
    elf.replace("And metric cargo = 0", "And metric private_cargo = 0"),
    elf.replace("And metric cargo = 0", "And metric cargo = -1"),
    elf.replace("And algorithm = decoy-separation", "And algorithm = catch-budget"),
    elf.replace("And priority = 20", "And priority = 10"),
    elf.replace("And fallback = true", "And fallback = false"),
    elf.replace("And fallback = true", "And metric danger <= 9\n  And fallback = true")
  ]) assert.throws(() => compileFeature(invalid, "elf"));
});
test("bad Goblin input prevents complete compilation", () => assert.throws(() => compileFeatures(elf, goblin + "junk")));
