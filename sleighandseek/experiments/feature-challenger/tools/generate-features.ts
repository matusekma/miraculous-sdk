import { readFileSync, writeFileSync } from "node:fs";
import { compileFeatures, emitTypeScript } from "./compiler.ts";

const root = new URL("../", import.meta.url);
const output = new URL("src/generated/feature-config.ts", root);
const compiled = emitTypeScript(compileFeatures(
  readFileSync(new URL("features/elf.feature", root), "utf8"),
  readFileSync(new URL("features/goblin.feature", root), "utf8")
));
if (process.argv.includes("--check")) {
  if (readFileSync(output, "utf8") !== compiled) throw new Error("generated strategy configuration is stale");
} else writeFileSync(output, compiled);
