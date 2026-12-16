// Runde 8 "Jeder Lauf anders": Lauf-Herausforderungen.
// Nach dem ersten Kernbruch kann man für einen Lauf eine freiwillige Regel wählen (z. B. nur 5 Krümel,
// harte Blöcke). Wer mit der Regel bestimmte Tiefen erreicht, bekommt einmalig Kernsplitter und Gems,
// für viele geschaffte Stufen auch Titel. Aufgeben geht jederzeit, ohne Strafe.
//
// Balancing: Belohnungen gibt es je Herausforderung und Stufe nur EINMAL (s.chal.best), also gedeckelt:
// alle Stufen zusammen = CHAL_TOTAL_SHARDS Kernsplitter und CHAL_TOTAL_GEMS Gems.
// Die Regeln selbst machen das Spiel nur schwerer (Schaden/Erz kleiner, Gruppen gesperrt), nie leichter.
// In jeder Herausforderung gibt es keinen Rückenwind (sonst fallen die ersten Stufen in wenigen Minuten, Bot Runde 8).
// Kein Import von Spiel-Werten (nur Typen), damit unlocks.ts, upgrades.ts und stats.ts das hier nutzen können.
import type { GameState } from '../state';

export interface ChallengeDef {
  id: string;
  name: string;
  /** Regel in einem Satz (für Kern-Menü und HUD) */
  rule: string;
  /** Upgrade-Gruppen, die während der Herausforderung gesperrt sind */
  lockGroups?: string[];
  /** normale Krümel höchstens so viele; jede Spezial-Art höchstens specialCap */
  krumelCap?: number;
  specialCap?: number;
  /** Faktor auf den Schaden aller Krümel */
  dmgMult?: number;
  /** Faktor auf alles Erz */
  oreMult?: number;
  /** Automatiken, Vorarbeiter und Pack-Bote sind aus */
  noAuto?: boolean;
}

export const CHALLENGES: ChallengeDef[] = [
  { id: 'trupp', name: 'Kleiner Trupp', rule: 'Höchstens 3 normale Krümel und keine Spezial-Krümel.', krumelCap: 3, specialCap: 0 },
  { id: 'stein', name: 'Steinhart', rule: 'Alle Blöcke sind steinhart: Krümel machen nur ein Fünfzigstel Schaden.', dmgMult: 1 / 50 },
  { id: 'mager', name: 'Magere Adern', rule: 'Jeder Block bringt nur ein Zehntausendstel Erz.', oreMult: 0.0001 },
  { id: 'brett', name: 'Nacktes Brett', rule: 'Kein Nagelbrett-Ausbau und kein Glücksspiel-Laden. Das Brett bleibt, wie es ist.', lockGroups: ['Nagelbrett', 'Glücksspiel'] },
  { id: 'zelt', name: 'Zeltlager', rule: 'Kein Dorf: keine Häuser und keine Gebäude in diesem Lauf.', lockGroups: ['Dorf'] },
  { id: 'hand', name: 'Handarbeit', rule: 'Alle Automatiken und der Vorarbeiter machen Pause. Du kaufst alles selbst.', noAuto: true },
];
export const CHALLENGE_BY_ID: Record<string, ChallengeDef> = Object.fromEntries(CHALLENGES.map(c => [c.id, c]));

/** Stufen: so tief muss man mit der Regel in einem Lauf kommen. */
// Balancing Runde 8 (Bot): mit 60/100 m fielen die ersten Stufen nach einem Kernbruch in 3-10 Minuten
export const CHAL_TIERS = [80, 120, 150, 180, 210];
/** Einmalige Belohnung je Stufe (Kernsplitter, Gems). */
export const CHAL_SHARDS = [1, 2, 3, 4, 6];
export const CHAL_GEMS = [5, 10, 15, 20, 30];
export const CHAL_TOTAL_SHARDS = CHALLENGES.length * CHAL_SHARDS.reduce((a, b) => a + b, 0);
export const CHAL_TOTAL_GEMS = CHALLENGES.length * CHAL_GEMS.reduce((a, b) => a + b, 0);

/** Titel als Belohnung (nicht im Gem-Laden kaufbar): wie viele Stufen insgesamt nötig sind. */
export const CHAL_TITLES: { id: string; need: number; text: string }[] = [
  { id: 'mutprobe', need: 1, text: 'erste Stufe einer Lauf-Herausforderung' },
  { id: 'regelbrecher', need: 18, text: 'alle Lauf-Herausforderungen bis Stufe 3' },
];

export interface ChalState {
  /** aktive Herausforderung in diesem Lauf ('' = keine) */
  cur: string;
  /** in diesem Lauf mit der Regel geschaffte Stufe (0..5) */
  tier: number;
  /** für den nächsten Lauf gewählt (wird beim Kernbruch zu cur) */
  next: string;
  /** beste Stufe je Herausforderung (Belohnung gibt es nur beim ersten Mal) */
  best: Record<string, number>;
  /** so viele Läufe mit Herausforderung begonnen */
  runs: number;
}
export const newChal = (): ChalState => ({ cur: '', tier: 0, next: '', best: {}, runs: 0 });
export function readChal(d: unknown): ChalState {
  const c = (d && typeof d === 'object' ? d : {}) as Partial<ChalState>;
  const best: Record<string, number> = {};
  for (const [k, v] of Object.entries(c.best || {})) if (CHALLENGE_BY_ID[k] && Number(v) > 0) best[k] = Math.min(CHAL_TIERS.length, Math.floor(Number(v)));
  const ok = (id: unknown) => (typeof id === 'string' && CHALLENGE_BY_ID[id] ? id : '');
  return { cur: ok(c.cur), tier: Math.max(0, Math.floor(Number(c.tier) || 0)), next: ok(c.next), best, runs: Number(c.runs) || 0 };
}

/** Die gerade geltende Regel (oder null). */
export function activeChallenge(s: GameState): ChallengeDef | null {
  const id = s.chal?.cur;
  return id ? CHALLENGE_BY_ID[id] ?? null : null;
}
/** Ist diese Upgrade-Gruppe durch die Herausforderung gesperrt? */
export function chalLocksGroup(s: GameState, group: string): boolean {
  return !!activeChallenge(s)?.lockGroups?.includes(group);
}
/** Sind Automatiken gerade aus? */
export function chalNoAuto(s: GameState): boolean {
  return !!activeChallenge(s)?.noAuto;
}
/** Summe aller geschafften Stufen. */
export function chalStars(s: GameState): number {
  return Object.values(s.chal?.best || {}).reduce((a, b) => a + b, 0);
}

/** Ein Lauf ist noch "frisch" (Herausforderung darf noch gewählt werden), solange man kaum gegraben hat. */
export const FRESH_DEPTH = 3;
export function runFresh(s: GameState): boolean {
  return (s.run?.maxDepth || 0) < FRESH_DEPTH;
}

/** Wählt eine Herausforderung: im frischen Lauf sofort, sonst für den nächsten Lauf. '' = keine. */
export function pickChallenge(s: GameState, id: string): 'now' | 'next' {
  const ok = id === '' || !!CHALLENGE_BY_ID[id];
  if (!ok) return 'next';
  if (runFresh(s) && !s.chal.cur) {
    s.chal.cur = id;
    s.chal.tier = 0;
    s.chal.next = '';
    if (id) s.chal.runs++;
    return 'now';
  }
  s.chal.next = id;
  return 'next';
}
/** Aufgeben: Regel aus, Belohnungen dieses Laufs bleiben. */
export function giveUpChallenge(s: GameState) {
  s.chal.cur = '';
  s.chal.tier = 0;
}
/** Beim Laufstart (startRun): die gewählte Herausforderung wird aktiv. */
export function startChallengeRun(s: GameState) {
  if (!s.chal) s.chal = newChal();
  s.chal.cur = s.chal.next;
  s.chal.next = '';
  s.chal.tier = 0;
  if (s.chal.cur) s.chal.runs++;
}

export interface ChalReward { tier: number; depth: number; shards: number; gems: number; first: boolean; titles: string[] }
/**
 * Prüft, ob eine neue Stufe erreicht ist. Gibt die Belohnungen zurück (Kernsplitter und Gems sind schon gutgeschrieben;
 * Titel sind schon im Besitz). Erst-Belohnung nur, wenn die Stufe noch nie geschafft wurde.
 */
export function checkChallenge(s: GameState): ChalReward[] {
  const c = activeChallenge(s);
  if (!c) return [];
  const out: ChalReward[] = [];
  const d = s.run?.maxDepth || 0;
  while (s.chal.tier < CHAL_TIERS.length && d >= CHAL_TIERS[s.chal.tier]) {
    const i = s.chal.tier;
    s.chal.tier++;
    const first = (s.chal.best[c.id] || 0) <= i;
    const r: ChalReward = { tier: i + 1, depth: CHAL_TIERS[i], shards: 0, gems: 0, first, titles: [] };
    if (first) {
      s.chal.best[c.id] = i + 1;
      r.shards = CHAL_SHARDS[i];
      r.gems = CHAL_GEMS[i];
      s.kern.shards += r.shards;
      s.kern.total += r.shards;
      s.gems = (s.gems || 0) + r.gems;
      s.gemsTotal = (s.gemsTotal || 0) + r.gems;
      const stars = chalStars(s);
      for (const t of CHAL_TITLES) {
        const key = 'title:' + t.id;
        if (stars >= t.need && !s.look.owned.includes(key)) { s.look.owned.push(key); r.titles.push(t.id); }
      }
    }
    out.push(r);
  }
  return out;
}

/** Nächste Stufe der aktiven Herausforderung (für die HUD-Zeile), oder null. */
export function nextChalTier(s: GameState): { tier: number; depth: number; first: boolean } | null {
  const c = activeChallenge(s);
  if (!c || s.chal.tier >= CHAL_TIERS.length) return null;
  return { tier: s.chal.tier + 1, depth: CHAL_TIERS[s.chal.tier], first: (s.chal.best[c.id] || 0) <= s.chal.tier };
}
