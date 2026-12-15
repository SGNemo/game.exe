// Expedition 3: Forscher-Ruf, Ränge und Aufträge.
// Ruf gibt es für alles, was die Expedition schafft (Ziele, Taschen, Fundstellen, Brücken, Aufträge).
// Er bleibt für immer (auch über den Kernbruch) und hebt den Forscher-Rang. Jeder Rang schaltet einen
// kleinen, gedeckelten Vorteil frei – keine Erz-Multiplikatoren, nur Material, Tempo und Chancen.
// Aufträge stehen auf der Expeditions-Karte: 2 (ab Rang 4: 3) gleichzeitig, erledigt = Ruf + Material.
import { GOALS, GOAL_BY_ID } from './expedition';

export interface ExpRank { ruf: number; quests: Quest[]; done: number }
export const newExpRank = (): ExpRank => ({ ruf: 0, quests: [], done: 0 });

export type QuestKind = 'goal' | 'anygoal' | 'secure' | 'finds' | 'found' | 'bridges';
export interface Quest {
  kind: QuestKind;
  /** Ziel-Art bei kind 'goal' */
  arg?: string;
  need: number;
  have: number;
  ruf: number;
  reward: QuestReward;
}
export interface QuestReward { holz?: number; zahnrad?: number; kristall?: number; packs?: number }

// ---------------- Ränge ----------------
export interface RankDef { name: string; ruf: number; perk: string }
export const RANKS: RankDef[] = [
  { name: 'Neuling', ruf: 0, perk: '' },
  { name: 'Pfadfinder', ruf: 40, perk: 'Hängebrücken 15 % schneller gebaut' },
  { name: 'Kundschafter', ruf: 150, perk: 'Jede Fundstelle gibt +1 Zahnrad' },
  { name: 'Kartograf', ruf: 350, perk: '+10 % Chance auf ein Expeditions-Ziel je Ebene' },
  { name: 'Höhlenforscher', ruf: 650, perk: 'Ein dritter Auftrag gleichzeitig' },
  { name: 'Tiefenläufer', ruf: 1100, perk: 'Material aus Expeditions-Zielen ×1,5' },
  { name: 'Kristallkundler', ruf: 1800, perk: 'Jeder Lauf startet mit 2 Leuchtkristallen und 3 Zahnrädern' },
  { name: 'Meister-Forscher', ruf: 2700, perk: 'Taschen 25 % schneller gesichert, Belohnung ×1,2' },
  { name: 'Legende der Tiefe', ruf: 4000, perk: 'Noch einmal +10 % Ziel-Chance und eine goldene Flagge auf der Karte' },
];
export const MAX_RANK = RANKS.length - 1;

export function rankOf(ruf: number): number {
  let r = 0;
  for (let i = 1; i < RANKS.length; i++) if (ruf >= RANKS[i].ruf) r = i;
  return r;
}

/** Alle Rang-Vorteile als Zahlen (alles gedeckelt). */
export function rankPerks(ruf: number) {
  const r = rankOf(ruf);
  return {
    rank: r,
    bridgeTime: r >= 1 ? 0.85 : 1,
    cacheCogs: r >= 2 ? 1 : 0,
    goalChance: (r >= 3 ? 0.1 : 0) + (r >= 8 ? 0.1 : 0),
    slots: r >= 4 ? 3 : 2,
    goalMats: r >= 5 ? 1.5 : 1,
    startMats: r >= 6 ? { kristall: 2, zahnrad: 3 } : null,
    secureTime: r >= 7 ? 0.75 : 1,
    pocketReward: r >= 7 ? 1.2 : 1,
    flag: r >= 8,
  };
}

// ---------------- Ruf je Ereignis ----------------
export const RUF = {
  goal: { pilz: 8, ruine: 10, kristall: 8, lager: 14, grotte: 16, bohrturm: 20 } as Record<string, number>,
  pocket: 3,
  find: 1,
  found: 2,   // geortete Fundstelle
  bridge: 2,
};
export const goalRuf = (kind: string) => RUF.goal[kind] ?? 10;

// ---------------- Aufträge ----------------
export interface QuestCtx {
  /** Rekordtiefe dieses Laufs in m */
  depth: number;
  wing: boolean;      // Seitenstollen gekauft
  scanner: boolean;   // Schatz-Scanner gekauft
  goals: boolean;     // Expeditions-Karte gekauft
}

const BASE: Record<QuestKind, number> = { goal: 1, anygoal: 2, secure: 2, finds: 4, found: 2, bridges: 3 };
const BASE_RUF: Record<QuestKind, number> = { goal: 10, anygoal: 12, secure: 8, finds: 6, found: 7, bridges: 6 };

/** Welche Aufträge gerade sinnvoll sind (nie etwas Unmögliches). */
export function questKinds(c: QuestCtx): { kind: QuestKind; arg?: string; w: number }[] {
  const out: { kind: QuestKind; arg?: string; w: number }[] = [];
  if (c.wing) { out.push({ kind: 'bridges', w: 1 }); out.push({ kind: 'finds', w: 1.2 }); }
  if (c.wing && c.scanner) out.push({ kind: 'found', w: 0.8 });
  if (c.depth >= 20) out.push({ kind: 'secure', w: 1 });
  if (c.wing && c.goals) {
    out.push({ kind: 'anygoal', w: 1 });
    for (const g of GOALS) if (c.depth >= g.minDepth) out.push({ kind: 'goal', arg: g.id, w: 0.5 * g.weight });
  }
  return out;
}

/** Neuen Auftrag würfeln. done = schon erledigte Aufträge (macht sie langsam größer). */
export function rollQuest(c: QuestCtx, done: number, taken: Quest[], r = Math.random): Quest | null {
  const key = (q: { kind: string; arg?: string }) => q.kind + ':' + (q.arg || '');
  const used = new Set(taken.map(key));
  const list = questKinds(c).filter(q => !used.has(key(q)));
  if (!list.length) return null;
  let pick = r() * list.reduce((a, q) => a + q.w, 0);
  let q = list[0];
  for (const x of list) { pick -= x.w; if (pick <= 0) { q = x; break; } }
  const grow = 1 + Math.min(2, done * 0.08);           // höchstens ×3
  const need = Math.max(1, Math.round(BASE[q.kind] * grow * (0.8 + r() * 0.5)));
  const goalBonus = q.kind === 'goal' && q.arg ? Math.round((GOAL_BY_ID[q.arg]?.minDepth || 0) / 20) : 0;
  const ruf = Math.round((BASE_RUF[q.kind] + goalBonus) * (need / BASE[q.kind]) ** 0.7);
  return { kind: q.kind, arg: q.arg, need, have: 0, ruf, reward: questReward(q.kind, need, done) };
}

function questReward(kind: QuestKind, need: number, done: number): QuestReward {
  const n = done + 1;
  const rew: QuestReward = {};
  if (kind === 'bridges' || kind === 'secure') rew.holz = 6 + 2 * need;
  if (kind === 'finds' || kind === 'found' || kind === 'bridges') rew.zahnrad = 1 + Math.ceil(need / 2);
  if (kind === 'goal' || kind === 'anygoal' || kind === 'found') rew.kristall = 1 + (need > 2 ? 1 : 0);
  if (kind === 'secure') rew.zahnrad = 2;
  if (n % 3 === 0) rew.packs = 1;   // jeder dritte Auftrag bringt ein Booster-Pack
  return rew;
}

/** Text für die Karte */
export function questText(q: Quest): string {
  switch (q.kind) {
    case 'goal': return `${GOAL_BY_ID[q.arg || '']?.name ?? 'Ziel'} plündern`;
    case 'anygoal': return `${q.need} Expeditions-Ziele plündern`;
    case 'secure': return `${q.need} Wasser- oder Gastaschen sichern`;
    case 'finds': return `${q.need} Fundstellen ausgraben`;
    case 'found': return `${q.need} geortete Fundstellen ausgraben`;
    case 'bridges': return `${q.need} Hängebrücken bauen`;
  }
}

export function rewardText(r: QuestReward): string {
  return [r.holz ? `${r.holz} Holz` : '', r.zahnrad ? `${r.zahnrad} Zahnräder` : '', r.kristall ? `${r.kristall} Leuchtkristall${r.kristall > 1 ? 'e' : ''}` : '', r.packs ? `${r.packs} Booster-Pack` : '']
    .filter(Boolean).join(' · ');
}

/** Ereignis an alle passenden Aufträge melden. Gibt die fertig gewordenen zurück (aus der Liste entfernt). */
export function progressQuests(e: ExpRank, kind: QuestKind, arg?: string): Quest[] {
  const finished: Quest[] = [];
  for (const q of e.quests) {
    const hit = q.kind === kind && (kind !== 'goal' || q.arg === arg);
    if (hit) q.have = Math.min(q.need, q.have + 1);
  }
  for (const q of [...e.quests]) if (q.have >= q.need) { finished.push(q); e.quests.splice(e.quests.indexOf(q), 1); }
  return finished;
}

/** Spielstand laden: kaputte Werte abfangen */
export function loadExpRank(d: unknown): ExpRank {
  const o = (d && typeof d === 'object' ? d : {}) as Partial<ExpRank>;
  const quests = Array.isArray(o.quests) ? o.quests.filter(q => q && typeof q.kind === 'string' && Number(q.need) > 0).map(q => ({
    kind: q.kind, arg: q.arg, need: Number(q.need), have: Number(q.have) || 0, ruf: Number(q.ruf) || 0, reward: { ...(q.reward || {}) },
  })) : [];
  return { ruf: Math.max(0, Number(o.ruf) || 0), quests, done: Math.max(0, Math.floor(Number(o.done) || 0)) };
}
