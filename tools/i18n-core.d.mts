import type { Plugin } from 'vite';
export function langPlugin(): Plugin;
export function loadDict(): Record<string, string>;
export function findTexts(file: string, src: string): { key: string; holes: number }[];
export function transform(file: string, src: string, dict: Record<string, string>): string | null;
