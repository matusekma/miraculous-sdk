import { equal, throws } from "node:assert/strict";
import { test } from "node:test";
import { parseFeature, renderStrategy, validate } from "../tools/dsl.ts";

const valid = `Feature: Demo

Scenario: elf-default priority 10
Given side is elf
And phase is loadout
When always
Then distribute gifts round-robin by gift id`;

test("parses and renders a deterministic feature", () => {
  const scenarios = parseFeature(valid, "demo.feature");
  equal(scenarios.length, 1);
  throws(() => validate(scenarios), /missing unconditional fallback/);
  const complete = [
    ...scenarios,
    ...parseFeature(`Feature: Goblin

Scenario: elf-slow priority 10
Given side is elf
And phase is slow_tiles
When always
Then place no slow tiles

Scenario: elf-start priority 10
Given side is elf
And phase is elf_starts
When always
Then use default starts

Scenario: elf-move priority 10
Given side is elf
And phase is move
When always
Then stay

Scenario: goblin-setup priority 10
Given side is goblin
And phase is goblin_setup
When always
Then use default starts and no roadblocks

Scenario: goblin-move priority 10
Given side is goblin
And phase is move
When always
Then stay`, "goblin.feature"),
  ];
  validate(complete);
  equal(renderStrategy(complete).includes("elf-default"), true);
});

test("rejects rules after an unconditional fallback", () => {
  const scenarios = parseFeature(`Feature: Demo

Scenario: elf-loadout priority 10
Given side is elf
And phase is loadout
When always
Then distribute gifts round-robin by gift id

Scenario: elf-late priority 20
Given side is elf
And phase is loadout
When always
Then distribute gifts round-robin by gift id`, "unreachable.feature");
  throws(() => validate(scenarios), /unreachable rule/);
});
