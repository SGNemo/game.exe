// Monster im Untergrund und der Friedhof im Dorf: Arten, Upgrades und Zahlen.
// Monster wachen beim Graben auf, laufen durch offene Gänge und erschrecken Krümel.
// Die meisten Krümel rennen weg und arbeiten woanders weiter; manchmal erwischt es einen,
// dann liegt er eine Weile auf dem Friedhof und kommt wieder. Jäger-Krümel jagen die Monster,
// besiegte Monster lassen Glibber fallen (Material, z. B. für Trampoline).
import { DECKEN, SLIM } from './schlank';
import { fmt, pct } from '../format';
import type { GameState } from '../state';
import type { UpgradeDef } from './upgrades';
import { BUILD_REQ } from './village';

export interface MonsterType {
  id: string;
  name: string;
  /** Tiefe in m, ab der es vorkommt, und bis zu der */
  from: number; to: number;
  hp: number;       // × Grund-Lebenspunkte
  speed: number;    // Blöcke pro Sekunde
  glibber: number;  // Glibber beim Besiegen
  fly?: boolean;
  /** Leuchten um den Körper (RGB), z. B. für glühende Tiefen-Monster */
  glow?: string;
  /** Runde 12: Monster der Kern-Schichten ab 200 m (Wächter statt gewöhnlicher Bosse) */
  deep?: boolean;
  /** Platzhalter-Farben: Körper, Schatten, Augen/Akzent */
  col: [string, string, string];
}

export const MONSTERS: MonsterType[] = [
  { id: 'schleim', name: 'Glibber-Schleimi', from: 8, to: 40, hp: 1, speed: 1.1, glibber: 1, col: ['#7ae07a', '#3f8f4a', '#eaffd0'] },
  { id: 'wurm', name: 'Lehmwurm', from: 10, to: 55, hp: 1.4, speed: 0.9, glibber: 1, col: ['#d79a6a', '#8a5a3a', '#ffe0c0'] },
  { id: 'fledermaus', name: 'Tropf-Fledermaus', from: 18, to: 85, hp: 0.9, speed: 1.9, glibber: 2, fly: true, col: ['#8a7ac8', '#4a3a7a', '#ffd0f0'] },
  { id: 'krabbe', name: 'Kristallkrabbe', from: 40, to: 135, hp: 1.8, speed: 1.2, glibber: 3, col: ['#7ae8ff', '#3a8ab0', '#ffffff'] },
  { id: 'kaefer', name: 'Obsidian-Käfer', from: 80, to: 280, hp: 2.4, speed: 1.0, glibber: 4, col: ['#5a4a7a', '#241a3a', '#c89aff'] },
  { id: 'schnecke', name: 'Lava-Schnecke', from: 130, to: 330, hp: 3, speed: 0.7, glibber: 6, glow: '255,130,60', col: ['#ff8a4a', '#9a3a1a', '#ffe36a'] },
  // Runde 12: eine eigene Art je Kern-Schicht (Glutmantel, Sternenader, Leere, Urfeuer, Weltenherz, Jenseits)
  { id: 'glutkobold', name: 'Glutkobold', from: 200, to: 310, hp: 3.4, speed: 1.3, glibber: 8, deep: true, glow: '255,120,50', col: ['#ff7a3c', '#8a2a1a', '#ffe36a'] },
  { id: 'sternwicht', name: 'Sternwicht', from: 250, to: 370, hp: 2.6, speed: 2, glibber: 9, fly: true, deep: true, glow: '255,226,122', col: ['#ffd25a', '#6a5ab0', '#ffffff'] },
  { id: 'leerling', name: 'Leerling', from: 300, to: 430, hp: 3.8, speed: 1.1, glibber: 10, deep: true, glow: '185,140,255', col: ['#5a3a9a', '#1a0e3a', '#e0c8ff'] },
  { id: 'salamander', name: 'Urfeuer-Salamander', from: 350, to: 1e9, hp: 4.4, speed: 1.2, glibber: 12, deep: true, glow: '255,95,109', col: ['#ff5f6d', '#8a1a2a', '#ffd27a'] },
  { id: 'pochling', name: 'Pochling', from: 400, to: 1e9, hp: 4.8, speed: 0.9, glibber: 14, deep: true, glow: '255,154,216', col: ['#ff9ad8', '#9a3a6a', '#ffe0f0'] },
  { id: 'irrlicht', name: 'Irrlicht', from: 500, to: 1e9, hp: 4, speed: 1.8, glibber: 16, fly: true, deep: true, glow: '138,232,255', col: ['#8ae8ff', '#3a6a9a', '#ffffff'] },
];
export const MONSTER_BY_ID: Record<string, MonsterType> = Object.fromEntries(MONSTERS.map(m => [m.id, m]));

/** Ab dieser Tiefe (m) wachen Monster auf; davor bleibt das Early Game ungestört. */
export const MONSTER_DEPTH = SLIM ? DECKEN[2] : 14; // Runde 17 „Takt“: vorher 8 m (kam mit Packs, Feld, Brett und Schätzen in den ersten 7 Minuten)

/** Arten, die in dieser Tiefe vorkommen. */
export function monstersAt(depth: number): MonsterType[] {
  return MONSTERS.filter(m => depth >= m.from && depth < m.to);
}
/** Wie viele Monster gleichzeitig wach sein dürfen. */
export function maxMonsters(depth: number): number {
  return depth < MONSTER_DEPTH ? 0 : Math.min(8, 2 + Math.floor((depth - MONSTER_DEPTH) / 25));
}
/** Chance pro abgebautem Block, dass ein Monster aufwacht (gedeckelt durch maxMonsters und eine Pause). */
export function spawnChance(depth: number): number {
  return depth < MONSTER_DEPTH ? 0 : Math.min(0.012, 0.003 + depth * 0.00006);
}

// ---------------- Upgrades ----------------
export const graveTime = (l: number) => 45 * Math.pow(0.85, l);
export const angelChance = (l: number) => Math.min(0.6, 0.07 * l);
export const braveChance = (l: number) => Math.min(0.5, 0.08 * l);
export const swordMult = (l: number) => 1 + 0.5 * l;
export const bountySec = (l: number) => 20 + 10 * l;

export const MONSTER_UPGRADES: UpgradeDef[] = [
  { id: 'jaegerheuer', name: 'Jäger-Krümel', group: 'Monster', baseCost: 400, growth: 2.2, max: 12, unlockOre: 0, depthStep: 6,
    effect: l => `${l} Jäger mit Holzschwert jagen Monster (sonst graben sie mit)` },
  { id: 'schwert', name: 'Holzschwerter', group: 'Monster', baseCost: 700, growth: 2.5, max: 10, unlockOre: 0,
    effect: l => `Jäger treffen Monster ${'×' + fmt(swordMult(l))} so hart` },
  { id: 'mut', name: 'Mutige Herzen', group: 'Monster', baseCost: 500, growth: 2.4, max: 6, unlockOre: 0,
    effect: l => `${pct(braveChance(l))} der Krümel schubsen das Monster zurück, statt zu fliehen` },
  { id: 'kopfgeld', name: 'Kopfgeld', group: 'Monster', baseCost: 900, growth: 2.6, max: 10, unlockOre: 0,
    effect: l => `besiegtes Monster: Erz für ${bountySec(l)} s` },
  { id: 'glibberbeutel', name: 'Glibber-Beutel', group: 'Monster', baseCost: 1200, growth: 3, max: 5, unlockOre: 0,
    effect: l => `+${l} Glibber je besiegtem Monster` },
  // Friedhof (Reiter Dorf)
  { id: 'friedhof', name: 'Friedhof pflegen', group: 'Friedhof', baseCost: 300, growth: 2.3, max: 10, unlockOre: 0,
    effect: l => `Krümel liegen ${fmt(graveTime(l))} s im Grab (statt 45 s)` },
  { id: 'schutzengel', name: 'Schutzengel', group: 'Friedhof', baseCost: 600, growth: 2.5, max: 8, unlockOre: 0,
    effect: l => `${pct(angelChance(l))} Chance, dass ein Engel den Krümel rettet und er nur wegrennt` },
  { id: 'wiederkehr', name: 'Frisch auferstanden', group: 'Friedhof', baseCost: 900, growth: 2.6, max: 6, unlockOre: 0,
    effect: l => `wer aus dem Grab steigt, hat ${8 + 4 * l} s Eifer-Fieber` },
  { id: 'grabblumen', name: 'Grabblumen', group: 'Friedhof', baseCost: 1500, growth: 2.8, max: 8, unlockOre: 0,
    effect: l => `jede Rückkehr aus dem Grab bringt Erz für ${5 * l} s` },
];

const seen = (s: GameState) => (s.monster?.seen || 0) > 0;
const died = (s: GameState) => (s.monster?.deaths || 0) > 0;
const kills = (s: GameState) => s.monster?.kills || 0;
// Baupläne: Monster-Upgrades erst, wenn man eins gesehen hat; Friedhof erst nach dem ersten Todesfall
Object.assign(BUILD_REQ, {
  jaegerheuer: { text: 'ein Monster gesehen', ok: seen },
  schwert: { text: 'ein Monster besiegt', ok: (s: GameState) => kills(s) >= 1 },
  mut: { text: 'ein Monster gesehen', ok: seen },
  kopfgeld: { text: '3 Monster besiegt', ok: (s: GameState) => kills(s) >= 3 },
  glibberbeutel: { text: '10 Monster besiegt', ok: (s: GameState) => kills(s) >= 10 },
  friedhof: { text: 'erster Krümel auf dem Friedhof', ok: died },
  schutzengel: { text: 'erster Krümel auf dem Friedhof', ok: died },
  wiederkehr: { text: '3 Krümel auf dem Friedhof', ok: (s: GameState) => (s.monster?.deaths || 0) >= 3 },
  grabblumen: { text: '10 Krümel auf dem Friedhof', ok: (s: GameState) => (s.monster?.deaths || 0) >= 10 },
});

export interface MonsterStats {
  jaeger: number;       // Jäger-Krümel (aus Upgrade + Karte)
  swordMult: number;
  brave: number;        // Chance zurückzuschubsen
  bountySec: number;    // 0 = kein Kopfgeld
  glibberBonus: number;
  graveTime: number;    // s im Grab
  angel: number;        // Chance, gerettet zu werden
  reviveFrenzy: number; // s Eifer nach der Rückkehr (0 = aus)
  flowerSec: number;    // Erz-Sekunden je Rückkehr
  trapMax: number;      // Runde 6: so viele Fallen gleichzeitig (0 = keine)
  trapDmg: number;      // Anteil Leben, den eine Falle nimmt
  trapStun: number;     // s festkleben
  lootMult: number;     // Beute-Faktor für Bosse und Nester
}

export function monsterStats(L: (id: string) => number, C: (id: string) => number): MonsterStats {
  return {
    jaeger: L('jaegerheuer') + C('jaeger'),
    swordMult: swordMult(L('schwert')) * (1 + 0.2 * C('jaeger')),
    brave: braveChance(L('mut')),
    bountySec: L('kopfgeld') ? bountySec(L('kopfgeld')) : 0,
    glibberBonus: L('glibberbeutel'),
    graveTime: graveTime(L('friedhof')),
    angel: angelChance(L('schutzengel')),
    reviveFrenzy: L('wiederkehr') ? 8 + 4 * L('wiederkehr') : 0,
    flowerSec: 5 * L('grabblumen'),
    ...monsterExtra(L),
  };
}

/** Todes-Chance bei einem Monster-Treffer (Jäger und mutige Krümel seltener). Höchstens 20 % des Schwarms liegen gleichzeitig im Grab. */
export function deathChance(angel: number, jaeger: boolean, deadShare: number): number {
  if (deadShare >= 0.2) return 0;
  return (jaeger ? 0.08 : 0.3) * (1 - angel);
}

// ---------------- Runde 6: Bosse, Nester, Fallen ----------------
/** Boss-Name je Monster-Art (der Boss ist eine riesige Krone tragende Ausgabe der Zonen-Art). */
export const BOSS_NAME: Record<string, string> = {
  schleim: 'Schleimkönig', wurm: 'Urwurm', fledermaus: 'Fledermaus-Gräfin',
  krabbe: 'Kristall-Kaiserkrabbe', kaefer: 'Obsidian-Koloss', schnecke: 'Lava-Mutter',
  // Runde 12: Wächter der Kern-Schichten
  glutkobold: 'Glutfürst', sternwicht: 'Sternenhüterin', leerling: 'Der Stille',
  salamander: 'Flammenahn', pochling: 'Herzwächter', irrlicht: 'Laternenkönigin',
};

// ---------------- Runde 12: Wächter der Kern-Schichten ----------------
/**
 * In den Kern-Schichten (ab 200 m) sind Bosse Wächter: größer, mit eigenem Auftritt (Grollen, Lichtsäule,
 * Titel), Brüllen in Abständen und Beute mit einem goldenen Käfig, in dem das Tier ihrer Schicht sitzt.
 * Jeder Wächter kommt einmal je Lauf sicher, wenn man seine Schicht betritt; danach wie ein normaler Boss.
 */
export interface WardenDef {
  /** Monster-Art, deren Boss er ist */
  type: string;
  /** Titel unter dem Namen */
  title: string;
  /** Farbe von Lichtsäule, Aura und Namen */
  color: string;
  /** Tier der Schicht (goldener Käfig in der Beute) */
  animal: string;
  /** Was das Brüllen macht: Krümel wegschubsen, kleine Monster rufen oder Funken regnen lassen */
  roar: 'push' | 'call' | 'sparks';
}
export const WARDENS: WardenDef[] = [
  { type: 'glutkobold', title: 'Hüter des Glutmantels', color: '#ff7a3c', animal: 'glutferkel', roar: 'sparks' },
  { type: 'sternwicht', title: 'Hüterin der Sternenader', color: '#ffd25a', animal: 'sternkatze', roar: 'call' },
  { type: 'leerling', title: 'Hüter der Leere', color: '#b98cff', animal: 'leerqualle', roar: 'push' },
  { type: 'salamander', title: 'Hüter des Urfeuers', color: '#ff5f6d', animal: 'phoenix', roar: 'sparks' },
  { type: 'pochling', title: 'Hüter des Weltenherzens', color: '#ff9ad8', animal: 'weltenhirsch', roar: 'push' },
  { type: 'irrlicht', title: 'Herrin des Jenseits', color: '#8ae8ff', animal: 'himmelswal', roar: 'call' },
];
export const WARDEN_BY_TYPE: Record<string, WardenDef> = Object.fromEntries(WARDENS.map(w => [w.type, w]));
/** Wächter: so viel mal mehr Leben als ein normaler Boss, so lange wach (s), so viel mehr Erz-Sekunden als Beute. */
export const WARDEN_HP = 1.5;
export const WARDEN_LIFE = 330;
export const WARDEN_ORE = 1.5;
/** Brüllen alle so viele Sekunden; Auftritt (Grollen vor dem Auftauchen) so lange. */
export const WARDEN_ROAR: [number, number] = [11, 16];
export const WARDEN_INTRO = 2.6;
/** Nach so vielen abgebauten Blöcken in einer neuen Schicht kommt ihr Wächter sicher (einmal je Lauf). */
export const WARDEN_BLOCKS = 40;
/** Wächter der Schicht in dieser Tiefe (Art mit dem höchsten from ≤ Tiefe). */
export function wardenAt(depth: number): WardenDef | null {
  let out: WardenDef | null = null;
  for (const w of WARDENS) if (depth >= (MONSTER_BY_ID[w.type]?.from ?? 1e9)) out = w;
  return out;
}
/** Wächter, der in diesem Lauf noch seinen sicheren Auftritt hat (null = keiner fällig). */
export function wardenDue(s: Pick<GameState, 'monster' | 'kern'>, depth: number): WardenDef | null {
  const w = wardenAt(depth);
  if (!w) return null;
  const run = s.monster.wardenRun;
  const done = run && run.k === s.kern.count ? run.ids : [];
  return done.includes(w.type) ? null : w;
}
/** Merkt: Wächter hatte in diesem Lauf seinen Auftritt (setzt sich mit jedem Kernbruch zurück). */
export function markWarden(s: Pick<GameState, 'monster' | 'kern'>, type: string) {
  const run = s.monster.wardenRun;
  if (!run || run.k !== s.kern.count) s.monster.wardenRun = { k: s.kern.count, ids: [type] };
  else if (!run.ids.includes(type)) run.ids.push(type);
}
/** Wie viele verschiedene Wächter schon besiegt wurden (für Erfolge). */
export const wardensBeaten = (s: Pick<GameState, 'monster'>) => Object.keys(s.monster.wardens || {}).filter(k => WARDEN_BY_TYPE[k]).length;
/** Ab dieser Tiefe (m) kann ein Boss auftauchen. */
export const BOSS_DEPTH = SLIM ? DECKEN[2] : 14;
/** Chance, dass ein aufwachendes Monster ein Boss ist (höchstens einer je Ebene). */
export const BOSS_CHANCE = 0.035;
/** Boss: so viel mal mehr Lebenspunkte und so lange wach (s). Bosse erschrecken nur, sie schicken niemanden ins Grab. */
export const BOSS_HP = 10;
export const BOSS_LIFE = 240;
/** Beute: Erz für so viele Sekunden, dazu ein Pack, ein Tresor-Schlüssel und viel Glibber. */
export const BOSS_ORE_SEC = 120;
export const bossGlibber = (t: MonsterType) => 5 + t.glibber * 6;

/** Monster-Nester in Höhlen: ab dieser Tiefe, Erwartungswert je Feld, Eier je Nest. */
export const NEST_DEPTH = SLIM ? DECKEN[2] + 6 : 20;
export function nestsPerField(depth: number): number {
  return depth < NEST_DEPTH ? 0 : Math.min(2, 0.45 + (depth - NEST_DEPTH) / 120);
}
export const NEST_EGGS: [number, number] = [4, 6];
/** Sekunden zwischen zwei Monstern aus einem wachen Nest. */
export const NEST_EVERY: [number, number] = [32, 50];
/** Nest-Lebenspunkte im Verhältnis zu einem Grund-Monster. */
export const NEST_HP = 6;
/** Beute für ein zerstörtes Nest: Glibber, Erz-Sekunden; ein leer geschlüpftes Nest gibt die Hälfte. */
export const NEST_GLIBBER = 8;
export const NEST_ORE_SEC = 40;

/** Fallen aus Holz und Glibber: Kosten, Ladungen, Wirkung. */
export const TRAP_COST = { holz: 2, glibber: 1 };
export const TRAP_USES = 3;
export const trapMax = (l: number) => (l > 0 ? 1 + l : 0);
export const trapDmg = (l: number) => 0.3 + 0.06 * l;
export const trapStun = (l: number) => 3 + 0.6 * l;

MONSTER_UPGRADES.push(
  { id: 'fallenbau', name: 'Fallenbau', group: 'Monster', baseCost: 2500, growth: 2.6, max: 8, unlockOre: 0, depthStep: 0,
    effect: l => `Krümel stellen bis zu ${trapMax(Math.max(1, l))} Klebefallen auf (je ${TRAP_COST.holz} Holz + ${TRAP_COST.glibber} Glibber)` },
  { id: 'klebglibber', name: 'Extra-Klebglibber', group: 'Monster', baseCost: 4000, growth: 2.8, max: 6, unlockOre: 0, depthStep: 0,
    effect: l => `Fallen halten ${fmt(trapStun(l))} s fest und nehmen ${pct(trapDmg(l))} Leben` },
  { id: 'trophaee', name: 'Boss-Trophäen', group: 'Monster', baseCost: 8000, growth: 3, max: 6, unlockOre: 0, depthStep: 0,
    effect: l => `besiegte Bosse und Nester geben ×${fmt(1 + 0.5 * l)} Beute` },
);
Object.assign(BUILD_REQ, {
  fallenbau: { text: '5 Monster besiegt', ok: (s: GameState) => kills(s) >= 5 },
  klebglibber: { text: 'erste Falle hat zugeschnappt', ok: (s: GameState) => (s.monster?.trapped || 0) >= 1 },
  trophaee: { text: 'ersten Boss oder ein Nest besiegt', ok: (s: GameState) => (s.monster?.bosses || 0) + (s.monster?.nests || 0) >= 1 },
});

interface MonsterExtra { trapMax: number; trapDmg: number; trapStun: number; lootMult: number }
export function monsterExtra(L: (id: string) => number): MonsterExtra {
  return { trapMax: trapMax(L('fallenbau')), trapDmg: trapDmg(L('klebglibber')), trapStun: trapStun(L('klebglibber')), lootMult: 1 + 0.5 * L('trophaee') };
}
