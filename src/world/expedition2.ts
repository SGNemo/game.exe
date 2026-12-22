// Expedition 2 (Runde 6), läuft als Teil von world/expedition.ts (game.expedition.plus):
// - Basislager: Zelte unten im Schacht, müde Krümel schlafen dort statt im Dorf (kürzere Wege).
// - Seilbahn: Gondel über dem Feld zwischen den Seitenstollen; Krümel queren schneller, Stollen-Loot höher.
// - Expeditions-Ziele im Seitenstollen (Pilzgrotte, Alte Ruine, Kristallhöhle, Verlassenes Lager): ganz abbauen = Belohnung.
// - Tiefen-Scanner: ortet Ultra-Punkte (Krümel graben gezielt hin), höhere Stufen verstecken mehr davon.
// - Wasser- und Gastaschen: gesperrt, bis Krümel eine Pumpe/einen Lüfter gebaut haben. Nie ein Hindernis für die Ebene.
// Knappe Materialien als Tor: Holz, Zahnräder und Leuchtkristalle (aus Kristallhöhlen, selten aus tiefen Fundstellen).
// Grafik: Sprites aus Sheet 'expedition2', solange es fehlt Platzhalter.
import { oreTxt } from '../coins';
import { fmt } from '../format';
import { sfx } from '../sfx';
import { isUnlocked } from '../data/unlocks';
import {
  CABLE_COGS, CABLE_CRYSTAL, CABLE_WOOD, CAMP_COGS, CAMP_WOOD, DEEP_COGS, DEEP_CRYSTAL, GOAL_BY_ID, SECURE_TIME,
  cableLoot, cableMult, campRest, campShare, deepEvery, goalReward, pickGoal, pocketCost, pocketReward, pocketsFor, secureTimeMult, ultraExtra,
} from '../data/expedition';
import { MAX_RANK, RANKS, RUF, goalRuf, progressQuests, questText, rankOf, rankPerks, rewardText, rollQuest, type Quest, type QuestKind } from '../data/expquest';
import { BLOCK, type Field } from './field';
import type { Pocket } from './expgen';
import { glow, glowPx } from './glow';
import { campBedRest, campBedShare, campBench, campFood, campWarm, } from '../data/camp';
import { campNiche } from './minedeco';
import { GROUND_Y } from './field';
import { drawSprite, hasAnim, sheets } from '../assets';
import type { Game } from './game';

const rnd = Math.random;
/** k.house für Krümel, die im Basislager schlafen */
export const CAMP_HOUSE = -2;

type Kr = Game['krumel'][number];
/** Runde 13: Station in der Lagerhöhle */
export interface CampSpot { kind: 'tents' | 'bed' | 'cook' | 'bench'; x: number; lvl: number }
export interface CampLayout { x0: number; x1: number; spots: CampSpot[]; ropes: number[] }
interface Need { x: number; y: number; holz: number; zahnrad: number; kristall: number; label: string }

export class ExpeditionPlus {
  private field: Field | null = null;
  /** geortete Ultra-Punkte (Zellen) */
  ultraFound = new Set<number>();
  private deepT = 12;
  private deepPulse: { y: number; max: number } | null = null;
  private fxT = 0;
  private campUsed = 0;
  private gondola = 0;
  private gondolaDir = 1;
  private needs: Need[] = [];
  private buildMsgT = 0;
  private questT = 0;
  private perkRuf = -1;
  private perkCache = rankPerks(0);

  constructor(private g: Game) {}

  // ---------------- Forscher-Ruf, Rang, Aufträge (Expedition 3) ----------------
  /** Rang-Vorteile (gecacht, ändern sich nur mit dem Ruf) */
  perks() {
    const ruf = this.g.s.expRank?.ruf || 0;
    if (ruf !== this.perkRuf) { this.perkRuf = ruf; this.perkCache = rankPerks(ruf); }
    return this.perkCache;
  }

  /** Ruf gutschreiben; neuer Rang = Feier */
  addRuf(n: number, x?: number, y?: number) {
    const g = this.g, e = g.s.expRank;
    if (!e || n <= 0) return;
    const before = rankOf(e.ruf);
    e.ruf += n;
    if (x !== undefined && y !== undefined) g.float(x, y - 30, `+${n} Ruf`, '#f0c8ff', 7);
    const after = rankOf(e.ruf);
    if (after > before) {
      const r = RANKS[after];
      g.banner = { text: `Forscher-Rang: ${r.name}!`, sub: r.perk, life: 4.5, color: '#f0c8ff' };
      const cx = (g.field.shaftX0 + g.field.shaftX1) / 2;
      g.confetti(cx, -10, 120);
      g.ring(cx, -10, '#f0c8ff', 50);
      sfx('epic');
      g.emit('stats');
    }
  }

  /** Ereignis für Aufträge melden; fertige Aufträge zahlen sofort aus. */
  note(kind: QuestKind, arg?: string, x?: number, y?: number) {
    const g = this.g, e = g.s.expRank;
    if (!e?.quests.length) return;
    for (const q of progressQuests(e, kind, arg)) this.payQuest(q, x, y);
  }

  private payQuest(q: Quest, x?: number, y?: number) {
    const g = this.g, s = g.s, e = s.expRank, r = q.reward;
    e.done++;
    if (r.holz) s.mats.holz = (s.mats.holz || 0) + r.holz;
    if (r.zahnrad) s.mats.zahnrad = (s.mats.zahnrad || 0) + r.zahnrad;
    if (r.kristall) s.mats.kristall = (s.mats.kristall || 0) + r.kristall;
    if (r.packs) { s.packs += r.packs; g.emitPack(); }
    g.rewards.toast({ text: 'Auftrag erledigt: ' + questText(q), sub: `+${q.ruf} Ruf · ${rewardText(r)}`, color: '#f0c8ff' });
    if (x !== undefined && y !== undefined) { g.confetti(x, y, 50); g.ring(x, y, '#f0c8ff', 28); }
    sfx('win');
    this.addRuf(q.ruf);
    this.questT = 4; // kurz durchatmen, dann kommt der nächste Auftrag
    g.emit('stats');
  }

  /** Freie Auftrags-Plätze auffüllen */
  fillQuests() {
    const g = this.g, s = g.s, e = s.expRank, ex = g.st.expedition;
    if (!e || !isUnlocked(s, 'expedition')) return;
    const ctx = {
      depth: Math.max(s.run?.maxDepth || 0, g.field ? g.field.depth0 : 0),
      wing: ex.wing > 0, scanner: ex.scanner > 0, goals: ex.goal > 0,
    };
    const slots = this.perks().slots;
    while (e.quests.length < slots) {
      const q = rollQuest(ctx, e.done, e.quests);
      if (!q) break;
      e.quests.push(q);
    }
  }

  /** Rang-Anzeige für Karte/HUD */
  rankInfo() {
    const ruf = this.g.s.expRank?.ruf || 0, r = rankOf(ruf);
    const next = r < MAX_RANK ? RANKS[r + 1] : null;
    const lo = RANKS[r].ruf;
    return { ruf, rank: r, name: RANKS[r].name, next, prog: next ? (ruf - lo) / (next.ruf - lo) : 1 };
  }

  private sync() {
    const f = this.g.field;
    if (this.field === f) return;
    this.field = f;
    this.ultraFound = new Set();
    this.deepPulse = null;
    this.needs = [];
  }

  // ---------------- Feld-Erzeugung ----------------
  /** Zusatz für SpecialChances: Ziel im Seitenstollen, Taschen, Extra-Ultra-Punkte, Seilbahn-Loot. */
  chances(wing: number, wingLoot: number) {
    const g = this.g, s = g.s, ex = g.st.expedition, f = g.field as Field | undefined;
    const depth = f ? f.depth0 + f.span : s.run?.maxDepth || 0;
    const out: { goal?: string; pockets?: { wasser: number; gas: number }; ultraExtra?: number; wingLoot: number } = { wingLoot };
    if (s.exp.cableBuilt && ex.cable) out.wingLoot = wingLoot * cableLoot(ex.cable);
    if (!isUnlocked(s, 'expedition')) return out;
    if (wing && ex.goal && rnd() < ex.goal + this.perks().goalChance) out.goal = pickGoal(depth, s.mats.kristall || 0);
    out.pockets = pocketsFor(depth, g.st.fieldCols * g.st.fieldRows);
    if (ex.deep && s.exp.deepBuilt && isUnlocked(s, 'ultra')) out.ultraExtra = ultraExtra(ex.deep);
    return out;
  }

  // ---------------- Krümel ----------------
  scoreBias(i: number): number {
    const f = this.g.field;
    if (this.ultraFound.size && this.ultraFound.has(i)) return -9;
    const gl = f.wing.goal;
    if (gl && !gl.done && gl.cells.includes(i)) return -3;
    return 0;
  }

  /** Seilbahn: quer über die oberen Reihen geht es schneller. */
  moveMult(k: { x: number; y: number }, dx: number, dy: number): number {
    const ex = this.g.st.expedition;
    if (!ex.cable || !this.g.s.exp.cableBuilt || !this.g.field.wing.wl) return 1;
    if (Math.abs(dx) <= Math.abs(dy) * 1.5 || k.y > BLOCK * 3 || k.y < -BLOCK) return 1;
    return cableMult(ex.cable);
  }

  // ---------------- Basislager ----------------
  campCenter(): [number, number] {
    const f = this.g.field;
    return [f.shaftX0 + 18, -6];
  }

  /** Müder Krümel im Feld: Platz im Basislager? Dann dorthin schlafen gehen (true). */
  toCamp(k: Kr): boolean {
    const g = this.g, ex = g.st.expedition, f = g.field;
    if (!ex.camp || !g.s.exp.campBuilt || f.appear < 1 || k.y <= 0 || k.kind === 'geist') return false;
    const cap = Math.max(2, g.st.beds * (campShare(ex.camp) + campBedShare(ex.campLvBed)));
    if (cap - this.campUsed < k.weight * 0.5) return false;
    const [cx, cy] = this.campCenter();
    const p = g.pathHome(k, cx, false); // ohne Portal: das Lager liegt unten im Schacht
    const path: number[] = [];
    for (let n = 0; n < p.length; n += 2) {
      if (p[n + 1] < cy - 3) break;
      path.push(p[n], p[n + 1]);
    }
    // nur über den Hauptschacht (am Kletterseil oben ginge es quer durchs Erdreich)
    const lx = path.length ? path[path.length - 2] : k.x;
    if (lx < f.shaftX0 - 2 || lx > f.shaftX1 + 2) return false;
    path.push(cx + (rnd() - 0.5) * 20, cy);
    this.campUsed += k.weight;
    k.mining = false; k.mode = 'tobed'; k.house = CAMP_HOUSE; k.target = -1;
    k.path = path; k.pi = 0;
    if (rnd() < 0.25) g.float(k.x, k.y - 12, ['ab ins Zelt', 'gähn', 'Lagerfeuer!'][Math.floor(rnd() * 3)], '#ffd9a0', 6);
    return true;
  }

  /** Ausgeschlafen im Basislager: gleich unten weiterarbeiten. */
  wakeCamp(k: Kr) {
    const [cx, cy] = this.campCenter();
    k.x = cx + (rnd() - 0.5) * 24;
    k.y = cy - 2;
    // Runde 13: Lagerfeuer wärmt, Kochstelle macht satt
    const up = this.campUp();
    if (up.fire) k.warm = Math.max(k.warm, campWarm(up.fire));
    if (up.cook) k.energy *= campFood(up.cook);
    if ((up.fire || up.cook) && !this.g.headless && rnd() < 0.2)
      this.g.float(k.x, k.y - 12, up.cook ? ['lecker!', 'satt!', 'mmh, Eintopf'][Math.floor(rnd() * 3)] : 'schön warm', '#ffd9a0', 6);
  }

  /** Runde 13: Ausbau-Stufen der Lager-Stationen */
  /** Gesamt-Ausbau der Lagerhöhle (0..12), für die Deko */
  campLevel() { const u = this.campUp(); return Math.min(3, u.fire) + Math.min(3, u.cook) + Math.min(3, u.bed) + Math.min(3, u.bench); }
  campUp() {
    const e = this.g.st.expedition;
    return { fire: e.campLvFire, cook: e.campLvCook, bed: e.campLvBed, bench: e.campLvBench };
  }

  /** Runde 13 Werkbank: Zeit-Faktor für Brücken, Pumpen und Lüfter (nur mit gebautem Basislager) */
  benchMult(): number {
    const l = this.g.st.expedition.campLvBench;
    return l && this.g.s.exp.campBuilt ? campBench(l) : 1;
  }

  // ---------------- Ablauf ----------------
  update(dt: number) {
    this.sync();
    const g = this.g, f = g.field, s = g.s, ex = g.st.expedition;
    let used = 0;
    const faster = ex.camp ? 1 / (campRest(ex.camp) * campBedRest(ex.campLvBed)) - 1 : 0;
    for (const k of g.krumel) if (k.house === CAMP_HOUSE && (k.mode === 'tobed' || k.mode === 'sleep')) {
      used += k.weight;
      if (k.mode === 'sleep') k.rest -= dt * faster;
    }
    this.campUsed = used;
    if ((this.questT -= dt) <= 0) { this.questT = 2; this.fillQuests(); }
    if (f.appear < 1) return;
    this.fxT -= dt;
    this.buildMsgT -= dt;
    this.autoBuild();
    if (f.wing.pockets?.length) this.updatePockets(dt);
    this.updateDeep(dt);
    if (s.exp.cableBuilt && ex.cable && f.wing.wl) {
      this.gondola += this.gondolaDir * dt * 0.12 * cableMult(ex.cable);
      if (this.gondola >= 1) { this.gondola = 1; this.gondolaDir = -1; }
      if (this.gondola <= 0) { this.gondola = 0; this.gondolaDir = 1; }
    }
    if (this.fxT <= 0) this.fxT = 0.3;
  }

  /** Basislager, Seilbahn und Tiefen-Scanner bauen sich von selbst, sobald das Material reicht. */
  private autoBuild() {
    const g = this.g, s = g.s, ex = g.st.expedition, m = s.mats, f = g.field;
    const has = (h: number, z: number, k: number) => (m.holz || 0) >= h && (m.zahnrad || 0) >= z && (m.kristall || 0) >= k;
    const pay = (h: number, z: number, k: number) => { m.holz = (m.holz || 0) - h; m.zahnrad = (m.zahnrad || 0) - z; if (k) m.kristall = (m.kristall || 0) - k; };
    const cx = (f.shaftX0 + f.shaftX1) / 2;
    if (ex.camp && !s.exp.campBuilt && has(CAMP_WOOD, CAMP_COGS, 0)) {
      pay(CAMP_WOOD, CAMP_COGS, 0);
      s.exp.campBuilt = true;
      this.celebrate('Basislager gebaut!', 'Müde Krümel schlafen jetzt unten im Schacht', cx, -8);
    }
    if (ex.cable && !s.exp.cableBuilt && f.wing.wl && has(CABLE_WOOD, CABLE_COGS, CABLE_CRYSTAL)) {
      pay(CABLE_WOOD, CABLE_COGS, CABLE_CRYSTAL);
      s.exp.cableBuilt = true;
      this.celebrate('Seilbahn gebaut!', `Die Gondel verbindet die Seitenstollen · Loot dort ×${fmt(cableLoot(ex.cable))} ab der nächsten Ebene`, cx, -4);
    }
    if (ex.deep && !s.exp.deepBuilt && has(0, DEEP_COGS, DEEP_CRYSTAL)) {
      pay(0, DEEP_COGS, DEEP_CRYSTAL);
      s.exp.deepBuilt = true;
      this.deepT = 2;
      this.celebrate('Tiefen-Scanner gebaut!', 'Er ortet jetzt Ultra-Punkte im Feld', cx, f.height);
    }
  }

  private celebrate(text: string, sub: string, x: number, y: number) {
    const g = this.g;
    g.banner = { text, sub, life: 3, color: '#ffe08a' };
    g.confetti(x, y, 60);
    g.ring(x, y, '#ffe08a', 30);
    sfx('win');
    g.emit('stats');
  }

  // ---------------- Wasser- und Gastaschen ----------------
  private pocketPos(p: Pocket): [number, number] {
    const f = this.g.field;
    let x = 0, y = 0;
    for (const c of p.cells) { const [cx, cy] = f.center(c); x += cx; y += cy; }
    return [x / p.cells.length, y / p.cells.length];
  }

  private updatePockets(dt: number) {
    const g = this.g, f = g.field, s = g.s, ex = g.st.expedition;
    const time = SECURE_TIME * secureTimeMult(ex.secure) * this.perks().secureTime * this.benchMult();
    if (this.fxT <= 0) this.needs = [];
    for (const p of f.wing.pockets!) {
      if (p.secured) continue;
      const [x, y] = this.pocketPos(p);
      if (p.prog >= 0) {
        p.prog += dt;
        if (this.fxT <= 0 && g.onScreen(x, y)) {
          g.chips(x + (rnd() - 0.5) * BLOCK, y, p.kind === 'wasser' ? '#7ac8ff' : '#a0f070', 2);
          if (rnd() < 0.3) sfx('tick', 0.6 + rnd() * 0.3);
          if (rnd() < 0.08) g.float(x, y - 14, p.kind === 'wasser' ? ['pump pump', 'gluck'][Math.floor(rnd() * 2)] : ['surr', 'frische Luft!'][Math.floor(rnd() * 2)], '#e0e8ff', 6);
        }
        if (p.prog >= time) this.securePocket(p, x, y);
        continue;
      }
      if (this.fxT > 0) continue;
      if (!p.cells.some(c => f.exposed[c])) continue; // noch nicht freigelegt
      const c = pocketCost(p.kind, f.layer, ex.secure);
      if ((s.mats.holz || 0) < c.holz || (s.mats.zahnrad || 0) < c.zahnrad) {
        this.needs.push({ x, y, holz: c.holz, zahnrad: c.zahnrad, kristall: 0, label: p.kind === 'wasser' ? 'PUMPE' : 'LÜFTER' });
        continue;
      }
      s.mats.holz = (s.mats.holz || 0) - c.holz;
      if (c.zahnrad) s.mats.zahnrad = (s.mats.zahnrad || 0) - c.zahnrad;
      p.prog = 0;
      g.float(x, y - 14, p.kind === 'wasser' ? 'Pumpe wird gebaut!' : 'Lüfter wird gebaut!', '#ffe08a', 7);
      g.ring(x, y, '#ffe08a', 16);
      if (g.onScreen(x, y)) sfx('card', 0.9);
      g.emit('stats');
    }
  }

  private securePocket(p: Pocket, x: number, y: number) {
    const g = this.g, f = g.field, s = g.s, st = g.st;
    f.securePocket(p);
    g.dirty();
    s.exp.secured++;
    const mult = pocketReward(st.expedition.secure) * this.perks().pocketReward;
    const water = p.kind === 'wasser';
    const ore = Math.max(30, s.oreRate * (water ? 8 : 12)) * mult;
    g.addOre(ore, x, y, true);
    for (const k of g.krumel) {
      if (water) k.warm = Math.max(k.warm, st.warmDur || 20);
      else k.rested = Math.max(k.rested, 60);
      k.retryT = 0;
    }
    g.confetti(x, y, 40);
    g.ring(x, y, water ? '#7ac8ff' : '#a0f070', 30);
    if (g.onScreen(x, y)) sfx('relic', water ? 1 : 1.15);
    g.rewards.toast({
      text: water ? 'Wassertasche gesichert!' : 'Gastasche gesichert!',
      sub: `${water ? 'Frisches Quellwasser: alle Krümel sind aufgewärmt' : 'Leuchtgas abgefüllt: alle Krümel sind erholt'} · +${oreTxt(ore)}`,
      color: water ? '#7ac8ff' : '#a0f070',
    });
    this.addRuf(RUF.pocket, x, y);
    this.note('secure', undefined, x, y);
    g.emit('field');
  }

  /** Klick auf eine ungesicherte Tasche: sagen, was fehlt. */
  hint(i: number): boolean {
    const g = this.g, f = g.field;
    if (i < 0 || !f.pocketLock[i]) return false;
    const p = f.wing.pockets?.find(q => q.cells.includes(i));
    if (!p) return false;
    const c = pocketCost(p.kind, f.layer, g.st.expedition.secure);
    const [x, y] = f.center(i);
    const what = p.kind === 'wasser' ? 'Wassertasche: Krümel bauen eine Pumpe' : 'Gastasche: Krümel bauen einen Lüfter';
    g.float(x, y - 10, `${what} (${c.holz} Holz${c.zahnrad ? ` + ${c.zahnrad} Zahnräder` : ''})`, '#cfe6ff', 6);
    return true;
  }

  // ---------------- Expeditions-Ziele ----------------
  /** Block zerbrochen: Teil eines Ziels? Ganzes Ziel abgebaut = Belohnung. */
  onBreak(i: number, x: number, y: number) {
    const g = this.g, f = g.field, gl = f.wing.goal;
    this.ultraFound.delete(i);
    if (!gl || gl.done) return;
    let hit = false;
    for (const c of f.cellsOf(i)) { const n = gl.cells.indexOf(c); if (n >= 0) { gl.cells.splice(n, 1); hit = true; } }
    if (!hit) return;
    const def = GOAL_BY_ID[gl.kind];
    if (gl.cells.length) {
      if (rnd() < 0.5) g.float(x, y - 12, `${def?.name ?? 'Ziel'} ${gl.total - gl.cells.length}/${gl.total}`, def?.color ?? '#fff', 6);
      return;
    }
    gl.done = true;
    this.goalReward(gl.kind, x, y);
  }

  private goalReward(kind: string, x: number, y: number) {
    const g = this.g, s = g.s, f = g.field, def = GOAL_BY_ID[kind];
    const r = goalReward(kind, f.layer);
    const gm = this.perks().goalMats;
    if (gm > 1) for (const k of ['holz', 'zahnrad', 'kristall'] as const) if (r[k]) r[k] = Math.round(r[k]! * gm);
    const parts: string[] = [];
    if (r.holz) { s.mats.holz = (s.mats.holz || 0) + r.holz; parts.push(`+${r.holz} Holz`); }
    if (r.zahnrad) { s.mats.zahnrad = (s.mats.zahnrad || 0) + r.zahnrad; parts.push(`+${r.zahnrad} Zahnräder`); }
    if (r.kristall) { s.mats.kristall = (s.mats.kristall || 0) + r.kristall; parts.push(`+${r.kristall} Leuchtkristalle`); }
    if (r.packs) { s.packs += r.packs; g.emitPack(); parts.push(`+${r.packs} Booster-Pack`); }
    if (r.ultra) {
      if (isUnlocked(s, 'ultra')) { s.ultra += r.ultra; g.emit('ultra'); parts.push(`+${r.ultra} Ultra-Punkt`); }
      else { s.mats.kristall = (s.mats.kristall || 0) + 1; parts.push('+1 Leuchtkristall'); }
    }
    const ore = Math.max(40, s.oreRate * 15);
    g.addOre(ore, x, y, true);
    parts.push(`+${oreTxt(ore)}`);
    const first = !s.expLog[kind];
    s.expLog[kind] = (s.expLog[kind] || 0) + 1;
    g.confetti(x, y, 90);
    for (let n = 0; n < 3; n++) g.ring(x, y, [def.color, '#ffffff', '#ffe08a'][n], 24 + n * 18);
    g.sparkle(x, y, 24);
    g.shake = Math.max(g.shake, 5);
    sfx(first ? 'epic' : 'relic');
    g.banner = { text: (first ? 'Neu entdeckt: ' : '') + def.name + '!', sub: parts.join(' · '), life: 3.6, color: def.color, keep: first };
    this.addRuf(goalRuf(kind), x, y);
    this.note('goal', kind, x, y);
    this.note('anygoal', undefined, x, y);
    g.emit('stats');
  }

  // ---------------- Tiefen-Scanner ----------------
  private updateDeep(dt: number) {
    const g = this.g, f = g.field, ex = g.st.expedition;
    if (this.deepPulse) {
      const p = this.deepPulse;
      p.y -= dt * BLOCK * 14;
      for (let i = 0; i < f.special.length; i++) {
        if (f.special[i] !== 'ultra' || !f.isAlive(i) || this.ultraFound.has(i)) continue;
        const [cx, cy] = f.center(i);
        if (cy < p.y) continue;
        this.ultraFound.add(i);
        g.float(cx, cy - 12, 'ULTRA geortet!', '#b6f0ff', 8);
        g.ring(cx, cy, '#b6f0ff', 22);
        if (g.onScreen(cx, cy)) sfx('coin', 1.6);
        for (const k of g.krumel) k.retryT = 0;
      }
      if (p.y < -BLOCK) this.deepPulse = null;
    }
    if (!ex.deep || !g.s.exp.deepBuilt || !isUnlocked(g.s, 'ultra')) return;
    if ((this.deepT -= dt) > 0) return;
    this.deepT = deepEvery(ex.deep) * (0.85 + rnd() * 0.3);
    if (f.ultraLeft <= this.ultraFound.size) return;
    this.deepPulse = { y: f.height + BLOCK, max: f.height };
    const x = (f.shaftX0 + f.shaftX1) / 2;
    if (g.onScreen(x, f.height)) sfx('portal', 0.7);
  }

  // ---------------- Zeichnen ----------------
  render(ctx: CanvasRenderingContext2D) {
    this.sync();
    const g = this.g, f = g.field, t = g.time, s = g.s;
    ctx.font = '6px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // Ziel im Seitenstollen
    const gl = f.wing.goal;
    if (gl && !gl.done) {
      const def = GOAL_BY_ID[gl.kind];
      for (const c of gl.cells) {
        if (!f.isAlive(c)) continue;
        const [x, y] = f.center(c);
        if (!g.inView(x, y, BLOCK)) continue;
        this.drawGoalCell(ctx, gl.kind, c, x, y, t);
      }
      const open = f.wing.open[gl.side < 0 ? 0 : 1];
      if (gl.cells.length) {
        const [x, y] = f.center(gl.cells[0]);
        if (g.inView(x, y, 40)) {
          ctx.fillStyle = 'rgba(12,9,18,0.75)';
          ctx.fillRect(x - 28, y - BLOCK - 8, 56 + BLOCK * 2, 9);
          ctx.fillStyle = def?.color ?? '#fff';
          ctx.fillText((open ? '' : '? ') + (def?.name ?? 'Ziel').toUpperCase(), x + BLOCK, y - BLOCK - 3.5 + Math.sin(t * 2) * 0.5);
        }
      }
    }
    // Taschen
    for (const p of f.wing.pockets || []) {
      if (p.secured) continue;
      const water = p.kind === 'wasser';
      for (const c of p.cells) {
        if (!f.isAlive(c)) continue;
        const [x, y] = f.center(c);
        if (!g.inView(x, y, BLOCK)) continue;
        const sheet = water ? 'pocket_water' : 'pocket_gas';
        if (hasAnim('expedition2', sheet)) drawSprite(ctx, 'expedition2', sheet, t + c * 0.21, x, y, { alpha: 0.9 });
        else {
          const a = 0.35 + 0.15 * Math.sin(t * 2 + c);
          ctx.fillStyle = water ? `rgba(90,170,255,${a})` : `rgba(150,230,90,${a})`;
          ctx.fillRect(x - BLOCK / 2, y - BLOCK / 2, BLOCK, BLOCK);
          ctx.fillStyle = water ? 'rgba(200,235,255,0.7)' : 'rgba(220,255,190,0.7)';
          const b = (t * (water ? 6 : 4) + c * 3) % BLOCK;
          ctx.fillRect(x - 4 + (c % 3) * 3, y + BLOCK / 2 - b, 2, 2);
        }
      }
      const [x, y] = this.pocketPos(p);
      if (!g.inView(x, y, 40)) continue;
      if (p.prog >= 0) {
        const q = Math.min(1, p.prog / (SECURE_TIME * secureTimeMult(g.st.expedition.secure) * this.perks().secureTime * this.benchMult()));
        const tool = water ? 'pump' : 'vent';
        if (hasAnim('expedition2', tool)) drawSprite(ctx, 'expedition2', tool, t, x, y - BLOCK);
        else { ctx.fillStyle = '#8a7a6a'; ctx.fillRect(x - 4, y - BLOCK - 4, 8, 7); ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 1, y - BLOCK - 2, 2, 2); }
        ctx.fillStyle = '#0c0912'; ctx.fillRect(x - 12, y - BLOCK - 10, 24, 4);
        ctx.fillStyle = '#ffe08a'; ctx.fillRect(x - 11, y - BLOCK - 9, Math.round(22 * q), 2);
      }
    }
    for (const n of this.needs) {
      if (!g.inView(n.x, n.y, 40)) continue;
      const holz = s.mats.holz || 0, zr = s.mats.zahnrad || 0;
      ctx.fillStyle = 'rgba(12,9,18,0.8)';
      ctx.fillRect(n.x - 30, n.y - 22, 60, n.zahnrad ? 18 : 11);
      ctx.fillStyle = `rgba(255,224,138,${0.75 + 0.25 * Math.sin(t * 3)})`;
      ctx.fillText(n.label, n.x, n.y - 18);
      ctx.fillStyle = holz >= n.holz ? '#a0e0a0' : '#ff9a8a';
      ctx.fillText(`Holz ${fmt(Math.floor(holz))}/${n.holz}`, n.x, n.y - 12);
      if (n.zahnrad) { ctx.fillStyle = zr >= n.zahnrad ? '#a0e0a0' : '#ff9a8a'; ctx.fillText(`Zahnrad ${fmt(Math.floor(zr))}/${n.zahnrad}`, n.x, n.y - 6); }
    }
    // geortete Ultra-Punkte
    for (const c of this.ultraFound) {
      if (!f.isAlive(c)) continue;
      const [x, y] = f.center(c);
      if (!g.inView(x, y, BLOCK)) continue;
      const p = 0.5 + 0.5 * Math.sin(t * 2 + c);
      glow(ctx, x, y, 10 + 4 * p, '182,240,255', 0.4);
      ctx.strokeStyle = `rgba(230,250,255,${0.5 + 0.4 * p})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(x - BLOCK / 2 + 0.5 - p, y - BLOCK / 2 + 0.5 - p, BLOCK - 1 + 2 * p, BLOCK - 1 + 2 * p);
      ctx.fillStyle = '#e6faff';
      ctx.fillText('U', x, y - BLOCK + Math.sin(t * 4 + c) * 1.5);
    }
    // Tiefen-Scanner-Puls: Linie, die von unten nach oben durchs Feld läuft
    if (this.deepPulse) {
      const y = this.deepPulse.y;
      ctx.fillStyle = 'rgba(182,240,255,0.35)';
      ctx.fillRect(f.left, y - 1, f.width, 2);
      ctx.fillStyle = 'rgba(182,240,255,0.12)';
      ctx.fillRect(f.left, y, f.width, 10);
    }
    this.renderCable(ctx);
    this.renderCamp(ctx);
  }

  private drawGoalCell(ctx: CanvasRenderingContext2D, kind: string, c: number, x: number, y: number, t: number) {
    const name = 'goal_' + kind;
    const h = BLOCK / 2, hh = (c * 2654435761) >>> 0;
    if (hasAnim('expedition2', name)) {
      // fps 0 = Varianten: fest je Zelle eine wählen
      const a = sheets.expedition2.animations[name];
      drawSprite(ctx, 'expedition2', name, t + c * 0.13, x, y, a.fps === 0 ? { frame: hh % a.frames.length } : undefined);
      return;
    }
    if (kind === 'ruine') {
      ctx.fillStyle = 'rgba(200,180,140,0.55)';
      for (let r = 0; r < 3; r++) ctx.fillRect(x - h + 1 + (r % 2) * 3, y - h + 2 + r * 5, 12, 3);
    } else if (kind === 'pilz') {
      ctx.fillStyle = '#ff9ad0'; ctx.fillRect(x - 4 + (hh % 4), y - 3, 7, 3);
      ctx.fillStyle = '#f0e0d0'; ctx.fillRect(x - 1 + (hh % 4), y, 2, 4);
    } else if (kind === 'kristall') {
      const p = 0.5 + 0.5 * Math.sin(t * 3 + c);
      ctx.fillStyle = `rgba(160,245,255,${0.4 + 0.4 * p})`;
      ctx.fillRect(x - 2 + (hh % 5) - 2, y - 5, 3, 8); ctx.fillRect(x + 2, y - 2, 2, 5);
    } else if (kind === 'grotte') {
      // stilles Wasser mit Wellen und einer schimmernden Perle
      ctx.fillStyle = 'rgba(40,120,160,0.55)'; ctx.fillRect(x - h + 1, y - 1, BLOCK - 2, h);
      const w = Math.sin(t * 2 + c) * 2;
      ctx.fillStyle = 'rgba(160,230,255,0.7)'; ctx.fillRect(x - 5 + w, y - 1, 4, 1); ctx.fillRect(x + 1 - w, y + 2, 4, 1);
      if (hh % 3 === 0) { const p = 0.6 + 0.4 * Math.sin(t * 3 + c); ctx.fillStyle = `rgba(255,245,250,${p})`; ctx.fillRect(x - 1, y - 4, 3, 3); }
    } else if (kind === 'bohrturm') {
      // rostiges Gerüst mit drehendem Zahnrad
      ctx.fillStyle = '#7a4a2a'; ctx.fillRect(x - 5, y - h + 1, 2, BLOCK - 2); ctx.fillRect(x + 3, y - h + 1, 2, BLOCK - 2);
      ctx.fillStyle = '#a0603a'; ctx.fillRect(x - 5, y - 4 + (hh % 3) * 3, 10, 1);
      const a = t * 2 + c, r = 3;
      ctx.fillStyle = '#c8a070';
      for (let n = 0; n < 4; n++) ctx.fillRect(Math.round(x + Math.cos(a + n * 1.57) * r) - 1, Math.round(y + Math.sin(a + n * 1.57) * r) - 1, 2, 2);
    } else if (kind === 'lager') {
      ctx.fillStyle = '#8a5a30'; ctx.fillRect(x - 5, y - 3, 10, 8);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 5, y, 10, 1);
    }
  }

  // ---------------- Runde 13: Lagerhöhle (Basislager-Ausbau) ----------------
  private campLay: { key: string; lay: CampLayout | null } = { key: '', lay: null };
  /** Wo die Lagerhöhle und die Stationen liegen (gecacht; ändert sich mit Ausbau, Feld und Seilen). */
  campLayout(): CampLayout | null {
    const g = this.g, f = g.field, ex = g.st.expedition;
    if (!ex.camp || !g.s.exp.campBuilt) return null;
    const up = this.campUp();
    const key = [f.left, f.width, f.shaftX0, f.ropeCols.join('.'), up.fire, up.cook, up.bed, up.bench].join(',');
    if (this.campLay.key === key) return this.campLay.lay;
    const x0 = f.shaftX0, x1 = f.shaftX1;
    const ropes = f.ropeCols.map(c => f.left + c * BLOCK + BLOCK / 2);
    const free = (x: number, w: number) => !ropes.some(r => Math.abs(r - x) < w / 2 + 6);
    // Plätze von innen nach außen suchen, Seile auslassen (im Feld-Rand bleiben)
    const place = (from: number, dir: number, w: number): [number, number] => {
      let x = from + dir * w / 2;
      for (let n = 0; n < 40 && !free(x, w); n++) x += dir * 4;
      const lim = dir < 0 ? f.left + w / 2 + 2 : f.left + f.width - w / 2 - 2;
      if (dir < 0 ? x < lim : x > lim) x = lim;
      return [x, x + dir * w / 2];
    };
    const st: CampSpot[] = [];
    // links: Zelte (immer, sobald ausgebaut wird), dann Schlafplätze
    let edgeL = x0, edgeR = x1;
    const any = up.fire + up.cook + up.bed + up.bench > 0;
    if (any) {
      const [tx, te] = place(edgeL - 2, -1, 36); st.push({ kind: 'tents', x: tx, lvl: 1 }); edgeL = te;
      if (up.bed) { const [bx, be] = place(edgeL - 4, -1, 32); st.push({ kind: 'bed', x: bx, lvl: up.bed }); edgeL = be; }
      // rechts: Werkbank, dann Kochstelle (wer zuerst gebaut ist, sitzt innen)
      const right: ['bench' | 'cook', number][] = [];
      if (up.bench) right.push(['bench', up.bench]);
      if (up.cook) right.push(['cook', up.cook]);
      for (const [kind, lvl] of right) { const [rx, re] = place(edgeR + 4, 1, 32); st.push({ kind, x: rx, lvl }); edgeR = re; }
    }
    // Runde 29: mit dem Ausbau wird die Höhle an beiden Enden etwas breiter (Nischen für Kisten, Lore, Wäsche …)
    const E = any ? campNiche(this.campLevel()) : 0;
    const lay: CampLayout = { x0: Math.max(f.left + 2, Math.min(x0, edgeL - 6) - E), x1: Math.min(f.left + f.width - 2, Math.max(x1, edgeR + 6) + E), spots: st, ropes };
    this.campLay = { key, lay };
    return lay;
  }

  private renderCamp(ctx: CanvasRenderingContext2D) {
    const g = this.g, t = g.time, f = g.field;
    const lay = this.campLayout();
    if (!lay) return;
    const [cx, cy] = this.campCenter();
    const up = this.campUp();
    const FLOOR = -2, SY = FLOOR - 12, TOP = GROUND_Y + 30;
    if (!g.inView((lay.x0 + lay.x1) / 2, cy, (lay.x1 - lay.x0) / 2 + 40)) return;
    const own = hasAnim('camp', 'fire_1');
    // Lagerhöhle ins Erdreich gegraben: dunkle Rückwand, unebene Decke, Stützbalken
    for (const [a, b] of [[lay.x0, f.shaftX0], [f.shaftX1, lay.x1]] as const) {
      if (b - a < 2) continue;
      for (let x = a; x < b; x += 4) {
        const h = ((Math.imul((x >> 2) + 7, 2654435761) >>> 0) % 5);
        const edge = Math.min(x - a, b - x - 4);
        const top = TOP + h + (edge < 8 ? 8 - edge : 0);
        ctx.fillStyle = '#1c1230'; ctx.fillRect(x, top, 4, FLOOR - top);
        ctx.fillStyle = '#2a1c40'; ctx.fillRect(x, top, 4, 1);
        if (h === 2) { ctx.fillStyle = '#160e26'; ctx.fillRect(x + 1, top + 8 + h * 2, 2, 1); }
      }
      // Stützbalken alle ~40 px
      ctx.fillStyle = '#5a3420';
      for (let x = a + 14; x < b - 10; x += 40) {
        ctx.fillRect(x, TOP + 4, 2, FLOOR - TOP - 4);
        ctx.fillStyle = '#7a4a2a'; ctx.fillRect(x - 3, TOP + 4, 8, 2); ctx.fillStyle = '#5a3420';
      }
    }
    const T = this.campLevel(), deco = g.mineDeco;
    deco.renderCampBack(ctx, lay, T, TOP, FLOOR);
    // Seile, die durch die Höhle laufen, wieder drüber
    ctx.fillStyle = 'rgba(160,122,82,0.9)';
    for (const r of lay.ropes) if (r > lay.x0 && r < lay.x1 && (r < f.shaftX0 || r > f.shaftX1)) ctx.fillRect(Math.round(r), TOP, 1, FLOOR - TOP);
    // Boden: Bretter über die ganze Höhle
    ctx.fillStyle = '#5a3420'; ctx.fillRect(lay.x0, cy + 4, lay.x1 - lay.x0, 3);
    ctx.fillStyle = '#a8703f'; ctx.fillRect(lay.x0, cy + 4, lay.x1 - lay.x0, 1);
    ctx.fillStyle = '#3a2214';
    for (let x = lay.x0 + 6; x < lay.x1; x += 9) ctx.fillRect(x, cy + 5, 1, 2);
    deco.renderCampMid(ctx, lay, T, TOP, FLOOR);
    // Zelte: im Schacht (wie bisher) oder in der Höhle links
    const tents = lay.spots.find(s => s.kind === 'tents');
    const tentX = tents ? [tents.x - 9, tents.x + 9] : [cx - 10, cx + 12];
    tentX.forEach((tx, k) => {
      if (hasAnim('expedition2', 'camp_tent')) drawSprite(ctx, 'expedition2', 'camp_tent', 0, tx, cy - 1, { frame: k });
      else {
        ctx.fillStyle = k ? '#c06a50' : '#5a8ac0';
        ctx.beginPath(); ctx.moveTo(tx - 7, cy + 4); ctx.lineTo(tx, cy - 6); ctx.lineTo(tx + 7, cy + 4); ctx.fill();
        ctx.fillStyle = '#1a1020'; ctx.fillRect(tx - 1, cy, 2, 4);
      }
    });
    // Lagerfeuer (im Schacht)
    if (up.fire && own) drawSprite(ctx, 'camp', 'fire_' + up.fire, t, cx + 1, SY);
    else if (hasAnim('expedition2', 'camp_fire')) drawSprite(ctx, 'expedition2', 'camp_fire', t, cx + 1, cy + 1);
    else {
      const fl = 2 + Math.sin(t * 12) * 1;
      ctx.fillStyle = '#ff9a4a'; ctx.fillRect(cx, cy + 3 - fl, 3, fl);
      ctx.fillStyle = '#ffe08a'; ctx.fillRect(cx + 1, cy + 3 - fl * 0.6, 1, fl * 0.6);
    }
    // Krümel, die im Lager Dinge tun (nur Optik), stehen hinter Werkbank und Topf
    this.campCrew(ctx, lay, cx, FLOOR);
    // Stationen
    for (const sp of lay.spots) if (sp.kind !== 'tents' && own) drawSprite(ctx, 'camp', `${sp.kind}_${sp.lvl}`, t + sp.x * 0.01, sp.x, SY);
    deco.renderCampCrew(ctx, lay, T, TOP, FLOOR);
    // sanftes, ruhiges Licht (kein Pulsieren)
    glowPx(ctx, cx + 1, FLOOR - 6, 22 + 8 * up.fire, 'warm', 0.4 + 0.08 * up.fire);
    for (const sp of lay.spots) {
      if (sp.kind === 'bed') glowPx(ctx, sp.x + (sp.lvl >= 3 ? 7 : sp.lvl === 2 ? 1 : 7), sp.lvl >= 3 ? TOP + 6 : FLOOR - 6, 14, 'warm', 0.3);
      if (sp.kind === 'cook') glowPx(ctx, sp.x, FLOOR - 4, 12 + 3 * sp.lvl, 'core', 0.25);
      if (sp.kind === 'bench' && sp.lvl >= 3) glowPx(ctx, sp.x + 10, FLOOR - 8, 10, 'warm', 0.2);
    }
    if (this.campUsed > 0) {
      const zx = tentX[0], zx2 = tentX[1];
      ctx.fillStyle = 'rgba(185,167,232,0.85)';
      ctx.fillText('z', zx + 4 + Math.sin(t * 2) * 2, cy - 10 - ((t * 6) % 6));
      if (this.campUsed > 1) ctx.fillText('z', zx2 + 4 + Math.sin(t * 2 + 1) * 2, cy - 10 - ((t * 6 + 3) % 6));
    }
  }

  /** Lager-Krümel: Koch rührt im Topf, Bastler hämmert an der Werkbank, am Feuer wird gegessen. Nur Optik. */
  private campCrew(ctx: CanvasRenderingContext2D, lay: CampLayout, cx: number, floor: number) {
    const g = this.g, t = g.time, up = this.campUp();
    if (!hasAnim('krumel', 'idle')) return;
    const y = floor - 8;
    for (const sp of lay.spots) {
      if (sp.kind === 'cook') {
        // Koch steht neben dem Topf und rührt (ruhiges Wippen)
        const kx = sp.x + (sp.lvl >= 3 ? -4 : sp.lvl === 2 ? 3 : 6);
        drawSprite(ctx, 'krumel', 'idle', t * 0.6 + sp.x, kx, y + (Math.sin(t * 3) > 0.6 ? -1 : 0));
        ctx.fillStyle = '#a07a52'; ctx.fillRect(kx + 4, y - 4 + Math.round(Math.sin(t * 3)), 1, 5); // Kochlöffel
      } else if (sp.kind === 'bench') {
        const anim = hasAnim('krumel', 'mine') ? 'mine' : 'idle';
        drawSprite(ctx, 'krumel', anim, t * 0.7 + sp.x, sp.x - 6, y - (sp.lvl >= 2 ? 5 : 3), { flip: true });
      } else if (sp.kind === 'bed' && sp.lvl >= 3 && hasAnim('krumel', 'sleep')) {
        drawSprite(ctx, 'krumel', 'sleep', t, sp.x + 8, y - 6);
      }
    }
    if (up.fire >= 2) {
      const a = hasAnim('krumel', 'snack') ? 'snack' : 'idle';
      drawSprite(ctx, 'krumel', a, t * 0.8, cx - 11, y - 2);
      if (up.fire >= 3 || up.cook >= 2) drawSprite(ctx, 'krumel', hasAnim('krumel', 'sit') ? 'sit' : 'idle', t * 0.5 + 3, cx + 9, y - 2, { flip: true });
    }
  }

  /** Klick auf die Lagerhöhle? */
  campHit(x: number, y: number): boolean {
    const lay = this.campLayout();
    if (!lay) { const g = this.g; if (!g.st.expedition.camp || !g.s.exp.campBuilt) return false; const [cx, cy] = this.campCenter(); return Math.abs(x - cx) < 22 && y > cy - 14 && y < cy + 7; }
    return x >= lay.x0 && x <= lay.x1 && y > GROUND_Y + 26 && y < 0 && (x < this.g.field.shaftX0 + 36 || x > this.g.field.shaftX1);
  }

  private renderCable(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, ex = g.st.expedition, t = g.time;
    if (!ex.cable || !g.s.exp.cableBuilt || !f.wing.wl) return;
    const x0 = f.left + BLOCK, x1 = f.left + f.width - BLOCK, y = -20;
    if (!g.inView((x0 + x1) / 2, y, f.width / 2)) return;
    // Runde 22: das Seil läuft durch festes Erdreich, allein sah es wie ein Strich übers Bild aus.
    // Darum ein schmaler, dunkler Seil-Stollen dahinter (mit hellerer Unterkante und Stützbalken), dann wirkt es gewollt.
    ctx.fillStyle = 'rgba(12,7,18,0.55)';
    ctx.fillRect(x0 - 3, y - 9, x1 - x0 + 6, 16);
    ctx.fillStyle = 'rgba(12,7,18,0.35)';
    ctx.fillRect(x0 - 3, y - 10, x1 - x0 + 6, 1);
    ctx.fillStyle = 'rgba(150,110,80,0.35)';
    ctx.fillRect(x0 - 3, y + 7, x1 - x0 + 6, 1);
    ctx.fillStyle = 'rgba(90,52,32,0.8)';
    for (let bx = x0 + 3 * BLOCK; bx < x1 - BLOCK; bx += 4 * BLOCK) ctx.fillRect(Math.round(bx), y - 9, 2, 16);
    // Masten an beiden Enden und Seil mit leichtem Durchhang
    ctx.fillStyle = '#5a3420';
    ctx.fillRect(x0 - 1, y - 4, 3, 14); ctx.fillRect(x1 - 1, y - 4, 3, 14);
    ctx.strokeStyle = 'rgba(170,140,110,0.9)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0, y - 3); ctx.quadraticCurveTo((x0 + x1) / 2, y + 4, x1, y - 3); ctx.stroke();
    const q = this.gondola, gx = x0 + (x1 - x0) * q, gy = y - 3 + 7 * 4 * q * (1 - q) * 0.5 + 0.5;
    if (hasAnim('expedition2', 'cable_car')) drawSprite(ctx, 'expedition2', 'cable_car', t, gx, gy + 6);
    else {
      ctx.fillStyle = '#b8a890'; ctx.fillRect(gx, gy, 1, 4);
      ctx.fillStyle = '#c06a50'; ctx.fillRect(gx - 5, gy + 4, 11, 7);
      ctx.fillStyle = '#ffe08a'; ctx.fillRect(gx - 3, gy + 6, 2, 2); ctx.fillRect(gx + 2, gy + 6, 2, 2);
    }
  }

  /** Lichter: Basislager-Feuer, geortete Ultra-Punkte */
  lights(out: [number, number, number][]) {
    const g = this.g, f = g.field;
    if (g.st.expedition.camp && g.s.exp.campBuilt) {
      const [cx, cy] = this.campCenter(), up = this.campUp();
      out.push([cx, cy, 26 + 6 * up.fire]);
      // Runde 13: Stationen der Lagerhöhle leuchten mit
      const lay = this.campLayout();
      for (const sp of lay?.spots ?? []) if (sp.kind !== 'tents') out.push([sp.x, cy, 16]);
      if (lay) g.mineDeco.campLights(out, lay, this.campLevel(), GROUND_Y + 30, -2);
    }
    g.mineDeco.shaftLights(out);
    for (const c of this.ultraFound) if (f.isAlive(c)) { const [x, y] = f.center(c); out.push([x, y, 16]); }
  }
}

/** Zum Testen und für die Karte: Werte für den Bau-Status */
export const BUILD_COSTS = {
  camp: { holz: CAMP_WOOD, zahnrad: CAMP_COGS, kristall: 0 },
  cable: { holz: CABLE_WOOD, zahnrad: CABLE_COGS, kristall: CABLE_CRYSTAL },
  deep: { holz: 0, zahnrad: DEEP_COGS, kristall: DEEP_CRYSTAL },
};
