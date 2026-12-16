// Runde 15 „Upgrades spürbar machen“: Meilensteine je Upgrade (nur Anzeige, keine Zahlen-Wirkung).
// Begrenzte Upgrades: Sterne bei einem Drittel und zwei Dritteln der Höchststufe, Krone bei MAX.
// Unbegrenzte Upgrades: Sterne bei Stufe 10, 25, 50, 100, 250, 500, 1000.
// Rein und getestet (tests/upmilestones.test.ts), damit die Anzeige nie etwas am Spiel ändert.

/** Stufen-Meilensteine für Upgrades ohne Höchststufe. */
export const OPEN_STEPS = [10, 25, 50, 100, 250, 500, 1000];

export interface MsLook { name: string; color: string; glow: string }
/** Aussehen je erreichtem Meilenstein (Index = Rang - 1). Letzter Eintrag wiederholt sich. */
export const MS_LOOKS: MsLook[] = [
  { name: 'Bronze', color: '#e09a5a', glow: '#ffcf9a' },
  { name: 'Silber', color: '#d4dcf0', glow: '#ffffff' },
  { name: 'Gold', color: '#ffd166', glow: '#fff3a8' },
  { name: 'Kristall', color: '#7ef0ff', glow: '#d8fbff' },
  { name: 'Rubin', color: '#ff6fb4', glow: '#ffd0e8' },
  { name: 'Sternen', color: '#c77dff', glow: '#eed8ff' },
  { name: 'Regenbogen', color: '#7aff9a', glow: '#e8ffe8' },
];
/** Farbe der Krone (MAX bei begrenzten Upgrades). */
export const CROWN: MsLook = { name: 'Krone', color: '#ffd166', glow: '#fff3a8' };

/** Alle Meilenstein-Stufen eines Upgrades (aufsteigend). max = Höchststufe aus der Upgrade-Liste (ohne = unbegrenzt). */
export function milestones(max: number | undefined): number[] {
  if (max === undefined || !Number.isFinite(max)) return OPEN_STEPS;
  if (max <= 0) return [];
  if (max < 3) return [max];
  const a = Math.max(1, Math.round(max / 3)), b = Math.max(a + 1, Math.round((max * 2) / 3));
  return b < max ? [a, b, max] : [a, max];
}

/** Wie viele Meilensteine bei Stufe lvl erreicht sind. */
export function msRank(lvl: number, max: number | undefined): number {
  let n = 0;
  for (const m of milestones(max)) if (lvl >= m) n++;
  return n;
}

/** Nächster Meilenstein über lvl (oder null) und der davor (für den Fortschrittsbalken). */
export function msNext(lvl: number, max: number | undefined): { from: number; to: number } | null {
  let from = 0;
  for (const m of milestones(max)) {
    if (lvl < m) return { from, to: m };
    from = m;
  }
  return null;
}

/** Anteil zum nächsten Meilenstein, 0..1 (1 = alles erreicht). */
export function msProgress(lvl: number, max: number | undefined): number {
  const n = msNext(lvl, max);
  if (!n) return 1;
  return Math.max(0, Math.min(1, (lvl - n.from) / (n.to - n.from)));
}

/** Ist dieser Rang die Krone (MAX eines begrenzten Upgrades)? */
export function isCrown(rank: number, max: number | undefined): boolean {
  return max !== undefined && Number.isFinite(max) && rank > 0 && rank === milestones(max).length;
}

/** Aussehen für einen Rang (1 = erster Meilenstein). */
export function msLook(rank: number, max: number | undefined): MsLook {
  if (isCrown(rank, max)) return CROWN;
  return MS_LOOKS[Math.min(MS_LOOKS.length, Math.max(1, rank)) - 1];
}

/** Meilensteine, die zwischen zwei Stufen neu erreicht wurden (z. B. beim Kauf ×10). */
export function msCrossed(before: number, after: number, max: number | undefined): number[] {
  return milestones(max).filter(m => before < m && after >= m);
}

/**
 * Glanz eines Ortes in der Welt (0..5 Sterne am Gebäude): Anteil aller erreichbaren Meilensteine
 * seiner Upgrades. Unbegrenzte zählen bis Stufe 100 (4 Sterne) als „voll“.
 */
export function placeGlanz(list: { lvl: number; max: number | undefined }[]): number {
  let got = 0, all = 0;
  for (const u of list) {
    const ms = Number.isFinite(u.max ?? Infinity) ? milestones(u.max) : OPEN_STEPS.slice(0, 4);
    all += ms.length;
    got += Math.min(ms.length, msRank(u.lvl, u.max));
  }
  if (!all || !got) return 0;
  return Math.max(1, Math.min(5, Math.floor((got / all) * 5 + 1e-9)));
}
