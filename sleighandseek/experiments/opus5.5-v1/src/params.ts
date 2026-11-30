// Tuning knobs for experiments: `node bot.ts key=value ...` overrides a default (tools/bench.py passes
// them through). The defaults are what plays on the site.

const overrides = new Map<string, string>();
for (const arg of process.argv.slice(2)) {
  const m = /^([A-Za-z_][\w.]*)=(.*)$/.exec(arg);
  if (m) overrides.set(m[1], m[2]);
}

export function num(key: string, def: number): number {
  const v = overrides.get(key);
  if (v === undefined) return def;
  const x = Number(v);
  return Number.isFinite(x) ? x : def;
}

export function str(key: string, def: string): string {
  return overrides.get(key) ?? def;
}
