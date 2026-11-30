declare module "node:readline" {
  interface Reader {
    on(event: "line", listener: (line: string) => void): void;
    close(): void;
  }
  export function createInterface(options: { input: unknown }): Reader;
}

declare module "node:fs" {
  export function readFileSync(path: string, encoding: "utf8"): string;
  export function writeFileSync(path: string, data: string): void;
  export function mkdirSync(path: string, options?: { recursive?: boolean }): string | undefined;
  export function cpSync(source: string, destination: string, options?: { recursive?: boolean; force?: boolean }): void;
  export function existsSync(path: string): boolean;
  export function readdirSync(path: string, options?: { recursive?: boolean }): string[];
  export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void;
}

declare module "node:path" {
  export function basename(path: string): string;
  export function dirname(path: string): string;
  export function join(...paths: string[]): string;
  export function resolve(...paths: string[]): string;
}

declare module "node:crypto" {
  interface Hash { update(data: string | Uint8Array): Hash; digest(encoding: "hex"): string; }
  export function createHash(algorithm: string): Hash;
}

declare module "node:assert/strict" {
  export function deepEqual(actual: unknown, expected: unknown): void;
  export function equal(actual: unknown, expected: unknown): void;
  export function throws(block: () => void, expected?: RegExp): void;
}

declare module "node:test" {
  export function test(name: string, body: () => void): void;
}

declare const process: {
  argv: string[];
  cwd(): string;
  exitCode: number | undefined;
  stdin: unknown;
  stdout: { write(data: string): boolean };
  stderr: { write(data: string): boolean };
};
