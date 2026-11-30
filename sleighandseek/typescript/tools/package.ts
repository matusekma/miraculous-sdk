import { cpSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const outIndex = process.argv.indexOf("--out");
const out = outIndex >= 0 ? process.argv[outIndex + 1] : undefined;
if (out === undefined) throw new Error("usage: npm run package -- --out <directory>");
const root = process.cwd();
const destination = resolve(root, out);
rmSync(destination, { recursive: true, force: true });
mkdirSync(join(destination, "src/generated"), { recursive: true });
for (const relative of ["bot.ts", "package.json", "src/protocol.ts", "src/primitives.ts", "src/runtime.ts", "src/generated/strategy.ts"]) {
  cpSync(join(root, relative), join(destination, relative), { force: true });
}
