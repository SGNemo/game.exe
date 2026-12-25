// Kuriositäten (Easter Eggs) in der Welt: selten ein Block mit etwas Seltsamem darin, Meilenstein-Funde
// (Level, Kernbruch) und die Zeitkabine, die kurz im Stollen auftaucht. Daten und Regeln: data/curios.ts.
// Bewusst leise: ein Fund = Glitzern, das Ding schwebt hoch, eine Meldung. Kein Fenster, das das Spiel anhält.
import { SLIM } from '../data/schlank';
import { drawSprite, hasAnim } from '../assets';
import { completedCount } from '../data/cosmos';
import {
  AMBIENT_EVERY, AMBIENT_STAY, CAMP_STAY, COSMOS_STAY, CURIO_BY_ID, CURIO_GAP_MILESTONE, CURIOS, curioCount, curioReady, dueMilestone,
  EVENT_EVERY, JUKEBOX_CHANCE, pickDigCurio, CAL_SEEN, dateCurios, POKE_GAP, POKE_NEED, PLINKO_EVERY, PLINKO_STAY, SKY_EVERY, SKY_STAY, type CurioDef, type CurioWhere,
} from '../data/curios';
import { wonderKinds } from '../data/wonders';
import { SPACE_Y } from './cosmos';
import { noteMoment } from '../data/recap';
import { sfx } from '../sfx';
import { BLOCK, GROUND_Y, type Field } from './field';
import { glow } from './glow';
import { PEG_DY } from './layout';
import type { Game } from './game';

const rnd = Math.random;

interface Pop { x: number; y: number; t: number; id: string }
interface Ambient { x: number; y: number; t: number; id: string }
/** Runde 10: Fahrrad vor dem Mond (Weg relativ zum Mond) und Kreis auf dem Nagelbrett */
interface Flyer { t: number; id: string; x: number; y: number; dir: number; row: number; chomp: number }

/** Zeichnet ein Kuriositäten-Icon (Sprite oder einfacher Platzhalter). */
function drawCurio(ctx: CanvasRenderingContext2D, id: string, t: number, x: number, y: number, alpha = 1, scale = 1) {
  if (hasAnim('curio', id)) { drawSprite(ctx, 'curio', id, t, x, y, { alpha, scale }); return; }
  const d = CURIO_BY_ID[id];
  ctx.globalAlpha = alpha;
  ctx.fillStyle = d?.color || '#fff';
  ctx.fillRect(Math.round(x - 3 * scale), Math.round(y - 3 * scale), Math.round(6 * scale), Math.round(6 * scale));
  ctx.globalAlpha = 1;
}

export class Curios {
  private lastField: Field | null = null;
  private pops: Pop[] = [];
  private amb: Ambient | null = null;
  /** Sekunden bis zum nächsten Versuch der Zeitkabine */
  private ambT = AMBIENT_EVERY * (0.5 + rnd());
  private chk = 0;
  private sky: Flyer | null = null;
  private skyT = SKY_EVERY * (0.4 + rnd());
  private pl: Flyer | null = null;
  private plT = PLINKO_EVERY * (0.4 + rnd());
  /** Runde 14: neue Orte – ab welcher Spielzeit (s) der Ort wieder dran ist (nur diese Sitzung, nicht gespeichert). */
  private due: Partial<Record<CurioWhere, number>> = {};
  /** Fund im All (schwebt quer durchs Bild) */
  private cos: Flyer | null = null;
  /** Fund im Basislager (steht am Feuer) */
  private camp: Ambient | null = null;
  /** Runde 38: Kalender-Fund neben der Statue (t = Zeit im Bild) */
  private cal: Ambient | null = null;
  private calChk = 0;
  /** Runde 38: Klick-Reaktionen – wer zuletzt angestupst wurde, wie oft, Zeit seit dem letzten Stupser */
  private pokeKey: unknown = null;
  private pokeN = 0;
  private pokeT = 0;

  constructor(private g: Game) {}

  private get c() { return this.g.s.curio; }

  update(dt: number) {
    const g = this.g;
    if (g.field !== this.lastField) {
      this.lastField = g.field;
      this.amb = null;
      // frisches Feld: vielleicht steckt etwas drin (geladene Felder haben ihren Block schon)
      if (g.field.appear < 1) { this.c.next = ''; this.seed(g.field); }
    }
    // Meilensteine (Level, Kernbruch): einmal pro Sekunde prüfen
    this.chk += dt;
    if (this.chk >= 1) {
      this.chk -= 1;
      const id = dueMilestone(g.s);
      if (id) {
        const k = g.krumel.length ? g.krumel[Math.floor(rnd() * g.krumel.length)] : null;
        const [x, y] = k ? [k.x, k.y] : [(g.field.shaftX0 + g.field.shaftX1) / 2, 0];
        this.find(id, x, y, k ? g.nameOf(k) : undefined);
      }
    }
    this.updateAmbient(dt);
    this.updateSky(dt);
    this.updatePlinko(dt);
    this.updateCosmos(dt);
    this.updateCamp(dt);
    this.updateCal(dt);
    this.pokeT += dt;
    for (const p of this.pops) p.t += dt;
    if (this.pops.length) this.pops = this.pops.filter(p => p.t < 3);
  }

  // ---------------- Block-Kuriositäten ----------------
  /** Neues Feld: höchstens ein Kuriositäten-Block, selten (Abstand und Chance in data/curios.ts). */
  seed(f: Field) {
    const s = this.g.s;
    const d1 = f.rowDepth(f.rows - 1) + 1;
    const pick = pickDigCurio(this.c, f.depth0, d1, s.totals.playSec || 0, rnd(), rnd());
    if (!pick) return;
    const def = CURIO_BY_ID[pick.id];
    for (let tries = 0; tries < 300; tries++) {
      let y: number;
      if (pick.at !== undefined) {
        // feste Tiefe: die Reihe, die genau diese Tiefe hat
        const rows: number[] = [];
        for (let r = 2; r < f.rows; r++) if (f.rowDepth(r) === pick.at) rows.push(r);
        if (!rows.length) for (let r = 2; r < f.rows; r++) if (f.rowDepth(r) >= pick.at) { rows.push(r); break; }
        if (!rows.length) return;
        y = rows[Math.floor(rnd() * rows.length)];
      } else {
        y = Math.floor(2 + (f.rows - 2) * (0.3 + 0.7 * rnd()));
        if (f.rowDepth(y) < (def.minDepth || 0)) continue;
      }
      const i = f.at(Math.floor(rnd() * f.cols), Math.min(f.rows - 1, y));
      if (i < 0 || !f.isMinable(i) || f.special[i] || f.link[i] >= 0 || f.isGiga(i) || f.formOf(i) >= 0) continue;
      if (f.sideOf(i)) continue; // nicht in Seitenstollen hinter Schluchten
      f.special[i] = 'curio';
      this.c.next = pick.id;
      return;
    }
  }

  /** Ein Kuriositäten-Block ist zerbrochen. */
  onBreak(x: number, y: number) {
    const g = this.g;
    let id = this.c.next;
    if (!id || this.c.found[id]) {
      // geladenes Feld ohne gemerkte Kuriosität: irgendeine passende, die noch fehlt
      const open = CURIOS.filter(d => d.where === 'dig' && curioReady(this.c, d) && (d.at ?? d.minDepth ?? 0) <= g.field.rowDepth(g.field.rows - 1) + 1);
      id = open.length ? open[Math.floor(rnd() * open.length)].id : '';
    }
    this.c.next = '';
    if (id) this.find(id, x, y, g.hitter ? g.nameOf(g.hitter) : undefined);
  }

  // ---------------- Fund ----------------
  find(id: string, x: number, y: number, by?: string) {
    if (SLIM) return; // schlanke Fassung: keine Kuriositäten
    const g = this.g, c = this.c, d = CURIO_BY_ID[id];
    if (!d || c.found[id]) return;
    c.found[id] = Date.now();
    if (by) c.by[id] = by;
    c.last = g.s.totals.playSec || 0;
    g.refreshStats();
    g.emit('stats');
    noteMoment(g.s, 'relic', `Kuriosität: ${d.name}`, 30, d.color);
    if (g.headless) return;
    this.pops.push({ x, y, t: 0, id });
    g.ring(x, y, d.color, 22);
    g.sparkle(x, y, 18);
    g.float(x, y - 22, d.shout || 'KURIOS!', d.color, 9);
    if (g.onScreen(x, y)) sfx('holo', 0.9);
    const n = curioCount(g.s);
    g.rewards.toast({
      text: `Kuriosität gefunden: ${d.name}`,
      sub: `${n === 1 ? 'Was ist das denn? Steht jetzt im Regal am Forscherhaus im Dorf.' : `Schon ${n} von ${CURIOS.length} gefunden. Das Regal am Forscherhaus wirkt stärker.`}`,
      color: d.color, icon: 'special', life: 7,
    });
  }

  // ---------------- Zeitkabine (Ambiente) ----------------
  private updateAmbient(dt: number) {
    const g = this.g;
    if (this.amb) {
      this.amb.t += dt;
      if (this.amb.t >= AMBIENT_STAY) {
        // verpasst: verschwindet mit einem Wwwrrr, kommt irgendwann wieder
        if (!g.headless && g.onScreen(this.amb.x, this.amb.y)) {
          const hase = this.amb.id === 'eilhase';
          g.float(this.amb.x, this.amb.y - 18, hase ? 'Zu spät!' : 'Wwwrrr…', hase ? '#f2e6d0' : '#5aa2ff', 7);
          sfx(hase ? 'pop' : 'portal');
        }
        this.amb = null;
      }
      return;
    }
    if (g.headless) return; // nur wer zuschaut, kann sie sehen
    const open = CURIOS.filter(d => d.where === 'ambient' && curioReady(this.c, d) && (g.s.totals.maxDepth || 0) >= (d.need || 0));
    if (!open.length) return;
    this.ambT -= dt;
    if (this.ambT > 0) return;
    const spot = this.ambientSpot();
    if (!spot) { this.ambT = 30; return; }
    this.ambT = AMBIENT_EVERY * (0.6 + 0.8 * rnd());
    this.amb = { x: spot[0], y: spot[1], t: 0, id: open[Math.floor(rnd() * open.length)].id };
    sfx('portal');
  }

  /** Freier Platz im Stollen mit Boden darunter, gerade im Bild. */
  private ambientSpot(): [number, number] | null {
    const g = this.g, f = g.field;
    const cand: number[] = [];
    for (let i = 0; i < f.hp.length; i++) {
      if (f.isAlive(i) || f.build[i] || f.y(i) < 1) continue;
      const below = f.at(f.x(i), f.y(i) + 1), above = f.at(f.x(i), f.y(i) - 1);
      if (below < 0 || !(f.isAlive(below) || f.solid[below])) continue;
      if (above >= 0 && f.build[above]) continue;
      const [x, y] = f.center(i);
      if (g.onScreen(x, y)) cand.push(i);
    }
    if (!cand.length) return null;
    const [x, y] = f.center(cand[Math.floor(rnd() * cand.length)]);
    return [x, y + BLOCK / 2 - 8];
  }

  /** Klick auf die Zeitkabine. */
  click(x: number, y: number): boolean {
    const cl = this.cal;
    if (cl && Math.abs(x - cl.x) < 12 && Math.abs(y - cl.y) < 12) {
      this.cal = null;
      const k = this.nearest(x, y);
      this.find(cl.id, cl.x, cl.y, k ? this.g.nameOf(k) : undefined);
      return true;
    }
    if (this.clickFlyer(this.sky, x, y, 18)) { this.sky = null; return true; }
    if (this.clickFlyer(this.cos, x, y, 28)) { this.cos = null; return true; }
    const cp = this.camp;
    if (cp && Math.abs(x - cp.x) < 12 && Math.abs(y - cp.y) < 12) { this.camp = null; this.campFind(cp); return true; }
    if (this.clickFlyer(this.pl, x, y, 12)) { this.pl = null; return true; }
    const a = this.amb;
    if (!a || Math.abs(x - a.x) > 10 || Math.abs(y - a.y) > 12) return false;
    this.amb = null;
    const g = this.g;
    const k = g.krumel.length ? g.krumel.reduce((b, q) => (Math.hypot(q.x - x, q.y - y) < Math.hypot(b.x - x, b.y - y) ? q : b)) : null;
    this.find(a.id, a.x, a.y, k ? g.nameOf(k) : undefined);
    sfx('portal');
    return true;
  }

  // ---------------- Runde 38: Klick-Reaktionen ----------------
  /**
   * Jeder Klick in die Welt (aus game.click, vor allem anderen; nimmt den Klick nie weg).
   * Oft hintereinander auf denselben Krümel bzw. auf den Mond = kleine Reaktion, am Ende eine Kuriosität.
   */
  poke(x: number, y: number) {
    const g = this.g;
    if (g.headless) return;
    const depth = g.s.totals.maxDepth || 0;
    const open = CURIOS.filter(d => d.where === 'click' && curioReady(this.c, d) && depth >= (d.need || 0));
    if (!open.length) return;
    let key: unknown = null, kind: 'krumel' | 'moon' | null = null, px = x, py = y;
    const m = g.sky.moon;
    if (m && m[2] > 0.5 && Math.hypot(x - m[0], y - m[1]) < 17 && open.some(d => d.poke === 'moon')) { key = 'moon'; kind = 'moon'; px = m[0]; py = m[1] - 18; }
    else if (open.some(d => d.poke === 'krumel')) {
      let best = 10;
      for (const k of g.krumel) {
        const dd = Math.hypot(k.x - x, k.y - 5 - y);
        if (dd < best) { best = dd; key = k; px = k.x; py = k.y - 16; }
      }
      if (key) kind = 'krumel';
    }
    if (!kind) { this.pokeN = 0; return; }
    if (key !== this.pokeKey || this.pokeT > POKE_GAP) this.pokeN = 0;
    this.pokeKey = key;
    this.pokeT = 0;
    this.pokeN++;
    const need = POKE_NEED[kind], n = this.pokeN;
    const d = open.find(q => q.poke === kind)!;
    if (n >= need) {
      this.pokeN = 0;
      this.pokeKey = null;
      const by = kind === 'krumel' ? g.nameOf(key as Parameters<Game['nameOf']>[0]) : (() => { const k = this.nearest(px, GROUND_Y); return k ? g.nameOf(k) : undefined; })();
      this.find(d.id, px, py, by);
      return;
    }
    // kleine Reaktion, damit man merkt: da passiert etwas (nicht bei jedem Klick)
    const say = kind === 'krumel'
      ? ({ 3: 'Hm?', 5: 'Ja, bitte?', 6: 'Ich arbeite doch!', 7: 'Hör auf zu stupsen!' } as Record<number, string>)[n]
      : ({ 3: 'tock', 5: 'tock tock', 6: '…kicher' } as Record<number, string>)[n];
    if (say) g.float(px, py, say, kind === 'krumel' ? '#ffe9a8' : '#f2e6d0', 7);
  }

  // ---------------- Runde 38: Kalender-Fund neben der Statue ----------------
  private updateCal(dt: number) {
    const g = this.g;
    if (g.headless) return;
    const c = this.cal;
    if (c) {
      if (g.onScreen(c.x, c.y)) c.t += dt;
      if (c.t >= CAL_SEEN) {
        // lange genug angeschaut: ein Krümel hebt ihn auf
        this.cal = null;
        const k = this.nearest(c.x, c.y);
        this.find(c.id, c.x, c.y, k ? g.nameOf(k) : undefined);
      }
      return;
    }
    this.calChk -= dt;
    if (this.calChk > 0) return;
    this.calChk = 30;
    const open = dateCurios(this.c, g.s.totals.maxDepth || 0, new Date());
    if (!open.length) return;
    const st = g.village.props.find(p => p.kind === 'statue');
    if (!st) return;
    this.cal = { x: st.x + st.w / 2 + 9, y: GROUND_Y - 8, t: 0, id: open[0].id };
  }

  // ---------------- Runde 10: Fahrrad vor dem Mond ----------------
  private openOf(where: 'sky' | 'plinko') {
    const g = this.g;
    return CURIOS.filter(d => d.where === where && curioReady(this.c, d) && (g.s.totals.maxDepth || 0) >= (d.need || 0));
  }

  private updateSky(dt: number) {
    const g = this.g;
    if (this.sky) {
      const m = g.sky.moon;
      this.sky.t += dt;
      if (m) { const k = this.sky.t / SKY_STAY; this.sky.x = m[0] + (k - 0.5) * 240; this.sky.y = m[1] + 30 - Math.sin(k * Math.PI) * 34; }
      if (this.sky.t >= SKY_STAY || !m) this.sky = null;
      return;
    }
    if (g.headless) return;
    const open = this.openOf('sky');
    if (!open.length) return;
    this.skyT -= dt;
    if (this.skyT > 0) return;
    const m = g.sky.moon;
    // nur, wenn der Mond hell und im Bild ist (sonst bald wieder versuchen)
    if (!m || m[2] < 0.9 || !g.onScreen(m[0], m[1])) { this.skyT = 20; return; }
    this.skyT = SKY_EVERY * (0.6 + 0.8 * rnd());
    this.sky = { t: 0, id: open[0].id, x: m[0] - 120, y: m[1] + 30, dir: 1, row: 0, chomp: 0 };
  }

  // ---------------- Runde 10: Kreis auf dem Nagelbrett ----------------
  private updatePlinko(dt: number) {
    const g = this.g;
    const p = this.pl;
    if (p) {
      p.t += dt;
      const k = p.t / PLINKO_STAY, w = g.boardRight - g.boardLeft + 40;
      p.x = p.dir > 0 ? g.boardLeft - 20 + k * w : g.boardRight + 20 - k * w;
      p.y = g.boardTop + 12 + p.row * PEG_DY + PEG_DY / 2;
      p.chomp -= dt;
      if (p.chomp <= 0) {
        p.chomp = 2.2;
        if (g.onScreen(p.x, p.y)) g.float(p.x, p.y - 10, 'mampf', '#ffe14a', 6);
      }
      if (p.t >= PLINKO_STAY) this.pl = null;
      return;
    }
    if (g.headless) return;
    const open = this.openOf('plinko');
    if (!open.length) return;
    this.plT -= dt;
    if (this.plT > 0) return;
    const cx = (g.boardLeft + g.boardRight) / 2, cy = g.boardTop + 60;
    if (!g.onScreen(cx, cy)) { this.plT = 20; return; }
    this.plT = PLINKO_EVERY * (0.6 + 0.8 * rnd());
    this.pl = { t: 0, id: open[0].id, x: 0, y: 0, dir: rnd() < 0.5 ? 1 : -1, row: 1 + Math.floor(rnd() * 4), chomp: 0.5 };
  }

  private clickFlyer(f: Flyer | null, x: number, y: number, r: number): boolean {
    if (!f || Math.abs(x - f.x) > r || Math.abs(y - f.y) > r) return false;
    const g = this.g;
    const k = g.krumel.length ? g.krumel[Math.floor(rnd() * g.krumel.length)] : null;
    this.find(f.id, f.x, f.y, k ? g.nameOf(k) : undefined);
    sfx('portal');
    return true;
  }

  // ---------------- Runde 14: neue Orte ----------------
  /** Offene Kuriosität für diesen Ort, wenn er gerade dran ist (nur wer zuschaut, Abstand je Ort und nach dem letzten Fund). */
  private readyAt(where: CurioWhere, have: number): CurioDef | null {
    const g = this.g;
    if (g.headless) return null;
    const d = CURIOS.find(q => q.where === where && curioReady(this.c, q) && have >= (q.need || 0));
    if (!d) return null;
    const play = g.s.totals.playSec || 0;
    this.due[where] ??= play + EVENT_EVERY * (0.4 + 0.8 * rnd());
    if (play < this.due[where]! || play - this.c.last < CURIO_GAP_MILESTONE) return null;
    return d;
  }

  private rest(where: CurioWhere) { this.due[where] = (this.g.s.totals.playSec || 0) + EVENT_EVERY * (0.6 + 0.8 * rnd()); }

  /** Portal: ein Krümel kommt gerade aus einem Ring (aus world/portals.ts). */
  onPortal(x: number, y: number, by?: string) {
    const d = this.readyAt('portal', this.g.s.totals.maxDepth || 0);
    if (!d || !this.g.onScreen(x, y)) return;
    this.rest('portal');
    this.find(d.id, x, y - 6, by);
  }

  /** Wunder frisch freigelegt (aus world/wonders.ts). */
  onWonder(x: number, y: number) {
    const g = this.g;
    const d = this.readyAt('wonder', wonderKinds(g.s).size);
    if (!d) return;
    this.rest('wonder');
    const k = this.nearest(x, y);
    this.find(d.id, x + 46, y + 20, k ? g.nameOf(k) : undefined);
  }

  /** Wunsch-Stück an der Musik-Box (aus main.ts), have = gesammelte Stücke. */
  onWish(have: number) {
    const g = this.g;
    const d = this.readyAt('jukebox', have);
    if (!d) return;
    if (rnd() >= JUKEBOX_CHANCE) return;
    this.rest('jukebox');
    const jb = g.village.props.find(p => p.kind === 'jukebox');
    const [x, y] = jb ? [jb.x, -34] : [(g.field.shaftX0 + g.field.shaftX1) / 2, -20];
    const k = this.nearest(x, y);
    this.find(d.id, x, y, k ? g.nameOf(k) : undefined);
  }

  private nearest(x: number, y: number) {
    const g = this.g;
    return g.krumel.length ? g.krumel.reduce((b, q) => (Math.hypot(q.x - x, q.y - y) < Math.hypot(b.x - x, b.y - y) ? q : b)) : null;
  }

  /** Im All: schwebt langsam quer über die Sternenbilder (nur wenn man hinsieht). */
  private updateCosmos(dt: number) {
    const g = this.g;
    if (this.cos) {
      const f = this.cos;
      f.t += dt;
      const k = f.t / COSMOS_STAY, cx = g.cosmos.centerX();
      f.x = cx + (k - 0.5) * 900 * f.dir;
      f.y = SPACE_Y - 380 + f.row + Math.sin(k * Math.PI * 2) * 18;
      if (f.t >= COSMOS_STAY) { this.cos = null; this.rest('cosmos'); }
      return;
    }
    if (g.headless || !g.cosmos.open) return;
    this.chkCos = (this.chkCos || 0) - dt;
    if (this.chkCos > 0) return;
    this.chkCos = 5;
    const d = this.readyAt('cosmos', completedCount(g.s.cosmos));
    if (!d || !g.onScreen(g.cosmos.centerX(), SPACE_Y - 380)) return;
    this.cos = { t: 0, id: d.id, x: -1e6, y: -1e6, dir: rnd() < 0.5 ? 1 : -1, row: Math.round((rnd() - 0.5) * 120), chomp: 0 };
  }
  private chkCos = 0;

  /** Basislager: steht ein Weilchen am Feuer; wer nicht klickt, dem bringt ihn ein Lager-Krümel. */
  private updateCamp(dt: number) {
    const g = this.g;
    if (this.camp) {
      this.camp.t += dt;
      if (this.camp.t >= CAMP_STAY) { const c = this.camp; this.camp = null; this.campFind(c); }
      return;
    }
    if (g.headless) return;
    this.chkCamp -= dt;
    if (this.chkCamp > 0) return;
    this.chkCamp = 4;
    const lay = g.expedition.plus.campLayout();
    if (!lay || !lay.spots.length) return;
    const [cx, cy] = g.expedition.plus.campCenter();
    if (!g.onScreen(cx, cy)) return;
    const d = this.readyAt('camp', g.s.totals.maxDepth || 0);
    if (!d) return;
    this.rest('camp');
    const sp = lay.spots.find(q => q.kind === 'tents') || lay.spots[0];
    this.camp = { x: Math.round(sp.x + 12), y: cy - 2, t: 0, id: d.id };
  }
  private chkCamp = 2;

  private campFind(c: Ambient) {
    const k = this.nearest(c.x, c.y);
    this.find(c.id, c.x, c.y, k ? this.g.nameOf(k) : undefined);
  }

  // ---------------- Zeichnen ----------------
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, t = g.time;
    // Block mit Kuriosität: das Ding schaut etwas heraus (durch den Stein nur schwach)
    for (let i = 0; i < f.special.length; i++) {
      if (f.special[i] !== 'curio' || f.hp[i] <= 0) continue;
      const [x, y] = f.center(i);
      const id = this.c.next;
      const shown = f.exposed[i];
      if (id) drawCurio(ctx, id, t, x, y, shown ? 0.95 : 0.35);
      else if (shown) drawCurio(ctx, 'frageblock', t, x, y, 0.4);
      if (shown) glow(ctx, x, y, 12, '230,220,255', 0.12 + 0.12 * Math.sin(t * 1.6 + i)); // sanftes Leuchten statt Aufblitzen
    }
    if (this.amb) {
      const a = this.amb;
      // auftauchen / verschwinden: weich ein- und ausblenden (kein Blinken)
      const fadeIn = Math.min(1, a.t / 2.5), fadeOut = Math.min(1, (AMBIENT_STAY - a.t) / 3);
      const al = Math.min(fadeIn, fadeOut);
      glow(ctx, a.x, a.y - 4, 16 + Math.sin(t * 1.5) * 2, a.id === 'zeitkabine' ? '90,162,255' : hexRgb(CURIO_BY_ID[a.id]?.color || '#ffffff'), 0.3 * al);
      drawCurio(ctx, a.id, t, a.x, a.y, al);
      glow(ctx, a.x, a.y - 9, 5, '255,255,220', (0.3 + 0.2 * Math.sin(t * 1.8)) * al);
    }
    if (this.sky) {
      const f = this.sky, al = Math.min(1, f.t / 1.5, (SKY_STAY - f.t) / 1.5);
      glow(ctx, f.x, f.y, 16, '255,242,176', 0.22 * al);
      drawCurio(ctx, f.id, t, f.x, f.y + Math.sin(t * 5) * 1, al, 2);
    }
    if (this.pl) {
      const f = this.pl, al = Math.min(1, f.t / 0.8, (PLINKO_STAY - f.t) / 0.8);
      glow(ctx, f.x, f.y, 12, '255,225,74', 0.3 * al);
      ctx.save();
      ctx.translate(f.x, f.y);
      if (f.dir < 0) ctx.scale(-1, 1);
      drawCurio(ctx, f.id, t, 0, 0, al);
      ctx.restore();
    }
    if (this.cos) {
      const f = this.cos, al = Math.min(1, f.t / 2.5, (COSMOS_STAY - f.t) / 2.5);
      glow(ctx, f.x, f.y, 30, '255,178,122', 0.3 * al);
      drawCurio(ctx, f.id, t, f.x, f.y, al, 3);
    }
    if (this.cal) {
      // Kalender-Fund: steht still neben der Statue, wiegt sich leicht, sanfter Schein (kein Blinken)
      const c = this.cal;
      glow(ctx, c.x, c.y - 2, 13, hexRgb(CURIO_BY_ID[c.id]?.color || '#ffffff'), 0.22);
      drawCurio(ctx, c.id, t, c.x, c.y + (Math.sin(t * 2.2) > 0.7 ? -1 : 0));
    }
    if (this.camp) {
      const c = this.camp, al = Math.min(1, c.t / 2.5, (CAMP_STAY - c.t) / 1.5);
      glow(ctx, c.x, c.y - 2, 12, '255,232,200', (0.18 + 0.08 * Math.sin(t * 1.4)) * al);
      drawCurio(ctx, c.id, t, c.x, c.y, al);
    }
    for (const p of this.pops) {
      // schwebt hoch, dreht eine kleine Runde und glitzert
      const k = Math.min(1, p.t / 1.2);
      const y = p.y - 26 * (1 - (1 - k) * (1 - k));
      const al = p.t < 2.4 ? 1 : Math.max(0, 1 - (p.t - 2.4) / 0.6);
      glow(ctx, p.x, y, 18, hexRgb(CURIO_BY_ID[p.id]?.color || '#ffffff'), 0.45 * al);
      drawCurio(ctx, p.id, t, p.x, y + Math.sin(p.t * 4) * 1.5, al, 2);
    }
  }

  /** Lichtquellen für die Licht-Ebene. */
  lights(): [number, number, number][] {
    const out: [number, number, number][] = [];
    if (this.amb) out.push([this.amb.x, this.amb.y, 26]);
    if (this.pl) out.push([this.pl.x, this.pl.y, 20]);
    if (this.camp) out.push([this.camp.x, this.camp.y, 18]);
    if (this.cal) out.push([this.cal.x, this.cal.y, 16]);
    for (const p of this.pops) out.push([p.x, p.y - 20, 24]);
    return out;
  }
}

function hexRgb(h: string): string {
  const n = parseInt(h.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

export type { CurioDef };
