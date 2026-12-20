// Berater: welches Upgrade bringt gerade am meisten? Genutzt vom Balancing-Bot (tools/bot.ts)
// und vom Hinweis „Warum geht's nicht weiter?“. Rechnet nur mit Zahlen (computeStats), kein Bildschirm.
import type { GameState } from '../state';
import { computeStats, type Stats } from '../stats';
import { hasMats, matCost, type Mat } from './buildmats';
import { BUILDINGS, buildUnlocked } from './village';
import { dynDpsUnits, meisterOreShare } from './meister';
import { bedCount, bedLimited, capOf, costMult, hardMax, isVisible, levelCost, memOf, UPGRADE_BY_ID, UPGRADES, type UpgradeDef } from './upgrades';

/** Runde 39: grobe Kugeln je Sekunde, gegen die der Berater die Kugel-Glocke misst. */
const BELL_REF_BALLS = 2;
const BED_UPS = new Set(['house', 'beds', 'houselvl', 'floors']);

/** Runde 34: welches Material ein Werk macht. */
const WERK_MAT: Record<string, Mat> = { steinbruch: 'stein', saegewerk: 'holz' };
/**
 * Runde 34: so viel ist die nächste Werk-Stufe dem Berater wert: je Gebäude, das gerade nur an diesem Material
 * scheitert, ein paar Prozent (die ersten Stufen mehr). Ohne Mangel nichts, dann kauft man es nur nebenbei.
 */
export function werkGain(s: GameState, id: string, lvl: number): number {
  const mat = WERK_MAT[id];
  let short = 0;
  for (const b of BUILDINGS) {
    if ((s.upgrades[b] || 0) > 0 || !buildUnlocked(b, s)) continue;
    const need = matCost(s, b)[mat] || 0;
    if (need > (s.mats[mat] || 0)) short++;
  }
  return short ? Math.min(0.2, 0.05 * short) / (1 + lvl) : 0;
}

/** Wie stark ist der Schwarm gerade? Schaden pro Sekunde. */
// Runde 39: Zündschnur zählt grob mit (Dynamit trifft eine Fläche), Wünschelrute/Kugel-Glocke im Wert
export const dmgScore = (st: Stats) => st.dps + st.dmg * dynDpsUnits(st.meister); // Runde 5: keine Klick-Upgrades mehr
/** Wie hart darf ein Block höchstens sein (ein normaler Krümel, mit Krit und Schmiede)? */
export const reachScore = (st: Stats) => st.dmg * st.critMult * st.hardReach;
/** Wie viel Erz bringt ein Block (Wert, Erz-Multiplikator, Fächer)? */
export const valueScore = (st: Stats) => st.valueMult * st.oreMult * st.binMult * (1 + 0.3 * (st.edgeMult - 1)) * (1 + st.extraBall) * (1 + meisterOreShare(st.meister, BELL_REF_BALLS));
/** Gesamt: Erz pro Sekunde ungefähr Schaden × Wert, plus etwas Reichweite (harte Blöcke). */
export const totalScore = (st: Stats) => dmgScore(st) * valueScore(st) * Math.sqrt(reachScore(st));

export interface Advice { u: UpgradeDef; cost: number; gain: number; ratio: number }
export type Metric = (st: Stats) => number;

/** Kosten der nächsten Stufe (oder Infinity, wenn gerade nicht kaufbar). */
export function nextCost(s: GameState, u: UpgradeDef): number {
  if (!isVisible(s, u)) return Infinity;
  const lvl = s.upgrades[u.id] || 0;
  if (lvl >= hardMax(s, u)) return Infinity;
  if (!hasMats(s, u.id)) return Infinity; // Runde 12: Gebäude brauchen Baumaterial
  return levelCost(u, lvl, costMult(s, u), capOf(s, u), memOf(s, u));
}

/**
 * Alle kaufbaren nächsten Stufen mit ihrem relativen Zuwachs (gain = neu/alt - 1) für eine Kennzahl,
 * sortiert nach Zuwachs pro Erz. Upgrades ohne messbaren Zuwachs bekommen gain 0.
 */
export function rankUpgrades(s: GameState, metric: Metric = totalScore, base?: Stats): Advice[] {
  const b = metric(base ?? computeStats(s));
  const out: Advice[] = [];
  // Runde 16: Krümel brauchen Betten. Steht „Mehr Krümel“ an der Grenze, zählt ein Bett so viel wie die Krümel, die es erlaubt.
  const capped = bedLimited(s), beds0 = capped ? bedCount(s) : 0, more = UPGRADE_BY_ID.more, more0 = s.upgrades.more || 0;
  for (const u of UPGRADES) {
    let cost = nextCost(s, u);
    if (!isFinite(cost)) continue;
    const lvl = s.upgrades[u.id] || 0;
    s.upgrades[u.id] = lvl + 1;
    let v = b;
    try {
      const extra = capped && BED_UPS.has(u.id) ? Math.min(4, bedCount(s) - beds0) : 0;
      for (let i = 0; i < extra; i++) {
        const c = levelCost(more, more0 + i, costMult(s, more), capOf(s, more), memOf(s, more));
        if (!isFinite(c)) break;
        cost += c; s.upgrades.more = more0 + i + 1;
      }
      v = metric(computeStats(s));
    } finally {
      if (lvl) s.upgrades[u.id] = lvl; else delete s.upgrades[u.id];
      if (more0) s.upgrades.more = more0; else delete s.upgrades.more;
    }
    // Runde 34: Steinbruch/Sägewerk bringen keine Werte, aber Baumaterial. Fehlt es gerade für ein Gebäude, lohnen sie sich.
    if (WERK_MAT[u.id]) v = b * (1 + werkGain(s, u.id, lvl));
    // Runde 5: ohne Krümel ist alles 0, dann zählt jedes Upgrade, das überhaupt etwas bringt (z. B. der erste Krümel)
    const gain = !isFinite(v) ? 0 : b > 0 ? Math.max(0, v / b - 1) : v > 0 ? 100 : 0;
    out.push({ u, cost, gain, ratio: gain / Math.max(1, cost) });
  }
  out.sort((a, b2) => b2.ratio - a.ratio || a.cost - b2.cost);
  return out;
}

/** Bestes Upgrade für eine Kennzahl (nur solche mit Zuwachs). affordable: nur, was man sich leisten kann. */
export function bestUpgrade(s: GameState, metric: Metric = totalScore, affordable = false): Advice | null {
  for (const a of rankUpgrades(s, metric)) {
    if (a.gain <= 0) continue;
    if (affordable && a.cost > s.ore) continue;
    return a;
  }
  return null;
}
