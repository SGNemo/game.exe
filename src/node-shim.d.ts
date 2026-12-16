// Minimale Typen für die zwei Node-Funktionen, die vite.config.ts beim Bauen braucht (ohne @types/node im Spiel-Code).
declare module 'node:child_process' {
  export function execSync(cmd: string, opts?: { stdio?: unknown[] }): { toString(): string };
}
declare module 'node:fs' {
  export function readFileSync(path: URL | string, enc: 'utf8'): string;
  export function readdirSync(path: URL | string): string[];
  export function statSync(path: URL | string): { isDirectory(): boolean };
}
