// Minimale Typen für die Node-Funktionen, die vite.config.ts beim Bauen und einzelne Tests brauchen (ohne @types/node im Spiel-Code).
declare module 'node:child_process' {
  export function execSync(cmd: string, opts?: { stdio?: unknown[] }): { toString(): string };
  export function exec(cmd: string, opts: { maxBuffer: number }, cb: (err: unknown, stdout: string) => void): void;
}
declare module 'node:fs' {
  export function readFileSync(path: URL | string, enc: 'utf8'): string;
  export function readFileSync(path: URL | string): Uint8Array;
  export function readdirSync(path: URL | string): string[];
  export function statSync(path: URL | string): { isDirectory(): boolean };
}
declare module 'node:zlib' {
  export function gunzipSync(b: Uint8Array): { toString(): string };
}
