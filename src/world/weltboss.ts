/**
 * Runde 50: der Boss jeder Welt nach dem Weltenbruch (Zahlen/Texte rein in data/weltboss.ts).
 * Läuft als Monster in `game.monsters` (Leben, Laufen, Jäger, Fallen, Klick, Zeichnen) mit eigenem Takt:
 * Vorwarnung → Wirkung seiner Welt (hilft beim Graben) → Schwäche (Krümel werfen von selbst, Klicks treffen stark).
 * Er tut keinem was. Geht er ungeschlagen (Zeit um, neues Feld), merkt sich der Lauf sein Rest-Leben und er kommt
 * nach WB_BACK Blöcken wieder. Ohne Weltenbruch passiert hier nichts.
 */
import { oreTxt } from '../coins';
import {
  WB_BACK, WB_BLOCKS, WB_EVERY, WB_FIRE_LEN, WB_FIRE_POWER, WB_GOLD_N, WB_GOLD_R, WB_HP, WB_JET_LEN, WB_JET_SOFT, WB_LIFE,
  WB_OMEN, WB_ORE_SEC, WB_PACKS, WB_RALLY_DMG, WB_RALLY_EVERY, WB_RALLY_MAX, WB_RALLY_R, WB_RING_DMG, WB_RING_R, WB_VINE_N,
  WB_WARN, WB_WEAK, trophyPow, wbRun, weltBossDue, weltBossOf, winWeltBoss, type WeltBossDef,
} from '../data/weltboss';
import { noteMoment } from '../data/recap';
import { sfx } from '../sfx';
import { BLOCK } from './field';
import type { Game } from './game';
import { glow } from './glow';
import { walkable, type Monster, type Monsters } from './monsters';
import { drawPixelRing } from './pixelfx';

const rnd = Math.random;
const PENTA = [1, 1.125, 1.25, 1.5, 1.6667, 2];

/** Takt eines Welt-Bosses (am Monster) */
export interface WbMon {
  /** bis zur nächsten Wirkung (s) */
  t: number;
  /** Vorwarnung läuft (s übrig, < 0 = nein) */
  warn: number;
  /** Schwäche läuft (s übrig, < 0 = nein) */
  weak: number;
  rally: number;
  /** Richtung und Zellen der Wirkung (für die Vorwarnung als Linie) */
  dir: number;
  line: number[];
}

/** kurzes Wort über dem Kopf, wenn die Schwäche beginnt */
const WEAK_WORD: Record<string, string> = { glocke: 'Krone offen!', gold: 'zählt Münzen ...', strahl: 'japst!', ranken: 'Blüte auf!', atem: 'kühlt ab ...' };
const ACT_WORD: Record<string, string[]> = {
  glocke: ['DONG!', 'BONG!'], gold: ['Ptui!', 'Gold!'], strahl: ['PLATSCH!', 'Fwusch!'], ranken: ['Wachst!', 'Blüht!'], atem: ['FAUCH!', 'Hhhaaa!'],
};

export class WeltBoss {
  private blocks = 0;
  constructor(private g: Game, private mon: Monsters) {}

  /** Ein Block ist gebrochen. true = der Welt-Boss kommt jetzt (dann kein anderes Monster). */
  onBreak(i: number): boolean {
    const g = this.g, f = g.field;
    if (this.mon.bossHere || this.mon.list.some(m => m.welt)) return false;
    const def = weltBossDue(g.s, f.depth(i));
    if (!def) return false;
    const r = wbRun(g.s);
    const need = r.hp < 1 ? WB_BACK : WB_BLOCKS;
    if (++this.blocks < need || !walkable(f, i)) return false;
    this.blocks = 0;
    this.spawn(def, i, r.hp);
    return true;
  }

  spawn(def: WeltBossDef, cell: number, hpFrac = 1) {
    const g = this.g, f = g.field, mon = this.mon;
    const [x, y] = f.center(cell);
    const maxHp = mon.baseHp() * def.type.hp * (1 + f.depth(cell) / 120) * WB_HP;
    const back = hpFrac < 1;
    mon.list.push({
      type: def.type, x, y, cell, next: cell, hp: maxHp * Math.max(0.05, Math.min(1, hpFrac)), maxHp, t: rnd() * 5, cd: 2.5, life: WB_LIFE, hurt: 0, stun: 0,
      dir: rnd() < 0.5 ? -1 : 1, dying: -1, burrow: -1, chasing: false, rise: WB_OMEN, boss: true, welt: def,
      wb: { t: WB_EVERY[0] * 0.5, warn: -1, weak: -1, rally: 0, dir: 1, line: [] }, kb: 0,
    });
    mon.bossHere = true;
    g.chips(x, y + 4, def.type.col[1], 10);
    if (!g.headless) mon.fx.crack(x, y + 6, WB_OMEN + 0.6, def.glow);
    g.rewards.toast({
      text: back ? `${def.name} kommt zurück!` : 'Die ganze Welt bebt ...',
      sub: back ? 'Sie hat sich nur ausgeruht. Ihr Leben bleibt, wo ihr aufgehört habt.' : 'Etwas Uraltes erwacht in dieser Welt.',
      life: 4, color: def.color, icon: 'monster',
    });
    if (g.onScreen(x, y)) sfx('heartbeat', 0.6);
  }

  /** Zum Ausprobieren (Konsole/Bilder): Boss der aktuellen Welt an Zelle `cell` rufen. */
  test(cell: number): boolean {
    const def = weltBossOf(this.g.s);
    if (!def || !walkable(this.g.field, cell)) return false;
    const old = this.mon.list.find(m => m.welt);
    if (old) { old.x = this.g.field.center(cell)[0]; old.y = this.g.field.center(cell)[1]; old.cell = old.next = cell; return true; }
    this.spawn(def, cell, 1);
    return true;
  }

  /** Ende des Bebens: er bricht heraus. */
  arrive(m: Monster) {
    const g = this.g, def = m.welt!, x = m.x, y = m.y;
    g.chips(x, y, def.type.col[0], 34);
    g.ring(x, y, def.color, 70);
    g.ring(x, y, '#ffe9c0', 40);
    g.sparkle(x, y - 10, 20);
    if (g.onScreen(x, y)) { g.shake = Math.max(g.shake, 5); sfx('epic', 0.6); }
    g.float(x, y - 48, def.name.toUpperCase(), def.color, 12);
    g.float(x, y - 36, def.title, '#ffffff', 8);
    const wins = g.s.welt.wbWins?.[def.welt] || 0;
    g.rewards.toast({
      text: `Welt-Boss: ${def.name}!`,
      sub: `${def.actText} ${def.weakText} Dann trifft alles viel stärker: Krümel in der Nähe werfen von selbst, ein Klick hilft kräftig. Er tut keinem was.` + (wins ? '' : ' Sieg = Urkristalle und eine Trophäe!'),
      life: 10, color: def.color, icon: 'monster', keep: true,
    });
  }

  /** Takt je Schritt. true = steht gerade (Vorwarnung oder Schwäche). */
  step(m: Monster, dt: number): boolean {
    const g = this.g, w = m.wb!;
    if (w.weak >= 0) {
      w.weak -= dt;
      this.rally(m, dt);
      if (w.weak < 0) { w.weak = -1; w.t = WB_EVERY[0] + rnd() * (WB_EVERY[1] - WB_EVERY[0]); }
      return true;
    }
    if (w.warn >= 0) {
      w.warn -= dt;
      if (!g.headless && rnd() < dt * 8) g.chips(m.x + (rnd() - 0.5) * 14, m.y + 5, m.type.col[1], 1);
      if (w.warn < 0) this.act(m);
      return true;
    }
    w.t -= dt;
    if (w.t <= 0) { this.prepare(m); return true; }
    return false;
  }

  /** Vorwarnung: Richtung und Ziel-Zellen festlegen, Warnzeichen zeigen. */
  private prepare(m: Monster) {
    const g = this.g, f = g.field, def = m.welt!, w = m.wb!;
    w.warn = WB_WARN;
    w.line = [];
    if (def.act === 'strahl' || def.act === 'atem') {
      // Linie in Blickrichtung, sonst in die andere, wenn dort mehr Steine sind
      const pick = (d: number) => this.row(m.cell, d, def.act === 'strahl' ? WB_JET_LEN : WB_FIRE_LEN);
      const a = pick(m.dir), b = pick(-m.dir);
      const useB = b.filter(i => f.isAlive(i)).length > a.filter(i => f.isAlive(i)).length;
      w.dir = useB ? -m.dir : m.dir;
      w.line = useB ? b : a;
      m.dir = w.dir;
    }
    if (!g.headless) {
      if (def.act === 'glocke') this.mon.fx.warn(m.x, m.y + 6, WB_RING_R * BLOCK, WB_WARN, def.color);
      if (g.onScreen(m.x, m.y) && rnd() < 0.6) g.float(m.x, m.y - 44, def.actName + ' ...', def.color, 7);
    }
  }

  /** Zellen einer Reihe ab dem Boss in Richtung d (der Gang selbst und die Steine dahinter). */
  private row(cell: number, d: number, len: number): number[] {
    const f = this.g.field, cx = f.x(cell), cy = f.y(cell), out: number[] = [];
    for (let s = 1; s <= len; s++) {
      const j = f.at(cx + d * s, cy);
      if (j < 0) break;
      if (f.isAlive(j) && f.isLocked(j) && !f.isMinable(j)) break;
      out.push(j);
    }
    return out;
  }

  /** Die Wirkung seiner Welt. Danach ist er schwach. */
  private act(m: Monster) {
    const g = this.g, f = g.field, def = m.welt!, w = m.wb!, st = g.st;
    w.warn = -1;
    m.atk = 0.5;
    const cx = f.x(m.cell), cy = f.y(m.cell), on = !g.headless && g.onScreen(m.x, m.y);
    const near = (r: number) => g.exposed().filter(i => Math.abs(f.x(i) - cx) <= r && Math.abs(f.y(i) - cy) <= r && g.regel.isPlain(i));
    const take = (list: number[], n: number) => { const out: number[] = []; while (out.length < n && list.length) out.push(list.splice(Math.floor(rnd() * list.length), 1)[0]); return out; };
    if (def.act === 'glocke') {
      const R = WB_RING_R;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        if (dx * dx + dy * dy > R * R + 1) continue;
        const j = f.at(cx + dx, cy + dy);
        if (j >= 0 && f.isAlive(j) && !f.isLocked(j) && g.field === f) g.hit(j, st.dmg * WB_RING_DMG);
      }
      g.regel.ringNear(cx, cy, R + 2);
      if (!g.headless) { g.ring(m.x, m.y, def.color, R * BLOCK); g.ring(m.x, m.y, '#f0e4ff', R * BLOCK * 0.6); g.chips(m.x, m.y - 10, '#d8c4ff', 10); }
      if (on) { sfx('klang', PENTA[2]); sfx('bell', 0.8); }
    } else if (def.act === 'gold') {
      const list = take(near(WB_GOLD_R), WB_GOLD_N);
      for (const i of list) {
        g.regel.gildAt(i);
        if (!g.headless) { const [x, y] = f.center(i); this.mon.fx.pebble(m.x, m.y - 14, x, y, '#ffd25a'); }
      }
      if (on) sfx('coin', 1.1);
    } else if (def.act === 'strahl') {
      let n = 0;
      for (const i of w.line) {
        if (!f.isAlive(i) || !f.isMinable(i)) continue;
        const a = f.anchor(i), fid = f.formOf(a);
        const hp = fid >= 0 ? f.forms[fid].cells.reduce((s, c) => s + Math.max(0, f.hp[c]), 0) : f.hp[a];
        g.hit(a, hp * WB_JET_SOFT + st.dmg * 2);
        if (++n >= 4) break;
      }
      if (!g.headless) for (const i of w.line) { const [x, y] = f.center(i); g.chips(x, y, '#9af0e0', 3); }
      if (on) sfx('flut');
    } else if (def.act === 'ranken') {
      for (const i of take(near(WB_GOLD_R), WB_VINE_N)) {
        g.regel.vineAt(i);
        if (!g.headless) { const [x, y] = f.center(i); g.chips(x, y, '#7ad08a', 4); }
      }
      if (on) sfx('ranke', PENTA[3]);
    } else {
      let n = 0;
      for (const i of w.line) {
        if (!f.isAlive(i)) continue;
        g.ignite(i, st.dmg * WB_FIRE_POWER, null);
        if (++n >= 4) break;
      }
      // Krümel in der Glutlinie springen kurz zur Seite (keiner kommt ins Grab)
      for (const k of g.krumel) {
        if (k.mode !== 'work' || k.kind === 'geist' || k.kind === 'jaeger') continue;
        if (Math.abs(k.y - m.y) < BLOCK && (k.x - m.x) * w.dir > 0 && Math.abs(k.x - m.x) < WB_FIRE_LEN * BLOCK) this.mon.flee(k, m);
      }
      if (!g.headless) for (const i of w.line) { const [x, y] = f.center(i); g.chips(x, y, '#ffb060', 3); }
      if (on) sfx('glimm', 0.8);
    }
    if (!g.headless) {
      const words = ACT_WORD[def.act];
      g.float(m.x, m.y - 44, words[Math.floor(rnd() * words.length)], def.color, 9);
      if (on) g.shake = Math.max(g.shake, 2);
    }
    // Schwäche beginnt
    w.weak = WB_WEAK;
    w.rally = 0.4;
    if (!g.headless) {
      g.float(m.x, m.y - 34, WEAK_WORD[def.act], '#ffe08a', 8);
      g.sparkle(m.x, m.y - 16, 8);
    }
  }

  /** In der Schwäche werfen Krümel in der Nähe Steinchen (sie graben dabei weiter). */
  private rally(m: Monster, dt: number) {
    const g = this.g, w = m.wb!;
    w.rally -= dt;
    while (w.rally <= 0 && m.dying < 0) {
      w.rally += WB_RALLY_EVERY * (0.85 + rnd() * 0.3);
      const r = WB_RALLY_R * BLOCK;
      let n = 0;
      for (const k of g.krumel) {
        if (n >= WB_RALLY_MAX || m.dying >= 0) break;
        if (k.mode !== 'work' || k.kind === 'geist' || Math.abs(k.x - m.x) > r || Math.abs(k.y - m.y) > r) continue;
        n++;
        this.mon.damage(m, g.power(k) * WB_RALLY_DMG, k);
        if (!g.headless) {
          this.mon.fx.pebble(k.x, k.y - 8, m.x + (rnd() - 0.5) * 14, m.y - 10);
          k.toss = Math.max(k.toss ?? 0, 0.3);
          if (rnd() < 0.12) g.float(k.x, k.y - 14, ['Jetzt!', 'Wirf!', 'Treffer!', 'Für die Welt!'][Math.floor(rnd() * 4)], '#ffe0a0', 6);
        }
      }
    }
  }

  /** Er geht ungeschlagen (Zeit um oder neues Feld): Rest-Leben merken, kommt wieder. */
  leave(m: Monster, quiet = false) {
    const g = this.g, r = wbRun(g.s), def = m.welt!;
    if (m.dying >= 0 || r.beaten) return;
    r.hp = Math.max(0.05, m.hp / m.maxHp);
    this.blocks = 0;
    if (quiet) return;
    g.float(m.x, m.y - 30, 'ruht sich aus ... kommt wieder', '#d8d0f0', 8);
    g.rewards.toast({ text: `${def.name} zieht sich zurück`, sub: `Noch ${Math.round(r.hp * 100)} % Leben. In ein paar Blöcken kommt ${def.name.split(' ').pop()} zurück.`, life: 5, color: def.color, icon: 'monster' });
  }

  /** Sieg: Urstaub/Urkristalle, viel Erz, Packs, Trophäe (Regel dieser Welt stärker). */
  defeat(m: Monster, by: { x: number; y: number } | null) {
    const g = this.g, s = g.s, def = m.welt!, ms = g.st.monster;
    const loot = winWeltBoss(s, def);
    s.monster.kills++;
    s.monster.bosses++;
    const out: string[] = [`+${loot.staub} Urstaub` + (loot.kristall ? ` (= ${loot.kristall} Urkristall${loot.kristall > 1 ? 'e' : ''})` : '')];
    if (s.oreRate > 0) {
      const v = s.oreRate * WB_ORE_SEC * ms.lootMult;
      g.addOre(v, m.x, m.y, true);
      out.push(`+${oreTxt(v)}`);
      g.float(m.x, m.y - 40, '+' + oreTxt(v), '#ffd166', 10);
    }
    s.packs += WB_PACKS; g.emitPack(); out.push(`${WB_PACKS} Packs`);
    const pow = Math.round((trophyPow(loot.wins) - 1) * 100);
    out.push(`Trophäe ${loot.wins}: Regel der Welt +${pow} %`);
    if (!g.headless) {
      g.float(m.x, m.y - 28, `+${loot.staub} Urstaub`, def.color, 10);
      let said = 0;
      for (const k of g.krumel) {
        if (said >= 5 || k.mode !== 'work' || Math.abs(k.x - m.x) > BLOCK * 8 || Math.abs(k.y - m.y) > BLOCK * 8) continue;
        g.float(k.x, k.y - 14 - said * 2, ['Geschafft!', 'Juhu!', 'Sieg!', 'Hurra!', 'Die Welt ist frei!'][said], '#ffe9a0', 7);
        said++;
      }
      this.mon.fx.hit(m.x, m.y - 10, def.color, 16);
      this.mon.fx.hit(m.x, m.y - 10, '#ffd166', 12);
    }
    g.confetti(m.x, m.y, 80);
    g.sparkle(m.x, m.y, 36);
    if (!g.wucht.schlag(m.x, m.y, def.color, 2)) g.ring(m.x, m.y, def.color, 90);
    if (g.onScreen(m.x, m.y)) g.shake = Math.max(g.shake, 6);
    for (const k of g.krumel) if (k.mode === 'work' && Math.abs(k.x - m.x) < BLOCK * 9 && Math.abs(k.y - m.y) < BLOCK * 9) k.party = 2.2;
    if (by && 'party' in by) (by as { party?: number }).party = 2.8;
    noteMoment(s, 'boss', `${def.name} besiegt`, 80, def.color);
    g.banner = { text: `WELT-BOSS BESIEGT: ${def.name}!`, sub: (loot.first ? 'Zum ersten Mal in dieser Welt! · ' : '') + out.join(' · '), life: 7, color: def.color };
    sfx('legendary');
  }

  /** Schaden-Faktor: in der Schwäche viel, sonst weniger. */
  weak(m: Monster): boolean { return (m.wb?.weak ?? -1) >= 0; }

  /** Vorwarnung als Linie am Boden und Schein in der Schwäche (vor dem Körper gezeichnet). */
  renderBack(ctx: CanvasRenderingContext2D, m: Monster) {
    const w = m.wb, def = m.welt!;
    if (!w || m.rise > 0 || m.dying >= 0) return;
    const f = this.g.field;
    if (w.warn >= 0 && w.line.length) {
      const p = 1 - w.warn / WB_WARN;
      ctx.fillStyle = def.color;
      for (let n = 0; n < w.line.length; n++) {
        const [x, y] = f.center(w.line[n]);
        // wächst vom Boss weg, ruhig (kein Blinken)
        const q = Math.max(0, Math.min(1, p * w.line.length * 1.4 - n));
        if (q <= 0) continue;
        ctx.globalAlpha = 0.35 + 0.4 * q;
        const yy = Math.round(y + 6);
        for (let k = -6; k <= 6; k += 3) ctx.fillRect(Math.round(x + k), yy, 2, 1);
        ctx.fillRect(Math.round(x - 1), yy - 1, 2, 1);
      }
      ctx.globalAlpha = 1;
    }
    if (w.weak >= 0) {
      const q = Math.min(1, w.weak / 0.6, (WB_WEAK - w.weak) / 0.4);
      glow(ctx, m.x, m.y - 10, 34 + Math.sin(m.t * 2.4) * 2, '255,214,120', 0.28 * q, 'soft');
      ctx.fillStyle = '#ffe08a';
      ctx.globalAlpha = 0.55 * q;
      drawPixelRing(ctx, Math.round(m.x), Math.round(m.y + 6), 16, 1);
      ctx.globalAlpha = 1;
    }
  }

  /** Über dem Kopf in der Schwäche: drei kleine goldene Funkel-Kreuze, die langsam kreisen. */
  renderFront(ctx: CanvasRenderingContext2D, m: Monster, top: number) {
    const w = m.wb;
    if (!w || w.weak < 0 || m.dying >= 0) return;
    const x = Math.round(m.x);
    for (let i = 0; i < 3; i++) {
      const a = m.t * 2 + i * 2.09, sx = Math.round(x + Math.cos(a) * 12), sy = Math.round(top + 6 + Math.sin(a) * 3);
      ctx.fillStyle = '#1a1226'; ctx.fillRect(sx - 2, sy - 1, 5, 3); ctx.fillRect(sx - 1, sy - 2, 3, 5);
      ctx.fillStyle = '#ffe08a'; ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3);
    }
  }
}
