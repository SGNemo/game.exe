// Changelog („Was ist neu“): jede Datei changelog/<version>/<thema>.md ist ein Abschnitt.
// Format (für alle Threads gleich, siehe docs/technik/code-ueberblick.md):
//   # Kurzer Titel
//   - Satz in einfachem Deutsch, was der Spieler merkt
//   - noch ein Satz
// Jeder Thread legt seine eigene Datei an (keine Merge-Konflikte). Das Spiel zeigt nach einem Update
// automatisch alles, was seit der zuletzt gesehenen Version neu ist.

export interface ChangeSection { title: string; items: string[]; topic: string }
export interface ChangeVersion { version: string; sections: ChangeSection[] }

/** Zerlegt eine Changelog-Datei in Titel und Stichpunkte (reine Funktion, für Tests). */
export function parseChange(md: string, topic = ''): ChangeSection {
  let title = '';
  const items: string[] = [];
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('# ') && !title) title = line.slice(2).trim();
    else if (/^[-*] /.test(line)) items.push(line.slice(2).trim());
    else if (items.length) items[items.length - 1] += ' ' + line; // Fortsetzung eines Stichpunkts
  }
  return { title: title || topic, items, topic };
}

/** Vergleicht Versionen wie 0.5.0 und 0.10.2 (negativ = a älter). */
export function cmpVersion(a: string, b: string): number {
  const pa = a.split('.').map(n => parseInt(n, 10) || 0), pb = b.split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

/** Baut die Liste aus Dateien { 'pfad/changelog/0.5.0/ui.md': inhalt }; neueste Version zuerst. */
export function buildChangelog(files: Record<string, string>): ChangeVersion[] {
  const byVer = new Map<string, ChangeSection[]>();
  for (const [path, md] of Object.entries(files)) {
    const m = path.match(/changelog\/([^/]+)\/([^/]+)\.md$/);
    if (!m) continue;
    const sec = parseChange(md, m[2]);
    if (!sec.items.length) continue;
    const list = byVer.get(m[1]) ?? [];
    list.push(sec);
    byVer.set(m[1], list);
  }
  return [...byVer.entries()]
    .map(([version, sections]) => ({ version, sections: sections.sort((a, b) => a.topic.localeCompare(b.topic)) }))
    .sort((a, b) => cmpVersion(b.version, a.version));
}

/** Was ist neu seit `seen` (exklusiv) bis `current` (inklusiv)? */
export function newSince(log: ChangeVersion[], seen: string, current: string): ChangeVersion[] {
  return log.filter(v => cmpVersion(v.version, seen) > 0 && cmpVersion(v.version, current) <= 0);
}

const files = import.meta.glob('../../changelog/*/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
export const CHANGELOG: ChangeVersion[] = buildChangelog(files);
