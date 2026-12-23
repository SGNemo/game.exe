/**
 * Runde 53 (Stil-Vergleich, nur Optik): Graben spät viele Krümel am selben Fleck, verdeckten Funken, Ringe, Splitter
 * und Explosionen die Krümel selbst. Je Feld-Kachel bleibt deshalb nur so viel, wie man noch lesen kann. Ein einzelner
 * Treffer liegt darunter und bleibt so wuchtig wie vorher, nur viele übereinander werden begrenzt.
 */
/** Kachel in Welt-Pixeln und Höchstzahl je Art; was hier fehlt, ist unbegrenzt. Große Effekte haben größere Kacheln. */
export const CROWD: Record<string, { id: number; cell: number; max: number }> = {
  dot: { id: 0, cell: 48, max: 14 }, smoke: { id: 1, cell: 48, max: 3 }, flash: { id: 2, cell: 48, max: 2 },
  frag: { id: 3, cell: 48, max: 8 }, chunk: { id: 4, cell: 48, max: 9 },
  ring: { id: 5, cell: 96, max: 2 }, sprite: { id: 6, cell: 96, max: 1 }, ore: { id: 7, cell: 96, max: 6 },
};
/** Lange Teilchen gehören zu großen Momenten (Konfetti) und bleiben. */
export const CROWD_KEEP_SEC = 1.7;

interface Speck { k: string; x: number; y: number; life: number; max: number; target?: string }

/**
 * Überzählige neue Teilchen beenden (`life = 0`). Neu ist alles ab Stelle `from`, ältere zählen nur mit: so verschwindet
 * nichts mitten im Flug, neue entstehen im Gedränge gar nicht erst. Nur zwischen y0 und y1 (das Feld; Dorf und Nagelbrett regeln sich selbst).
 * Fliegendes Erz zählt nur, wenn es an Ort und Stelle ausblendet (`target` ore); was ins Lager fliegt, bleibt.
 */
export function thinCrowd(parts: Speck[], from: number, y0: number, y1: number, seen: Map<number, number>) {
  seen.clear();
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const c = CROWD[p.k === 'home' && p.target === 'ore' ? 'ore' : p.k];
    if (c === undefined || p.max > CROWD_KEEP_SEC || p.y < y0 || p.y > y1 || p.life <= 0) continue;
    const key = ((Math.floor(p.x / c.cell) + 2048) * 4096 + Math.floor(p.y / c.cell)) * 8 + c.id;
    const n = (seen.get(key) ?? 0) + 1;
    if (n > c.max && i >= from) { p.life = 0; continue; }
    seen.set(key, n);
  }
}

/** So viele frische XP-Kugeln dürfen im Umkreis (Welt-Pixel) entstehen, weitere geben ihre XP an die letzte davon ab. */
export const ORB_CROWD = 4, ORB_R = 40;

/** Ab so vielen anderen Krümeln direkt um ein Namensschild herum bleibt der Name weg. */
export const NAME_CROWD = 3;
/** Kampf-Wörter (KRIT!, COMBO! …) mit großer Mannschaft: so lange steht eins höchstens, danach so lange Pause (s). */
export const WORD_MAX_SEC = 1.6, WORD_REST = 3.5, WORD_CREW = 24;

/** Ist um (x, y) Platz für ein Namensschild? */
export function nameFits(x: number, y: number, crew: { x: number; y: number }[]): boolean {
  let n = -1; // der Held selbst steht auch in der Liste
  for (const k of crew) if (Math.abs(k.x - x) < 26 && Math.abs(k.y - y) < 18 && ++n >= NAME_CROWD) return false;
  return true;
}
