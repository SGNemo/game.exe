// Runde 50: jede Welt nach dem Weltenbruch hat ihren eigenen Boss, der zu ihrer Regel passt (data/weltregel.ts).
// Ablauf je Boss: er wirkt seine Welt-Kraft (mit Vorwarnung), danach ist er ein paar Sekunden schwach (goldener
// Schein). In der Schwäche treffen Krümel und Klicks viel stärker, und Krümel in der Nähe werfen von selbst Steinchen.
// Die Wirkungen helfen beim Graben (Klang bricht Steine, Gold, weicher Stein, Ranken, Glut): nah am Boss lohnt sich.
// Er tut keinem was, kommt einmal je Lauf und geht er ungeschlagen, kommt er mit seinem Rest-Leben wieder.
// Rein und testbar; Ablauf in world/weltboss.ts. Ohne Weltenbruch gibt es ihn nicht (Bot unverändert).
import type { GameState } from '../state';
import type { MonsterType } from './monsters';
import { weltArt, type WeltState } from './weltfx';
import { URSTAUB } from './weltziele';

export type WeltBossAct = 'glocke' | 'gold' | 'strahl' | 'ranken' | 'atem';
export interface WeltBossDef {
  /** Welt-Art (data/weltfx.ts WELT_ARTEN) */
  welt: string;
  name: string;
  title: string;
  act: WeltBossAct;
  /** Name der Wirkung und was sie tut, Wort für die Schwäche */
  actName: string;
  actText: string;
  weakText: string;
  color: string;
  glow: string;
  /** Monster-Art für den gemeinsamen Ablauf (Leben, Laufen, Jäger, Fallen, Zeichnen) */
  type: MonsterType;
}

const T = (id: string, name: string, hp: number, speed: number, col: [string, string, string]): MonsterType =>
  ({ id: 'wb_' + id, name, from: 0, to: 0, hp, speed, glibber: 20, col });

export const WELT_BOSSE: WeltBossDef[] = [
  {
    welt: 'amethyst', name: 'Klangkönigin Amethra', title: 'Herrin der singenden Kristalle', act: 'glocke',
    actName: 'Glockenschlag', actText: 'Sie schlägt ihre Kristallglocke: der Klang bricht Steine ringsum und lässt Klangkristalle mitsingen.',
    weakText: 'Nach dem Schlag springt ihre Krone auf.', color: '#c8a8ff', glow: '190,150,255',
    type: T('amethyst', 'Klangkönigin Amethra', 1, 0.6, ['#a78bff', '#4a2f8a', '#f0e4ff']),
  },
  {
    welt: 'gold', name: 'Gulp der Goldgierige', title: 'Hüter des Goldbergs', act: 'gold',
    actName: 'Goldspucke', actText: 'Er spuckt Goldmünzen auf die Steine ringsum: dort wird Stein zu Gold.',
    weakText: 'Danach setzt er sich hin und zählt seine Münzen.', color: '#ffd25a', glow: '255,205,90',
    type: T('gold', 'Gulp der Goldgierige', 1.1, 0.5, ['#ffd25a', '#8a5a1c', '#fff4c0']),
  },
  {
    welt: 'tuerkis', name: 'Gezeitenkrake Nixa', title: 'Herrin von Ebbe und Flut', act: 'strahl',
    actName: 'Wasserstrahl', actText: 'Sie spritzt einen Wasserstrahl durch den Gang: nasser Stein wird weich.',
    weakText: 'Danach liegt sie kurz auf dem Trockenen und schnappt nach Luft.', color: '#5fe0c8', glow: '95,224,200',
    type: T('tuerkis', 'Gezeitenkrake Nixa', 0.95, 0.75, ['#5fe0c8', '#1f6a78', '#e8fff8']),
  },
  {
    welt: 'rosen', name: 'Dornmutter Rosalind', title: 'Gärtnerin der Tiefe', act: 'ranken',
    actName: 'Rankenwurf', actText: 'Sie lässt Rosenranken über die Blöcke ringsum wachsen: die graben mit und geben doppelt Erz.',
    weakText: 'Danach öffnet sich ihre große Blüte.', color: '#ff8adf', glow: '255,140,220',
    type: T('rosen', 'Dornmutter Rosalind', 1.05, 0.45, ['#ff8adf', '#6a2a5a', '#ffe4f6']),
  },
  {
    welt: 'glut', name: 'Aschedrache Glimmbart', title: 'Fürst des Schwelbrands', act: 'atem',
    actName: 'Feueratem', actText: 'Er atmet eine Glutlinie durch den Gang: die Blöcke darin brennen und brechen von selbst.',
    weakText: 'Danach kühlen seine Schuppen grau ab.', color: '#ff9a5a', glow: '255,140,70',
    type: T('glut', 'Aschedrache Glimmbart', 1.15, 0.55, ['#ff7a3c', '#6a1e16', '#ffe08a']),
  },
];
export const WELT_BOSS_BY_WELT: Record<string, WeltBossDef> = Object.fromEntries(WELT_BOSSE.map(b => [b.welt, b]));
export const WELT_BOSS_BY_TYPE: Record<string, WeltBossDef> = Object.fromEntries(WELT_BOSSE.map(b => [b.type.id, b]));
export const weltBossOf = (s: { welt?: WeltState }): WeltBossDef | null => WELT_BOSS_BY_WELT[weltArt(s)?.id ?? ''] || null;

/** Ab dieser Tiefe wartet er, nach so vielen abgebauten Blöcken dort kommt er (und kommt wieder, wenn er ging). */
export const WB_DEPTH = 40;
export const WB_BLOCKS = 45;
export const WB_BACK = 30;
/** Leben (× Grund-Leben eines Monsters wie beim Boss), Zeit im Feld, Vorzeichen in s */
export const WB_HP = 14;
export const WB_LIFE = 200;
export const WB_OMEN = 3.4;
/** Takt: Wirkung alle WB_EVERY s (Spanne), davor WB_WARN s Vorwarnung, danach WB_WEAK s Schwäche */
export const WB_EVERY: [number, number] = [8, 11];
export const WB_WARN = 1.5;
export const WB_WEAK = 5;
/** Schaden in der Schwäche und sonst; Klick (Anteil vom Leben) in der Schwäche und sonst */
export const WB_WEAK_MULT = 2.5;
export const WB_GUARD = 0.6;
export const WB_CLICK_WEAK = 0.08;
export const WB_CLICK = 0.025;
/** In der Schwäche werfen bis zu WB_RALLY_MAX Krümel im Umkreis WB_RALLY_R (Blöcke) alle WB_RALLY_EVERY s */
export const WB_RALLY_R = 6;
export const WB_RALLY_MAX = 8;
export const WB_RALLY_EVERY = 0.9;
export const WB_RALLY_DMG = 0.5;
/** Reichweite und Stärke der Wirkungen (Schaden als st.dmg × N) */
export const WB_RING_R = 4;
export const WB_RING_DMG = 10;
export const WB_GOLD_N = 5;
export const WB_GOLD_R = 6;
export const WB_JET_LEN = 7;
export const WB_JET_SOFT = 0.35;
export const WB_VINE_N = 6;
export const WB_FIRE_LEN = 6;
export const WB_FIRE_POWER = 5;

/** Belohnung: Urstaub (URSTAUB = 1 Urkristall), erster Sieg in einer Welt viel mehr; Erz als Sekunden-Einkommen; Packs */
export const WB_STAUB_FIRST = 3 * URSTAUB;
export const WB_STAUB = URSTAUB;
export const WB_ORE_SEC = 240;
export const WB_PACKS = 2;
/** Trophäe je Welt-Art: jeder Sieg macht die Regel dieser Welt stärker, höchstens WB_TROPHY_MAX zählen */
export const WB_TROPHY = 0.05;
export const WB_TROPHY_MAX = 4;
export const trophyPow = (wins: number) => 1 + WB_TROPHY * Math.min(WB_TROPHY_MAX, Math.max(0, wins || 0));

/** Stand des Welt-Bosses im Lauf (s.welt.wb). Neuer Kernbruch oder neue Welt = neuer Lauf. */
export type WbRun = NonNullable<WeltState['wb']>;
export function wbRun(s: Pick<GameState, 'welt' | 'kern'>): WbRun {
  const w = s.welt;
  if (!w.wb || w.wb.k !== s.kern.count || w.wb.n !== w.n) w.wb = { k: s.kern.count, n: w.n, beaten: false, hp: 1 };
  return w.wb;
}
/** Ist der Welt-Boss in diesem Lauf noch fällig? (Tiefe in m) */
export function weltBossDue(s: Pick<GameState, 'welt' | 'kern'>, depth: number): WeltBossDef | null {
  if (!(s.welt?.n > 0) || depth < WB_DEPTH) return null;
  const def = weltBossOf(s);
  if (!def) return null;
  const r = wbRun(s);
  return r.beaten || r.hp <= 0 ? null : def;
}
/** Siege je Welt-Art (für immer) */
export const weltBossWins = (s: { welt?: WeltState }, welt: string) => s.welt?.wbWins?.[welt] || 0;

export interface WbLoot { staub: number; kristall: number; first: boolean; wins: number }
/** Sieg: Lauf abhaken, Sieg zählen, Urstaub gutschreiben (volle Portionen = Urkristalle). */
export function winWeltBoss(s: GameState, def: WeltBossDef): WbLoot {
  const w = s.welt;
  const r = wbRun(s);
  r.beaten = true; r.hp = 0;
  const wins = w.wbWins || (w.wbWins = {});
  const first = !(w.wbFirst || (w.wbFirst = [])).includes(w.n);
  if (first) w.wbFirst.push(w.n);
  wins[def.welt] = (wins[def.welt] || 0) + 1;
  const staub = first ? WB_STAUB_FIRST : WB_STAUB;
  w.staub += staub;
  const kristall = Math.floor(w.staub / URSTAUB);
  w.staub -= kristall * URSTAUB;
  w.kristall += kristall; w.total += kristall;
  return { staub, kristall, first, wins: wins[def.welt] };
}

/** Schaden-Faktor je Zustand (Schwäche oder nicht) */
export const wbDmgMult = (weak: boolean) => (weak ? WB_WEAK_MULT : WB_GUARD);
