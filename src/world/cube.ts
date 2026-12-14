// Der Würfel: quadratisches Raster aus Blöcken, wird von außen nach innen abgebaut.
import { BLOCK, CUBE_CX, CUBE_CY } from './layout';
import type { CubeSave } from '../state';

export type Ore = 'stone' | 'copper' | 'crystal' | 'stardust' | 'core';
export const ORES: Ore[] = ['stone', 'copper', 'crystal', 'stardust'];
const ORE_HP: Record<Ore, number> = { stone: 1, copper: 1.4, crystal: 2, stardust: 3, core: 1 };
export const ORE_VALUE: Record<Ore, number> = { stone: 1, copper: 3, crystal: 8, stardust: 20, core: 0 };

/** Würfel wachsen: 9, 13, 17, ... bis 41 Blöcke Kantenlänge. */
export function cubeSize(index: number): number {
  return Math.min(9 + 4 * index, 41);
}
export function hpBase(index: number): number {
  return 2 * Math.pow(3.5, index);
}
export function valueBase(index: number): number {
  return Math.pow(1.8, index);
}

export class Cube {
  n: number;
  hp: number[];
  maxHp: number[];
  ore: Ore[];
  special: string[];
  flash: number[];
  exposed: boolean[];
  alive: number;
  core: number;
  appear = 0; // 0..1 Aufbau-Animation: der Würfel wächst von unten nach oben nach

  constructor(public index: number, save?: CubeSave, specials?: { gold: number; bomb: number; shard: number }) {
    const n = (this.n = cubeSize(index));
    const R = (n - 1) / 2;
    this.core = R * n + R;
    this.hp = []; this.maxHp = []; this.ore = []; this.special = []; this.flash = []; this.exposed = [];
    for (let i = 0; i < n * n; i++) {
      const r = this.ring(i);
      const ore: Ore = r === R ? 'core' : ORES[Math.min(3, Math.floor((r / R) * 4))];
      const max = ore === 'core' ? hpBase(index) * 25 : hpBase(index) * (1 + 0.5 * r) * ORE_HP[ore];
      this.ore.push(ore);
      this.maxHp.push(max);
      this.flash.push(0);
      let sp = '';
      if (specials && ore !== 'core') {
        const roll = Math.random();
        if (roll < specials.gold) sp = 'gold';
        else if (roll < specials.gold + specials.bomb) sp = 'bomb';
        else if (roll < specials.gold + specials.bomb + specials.shard) sp = 'shard';
      }
      this.special.push(save?.special[i] ?? sp);
      this.hp.push(save && save.hp[i] !== undefined ? save.hp[i] : max);
    }
    this.alive = this.hp.filter(h => h > 0).length;
    for (let i = 0; i < n * n; i++) this.exposed.push(this.calcExposed(i));
    this.appear = save ? 1 : 0;
  }

  /** Während des Aufbaus: ist Block i schon da? */
  built(i: number): boolean {
    if (this.appear >= 1) return true;
    const row = Math.floor(i / this.n);
    return (this.n - 1 - row) / this.n < this.appear * 1.02;
  }
  ring(i: number): number {
    const x = i % this.n, y = Math.floor(i / this.n);
    return Math.min(x, y, this.n - 1 - x, this.n - 1 - y);
  }
  isAlive(i: number): boolean {
    return this.hp[i] > 0;
  }
  neighbors(i: number): number[] {
    const n = this.n, x = i % n, y = Math.floor(i / n), out: number[] = [];
    if (x > 0) out.push(i - 1);
    if (x < n - 1) out.push(i + 1);
    if (y > 0) out.push(i - n);
    if (y < n - 1) out.push(i + n);
    return out;
  }
  /** Freiliegend = mindestens eine Seite zeigt nach außen oder auf ein Loch. */
  calcExposed(i: number): boolean {
    if (!this.isAlive(i)) return false;
    const x = i % this.n, y = Math.floor(i / this.n);
    if (x === 0 || y === 0 || x === this.n - 1 || y === this.n - 1) return true;
    return this.neighbors(i).some(j => !this.isAlive(j));
  }
  /** Seite, von der ein Krümel an Block i knabbern kann (Einheitsvektor). */
  openSide(i: number): [number, number] {
    const n = this.n, x = i % n, y = Math.floor(i / n);
    const opts: [number, number][] = [];
    if (x === 0 || !this.isAlive(i - 1)) opts.push([-1, 0]);
    if (x === n - 1 || !this.isAlive(i + 1)) opts.push([1, 0]);
    if (y === 0 || !this.isAlive(i - n)) opts.push([0, -1]);
    if (y === n - 1 || !this.isAlive(i + n)) opts.push([0, 1]);
    return opts.length ? opts[Math.floor(Math.random() * opts.length)] : [0, -1];
  }
  kill(i: number) {
    this.hp[i] = -1;
    this.alive--;
    this.exposed[i] = false;
    for (const j of this.neighbors(i)) this.exposed[j] = this.calcExposed(j);
  }
  exposedList(): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.exposed.length; i++) if (this.exposed[i]) out.push(i);
    return out;
  }
  get left() { return CUBE_CX - (this.n * BLOCK) / 2; }
  get top() { return CUBE_CY - (this.n * BLOCK) / 2; }
  center(i: number, bob = 0): [number, number] {
    return [this.left + (i % this.n) * BLOCK + BLOCK / 2, this.top + Math.floor(i / this.n) * BLOCK + BLOCK / 2 + bob];
  }
  indexAt(x: number, y: number): number {
    const cx = Math.floor((x - this.left) / BLOCK), cy = Math.floor((y - this.top) / BLOCK);
    if (cx < 0 || cy < 0 || cx >= this.n || cy >= this.n) return -1;
    return cy * this.n + cx;
  }
  value(i: number): number {
    return ORE_VALUE[this.ore[i]] * valueBase(this.index);
  }
  toSave(): CubeSave {
    return { index: this.index, hp: this.hp.map(h => (h > 0 ? Math.round(h * 100) / 100 : -1)), special: this.special };
  }
}
