// Just the Node APIs the bot uses, so `tsc -p tools` type-checks it without @types/node.
declare module "node:readline" {
  interface Interface {
    on(event: "line", cb: (line: string) => void): this;
    close(): void;
  }
  export function createInterface(opts: { input: unknown }): Interface;
}
declare module "node:fs" {
  export function appendFileSync(path: string, data: string): void;
}
declare const process: {
  argv: string[];
  env: Record<string, string | undefined>;
  stdin: { pause(): void };
  stderr: { write(s: string): boolean };
  stdout: { write(s: string): boolean };
  on(event: "SIGTERM", cb: () => void): void;
  exit(code: number): never;
};
declare const performance: { now(): number };
declare const console: { error(...a: unknown[]): void; log(...a: unknown[]): void };
