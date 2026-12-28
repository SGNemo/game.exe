// Runde 48: die Stollenkarte (Geschenk des 4. Kernbruchs). Der Weg nach unten hat Etappen zu je vier Ebenen, an jeder
// Gabelung wählst du, durch welche Gegend es weitergeht. Die Gegend sieht anders aus und spielt sich anders.
// Man sieht zwei Etappen voraus und kann planen; wer nichts wählt, geht geradeaus. Rein, ohne Welt (Fenster: ui/stollenkarte.ts).
import type { SpecialChances } from '../world/field';

import { SLIM } from './schlank';
export const KARTE_KERN = 4;
export const ETAPPE = 4;
/** So viele Etappen sieht man voraus. */
export const SICHT = 2;
export const SPALTEN = 3;

export type OrtId = 'gold' | 'nest' | 'pilz' | 'schatz' | 'pulver' | 'kristall' | 'rast' | 'holz';
export interface OrtDef {
  id: OrtId; name: string; plus: string; minus: string; color: string;
  /** Seitenhöhle, nach der die ganze Etappe aussieht (SIDE_CAVES) */
  cave: string;
  hp: number; ore: number; speed?: number; monster?: number;
  mul?: Partial<Record<'gold' | 'bomb' | 'laser' | 'shard' | 'coin' | 'treasure' | 'giga' | 'veins' | 'trees', number>>;
}
export const ORTE: OrtDef[] = [
  { id: 'gold', name: 'Goldgang', plus: 'viel mehr Gold', minus: 'etwas härter', color: '#f8d666', cave: 'schatz', hp: 1.2, ore: 1, mul: { gold: 2.5 } },
  { id: 'nest', name: 'Monsternest', plus: 'viele Monster, viel Glibber', minus: 'Krümel fliehen öfter', color: '#b0a0d8', cave: 'geist', hp: 1, ore: 1, monster: 2.5 },
  { id: 'pilz', name: 'Pilzwald', plus: 'Krümel sind flinker', minus: 'etwas weniger Erz', color: '#e87a50', cave: 'moos', hp: 1, ore: 0.85, speed: 1.2 },
  { id: 'schatz', name: 'Schatzkammer', plus: 'Schätze, Münzen, Splitter', minus: 'viel härter', color: '#ffb84a', cave: 'bernstein', hp: 1.35, ore: 1, mul: { treasure: 2, shard: 2, coin: 2 } },
  { id: 'pulver', name: 'Pulverkammer', plus: 'viele Bomben und Laser', minus: 'etwas weniger Erz', color: '#e8604a', cave: 'schwefel', hp: 1, ore: 0.85, mul: { bomb: 3, laser: 3 } },
  { id: 'kristall', name: 'Kristallgarten', plus: 'Adern, Riesenbrocken', minus: 'härterer Stein', color: '#84dc9e', cave: 'jade', hp: 1.25, ore: 1, mul: { veins: 1.5, giga: 1.8 } },
  { id: 'rast', name: 'Ruhige Höhle', plus: 'weicher Stein', minus: 'viel weniger Erz', color: '#f0a860', cave: 'stube', hp: 0.7, ore: 0.65, monster: 0.4 },
  { id: 'holz', name: 'Wurzelwald', plus: 'viele Bäume, viel Holz', minus: 'etwas weniger Erz', color: '#76aa48', cave: 'moos', hp: 1, ore: 0.9, mul: { trees: 3.2 } },
];
export const ORT_BY_ID = Object.fromEntries(ORTE.map(o => [o.id, o])) as Record<OrtId, OrtDef>;

/** Stand im Lauf (`s.run.karte`): Saat der Karte und je Etappe die gewählte Spalte (-1 = noch offen). */
export interface KarteState { seed: number; pick: number[] }
export const newKarte = (seed: number): KarteState => ({ seed: Math.floor(Math.abs(seed)) % 1e6, pick: [] });
export function fixKarte(k: unknown): KarteState | undefined {
  if (!k || typeof k !== 'object') return undefined;
  const o = k as Partial<KarteState>;
  if (!Number.isFinite(o.seed)) return undefined;
  const out = newKarte(o.seed!);
  if (Array.isArray(o.pick)) for (const p of o.pick.slice(0, 400)) out.pick.push(Number.isInteger(p) && p >= 0 && p < SPALTEN ? p : -1);
  return out;
}
export const karteOpen = (s: { kern?: { count: number } }) => !SLIM && (s.kern?.count || 0) >= KARTE_KERN;

function h3(a: number, b: number, c: number): number {
  let h = (a * 374761393 + b * 668265263 + c * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Drei verschiedene Orte einer Etappe; nie einer, der schon in der Etappe davor vorkam. */
export function reihe(seed: number, e: number): OrtId[] {
  if (e < 0) return [];
  const prev = e % 2 ? reihe(seed, e - 1) : [];
  // gerade Etappen mischen alle Orte, ungerade nehmen aus dem Rest: so sind immer drei neue da
  const pool = ORTE.map(o => o.id).filter(id => !prev.includes(id));
  return pool.map((id, i) => ({ id, w: h3(seed, e, i + 1) })).sort((a, b) => a.w - b.w).slice(0, SPALTEN).map(x => x.id);
}
/** Geht es von Spalte a (Etappe davor) nach Spalte b? Gerade und schräg, nie quer über die ganze Karte. */
export const verbunden = (a: number, b: number) => Math.abs(a - b) <= 1;
/** Etappe der Ebene mit so vielen geschafften Ebenen in diesem Lauf (-1 = erste Ebene, noch vor der ersten Gabelung). */
export const etappeVon = (layers: number) => Math.floor((layers - 1) / ETAPPE);

/** Darf man in Etappe e jetzt Spalte c wählen? `jetzt` = laufende Etappe. */
export function waehlbar(k: KarteState, jetzt: number, e: number, c: number): boolean {
  if (e <= jetzt || e > jetzt + SICHT || c < 0 || c >= SPALTEN) return false;
  if (e === 0) return true;
  const v = k.pick[e - 1] ?? -1;
  return v >= 0 && verbunden(v, c);
}
/** Weg wählen; spätere Etappen, die dann nicht mehr passen, werden wieder offen. */
export function waehle(k: KarteState, jetzt: number, e: number, c: number): boolean {
  if (!waehlbar(k, jetzt, e, c)) return false;
  while (k.pick.length < e) k.pick.push(-1);
  k.pick[e] = c;
  if (k.pick.length > e + 1 && !verbunden(c, k.pick[e + 1])) k.pick.length = e + 1;
  return true;
}
/** Beim Betreten einer Etappe: ist sie noch offen, geht es geradeaus weiter (Bot: fest gewürfelt). Gibt den Ort. */
export function betrete(k: KarteState, e: number, wuerfeln = false): OrtDef | null {
  if (e < 0) return null;
  for (let i = 0; i <= e; i++) {
    if ((k.pick[i] ?? -1) >= 0) continue;
    const v = i ? k.pick[i - 1] : 1;
    const geht = [0, 1, 2].filter(c => !i || verbunden(v, c));
    k.pick[i] = wuerfeln ? geht[Math.floor(h3(k.seed, i, 77) * geht.length)] : v;
  }
  return ORT_BY_ID[reihe(k.seed, e)[k.pick[e]]];
}
/** Ort, an dem der Lauf gerade ist (null = keine Karte oder erste Ebene). */
export function ortJetzt(run: { layers: number; karte?: KarteState }): OrtDef | null {
  const e = etappeVon(run.layers), c = run.karte?.pick[e] ?? -1;
  return run.karte && c >= 0 ? ORT_BY_ID[reihe(run.karte.seed, e)[c]] : null;
}
/** Wartet die nächste Gabelung auf eine Wahl? */
export const karteWartet = (run: { layers: number; karte?: KarteState }) => !!run.karte && (run.karte.pick[etappeVon(run.layers) + 1] ?? -1) < 0;

/** Zufalls-Werte eines neuen Felds an den Ort anpassen. */
export function ortChances(c: SpecialChances, o: OrtDef | null): SpecialChances {
  if (!o) return c;
  const m = o.mul ?? {}, out: SpecialChances = { ...c, ort: { id: o.id, cave: o.cave, hp: o.hp } };
  for (const k of ['gold', 'bomb', 'laser', 'shard', 'coin', 'treasure', 'giga', 'veins'] as const) if (m[k]) out[k] = c[k] * m[k]!;
  if (m.trees && c.structure) out.structure = { ...c.structure, trees: c.structure.trees * m.trees };
  return out;
}
