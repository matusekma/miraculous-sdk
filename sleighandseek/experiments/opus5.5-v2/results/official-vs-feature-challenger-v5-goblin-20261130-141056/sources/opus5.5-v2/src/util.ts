import { appendFileSync } from "node:fs";

export const DEBUG = !!process.env.SNS_DEBUG;

/** Debug output: stderr only (stdout is the protocol channel), and only with SNS_DEBUG set. */
export function log(...a: unknown[]): void {
  if (DEBUG) console.error(...a);
}

export function now(): number {
  return performance.now();
}

/** With SNS_STATS=<file>, append one JSON line of per-half statistics (for tools/bench.py). */
export function writeStats(obj: Record<string, unknown>): void {
  const file = process.env.SNS_STATS;
  if (!file) return;
  try {
    appendFileSync(file, JSON.stringify(obj) + "\n");
  } catch {
    // statistics are best-effort
  }
}
