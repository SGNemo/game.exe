// Runde 51: die Dorfrunde (Regeln in data/dorfrunde.ts). Ein Krümel mit Korb läuft von Halt zu Halt, die Kamera geht mit,
// und jeder Halt wird genau so eingelöst wie ein eigener Klick. Wer dabei klickt oder zieht, behält die Kamera, die Runde
// läuft weiter. Nur mit Grafik, im Bot nie.
import { drawSprite } from '../assets';
import { oreTxt } from '../coins';
import { dazu, leer, rundeReady, rundeText, rundeWeg, type Beute, type Halt, type HaltArt } from '../data/dorfrunde';
import { idleWish } from '../data/wishwell';
import { fmt } from '../format';
import { sfx } from '../sfx';
import { withOutline } from './dorfplatz';
import { GROUND_Y } from './field';
import type { Game } from './game';
import { glow } from './glow';

/** Laufzeit je Weg: kurz bleibt kurz, weite Wege werden gerannt (s). */
const WEG_MIN = 0.7, WEG_MAX = 1.7, TEMPO = 95;
/** Pause zwischen zwei gleichen Sachen am selben Halt und Freude danach (s). */
const TAKT = 0.75, FREUDE = 0.7;
/** höchstens so oft am selben Halt (das Rad kann „Noch einmal“ geben) */
const MAX_JE_HALT = 10;

const KORB = withOutline([
  '..hhhhh..',
  '.h.....h.',
  'hHHHHHHHh',
  'hKHKHKHKh',
  '.HKHKHKH.',
  '.kHKHKHk.',
  '..kkkkk..',
]);
const FARBE: Record<string, string> = { O: '#1a0f2c', h: '#c98f4e', H: '#a86c34', K: '#d9a562', k: '#6e431f', r: '#e0626c', g: '#ffd166', b: '#86c2ee', w: '#e9dcc0' };
/** Was oben aus dem Korb schaut, wird mit jedem Halt mehr. */
const DRIN: [number, number, string[]][] = [[2, -1, ['ggg', 'rgr']], [6, -2, ['bb', 'bb', 'bb']], [4, -3, ['ww', 'rr']]];

interface Lauf {
  weg: Halt[]; i: number; phase: 'geht' | 'tut' | 'freut'; t: number; dur: number; n: number;
  x: number; from: number; dir: number; back: { x: number; y: number; z: number } | null; cam: boolean;
  got: Partial<Record<HaltArt, number>>; beute: Beute; end: number;
}

export class Dorfrunde {
  lauf: Lauf | null = null;
  private korb: HTMLCanvasElement[] = [];
  constructor(private g: Game) {}

  /** Alles, was im Dorf gerade auf einen Klick wartet. */
  halte(): Halt[] {
    const g = this.g, s = g.s, v = g.village, out: Halt[] = [];
    if (g.headless) return out;
    const at = (kind: string) => v.props.find(p => p.kind === kind)?.x;
    const add = (art: HaltArt, n: number, x: number | null | undefined, id?: number) => { if (n > 0 && typeof x === 'number') out.push({ art, n, x, id }); };
    if (g.winter.on) add('winter', s.winter.w, g.winter.treeX);
    if (v.wheel.built()) add('rad', v.wheel.stock(), at('gluecksrad'));
    if (v.well.built()) add('brunnen', v.well.stock(), at('wishwell'));
    for (const e of s.errands.list) if (e.ready !== undefined) add('dank', 1, v.villagers.find(p => !p.courier && p.id === e.v)?.x ?? at('notice_board') ?? (g.field.shaftX0 + g.field.shaftX1) / 2, e.v);
    if (g.expedition.reisen.open()) add('reise', s.reise.kisten.length, v.forscherX());
    return out;
  }
  count(): number { return this.halte().reduce((a, h) => a + h.n, 0); }
  ready(): boolean { return !this.lauf && rundeReady(this.count(), this.g.s.totals.playSec, this.g.s.village.rundeAt); }

  start(): boolean {
    const g = this.g;
    if (this.lauf) return false;
    const weg = rundeWeg(this.halte(), g.camX);
    if (!weg.length) return false;
    const dir = weg.length > 1 && weg[1].x < weg[0].x ? -1 : 1, x = weg[0].x - dir * 46;
    this.lauf = { weg, i: 0, phase: 'geht', t: 0, dur: 1.3, n: 0, x, from: x, dir, back: g.camSpot(), cam: true, got: {}, beute: leer(), end: -1 };
    g.s.village.runden = (g.s.village.runden || 0) + 1;
    sfx('pop', 1.1);
    return true;
  }
  /** Eigene Eingabe: Kamera loslassen, die Runde läuft weiter. */
  letGo() { if (this.lauf) this.lauf.cam = false; }

  private stand(): Beute {
    const s = this.g.s;
    return { ore: s.ore, balls: s.store.bn || 0, packs: s.packs, shards: s.shards, tickets: s.gamble.tickets || 0, gems: s.gems || 0 };
  }
  /** Zählt mit, was `fn` einbringt (Rad und Brunnen zahlen erst später aus und rufen das selbst). */
  zaehl(fn: () => void) {
    const L = this.lauf;
    if (!L) { fn(); return; }
    const vor = this.stand();
    fn();
    dazu(L.beute, vor, this.stand());
  }

  /** Eine Sache am Halt einlösen. 'warte' = läuft noch, 'leer' = hier ist nichts mehr. */
  private tu(h: Halt): 'ok' | 'warte' | 'leer' {
    const g = this.g, s = g.s, v = g.village;
    switch (h.art) {
      case 'rad':
        if (v.wheel.spin) return 'warte';
        return v.wheel.start(true, this.lauf!.n > 0) ? 'ok' : 'leer';
      case 'brunnen': {
        if (v.well.busy) return 'warte';
        const home = s.home?.wish, ok = v.well.make(idleWish(home, s.village.wishes || 0), true);
        if (ok && home === undefined && s.home) delete s.home.wish; // die Runde legt keinen Lieblings-Wunsch fest
        return ok ? 'ok' : 'leer';
      }
      case 'dank': {
        const e = s.errands.list.find(q => q.v === h.id && q.ready !== undefined);
        let ok = false;
        if (e) this.zaehl(() => { ok = v.life.errands.collect(e, true); });
        return ok ? 'ok' : 'leer';
      }
      case 'reise': {
        let ore = -1;
        this.zaehl(() => { ore = g.expedition.reisen.oeffne(0)?.ore ?? -1; });
        if (ore > 0) g.float(h.x, GROUND_Y - 34, `+${oreTxt(ore)}`, '#ffdf8a', 9);
        return ore >= 0 ? 'ok' : 'leer';
      }
      case 'winter': {
        let ok = false;
        this.zaehl(() => { ok = g.winter.takeGift(0); });
        return ok ? 'ok' : 'leer';
      }
    }
  }

  update(dt: number) {
    const L = this.lauf, g = this.g;
    if (!L) return;
    L.t += dt;
    if (L.end >= 0) { // fertig: kurz stehen und winken, dann ist er weg
      if ((L.end += dt) > 2.2) this.lauf = null;
      return;
    }
    const h = L.weg[L.i];
    if (h.art === 'dank') { const p = g.village.villagers.find(q => !q.courier && q.id === h.id); if (p) h.x = p.x; }
    const seite = h.x - L.dir * 13; // er bleibt vor dem Ding stehen
    if (L.phase === 'geht') {
      const q = Math.min(1, L.t / L.dur);
      L.x = L.from + (seite - L.from) * q;
      if (q >= 1) { L.phase = 'tut'; L.t = TAKT; L.n = 0; }
    } else if (L.phase === 'tut') {
      if (L.t >= TAKT) {
        const r = L.n >= MAX_JE_HALT && !(h.art === 'rad' && g.village.wheel.spin) ? 'leer' : this.tu(h);
        if (r === 'ok') { L.n++; L.got[h.art] = (L.got[h.art] || 0) + 1; L.t = 0; }
        else if (r === 'leer') { L.phase = 'freut'; L.t = 0; }
      }
    } else if (L.t >= FREUDE || !L.n) {
      if (++L.i >= L.weg.length) { this.finish(L); return; }
      const nx = L.weg[L.i].x;
      L.from = L.x; L.dir = nx < L.x ? -1 : 1; L.phase = 'geht'; L.t = 0;
      L.dur = Math.max(WEG_MIN, Math.min(WEG_MAX, Math.abs(nx - L.x) / TEMPO));
    }
    if (L.cam) g.lookBox([L.x - 95, GROUND_Y - 92, L.x + 95, GROUND_Y + 26]);
  }

  private finish(L: Lauf) {
    const g = this.g, s = g.s, b = L.beute;
    L.i = L.weg.length - 1;
    L.end = 0;
    s.village.rundeAt = s.totals.playSec;
    const p: string[] = [];
    if (b.ore > 0) p.push(`+${oreTxt(b.ore)}`);
    if (b.packs) p.push(b.packs === 1 ? '1 Pack' : `${b.packs} Packs`);
    if (b.balls) p.push(`${fmt(b.balls)} Kugeln`);
    if (b.tickets) p.push(b.tickets === 1 ? '1 Rubbellos' : `${b.tickets} Rubbellose`);
    if (b.shards >= 1) p.push(oreTxt(b.shards, 'Splitter'));
    if (b.gems) p.push(`${b.gems} Gems`);
    if (Object.keys(L.got).length) {
      g.rewards.toast({ text: 'Dorfrunde fertig!', sub: `${rundeText(L.got)}: ${p.join(' · ') || 'alles abgeholt'}`, color: '#ffd166', icon: 'feat', keep: true, life: 7 });
      sfx('epic', 0.9);
      g.village.burst(L.x, -16, 24);
    }
    if (L.cam) {
      // volle Dorfkiste: gleich aussuchen, sonst zurück, wo man vorher war
      if (s.daily.crates > 0) g.onBoard?.();
      g.camBack(L.back);
    }
    g.emit('stats');
  }

  /** ctx steht auf Bodenhöhe. */
  render(ctx: CanvasRenderingContext2D) {
    const L = this.lauf;
    if (!L) return;
    const x = Math.round(L.x), geht = L.phase === 'geht' && L.end < 0, froh = L.end >= 0 || L.phase === 'freut';
    const a = Math.min(1, L.i === 0 && geht ? L.t / 0.3 : 1, L.end >= 0 ? Math.max(0, (2.2 - L.end) / 0.4) : 1);
    ctx.globalAlpha = a;
    glow(ctx, x + L.dir * 4, -9, 22, '255,205,130', 0.42 * a); // warmer Schein, damit man ihn im Gedränge findet
    ctx.fillStyle = 'rgba(4,1,10,0.34)'; ctx.fillRect(x - 5, 0, 10, 1);
    drawSprite(ctx, 'krumel', geht ? 'walk' : froh ? 'cheer' : 'idle', L.t * (geht ? 1.5 : 1), x, -8, { flip: L.dir < 0, alpha: a });
    const voll = Math.min(DRIN.length, Object.values(L.got).reduce((q, n) => q + (n || 0), 0));
    const c = (this.korb[voll] ??= paintKorb(voll)), hop = geht ? Math.round(Math.abs(Math.sin(L.t * 11))) : 0;
    ctx.globalAlpha = a;
    ctx.drawImage(c, x + (L.dir > 0 ? 4 : -4 - c.width), -c.height - 1 - hop);
    ctx.globalAlpha = 1;
  }
}

function paintKorb(voll: number): HTMLCanvasElement {
  const c = document.createElement('canvas'), oben = 4;
  c.width = KORB[0].length; c.height = KORB.length + oben;
  const k = c.getContext('2d')!;
  const put = (art: string[], x0: number, y0: number) => art.forEach((r, y) => [...r].forEach((ch, x) => { if (FARBE[ch]) { k.fillStyle = FARBE[ch]; k.fillRect(x0 + x, y0 + y, 1, 1); } }));
  for (let i = 0; i < voll; i++) { const [x, y, art] = DRIN[i]; put(withOutline(art), x, oben + 1 + y); }
  put(KORB, 0, oben);
  return c;
}
