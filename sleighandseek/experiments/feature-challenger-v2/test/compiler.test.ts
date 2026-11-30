import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compileFeature, compileFeatures, emitTypeScript, grammar } from "../tools/compiler.ts";

const elf = readFileSync(new URL("../features/elf.feature", import.meta.url), "utf8");
const goblin = readFileSync(new URL("../features/goblin.feature", import.meta.url), "utf8");
const invalid: Record<string, string> = {
  "wrong feature header": elf.replace("Feature: Elf", "Feature: Goblin"),
  "wrong side": elf.replace("Given side is elf", "Given side is goblin"),
  "wrong case": elf.replace("Given", "given"),
  "unknown phase": elf.replace("phase is loadout", "phase is invented"),
  "wrong phase policy": elf.replace("bisected-cargo", "clear-roads"),
  "unknown policy": elf.replace("bisected-cargo", "eval"),
  "unknown parameter": elf.replace("remoteness =", "unknown ="),
  "missing parameter": elf.replace("  And remoteness = 0.35\n", ""),
  "duplicate parameter": elf.replace("  And remoteness = 0.35", "  And remoteness = 0.35\n  And remoteness = 0.35"),
  "duplicate scenario": elf + elf.slice(elf.indexOf("Scenario:"), elf.indexOf("Scenario: Keep")),
  "duplicate phase": elf + elf.slice(elf.indexOf("Scenario:"), elf.indexOf("Scenario: Keep")).replace("Split territories and sacrifice isolated cargo", "Duplicate phase"),
  "missing phase": elf.slice(0, elf.indexOf("Scenario: Exchange")),
  "negative value": elf.replace("remoteness = 0.35", "remoteness = -1"),
  "positive sign": elf.replace("remoteness = 0.35", "remoteness = +1"),
  "exponent": elf.replace("remoteness = 0.35", "remoteness = 1e0"),
  "hex": elf.replace("remoteness = 0.35", "remoteness = 0x1"),
  "leading zero": elf.replace("remoteness = 0.35", "remoteness = 01"),
  "missing leading digit": elf.replace("remoteness = 0.35", "remoteness = .5"),
  "trailing decimal": elf.replace("remoteness = 0.35", "remoteness = 1."),
  "NaN": elf.replace("remoteness = 0.35", "remoteness = NaN"),
  "Infinity": elf.replace("remoteness = 0.35", "remoteness = Infinity"),
  "overflow": elf.replace("remoteness = 0.35", "remoteness = " + "9".repeat(400)),
  "above bound": elf.replace("remoteness = 0.35", "remoteness = 3"),
  "below bound": elf.replace("horizon = 24", "horizon = 0"),
  "fractional integer": elf.replace("depth = 3", "depth = 1.5"),
  "comment": elf + "# not supported\n",
  "tag": "@fast\n" + elf,
  "outline": elf.replace("Scenario:", "Scenario Outline:"),
  "table": elf + "| examples |\n",
  "executable tail": elf + "process.exit(0)\n",
  "prototype phase": elf.replace("phase is loadout", "phase is __proto__"),
  "prototype parameter": elf.replace("remoteness =", "__proto__ ="),
  "ordered steps": elf.replace("Given side is elf\n  When phase is loadout", "When phase is loadout\n  Given side is elf")
};
for (const [name, source] of Object.entries(invalid)) test("compiler rejects " + name, () => {
  assert.throws(() => compileFeature(source, "elf"));
});

test("both complete inputs emit deterministic imported function bindings", () => {
  const generated = emitTypeScript(compileFeatures(elf, goblin));
  assert.equal(generated, readFileSync(new URL("../src/generated/policies.ts", import.meta.url), "utf8"));
  assert.match(generated, /loadout: bisectedCargo/);
  assert.match(generated, /movement: gateSwarm/);
  assert.throws(() => compileFeatures(elf, goblin.replace("beam = 24", "beam = 101")));
});

test("all parameter bounds validate and reject values outside the whitelist", () => {
  for (const side of ["elf", "goblin"] as const) for (const rule of Object.values(grammar[side])) {
    for (const [key, [min, max, integer]] of Object.entries(rule.parameters)) {
      const source = side === "elf" ? elf : goblin;
      const pattern = new RegExp("And " + key + " = [0-9.]+");
      for (const value of [min, max]) assert.doesNotThrow(() => compileFeature(source.replace(pattern, "And " + key + " = " + value), side));
      assert.throws(() => compileFeature(source.replace(pattern, "And " + key + " = " + (max + 1)), side));
      if (integer) assert.throws(() => compileFeature(source.replace(pattern, "And " + key + " = " + (min + 0.5)), side));
    }
  }
});
