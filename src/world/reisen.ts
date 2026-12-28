// Runde 49: Forscher-Reisen in der Welt (Regeln rein in data/reisen.ts, Fenster ui/forscher.ts).
// Lässt die Trupps laufen, zahlt Kisten aus und zeigt im Dorf, wie ein Trupp loszieht und heimkommt.
import { SLIM } from '../data/schlank';
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { workerSheet, WORKERS } from '../data/cards';
import { rankOf } from '../data/expquest';
import { etappe, isGold, kistenLoot, rufZurueck, schicke, stepReise, syncTrupps, ZIEL_BY_ID, type Kiste, type ReiseLoot } from '../data/reisen';
import { ausstellungBonus } from '../data/ausstellung';
import { isUnlocked } from '../data/unlocks';
import { fmt } from '../format';
import { oreTxt } from '../coins';
import { sfx } from '../sfx';
import type { Game } from './game';

/** Weg vor dem Forscherhaus (px), den man einen Trupp gehen sieht */
const MARSCH = 150, MARSCH_V = 17;
interface Marsch { t: number; heim: boolean; wer: string[]; gold: boolean }

/** Beute in Worten, für Fenster und Meldung. ore = fertiger Erz-Betrag. */
export function lootTeile(l: ReiseLoot, ore: number): string[] {
  const o: string[] = [];
  if (ore > 0) o.push(oreTxt(ore));
  if (l.packs) o.push(`${l.packs} ${l.packs === 1 ? 'Pack' : 'Packs'}`);
  if (l.balls) o.push(`${fmt(l.balls)} Kugeln`);
  if (l.holz) o.push(`${fmt(l.holz)} Holz`);
  if (l.zahnrad) o.push(`${fmt(l.zahnrad)} ${l.zahnrad === 1 ? 'Zahnrad' : 'Zahnräder'}`);
  if (l.kristall) o.push(`${fmt(l.kristall)} ${l.kristall === 1 ? 'Leuchtkristall' : 'Leuchtkristalle'}`);
  return o;
}

export class Reisen {
  private zug: Marsch[] = [];
  constructor(private g: Game) {}

  get r() { return this.g.s.reise; }
  rank() { return rankOf(this.g.s.expRank?.ruf || 0); }
  tempo() { return 1 + ausstellungBonus(this.g.s.curio).reise; }
  open() { return !SLIM && isUnlocked(this.g.s, 'expedition'); }
  private depth() { return this.g.s.totals.maxDepth || 0; }
  ore(l: ReiseLoot) { return l.oreSec ? Math.max(l.oreSec, (this.g.s.oreRate || 0) * l.oreSec) : 0; }
  /** Was eine Kiste gerade wert ist */
  loot(k: Kiste, hand = true) { return kistenLoot(k, this.depth(), hand); }

  /** Nur mit Grafik: drei Krümel aus der Mannschaft ziehen los (nur Namen und Aussehen, sie fehlen im Stollen nicht). */
  private besetze(i: number) {
    const g = this.g, t = this.r.trupps[i];
    if (g.headless || !t) return;
    const all = g.krumel.slice(), wer: [string, string][] = [];
    while (wer.length < 3 && all.length) {
      const k = all.splice(Math.floor(Math.random() * all.length), 1)[0], n = g.nameOf(k);
      if (!wer.some(w => w[0] === n)) wer.push([n, k.kind]);
    }
    if (wer.length) t.wer = wer;
  }

  update(dt: number) {
    if (!this.open()) return;
    const g = this.g, r = this.r;
    const ev = stepReise(r, dt, this.rank(), this.tempo());
    for (const i of ev.los) this.abmarsch(i);
    if (!g.headless) {
      r.trupps.forEach((t, i) => { if (t.ziel && !t.wer.length) this.besetze(i); });
      for (const z of this.zug) z.t += dt;
      if (this.zug.length) this.zug = this.zug.filter(z => z.t < MARSCH / MARSCH_V);
    }
    for (const h of ev.heim) this.ankunft(h.trupp, h.kiste);
    for (const k of ev.selbst) this.zahle(k, false);
  }

  private abmarsch(i: number) {
    this.besetze(i);
    if (!this.g.headless) this.zug.push({ t: 0, heim: false, wer: this.r.trupps[i].wer.map(w => w[1]), gold: false });
  }

  private ankunft(i: number, k: Kiste) {
    const g = this.g, z = ZIEL_BY_ID[k.ziel], gold = isGold(k), first = this.r.trupps[i]?.wer[0]?.[0];
    g.s.expRank.done++;
    if (g.headless) return;
    this.zug.push({ t: 0, heim: true, wer: this.r.trupps[i].wer.map(w => w[1]), gold });
    g.rewards.toast({
      text: gold ? 'Trupp zurück: goldene Kiste!' : `Trupp zurück: ${z.name}`,
      sub: `${first ? first + ' stellt' : 'Der Trupp stellt'} eine Kiste ans Forscherhaus. Klick darauf öffnet sie.`,
      color: gold ? '#ffd166' : z.color, icon: 'special', quiet: g.calmStart(),
    });
  }

  // ---------------- von Hand ----------------
  schicke(i: number, ziel: string) {
    syncTrupps(this.r, this.rank());
    const a = schicke(this.r, i, ziel, this.rank());
    if (a === 'los') { this.abmarsch(i); sfx('pop'); }
    return a;
  }
  zurueck(i: number) {
    const et = etappe(this.r.trupps[i]), k = rufZurueck(this.r, i);
    this.zug.push({ t: 0, heim: true, wer: this.r.trupps[i].wer.map(w => w[1]), gold: false });
    if (k && et > 0) this.g.s.expRank.done++;
    return k;
  }
  /** Älteste (oder die i-te) Kiste von Hand öffnen */
  oeffne(i = 0): { k: Kiste; loot: ReiseLoot; ore: number } | null {
    const k = this.r.kisten.splice(i, 1)[0];
    return k ? this.zahle(k, true) : null;
  }

  private zahle(k: Kiste, hand: boolean) {
    const g = this.g, s = g.s, l = this.loot(k, hand), ore = this.ore(l), v = g.village;
    const x = v.forscherX() ?? (g.field.shaftX0 + g.field.shaftX1) / 2, y = -14;
    this.r.opened++;
    for (const m of ['holz', 'zahnrad', 'kristall'] as const) if (l[m]) s.mats[m] = (s.mats[m] || 0) + l[m]!;
    if (l.packs) { s.packs += l.packs; g.emitPack(); }
    if (ore > 0) g.addOre(ore, x, y, true);
    if (l.balls) g.rainBalls(l.balls, Math.max(1, g.px.avgBall) * l.balls);
    if (l.ruf) g.expedition.plus.addRuf(l.ruf);
    if (hand && !g.headless) {
      const gold = isGold(k);
      v.burst(x, y, gold ? 40 : 20);
      g.sparkle(x, y - 6, gold ? 26 : 12);
      sfx(gold ? 'epic' : 'holo', gold ? 1 : 1.1);
    } else if (!g.headless) {
      const teile = lootTeile(l, ore);
      g.rewards.toast({ text: 'Alte Kiste ausgepackt', sub: `${teile.slice(0, 3).join(', ')}. Selbst öffnen bringt mehr.`, color: '#c0a8e0', icon: 'special', quiet: true });
    }
    g.emit('stats');
    return { k, loot: l, ore };
  }

  // ---------------- Zeichnen (ctx auf Bodenhöhe) ----------------
  render(ctx: CanvasRenderingContext2D, x: number) {
    for (const z of this.zug) {
      const way = z.t * MARSCH_V;
      z.wer.forEach((kind, n) => {
        // Gänsemarsch: der Erste geht voraus, die anderen folgen
        const w = way - (z.heim ? 0 : n * 17) , d = z.heim ? MARSCH - way + n * 17 : w;
        if (d < 0 || d > MARSCH) return;
        const kx = x - d, ws = workerSheet(WORKERS[kind] ? kind : 'normal', hasSheet), a = Math.min(1, (MARSCH - d) / 24, d / 8);
        ctx.globalAlpha = Math.max(0, a);
        ctx.fillStyle = 'rgba(4,1,10,0.34)'; ctx.fillRect(Math.round(kx) - 4, 0, 8, 1);
        const anim = hasAnim(ws.sheet, 'walk') ? 'walk' : 'idle';
        drawSprite(ctx, ws.sheet, anim, z.t + n * 0.17, kx, -8, { flip: !z.heim, scale: ws.scale, tint: ws.tint });
        // Rucksack auf dem Hinweg, auf dem Heimweg trägt der Erste die Kiste
        if (z.heim && n === 0 && hasAnim('forscher_ding', 'kiste')) drawSprite(ctx, 'forscher_ding', z.gold ? 'kiste_gold' : 'kiste', 0, kx, -22, { frame: 0 });
        else if (!z.heim && hasAnim('forscher_ding', 'rucksack')) drawSprite(ctx, 'forscher_ding', 'rucksack', 0, kx + 5, -8, { frame: 0 });
        ctx.globalAlpha = 1;
      });
    }
  }
}
