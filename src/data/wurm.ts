// Runde 48: der Grabwurm (Geschenk des 2. Kernbruchs). Er wohnt im Feld, gräbt eigene Gänge und wird im Lauf groß.
// Gespielt wird er so: Du schickst ihn per Klick los und fütterst ihn (sechs Mahlzeiten je Lauf). Was er frisst,
// bestimmt, was er kann. Wer nichts tut, verliert nichts: er gräbt dann von selbst, nur später.
// Rein, ohne Welt (Ablauf und Bild: world/wurm.ts). Alles gedeckelt über die Zahl der Blöcke.
import { SLIM } from './schlank';
export const WURM_KERN = 2;
/** So lange ruht er nach einer Grabung; danach wartet er auf deinen Klick, nach WURM_WAIT s gräbt er von selbst. */
// Runde 51: halb so oft, dafür doppelt so lange Gänge; von Hand geschickt noch einmal deutlich mehr (WURM_HAND).
export const WURM_SEC = 300;
export const WURM_WAIT = 60;
/** So viel mal länger und breiter gräbt er, wenn du ihn selbst schickst. */
export const WURM_HAND = 1.6;
export const WURM_MEALS = 6;
/** Frisst von selbst, wenn seit so vielen Sekunden eine Mahlzeit möglich ist (nur aus großem Vorrat, Bau geht vor). */
export const WURM_SELF_SEC = 420;
export const WURM_SELF_STOCK = 4;

export type Futter = 'stein' | 'zahnrad' | 'glibber';
export type WurmArt = 'jung' | Futter;
export interface FutterDef { id: Futter; name: string; art: string; effect: string; cost: number[] }
export const FUTTER: FutterDef[] = [
  { id: 'stein', name: 'Stein', art: 'Steinwurm', effect: 'frisst breitere Gänge', cost: [25, 60, 130, 260, 500, 900] },
  { id: 'zahnrad', name: 'Zahnräder', art: 'Blechwurm', effect: 'gräbt längere Gänge', cost: [12, 20, 32, 48, 70, 100] },
  { id: 'glibber', name: 'Glibber', art: 'Glibberwurm', effect: 'holt mehr Erz aus Blöcken', cost: [5, 9, 14, 21, 30, 42] },
];
export const FUTTER_BY_ID = Object.fromEntries(FUTTER.map(f => [f.id, f])) as Record<Futter, FutterDef>;

/** Stand im Lauf (`s.run.wurm`); der Kernbruch lässt ihn neu schlüpfen. */
/** happen (nur Hauptspiel): so viele Happen liegen bereit, einer je durchbrochener Steindecke. */
export interface WurmState { eat: Record<Futter, number>; happen?: number; load: number; self: number; digs: number; blocks: number }
export const newWurm = (): WurmState => ({ eat: { stein: 0, zahnrad: 0, glibber: 0 }, load: 0, self: 0, digs: 0, blocks: 0 });

const num = (v: unknown, max: number) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(max, Number(v))) : 0);
/** Aus dem Spielstand lesen (kaputte oder fehlende Felder schaden nicht). */
export function fixWurm(w: unknown): WurmState | undefined {
  if (!w || typeof w !== 'object') return undefined;
  const o = w as Partial<WurmState>, out = newWurm();
  let left = WURM_MEALS;
  for (const f of FUTTER) { const n = Math.min(left, Math.floor(num(o.eat?.[f.id], WURM_MEALS))); out.eat[f.id] = n; left -= n; }
  if (o.happen !== undefined) out.happen = Math.floor(num(o.happen, WURM_MEALS));
  out.load = num(o.load, WURM_SEC + WURM_WAIT);
  out.self = num(o.self, WURM_SELF_SEC);
  out.digs = Math.floor(num(o.digs, 1e9)); out.blocks = Math.floor(num(o.blocks, 1e12));
  return out;
}

export const wurmOpen = (s: { kern?: { count: number }; unlocked?: Record<string, number> }) => (SLIM ? !!s.unlocked?.grabwurm : (s.kern?.count || 0) >= WURM_KERN);
/** Hauptspiel: Futter kostet nichts, hinter jeder Steindecke findet er einen Happen. Die Wahl, was er wird, bleibt. */
export const satt = (w: WurmState) => meals(w) >= WURM_MEALS;
export const meals = (w: WurmState) => w.eat.stein + w.eat.zahnrad + w.eat.glibber;
/** Kosten der nächsten Mahlzeit (steigen mit jeder Mahlzeit, egal was er vorher gefressen hat), null = satt. */
export const mealCost = (w: WurmState, f: Futter): number | null => FUTTER_BY_ID[f].cost[meals(w)] ?? null;
export function canFeed(w: WurmState, mats: Record<string, number>, f: Futter): boolean {
  if (SLIM) return !satt(w) && (w.happen || 0) > 0;
  const c = mealCost(w, f);
  return c !== null && (mats[f] || 0) >= c;
}
export function feed(w: WurmState, mats: Record<string, number>, f: Futter): boolean {
  if (!canFeed(w, mats, f)) return false;
  if (SLIM) w.happen = (w.happen || 0) - 1; else mats[f] -= mealCost(w, f)!;
  w.eat[f]++;
  w.self = 0;
  return true;
}
/** Aussehen und Name: das häufigste Futter, bei Gleichstand das erste der Liste. */
export function wurmArt(w: WurmState): WurmArt {
  let best: WurmArt = 'jung', n = 0;
  for (const f of FUTTER) if (w.eat[f.id] > n) { n = w.eat[f.id]; best = f.id; }
  return best;
}
export const wurmName = (w: WurmState) => { const a = wurmArt(w); return a === 'jung' ? 'Jungwurm' : FUTTER_BY_ID[a].art; };

/** Gang-Länge in Blöcken. */
export const wurmLen = (w: WurmState, hand = false, late = 1) => Math.round((32 + 4 * meals(w) + 10 * w.eat.zahnrad) * (hand ? WURM_HAND * late : 1));
/** Blöcke, die er zusätzlich links und rechts vom Gang frisst. Er schafft jeden normalen Block (gedeckelt ist nur die Zahl:
 *  mit Schaden als Vielfachem der Krümel fraß er in Bot-Läufen fast nie einen Block, weil die Härte zu steil wächst). */
export const wurmSide = (w: WurmState, hand = false, late = 1) => Math.round(14 * w.eat.stein * (hand ? WURM_HAND * late : 1));
/** Erz-Faktor der Blöcke, die er selbst frisst. */
export const wurmOre = (w: WurmState) => 1 + 0.5 * w.eat.glibber;

export const wurmReady = (w: WurmState | undefined) => !!w && w.load >= WURM_SEC;
/** Ruhe-Zeit weiterzählen; true = jetzt gräbt er von selbst los (`auto` = ohne Zuschauer sofort, z. B. im Bot). */
export function stepWurm(w: WurmState, dt: number, auto: boolean): boolean {
  const top = WURM_SEC + WURM_WAIT;
  w.load = Math.min(top, w.load + dt);
  return w.load >= top || (auto && w.load >= WURM_SEC);
}
/** Frisst er jetzt von selbst? Zählt nur, solange ein großer Vorrat da ist; nimmt das, wovon am meisten übrig ist. */
export function stepSelfFeed(w: WurmState, mats: Record<string, number>, dt: number): Futter | null {
  let best: Futter | null = null, q = WURM_SELF_STOCK;
  if (SLIM) { if (canFeed(w, mats, 'stein')) best = FUTTER[meals(w) % FUTTER.length].id; }
  else for (const f of FUTTER) {
    const c = mealCost(w, f.id);
    if (c === null) continue;
    const have = (mats[f.id] || 0) / c;
    if (have >= q) { q = have; best = f.id; }
  }
  if (!best) { w.self = 0; return null; }
  w.self += dt;
  if (w.self < WURM_SELF_SEC) return null;
  w.self = 0;
  return best;
}

/**
 * Weg der Grabung in Block-Koordinaten (Mitte = +0,5): vom Start zum Ziel und darüber hinaus, bis `len` Blöcke
 * verbraucht sind. Schlängelt sich leicht (fest aus `seed`), bleibt zwischen den Spalten x0..x1 und im Feld.
 */
export function wurmPath(sx: number, sy: number, tx: number, ty: number, len: number, box: { x0: number; x1: number; rows: number }, seed: number): [number, number][] {
  const out: [number, number][] = [[sx + 0.5, sy + 0.5]];
  let x = sx + 0.5, y = sy + 0.5, left = len;
  let dir = Math.atan2(ty - sy || (tx === sx ? 1 : 0), tx - sx);
  let past = false;
  const STEP = 0.25;
  for (let n = 0; left > 0 && n < len * 8; n++) {
    const dx = tx + 0.5 - x, dy = ty + 0.5 - y;
    if (!past && Math.hypot(dx, dy) < 0.4) past = true;
    if (!past) dir = Math.atan2(dy, dx);
    // hinter dem Ziel: weiter in die gleiche Richtung, mit einem Bogen
    else dir += Math.sin(seed * 1.7 + n * 0.11) * 0.07;
    const wig = past || Math.hypot(dx, dy) > 2 ? Math.sin(seed + n * 0.42) * 0.55 : 0;
    let nx = x + Math.cos(dir + wig) * STEP, ny = y + Math.sin(dir + wig) * STEP;
    // an den Rändern entlang, hinter dem Ziel abprallen
    if (nx < box.x0 + 0.5 || nx > box.x1 + 0.5) { if (past) dir = Math.PI - dir; nx = Math.max(box.x0 + 0.5, Math.min(box.x1 + 0.5, nx)); }
    if (ny < 0.5 || ny > box.rows - 0.5) { if (past) dir = -dir; ny = Math.max(0.5, Math.min(box.rows - 0.5, ny)); }
    x = nx; y = ny;
    out.push([x, y]);
    left -= STEP;
  }
  return out;
}
