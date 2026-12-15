// Monster im Untergrund und der Friedhof im Dorf: Arten, Upgrades und Zahlen.
// Monster wachen beim Graben auf, laufen durch offene Gänge und erschrecken Krümel.
// Die meisten Krümel rennen weg und arbeiten woanders weiter; manchmal erwischt es einen,
// dann liegt er eine Weile auf dem Friedhof und kommt wieder. Jäger-Krümel jagen die Monster,
// besiegte Monster lassen Glibber fallen (Material, z. B. für Trampoline).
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
  /** Platzhalter-Farben: Körper, Schatten, Augen/Akzent */
  col: [string, string, string];
}

export const MONSTERS: MonsterType[] = [
  { id: 'schleim', name: 'Glibber-Schleimi', from: 8, to: 40, hp: 1, speed: 1.1, glibber: 1, col: ['#7ae07a', '#3f8f4a', '#eaffd0'] },
  { id: 'wurm', name: 'Lehmwurm', from: 10, to: 55, hp: 1.4, speed: 0.9, glibber: 1, col: ['#d79a6a', '#8a5a3a', '#ffe0c0'] },
  { id: 'fledermaus', name: 'Tropf-Fledermaus', from: 18, to: 85, hp: 0.9, speed: 1.9, glibber: 2, fly: true, col: ['#8a7ac8', '#4a3a7a', '#ffd0f0'] },
  { id: 'krabbe', name: 'Kristallkrabbe', from: 40, to: 135, hp: 1.8, speed: 1.2, glibber: 3, col: ['#7ae8ff', '#3a8ab0', '#ffffff'] },
  { id: 'kaefer', name: 'Obsidian-Käfer', from: 80, to: 1e9, hp: 2.4, speed: 1.0, glibber: 4, col: ['#5a4a7a', '#241a3a', '#c89aff'] },
  { id: 'schnecke', name: 'Lava-Schnecke', from: 130, to: 1e9, hp: 3, speed: 0.7, glibber: 6, col: ['#ff8a4a', '#9a3a1a', '#ffe36a'] },
];
export const MONSTER_BY_ID: Record<string, MonsterType> = Object.fromEntries(MONSTERS.map(m => [m.id, m]));

/** Ab dieser Tiefe (m) wachen Monster auf; davor bleibt das Early Game ungestört. */
export const MONSTER_DEPTH = 8;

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
  };
}

/** Todes-Chance bei einem Monster-Treffer (Jäger und mutige Krümel seltener). Höchstens 20 % des Schwarms liegen gleichzeitig im Grab. */
export function deathChance(angel: number, jaeger: boolean, deadShare: number): number {
  if (deadShare >= 0.2) return 0;
  return (jaeger ? 0.08 : 0.3) * (1 - angel);
}
