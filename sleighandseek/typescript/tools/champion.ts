import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";

type Score = { games: number; points2: number; margin: { numerator: string; denominator: string } };

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index < 0 ? undefined : process.argv[index + 1];
}

function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error("expected JSON object");
  return value as Record<string, unknown>;
}

function score(value: unknown): Score {
  const input = record(value);
  const margin = record(input.margin);
  if (typeof input.games !== "number" || typeof input.points2 !== "number" || typeof margin.numerator !== "string" || typeof margin.denominator !== "string") {
    throw new Error("invalid score");
  }
  return { games: input.games, points2: input.points2, margin: { numerator: margin.numerator, denominator: margin.denominator } };
}

function reportScore(report: Record<string, unknown>, opponent: string): Score {
  const results = record(report.results);
  const runs = results[opponent];
  if (!Array.isArray(runs) || runs.length === 0) throw new Error("missing " + opponent + " result");
  return score(record(runs[0]).score);
}

function greater(left: Score, right: Score): boolean {
  if (left.points2 !== right.points2) return left.points2 > right.points2;
  return BigInt(left.margin.numerator) * BigInt(right.margin.denominator) > BigInt(right.margin.numerator) * BigInt(left.margin.denominator);
}

function nonLosing(value: Score): boolean {
  return value.points2 >= value.games && BigInt(value.margin.numerator) >= 0n;
}

const action = process.argv[2];
const reportPath = argument("--report");
if (reportPath === undefined || !process.argv.includes("--yes")) throw new Error("--report and --yes are required");
const root = resolve(process.cwd(), "..");
const pointerPath = join(root, "champions/highest/sns-v1.json");
const pointer = record(JSON.parse(readFileSync(pointerPath, "utf8")) as unknown);
const reportFile = resolve(process.cwd(), reportPath);
const reportData = record(JSON.parse(readFileSync(reportFile, "utf8")) as unknown);
if (reportData.recordEligible !== true) throw new Error("qualification report is not record eligible");
const baselineScore = reportScore(reportData, "baseline");
const highestScore = reportScore(reportData, "highest-at-start");

if (action === "bootstrap") {
  if (pointer.artifactId !== "ts-starter-v1" || pointer.score !== undefined) throw new Error("starter baseline is already bootstrapped");
  pointer.score = baselineScore;
  writeFileSync(pointerPath, JSON.stringify(pointer, null, 2) + "\n");
  process.stdout.write("bootstrapped ts-starter-v1\n");
} else if (action === "record") {
  const source = argument("--from");
  const expected = argument("--expected-highest");
  if (source === undefined || expected === undefined) throw new Error("record requires --from and --expected-highest");
  if (pointer.artifactId !== expected) throw new Error("highest pointer changed during qualification");
  if (!nonLosing(baselineScore) || !nonLosing(highestScore)) throw new Error("candidate failed a release gate");
  const incumbent = score(pointer.score);
  if (!greater(baselineScore, incumbent)) throw new Error("candidate does not beat the fixed-baseline record");
  const files = ["bot.ts", "package.json", "src/protocol.ts", "src/primitives.ts", "src/runtime.ts", "src/generated/strategy.ts"];
  const sourceDirectory = resolve(process.cwd(), source);
  const hash = createHash("sha256");
  for (const relative of files) {
    hash.update(relative + "\0");
    hash.update(readFileSync(join(sourceDirectory, relative), "utf8"));
  }
  const artifactId = "sha256:" + hash.digest("hex");
  const artifactDirectory = join(root, "champions/artifacts", artifactId.slice(7));
  if (!existsSync(artifactDirectory)) {
    mkdirSync(artifactDirectory, { recursive: true });
    for (const relative of ["bot.ts", "package.json", "src"]) {
      cpSync(join(sourceDirectory, relative), join(artifactDirectory, relative), { recursive: true, force: true });
    }
    writeFileSync(join(artifactDirectory, "manifest.json"), JSON.stringify({ artifactId, files }, null, 2) + "\n");
  }
  const reportHash = createHash("sha256").update(readFileSync(reportFile, "utf8")).digest("hex");
  const reportDirectory = join(root, "champions/evaluations/sns-v1");
  mkdirSync(reportDirectory, { recursive: true });
  const savedReport = join(reportDirectory, reportHash + ".json");
  if (!existsSync(savedReport)) cpSync(reportFile, savedReport, { force: true });
  const historyDirectory = join(root, "champions/history/sns-v1");
  mkdirSync(historyDirectory, { recursive: true });
  const sequence = Number(pointer.sequence) + 1;
  const next = { artifactId, entry: "../artifacts/" + artifactId.slice(7) + "/bot.ts", previousArtifactId: pointer.artifactId, sequence, score: baselineScore, report: "../evaluations/sns-v1/" + reportHash + ".json" };
  writeFileSync(join(historyDirectory, String(sequence).padStart(4, "0") + ".json"), JSON.stringify(next, null, 2) + "\n");
  writeFileSync(pointerPath, JSON.stringify(next, null, 2) + "\n");
  process.stdout.write(artifactId + "\n");
} else {
  throw new Error("usage: npm run champion -- bootstrap|record --report <report> --yes");
}
