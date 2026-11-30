import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { compileFeatures, emitTypeScript } from "./compiler.ts";

const root = new URL("../", import.meta.url);
const elf = readFileSync(new URL("features/elf.feature", root), "utf8");
const goblin = readFileSync(new URL("features/goblin.feature", root), "utf8");
const output = emitTypeScript(compileFeatures(elf, goblin));
const target = new URL("src/generated/policies.ts", root);
if (process.argv.includes("--check")) {
  if (readFileSync(target, "utf8") !== output) throw new Error("Generated policies are stale; run npm run generate");
} else {
  mkdirSync(new URL("src/generated/", root), { recursive: true });
  writeFileSync(target, output);
}
