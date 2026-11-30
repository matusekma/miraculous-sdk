import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseFeature, renderStrategy, validate } from "./dsl.ts";

const root = process.cwd();
const featurePaths = [resolve(root, "features/elf.feature"), resolve(root, "features/goblin.feature")];
const output = resolve(root, "src/generated/strategy.ts");
const scenarios = featurePaths.flatMap((path) => parseFeature(readFileSync(path, "utf8"), path));
validate(scenarios);
const rendered = renderStrategy(scenarios);
const check = process.argv.includes("--check");
const current = readFileSync(output, "utf8");
if (check && current !== rendered) {
  process.stderr.write("generated strategy is stale\n");
  process.exitCode = 1;
} else if (!check) {
  writeFileSync(output, rendered);
}
