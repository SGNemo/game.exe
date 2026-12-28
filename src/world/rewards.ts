// Belohnungen zur Laufzeit: XP-Kugeln aus abgebauten Blöcken, Spieler-Level-Up (gibt Packs),
// Krümel-Erfahrung und Ränge, Teamwork, Powerups im Feld, Glücksfunde, Meilensteine und
// besser sichtbarer Loot in den Blöcken. Zahlen und Formeln: data/rewards.ts.
import { DEMO } from '../data/demo';
import { handLate } from '../data/hand';
import { ORB_CROWD, ORB_R } from './crowd';
import { CalmLane } from '../data/calmtoast';
import { Buendel, istWichtig, routineArt } from '../data/meldruhe';
import { SLIM } from '../data/schlank';
import { boosted, CAPPED_SPECIALS } from '../data/specialcap';
import { oreTxt } from '../coins';
import { drawSprite, hasAnim, hasSheet, sheets } from '../assets';
import {
  addXp, blockXp, krumelLevel, krumelLvlMult, krumelXpFor, levelPacks, POWER_BY_ID, POWERS, powerValue, RANKS, rankOf,
  SPECIAL_XP, xpNeed, type PowerKind, PU_HAND,
} from '../data/rewards';
import { isUnlocked } from '../data/unlocks';
import { addFame, FAME_LEVELS, FAME_REASONS, fameDig, fameKey } from '../data/fame';
import { noteMoment } from '../data/recap';
import { shopNews } from '../data/shopnews';
import { fmt } from '../format';
import { sfx, wsfx } from '../sfx';
import { BLOCK, GROUND_Y } from './field';
import { FC } from './fc';
import type { Game, Krumel } from './game';
import { glow } from './glow';
import { ringPixels } from './pixelfx';
import { peekOk, peekSpot } from './orecalm';

const rnd = Math.random;
const MAX_ORBS = 140;
/** Sekunden, die das Rang-Abzeichen nach einem Aufstieg über dem Krümel bleibt. */
const BADGE_SEC = 8;
const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;

interface Orb { x: number; y: number; vx: number; vy: number; t: number; n: number; big: boolean }
/** Letzte Sekunden eines Powerups: Dauer, Farbe des warmen Scheins. */
const END_SEC = 6, END_RGB = '255,150,70', END_COLOR = '#ff9646';
/** Ende eines Powerups ohne Blinken: `warm` 0→1 (weich), `breath` langsames Atmen (alle 1,5 s), `show` blendet nur die letzte Sekunde aus. */
export function powerEnd(life: number): { warm: number; breath: number; show: number } {
  if (life >= END_SEC) return { warm: 0, breath: 0, show: 1 };
  const u = Math.min(1, (END_SEC - life) / 1.5);
  return { warm: u * u * (3 - 2 * u), breath: 0.5 - 0.5 * Math.cos((life / 1.5) * Math.PI * 2), show: 0.3 + 0.7 * Math.max(0, Math.min(1, life)) };
}

interface Power { kind: PowerKind; x: number; y: number; life: number; max: number; mega: boolean; ph: number; pop: number }
interface Active { t: number; max: number; value: number; mega: boolean }
/** badge = Spielzeit, bis zu der das Rang-Abzeichen nach einem Aufstieg über dem Kopf steht (nur Optik). */
interface KData { xp: number; lvl: number; slot: number; team: number; badge?: number }
interface Heart { x: number; y: number; life: number }
interface Burst { x: number; y: number; t: number; sheet: string; anim: string; scale: number; dur: number }
/** Eine Meldung für die Meldungs-Spur. life = Sekunden sichtbar (ohne Angabe 3,6). */
/** Anlass zum Feiern (nur Anzeige). step = Stufe des Meilensteins (0 = erste). */
export interface Celebrate { kind: 'level' | 'feat'; lvl?: number; step?: number; last?: boolean }
/** quiet: nur in den Verlauf, nicht in die Meldungs-Spur (ruhiger Anfang, Runde 39). */
/** quiet = nur Verlauf; keep = immer in der Spur (große Funde, Jackpots, Freischaltungen), sonst entscheidet `CalmLane`. */
export interface Toast { text: string; sub: string; color: string; icon?: string; life?: number; quiet?: boolean; keep?: boolean; /** Routine-Art für die Sammel-Meldung (data/meldruhe.ts) */ art?: string; /** Aussehen in der Spur */ look?: 'wichtig' | 'leise'; /** Runde 52: Klick auf die Meldung (z. B. Kamera hin) */ go?: () => void }

/** Meilensteine: Kennzahl, Schwellen, Text. Belohnung: ein Stück XP bis zum nächsten Level. */
const FEATS: { id: string; get: (g: Game) => number; steps: number[]; text: (v: number) => string }[] = [
  { id: 'blocks', get: g => g.s.totals.blocks, steps: [50, 250, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1e6, 2.5e6, 5e6, 1e7], text: v => `${fmt(v)} Blöcke abgebaut!` },
  { id: 'depth', get: g => g.s.totals.maxDepth, steps: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200, 250, 300, 400, 500], text: v => `Neuer Tiefenrekord: ${v} m!` },
  { id: 'layers', get: g => g.s.totals.layers, steps: [1, 3, 5, 10, 15, 20, 30, 40, 50, 75, 100, 150, 200], text: v => `${v} Ebenen geschafft!` },
  { id: 'packs', get: g => g.s.packsOpened, steps: [5, 10, 25, 50, 100, 200, 400, 750, 1000], text: v => `${v} Packs geöffnet!` },
  { id: 'shinies', get: g => g.s.totals.shinies, steps: [1, 3, 5, 10, 20, 40, 75, 100], text: v => `${v} Shiny-Krümel!` },
  { id: 'balls', get: g => g.s.totals.balls, steps: [100, 1000, 5000, 25000, 100000, 500000, 1e6, 5e6], text: v => `${fmt(v)} Kugeln gerollt!` },
];
const LOOT_ICON: Record<string, string> = { gold: 'gold', coin: 'gold', shard: 'shard', bomb: 'bomb', laser: 'bomb', treasure: 'chest', ultra: 'ultra' };
const LOOT_RGB: Record<string, string> = { gold: '255,209,102', coin: '255,209,102', shard: '255,138,208', bomb: '255,140,90', laser: '255,90,216', treasure: '240,208,112', ultra: '255,255,255' };

/** Anteil eines Levels pro Sekunde, solange man richtig feststeckt (0,08 pro Minute = 1 Level in ~12 Min). */
const STALL_XP = 0.08 / 60;
/** Erst nach so vielen Sekunden ohne neue Tiefe (normales Graben braucht für einen Meter auch mal ein paar Minuten). */
export const STALL_XP_AFTER = 600;

export class Rewards {
  orbs: Orb[] = [];
  powers: Power[] = [];
  active = new Map<PowerKind, Active>();
  hearts: Heart[] = [];
  bursts: Burst[] = [];
  /** Bildschirm-Ziel der XP-Kugeln (Mitte der XP-Leiste), setzt main.ts */
  hudXp = { x: 40, y: 100 };
  /** kurz aufleuchten, wenn XP ankommt (für die HUD-Leiste) */
  pulse = 0;
  private kd = new WeakMap<Krumel, KData>();
  private spawnT = 12; // das erste Powerup kommt schnell
  private teamT = 0;
  private saveT = 0;
  private featT = 0;
  private lastFollow: Krumel | null = null;
  private lastLayers = -1;
  private toastFns: ((t: Toast) => void)[] = [];
  private pendingXp = 0;

  constructor(private g: Game) {}

  onToast(fn: (t: Toast) => void) { this.toastFns.push(fn); }
  private calm = new CalmLane();
  private buendel = new Buendel();
  toast(t: Toast) {
    // 25.12.: ab Lauf 2 der schlanken Fassung Routine still und gesammelt, Wichtiges immer sichtbar
    if (SLIM && this.g.s.kern.count > 0 && !t.quiet && !t.go && !t.look) {
      const art = routineArt(t.text, t.art);
      if (istWichtig(t.text) || (t.keep && !art)) t = { ...t, keep: true, look: 'wichtig' };
      else if (art) { this.buendel.add(art, this.g.s.totals.playSec); t = { ...t, quiet: true }; }
    }
    // Runde 46: häufige/gleiche Meldungen nur in den Verlauf (Kritiker: 18-25 Meldungen in 20 s nach dem Laden)
    if (!t.quiet && !this.calm.pass(t.text, performance.now() / 1000, t.keep)) t = { ...t, quiet: true };
    for (const fn of this.toastFns) fn(t);
  }
  /** Runde 8: Meldung, wenn ein Krümel in die Ruhmeshalle kommt (erst, wenn die Halle freigeschaltet ist). */
  fameToast(name: string, why: keyof typeof FAME_REASONS) {
    if (!isUnlocked(this.g.s, 'ruhm')) return;
    const r = FAME_REASONS[why];
    this.toast({ text: `${name}: Ruhmeshalle!`, sub: `${r.name} · ${r.text}`, color: r.color, icon: 'feat' });
    // Runde 9: Ehrung an der Halle (Konfetti) und Ruhm-Bonus neu rechnen
    this.g.village.hallParty(r.color);
    this.g.refreshStats();
  }
  /** Runde 7 „alles belohnen“: die Anzeige (ui/juice.ts) hängt hier Feuerwerk und Zähler-Pops an. Nur Optik. */
  private partyFns: ((c: Celebrate) => void)[] = [];
  onCelebrate(fn: (c: Celebrate) => void) { this.partyFns.push(fn); }
  private celebrate(c: Celebrate) { for (const fn of this.partyFns) fn(c); }

  // ---------------- Boosts ----------------
  boost(id: PowerKind): number {
    const a = this.active.get(id);
    return a ? a.value : 0;
  }
  oreMult() { return this.boost('ore') || 1; }
  shardMult() { return this.boost('shards') || 1; }
  private xpMult() { return (this.boost('xp') || 1) * this.g.st.rewards.xpMult; }

  /** Schaden-Faktor eines Krümels: Level, Teamwork, Turbo-Hacke */
  powerMult(k: Krumel): number {
    const d = this.data(k);
    return krumelLvlMult(d.lvl) * (1 + this.g.st.rewards.team * d.team) * (this.boost('dmg') || 1);
  }

  // ---------------- Krümel-Erfahrung ----------------
  /** Erfahrung eines Krümels; beim ersten Mal aus dem Spielstand (Platz im Schwarm seiner Art). */
  data(k: Krumel): KData {
    let d = this.kd.get(k);
    if (d) return d;
    const used = new Set<number>();
    for (const o of this.g.krumel) if (o !== k && o.kind === k.kind) { const od = this.kd.get(o); if (od) used.add(od.slot); }
    let slot = 0;
    while (used.has(slot)) slot++;
    const xp = this.g.s.crew[k.kind]?.[slot] || 0;
    d = { xp, lvl: krumelLevel(xp), slot, team: 0 };
    this.kd.set(k, d);
    // Runde 8: alte Spielstände – wer schon hoch genug ist, kommt still in die Ruhmeshalle
    for (const [lv, why] of FAME_LEVELS) if (d.lvl >= lv) addFame(this.g.s, k.kind, slot, why, d.lvl);
    return d;
  }
  level(k: Krumel) { return this.data(k).lvl; }
  label(k: Krumel): string {
    const d = this.data(k), r = rankOf(d.lvl);
    return `Lv ${d.lvl}${r >= 0 ? ' · ' + RANKS[r].name : ''}`;
  }

  private giveKrumelXp(k: Krumel, n: number) {
    const d = this.data(k);
    d.xp += n * this.g.st.rewards.kxpMult;
    const lvl = krumelLevel(d.xp);
    if (lvl <= d.lvl) return;
    const before = rankOf(d.lvl);
    d.lvl = lvl;
    const r = rankOf(lvl);
    const g = this.g;
    k.party = Math.max(k.party, 1);
    if (r > before) {
      const rank = RANKS[r];
      d.badge = g.time + BADGE_SEC;
      g.float(k.x, k.y - 18, `${rank.name.toUpperCase()}!`, rank.color, 9);
      g.ring(k.x, k.y, rank.color, 26);
      this.burst(k.x, k.y - 4, 'fx_levelup', 'burst', 0.6);
      g.sparkle(k.x, k.y, 24);
      if (g.onScreen(k.x, k.y)) sfx('holo', 1.1);
      const name = g.nameOf(k);
      if (r >= 2 && this.xpOn()) this.toast({ text: `${name} ist ${rank.name}!`, sub: `Level ${lvl} · +${Math.round((krumelLvlMult(lvl) - 1) * 100)} % Schaden`, color: rank.color, icon: rank.anim });
      if (r >= 2) noteMoment(g.s, 'record', `${name} wurde ${rank.name}`, 12 + r * 6, rank.color);
      // Runde 8: Meister, Großmeister, Legende kommen in die Ruhmeshalle
      for (const [lv, why] of FAME_LEVELS) if (lvl >= lv && addFame(g.s, k.kind, d.slot, why, lvl)) this.fameToast(name, why);
    } else {
      g.float(k.x, k.y - 14, `LV ${lvl}!`, '#7aff9a', 7);
      g.sparkle(k.x, k.y, 8);
      if (g.onScreen(k.x, k.y)) wsfx('pip', 1.6);
    }
  }

  /** Einmal abgespielte Effekt-Animation (Level-Up-Stern, Powerup-Platzen) */
  burst(x: number, y: number, sheet: string, anim: string, scale = 1) {
    if (!hasAnim(sheet, anim) || this.bursts.length > 40) return;
    this.bursts.push({ x, y, t: 0, sheet, anim, scale, dur: 0.7 });
  }

  // ---------------- Abbau ----------------
  /** Ein Block ist zerbrochen. Gibt den Faktor für seinen Erz-Wert zurück (Erz-Rausch). */
  onBreak(i: number, x: number, y: number, special: string, giga: boolean, value: number, hitter: Krumel | null): number {
    const g = this.g, f = g.field, rs = g.st.rewards;
    const depth = f.depth(i);
    const kind = giga ? 'giga' : special;
    // Runde 36: gedeckelte Ding-Sonderblöcke geben entsprechend mehr XP (im Schnitt gleich)
    const spx = SPECIAL_XP[kind] || 1;
    let xp = blockXp(depth) * (!giga && (CAPPED_SPECIALS as readonly string[]).includes(kind) ? boosted(spx, f.spBoost) : spx) * this.xpMult();
    // Glücksfund: ein Block platzt mit viel XP und Erz
    const lucky = rnd() < rs.luckyBlock + (this.boost('luck') || 0);
    if (lucky) {
      xp *= 12;
      const bonus = value * this.oreMult() * 6;
      g.addOre(bonus, x, y, true);
      g.float(x, y - 16, 'GLÜCKSFUND!', '#9aff6a', 9);
      g.floatNum(x, y - 6, bonus, FC.ore, 7);
      g.ring(x, y, '#9aff6a', 24);
      g.sparkle(x, y, 18);
      if (g.onScreen(x, y)) sfx('coin', 1.3);
    }
    this.spawnOrbs(x, y, xp, lucky || !!special || giga);
    // Krümel-Erfahrung: der Abbauende voll, Helfer daneben ein Drittel
    if (hitter) {
      // Runde 9: Lebenslauf geehrter Krümel (Blöcke, Tiefe, Lieblings-Erz)
      const hd = this.data(hitter), fe = g.s.fame?.[fameKey(hitter.kind, hd.slot)];
      if (fe) fameDig(fe, giga ? 'giga' : f.ore(i), depth, hd.lvl);
      const kx = (1 + depth / 25) * (giga ? 4 : special ? 3 : 1) * (lucky ? 5 : 1);
      this.giveKrumelXp(hitter, kx);
      if (this.data(hitter).team > 0) {
        for (const o of g.krumel) {
          if (o === hitter || o.mode !== 'work' || !o.mining) continue;
          if (Math.abs(o.x - hitter.x) < BLOCK * 1.6 && Math.abs(o.y - hitter.y) < BLOCK * 1.6) this.giveKrumelXp(o, kx / 3);
        }
      }
    }
    const extra = this.boost('balls');
    if (extra && rnd() < extra) g.storeBall(value * this.oreMult(), x, y);
    return this.oreMult();
  }

  /** Runde 5: XP, Spieler-Level und Meilensteine kommen zusammen mit den Packs (vorher passiert genug). */
  private xpOn() { return isUnlocked(this.g.s, 'packs'); }

  private spawnOrbs(x: number, y: number, xp: number, big: boolean) {
    // Runde 6: Spieler-XP gibt es ab Spielstart (Level schalten den Laden Stück für Stück frei)
    // bei vielen Kugeln: XP direkt verbuchen, sonst eine bis drei Kugeln
    if (this.orbs.length >= MAX_ORBS) { this.pendingXp += xp; return; }
    // Runde 31: Blöcke außerhalb des Bildes schicken keine Kugeln quer durchs Dorf in den Himmel, die XP kommen direkt an
    if (!this.g.headless && !this.g.onScreen(x, y)) { this.pendingXp += xp; return; }
    // Runde 53: im Gedränge nicht noch mehr Kugeln, eine der frischen nimmt die XP mit (nichts geht verloren)
    if (!this.g.headless && this.g.crowdOn) {
      let near = 0, last: Orb | null = null;
      for (const o of this.orbs) if (o.t < 0.6 && Math.abs(o.x - x) < ORB_R && Math.abs(o.y - y) < ORB_R) { near++; last = o; }
      if (last && near >= ORB_CROWD) { last.n += xp; last.big ||= big; return; }
    }
    const n = big ? Math.min(6, 2 + Math.floor(xp / 10)) : 1;
    for (let k = 0; k < n; k++) {
      const a = rnd() * Math.PI * 2, sp = 30 + rnd() * 50;
      this.orbs.push({ x, y, vx: Math.cos(a) * sp, vy: -40 - rnd() * 50, t: 0, n: xp / n, big });
    }
  }

  /**
   * Runde 9: Steckt man fest (STALL_XP_AFTER s keine neue Tiefe), tröpfelt langsam Spieler-XP (STALL_XP eines
   * Levels pro Sekunde, ohne XP-Boni). So kommen auch ohne Abbau neue Laden-Stufen, und es gibt keine Sackgasse
   * "kein Abbau -> kein Level -> keine stärkeren Upgrades -> kein Abbau".
   */
  stallXp(dt: number) { this.gainXp(xpNeed(this.g.s.xp.lvl) * STALL_XP * dt); }
  private gainXp(n: number) {
    const s = this.g.s;
    const ups = addXp(s.xp, n);
    for (const lvl of ups) this.levelUp(lvl);
  }

  private levelUp(lvl: number) {
    const g = this.g, s = g.s;
    // vor der Pack-Freischaltung: Level-Up bringt nur Neues im Laden
    const packs = this.xpOn() ? levelPacks(lvl) : 0;
    s.packs += packs;
    if (packs) g.emitPack();
    g.luck.onLevelUp();
    const news = shopNews(s, lvl);
    // Runde 47 (Erster Eindruck): Level und „Neu im Laden“ in einer Meldung statt zwei gleichzeitig
    const newsTxt = news.length ? 'Neu im Laden: ' + news.slice(0, 3).join(' · ') + (news.length > 3 ? ` · +${news.length - 3}` : '') : '';
    const packTxt = packs ? `+${packs} Booster-${packs > 1 ? 'Packs' : 'Pack'}` : '';
    const sub = [packTxt, newsTxt].filter(Boolean).join(' · ') || `nächstes Level bei ${oreTxt(xpNeed(lvl), 'XP')}`;
    g.banner = { text: `LEVEL ${lvl}!`, sub, life: 3.2, color: '#7aff9a' };
    const [cx, cy] = g.toWorld(g.viewW / 2, g.viewH / 2);
    g.confetti(cx, cy, 90);
    this.burst(cx, cy, 'fx_levelup', 'burst', 3 / Math.max(0.5, g.zoom));
    g.shake = Math.max(g.shake, 5);
    for (const k of g.krumel) if (k.mode !== 'sleep' && rnd() < 0.6) k.party = 1.5 + rnd();
    sfx('levelup');
    this.celebrate({ kind: 'level', lvl });
  }

  // ---------------- Powerups ----------------
  private spawnPower() {
    const g = this.g, f = g.field, rs = g.st.rewards;
    if (this.powers.length >= rs.puMax || f.appear < 1) return;
    const lvl = g.s.xp.lvl;
    const pool = POWERS.filter(p => lvl >= p.minLvl);
    let r = rnd() * pool.reduce((a, p) => a + p.weight, 0), def = pool[0];
    for (const p of pool) { r -= p.weight; if (r <= 0) { def = p; break; } }
    // Platz: in einem offenen Stollen neben einem freiliegenden Block, sonst über dem Feld an der Oberfläche
    let x = 0, y = 0, ok = false;
    const ex = g.exposed();
    for (let n = 0; n < 20 && ex.length && !ok; n++) {
      const i = ex[Math.floor(rnd() * ex.length)];
      for (const j of f.neighbors(i)) {
        if (!f.isOpen(j)) continue;
        [x, y] = f.center(j);
        ok = true;
        break;
      }
    }
    if (!ok) { x = f.left + BLOCK * 2 + rnd() * (f.width - BLOCK * 4); y = GROUND_Y - 8; }
    const mega = rnd() < rs.puMega;
    this.powers.push({ kind: def.id, x, y, life: rs.puLife, max: rs.puLife, mega, ph: rnd() * 6, pop: 0.4 });
    g.ring(x, y, def.color, mega ? 30 : 18);
    g.sparkle(x, y, mega ? 16 : 8);
    if (g.onScreen(x, y)) wsfx('pip', 2);
  }

  private collect(p: Power, by: Krumel | null) {
    const g = this.g, rs = g.st.rewards, def = POWER_BY_ID[p.kind];
    const strength = rs.puPower * (p.mega ? 2 : 1);
    const dur = rs.puDur * (by ? 1 : PU_HAND * handLate(g.s.kern.count));
    const a = this.active.get(p.kind);
    const value = powerValue(p.kind, strength);
    if (a) {
      // gleiches Powerup nochmal: verlängern (bis dreifache Dauer) und das stärkere behalten
      a.t = Math.max(a.t, Math.min(rs.puDur * 4 * (by ? 1 : handLate(g.s.kern.count)), a.t + dur));
      a.max = Math.max(a.max, a.t);
      a.value = Math.max(a.value, value);
      a.mega ||= p.mega;
    } else this.active.set(p.kind, { t: dur, max: dur, value, mega: p.mega });
    g.ring(p.x, p.y, def.color, p.mega ? 44 : 28);
    this.burst(p.x, p.y, 'powerup', 'pop', p.mega ? 2 : 1.4);
    g.ring(p.x, p.y, '#ffffff', p.mega ? 24 : 14);
    g.sparkle(p.x, p.y, p.mega ? 40 : 18);
    g.float(p.x, p.y - 14, (p.mega ? 'MEGA-' : '') + def.name.toUpperCase() + '!', def.color, p.mega ? 10 : 8);
    g.float(p.x, p.y - 4, def.desc(strength), '#ffffff', 6);
    if (p.mega) { g.shake = Math.max(g.shake, 4); g.confetti(p.x, p.y, 40); }
    if (by) by.party = 1.2;
    sfx(p.mega ? 'epic' : 'coin', p.mega ? 1 : 1.6);
    this.toast({ text: (p.mega ? 'MEGA-' : '') + def.name, sub: `${def.desc(strength)} · ${Math.round(dur)} s${by ? '' : ' · selbst geschnappt!'}`, color: def.color, icon: 'pu_' + p.kind });
    p.life = 0;
  }

  /** Klick in Welt-Koordinaten: Powerups kann man auch selbst schnappen. */
  click(wx: number, wy: number): boolean {
    const r = BLOCK * 0.9 + 6 / this.g.zoom;
    for (const p of this.powers) {
      if (p.life > 0 && Math.abs(p.x - wx) < r && Math.abs(p.y - wy) < r) { this.collect(p, null); return true; }
    }
    return false;
  }

  // ---------------- Takt ----------------
  update(dt: number) {
    const g = this.g, s = g.s, rs = g.st.rewards;
    if (SLIM && s.kern.count > 0) {
      const sub = this.buendel.take(s.totals.playSec);
      if (sub) this.toast({ text: 'Unterwegs', sub, color: '#b9a8d8', life: 4, look: 'leise', keep: true }); // einmal je 10 min, nie verschluckt
    }
    // XP-Kugeln: kurz herausspringen, dann zur XP-Leiste fliegen
    if (this.pendingXp) { this.gainXp(this.pendingXp); this.pendingXp = 0; }
    if (this.orbs.length) {
      const [tx, ty] = g.toWorld(this.hudXp.x, this.hudXp.y);
      let got = 0;
      for (const o of this.orbs) {
        o.t += dt;
        if (o.t < 0.45) { o.x += o.vx * dt; o.y += o.vy * dt; o.vy += 160 * dt; o.vx *= 1 - dt * 2; }
        else {
          const k = Math.min(1, dt * (3 + (o.t - 0.45) * 14));
          o.x += (tx - o.x) * k;
          o.y += (ty - o.y) * k;
          if ((Math.abs(tx - o.x) + Math.abs(ty - o.y)) * g.zoom < 10 || o.t > 2.5) { got += o.n; o.n = 0; }
        }
      }
      if (got) { this.gainXp(got); this.pulse = 1; }
      this.orbs = this.orbs.filter(o => o.n > 0);
    }
    this.pulse = Math.max(0, this.pulse - dt * 3);

    // Ebene geschafft: Bonus-XP
    const layers = DEMO ? s.run.layers : s.totals.layers; // Demo: nachgewachsene Ebenen zählen nicht
    if (this.lastLayers >= 0 && layers > this.lastLayers) this.gainXp(xpNeed(s.xp.lvl) * 0.08 * this.xpMult());
    this.lastLayers = layers;

    // Powerups
    if (isUnlocked(s, 'powerups')) this.spawnT -= dt;
    if (this.spawnT <= 0) { this.spawnT = rs.puEvery * (0.7 + rnd() * 0.6); this.spawnPower(); }
    for (const p of this.powers) {
      p.life -= dt;
      p.pop = Math.max(0, p.pop - dt);
      if (p.life <= 0) continue;
      for (const k of g.krumel) {
        if (k.mode === 'sleep') continue;
        if (Math.abs(k.x - p.x) < 9 && Math.abs(k.y - p.y) < 11) { this.collect(p, k); break; }
      }
    }
    this.powers = this.powers.filter(p => p.life > 0);
    for (const [id, a] of this.active) { a.t -= dt; if (a.t <= 0) this.active.delete(id); }

    // Teamwork: wer gräbt direkt neben anderen? (alle 0,4 s neu zählen)
    this.teamT -= dt;
    if (this.teamT <= 0) {
      this.teamT = 0.4;
      const miners = g.krumel.filter(k => k.mode === 'work' && k.mining);
      for (const k of g.krumel) { const d = this.kd.get(k); if (d) d.team = 0; }
      for (let a = 0; a < miners.length; a++) {
        const ka = miners[a], da = this.data(ka);
        for (let b = a + 1; b < miners.length; b++) {
          const kb = miners[b];
          if (Math.abs(ka.x - kb.x) < BLOCK * 1.6 && Math.abs(ka.y - kb.y) < BLOCK * 1.6) {
            const db = this.data(kb);
            da.team = Math.min(3, da.team + 1);
            db.team = Math.min(3, db.team + 1);
            if (rnd() < 0.04 && this.hearts.length < 30 && g.inView(ka.x, ka.y)) this.hearts.push({ x: (ka.x + kb.x) / 2, y: Math.min(ka.y, kb.y) - 8, life: 1.2 });
          }
        }
      }
    }
    for (const b of this.bursts) b.t += dt;
    this.bursts = this.bursts.filter(b => b.t < b.dur);
    for (const h of this.hearts) { h.life -= dt; h.y -= dt * 10; }
    this.hearts = this.hearts.filter(h => h.life > 0);

    // Krümel-Erfahrung speichern (Platz je Art)
    this.saveT -= dt;
    if (this.saveT <= 0) {
      this.saveT = 2;
      for (const k of g.krumel) {
        const d = this.data(k);
        const arr = (s.crew[k.kind] ||= []);
        while (arr.length <= d.slot) arr.push(0);
        arr[d.slot] = Math.round(d.xp * 10) / 10;
      }
    }

    // Auto-Kamera: beim Wechsel Level und Rang des Krümels zeigen
    if (g.follow !== this.lastFollow) {
      this.lastFollow = g.follow;
      const k = g.follow;
      if (k) {
        const d = this.data(k);
        const r = rankOf(d.lvl);
        g.float(k.x, k.y - 8, this.label(k) + ` · ${Math.round(((d.xp - krumelXpFor(d.lvl)) / Math.max(1, krumelXpFor(d.lvl + 1) - krumelXpFor(d.lvl))) * 100)} %`, r >= 0 ? RANKS[r].color : '#7aff9a', 5);
      }
    }

    // Meilensteine
    if (this.xpOn()) this.featT -= dt;
    if (this.featT <= 0) {
      this.featT = 1;
      for (const ft of FEATS) {
        const v = ft.get(g), have = s.feats[ft.id] ?? -1;
        let idx = have;
        while (idx + 1 < ft.steps.length && v >= ft.steps[idx + 1]) idx++;
        if (idx <= have) continue;
        s.feats[ft.id] = idx;
        if (have < 0 && idx > 0 && s.totals.playSec > 60) { /* alter Spielstand: nur die letzte Stufe feiern */ }
        const bonus = xpNeed(s.xp.lvl) * 0.06;
        this.pendingXp += bonus;
        this.toast({ text: ft.text(ft.steps[idx]), sub: `Meilenstein · +${oreTxt(bonus, 'XP')}`, color: '#ffe08a', icon: 'feat' });
        const [cx, cy] = g.toWorld(g.viewW / 2, g.viewH * 0.3);
        g.confetti(cx, cy, 30);
        sfx('win', 1.2);
        this.celebrate({ kind: 'feat', step: idx, last: idx === ft.steps.length - 1 });
      }
    }
  }

  // ---------------- Zeichnen ----------------
  /** Lichtquellen für die Dunkelheit im Bau */
  lights(): [number, number, number][] {
    const out: [number, number, number][] = [];
    for (const p of this.powers) out.push([p.x, p.y, p.mega ? 60 : 42]);
    return out;
  }

  /** Lockt den Blick auf Blöcke mit Inhalt: Kugel-Symbol über Erz-Adern, Symbole über Spezial-Blöcken. */
  renderLoot(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, t = g.time;
    if (f.appear < 1 || g.zoom < 1.2) return;
    const ex = g.exposed();
    let n = 0;
    for (const i of ex) {
      const a = f.anchor(i);
      if (a !== i) continue;
      const sp = f.special[i], vein = f.vein[i];
      if (!sp && !vein) continue;
      if (g.fog.hidden(i)) continue; // Runde 18: im Nebel verrät nichts den Inhalt
      const [x, y] = f.center(i);
      if (!g.inView(x, y, 16)) continue;
      if (++n > 220) break;
      const ph = t * 1.1 + (i % 17); // Runde 11: ruhiger (weniger Blinken)
      if (sp && LOOT_ICON[sp]) {
        const bob = Math.sin(ph) * 1.5;
        glow(ctx, x, y, 14 + 1.5 * Math.sin(ph * 0.8), LOOT_RGB[sp], 0.3 + 0.06 * Math.sin(ph * 0.8));
        if (hasAnim('loot_glint', 'glint')) drawSprite(ctx, 'loot_glint', 'glint', t * 0.35 + (i % 7) * 0.13, x, y, { alpha: 0.45 });
        if (hasAnim('loot', LOOT_ICON[sp])) drawSprite(ctx, 'loot', LOOT_ICON[sp], t, x, y - 12 + bob, { smooth: true });
        else this.drawLootIcon(ctx, LOOT_ICON[sp], x, y - 12 + bob);
      } else if (vein && f.density[i] >= 1) {
        // Erz-Block: kleine Plinko-Kugel, die rausspitzt (dicke Adern größer und heller)
        const big = f.density[i] === 2;
        const hh = ((i + f.depth0 * 977) * 2654435761) >>> 0;
        // Runde 51: nicht mehr auf jedem Erz-Block an derselben Stelle (Punkt-Raster), `?guck=0` = alt
        let px = 4, py = -4;
        if (g.peekCalm) {
          if (!peekOk(f.density[i], hh, g.oreBodies.glows(f, i, hh))) continue;
          [px, py] = peekSpot(hh);
        }
        const s = Math.sin(ph);
        ctx.globalAlpha = big ? 0.9 : 0.6 + 0.12 * s; // immer da, atmet nur leicht (kein Ein-/Ausblinken)
        if (hasAnim('loot', 'ball')) drawSprite(ctx, 'loot', 'ball', t, x + px, y + py, { smooth: true, scale: big ? 1 : 0.7 });
        else {
          const r = big ? 2.5 : 1.8;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(x + px, y + py, r + 0.6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffd166';
          ctx.beginPath(); ctx.arc(x + px, y + py, r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        if (big) glow(ctx, x + px, y + py, 8, '255,209,102', 0.28 + 0.06 * s);
      }
    }
    // versteckte Schätze schimmern ab und zu durchs Gestein
    for (let i = 0; i < f.special.length; i++) {
      if (f.special[i] !== 'treasure' || f.exposed[i] || !f.isAlive(i) || g.fog.hidden(i)) continue;
      const w = Math.sin(t * 0.4 + i * 0.7);
      if (w < 0.85) continue;
      const [x, y] = f.center(i);
      if (!g.inView(x, y, 16)) continue;
      glow(ctx, x, y, 12, '240,208,112', (w - 0.85) * 2);
    }
  }

  private drawLootIcon(ctx: CanvasRenderingContext2D, icon: string, x: number, y: number) {
    const c: Record<string, [string, string]> = {
      gold: ['#ffd166', '#a8741a'], shard: ['#ff8ad0', '#8a3a6a'], bomb: ['#3a3048', '#ff8a4a'],
      chest: ['#c0803a', '#ffd166'], ultra: ['#ffffff', '#a8e8ff'],
    };
    const [a, b] = c[icon] || c.gold;
    ctx.fillStyle = '#120d1c';
    ctx.fillRect(x - 4, y - 4, 8, 8);
    ctx.fillStyle = b;
    ctx.fillRect(x - 3, y - 3, 6, 6);
    ctx.fillStyle = a;
    ctx.fillRect(x - 2, y - 2, 4, 4);
    if (icon === 'chest') { ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 3, y - 1, 6, 1); }
  }

  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, t = g.time, z = g.zoom;
    // Powerups: schweben und leuchten; kurz vor dem Ende warmer, langsam atmender Schein (kein Blinken)
    for (const p of this.powers) {
      if (!g.inView(p.x, p.y, 30)) continue;
      const def = POWER_BY_ID[p.kind];
      const end = powerEnd(p.life);
      const bob = Math.sin(t * 3 + p.ph) * 2;
      const sc = (p.mega ? 1.4 : 1) * (1 + p.pop * 1.2);
      glow(ctx, p.x, p.y + bob, (p.mega ? 26 : 18) + 3 * Math.sin(t * 5 + p.ph), def.rgb, 0.7 * (1 - 0.75 * end.warm) * end.show);
      if (end.warm > 0) glow(ctx, p.x, p.y + bob, (p.mega ? 34 : 25) + 4 * end.breath, END_RGB, end.warm * (0.35 + 0.5 * end.breath) * end.show);
      if (p.mega) glow(ctx, p.x, p.y + bob, 30, '255,255,255', (0.12 + 0.08 * Math.sin(t * 8)) * end.show);
      ctx.globalAlpha = end.show;
      if (hasAnim('powerup', p.kind)) drawSprite(ctx, 'powerup', p.kind, t, p.x, p.y + bob, { smooth: true, scale: sc });
      else this.drawPowerIcon(ctx, p.kind, p.x, p.y + bob, sc);
      // Restzeit als Ring aus Pixeln: dunkle Rinne, farbig ist, was noch übrig ist (ab oben im Uhrzeigersinn)
      const rx = Math.round(p.x), ry = Math.round(p.y + bob), left = p.life / p.max;
      const ring = ringPixels(11 * sc);
      ctx.fillStyle = '#120c1c'; ctx.globalAlpha = 0.6 * end.show; ctx.beginPath();
      for (const [x, y] of ring) ctx.rect(rx + x, ry + y, 1, 1);
      ctx.fill();
      if (end.warm > 0) { // gleich vorbei: der ganze Ring glimmt warm auf und ab
        ctx.fillStyle = END_COLOR; ctx.globalAlpha = end.warm * (0.25 + 0.6 * end.breath) * end.show; ctx.beginPath();
        for (const [x, y] of ring) ctx.rect(rx + x, ry + y, 1, 1);
        ctx.fill();
      }
      ctx.fillStyle = def.color; ctx.globalAlpha = 0.85 * end.show; ctx.beginPath();
      for (const [x, y] of ring) if ((Math.atan2(x, -y) / (Math.PI * 2) + 1) % 1 < left) ctx.rect(rx + x, ry + y, 1, 1);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // XP-Kugeln
    for (const o of this.orbs) {
      if (!g.inView(o.x, o.y, 8)) continue;
      glow(ctx, o.x, o.y, o.big ? 8 : 5, '122,255,154', 0.3);
      // Runde 31: klare Pixel (kein weich gezeichnetes Bild), kleine Kugeln als 3er-Pixel
      if (o.big && hasAnim('xp', 'orb')) drawSprite(ctx, 'xp', 'orb', t + o.n, Math.round(o.x), Math.round(o.y));
      else {
        const ox = Math.round(o.x), oy = Math.round(o.y);
        ctx.fillStyle = '#3ad86a';
        ctx.fillRect(ox - 1, oy - 1, 3, 3);
        ctx.fillStyle = '#d8ffe0';
        ctx.fillRect(ox - 1, oy - 1, 1, 1);
      }
    }
    // Effekt-Animationen
    for (const b of this.bursts) {
      const n = sheets[b.sheet]?.animations[b.anim]?.frames.length || 1;
      drawSprite(ctx, b.sheet, b.anim, 0, b.x, b.y, { frame: Math.min(n - 1, Math.floor((b.t / b.dur) * n)), scale: b.scale, smooth: true });
    }
    // Teamwork-Herzchen
    for (const h of this.hearts) {
      ctx.globalAlpha = Math.min(1, h.life * 2);
      this.drawHeart(ctx, h.x, h.y);
    }
    ctx.globalAlpha = 1;
    // Rang-Abzeichen (0.10.92, Wunsch der Person: nicht mehr über jedem Krümel): nur kurz nach einem Aufstieg
    // und beim Krümel, dem die Kamera gerade folgt
    if (z >= 2) {
      for (const k of g.krumel) {
        if (k.mode === 'sleep' || !g.inView(k.x, k.y, 12)) continue;
        const d = this.kd.get(k);
        if (!d) continue;
        const r = rankOf(d.lvl);
        if (r < 0) continue;
        const fade = k === g.follow ? 1 : clamp(((d.badge ?? 0) - g.time) / 1.5, 0, 1);
        if (fade <= 0) continue;
        const rank = RANKS[r];
        const y = k.y - 14 + Math.sin(t * 2 + k.x) * 0.5;
        ctx.globalAlpha = fade;
        if (hasAnim('rank_badge', rank.anim)) drawSprite(ctx, 'rank_badge', rank.anim, t, k.x, y, { smooth: true, scale: 0.75 });
        else if (hasSheet('rank_badge')) drawSprite(ctx, 'rank_badge', 'lvl', t, k.x, y, { smooth: true, scale: 0.75, frame: r });
        else {
          ctx.fillStyle = '#120d1c';
          ctx.fillRect(k.x - 2.5, y - 2.5, 5, 5);
          ctx.fillStyle = r === 4 ? `hsl(${(t * 120) % 360},90%,70%)` : rank.color;
          ctx.fillRect(k.x - 1.5, y - 1.5, 3, 3);
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  private drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number) {
    // Leistung: ein Pfad statt 16 fillRect je Herz, nur im Bild
    if (!this.g.inView(x, y, 4)) return;
    if (!heartPath) {
      heartPath = new Path2D();
      for (const [dx, dy] of HEART_PX) heartPath.rect(dx * 0.8, dy * 0.8, 0.9, 0.9);
    }
    ctx.fillStyle = '#ff6a9a';
    ctx.translate(Math.round(x), Math.round(y));
    ctx.fill(heartPath);
    ctx.translate(-Math.round(x), -Math.round(y));
  }

  /** Ersatz-Icon, bis die Grafik da ist: Kreis in der Powerup-Farbe mit Symbol. */
  private drawPowerIcon(ctx: CanvasRenderingContext2D, kind: PowerKind, x: number, y: number, sc: number) {
    const def = POWER_BY_ID[kind];
    const r = 6 * sc;
    ctx.fillStyle = '#120d1c';
    ctx.beginPath(); ctx.arc(x, y, r + 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.6;
    ctx.fillRect(x - r * 0.5, y - r * 0.6, r * 0.4, r * 0.3);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#120d1c';
    ctx.font = `${Math.round(8 * sc)}px Silkscreen, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const sym: Record<PowerKind, string> = { ore: '$', dmg: '!', xp: 'XP', balls: 'o', shards: '*', luck: '+' };
    ctx.fillText(sym[kind], x, y + 0.5);
  }
}

const HEART_PX = [[-2, -1], [-1, -2], [1, -2], [2, -1], [-2, 0], [-1, 0], [0, -1], [0, 0], [1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2], [-1, -1], [1, -1]];
let heartPath: Path2D | null = null;
