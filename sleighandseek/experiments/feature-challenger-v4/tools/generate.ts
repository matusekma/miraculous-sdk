import { readFileSync, writeFileSync } from "node:fs";
import { compileFeatures, emitTypeScript } from "./compiler.ts";
const source = (side: string) => readFileSync(new URL("../features/" + side + ".feature", import.meta.url), "utf8");
const result = emitTypeScript(compileFeatures(source("elf"), source("goblin")));
writeFileSync(new URL("../src/generated/feature-config.ts", import.meta.url), result);
