/**
 * Runde 51 (Kritiker-Paket 4, Wunsch der Person): Spielstube aus der Nähe. In der ganzen Halle waren Automat,
 * Würfeltisch, Jackpot-Topf und Rennbahn winzig (Automat ~90 px auf 2560×1440), die Spannung sah man kaum.
 * Klick auf ein kleines Gerät (oder der Knopf „Stube“) holt es groß in den freien Teil des Bilds und bleibt dort,
 * bis man fertig ist (Esc, ✕, Ziehen, Mausrad). Mit ◀ ▶ geht es zum nächsten Gerät. Nur Kamera und Anzeige:
 * ohne Grafik (Bot) passiert hier nie etwas.
 */
import type { Game } from './game';
import { STUBE_SCALE } from '../data/spielstube';
import { RACE_H } from './rennen';

const S = STUBE_SCALE;

export type Geraet = 'slot' | 'dice' | 'pot' | 'race';
export const GERAET_NAME: Record<Geraet, string> = {
  slot: 'Glücksautomat', dice: 'Würfelbecher', pot: 'Jackpot-Topf', race: 'Krümel-Rennen',
};
/** Ab diesem Anteil der freien Bildhöhe gilt ein Gerät als „nah genug“: dann wirkt der Klick sofort. */
export const NAH_GENUG = 0.3;
/** So viel der freien Fläche füllt das Gerät in der Nahansicht (Breite bzw. Höhe, was zuerst passt). */
export const NAH_FILL = 0.8;
/** Höchstens so viele Bild-Pixel je Welt-Pixel (sonst nur noch Klötze). */
export const NAH_PX_MAX = 7;
/** Solange man so viele Sekunden nichts tut (oder etwas läuft), bleibt die Nahansicht stehen. */
export const NAH_HOLD = 90;

/** Reihenfolge der Geräte links → rechts nach ihrer Lage (rein, für den Test). */
export function sortGeraete(list: { id: Geraet; x: number }[]): Geraet[] {
  return list.slice().sort((a, b) => a.x - b.x || a.id.localeCompare(b.id)).map(p => p.id);
}
/** Nächstes bzw. vorheriges Gerät im Kreis (rein). */
export function stepGeraet(order: Geraet[], cur: Geraet | null, dir: 1 | -1): Geraet | null {
  if (!order.length) return null;
  const i = cur ? order.indexOf(cur) : -1;
  if (i < 0) return order[dir > 0 ? 0 : order.length - 1];
  return order[(i + dir + order.length) % order.length];
}

export class Nahsicht {
  /** Gerät, das gerade groß im Bild ist (null = keine Nahansicht). */
  cur: Geraet | null = null;
  private goal: { x: number; y: number; z: number } | null = null;
  /** Kamera ist am Ziel angekommen (danach beendet Wegbewegen die Nahansicht). */
  private arrived = false;
  private last: Geraet = 'slot';
  /** HTML-Leiste meldet sich hier an (ui/nahsicht.ts). */
  onChange: (() => void) | null = null;

  constructor(private g: Game) {}

  /** Welt-Rechteck eines Geräts [x0, y0, x1, y1] oder null, wenn es (noch) nicht da ist. */
  rect(id: Geraet): [number, number, number, number] | null {
    const g = this.g;
    if (!g.boardHall.stube.on || !g.boardHall.stube.items.length) return null;
    if (id === 'slot') {
      if (!g.px.slotOn()) return null;
      const b = g.px.slotBox();
      return [b.cx - b.w / 2 - 10, b.cy - b.h / 2 - 34, b.cx + b.w / 2 + 10, b.cy + b.h / 2 + 30];
    }
    if (id === 'dice') {
      const t = g.boardHall.stube.tableAt();
      if (!t || !g.dice.on()) return null;
      // Gewinn-Leiter (unter dem Boden, breit) nur, wenn sie gerade offen ist
      return g.dice.ladder ? [t.x - 100, t.y - 84, t.x + 100, t.y + 24] : [t.x - 56, t.y - 84, t.x + 56, t.y + 6];
    }
    if (id === 'pot') {
      const p = g.pot.pos;
      if (!p || !g.dice.on()) return null;
      return [p.x - 46, p.y - 17 * S - 30, p.x + 46, p.y + 18];
    }
    const b = g.race.box;
    if (!b || !g.race.on()) return null;
    return [b.x0 - 8, b.top - 30, b.x1 + 8, b.top + RACE_H + 8];
  }
  /** Geräte, die es gerade gibt, von links nach rechts. */
  order(): Geraet[] {
    const all: Geraet[] = ['slot', 'dice', 'pot', 'race'];
    const list: { id: Geraet; x: number }[] = [];
    for (const id of all) { const r = this.rect(id); if (r) list.push({ id, x: (r[0] + r[2]) / 2 }); }
    return sortGeraete(list);
  }
  /** Gerät unter einem Welt-Punkt (für den Klick aus der Ferne). */
  at(x: number, y: number): Geraet | null {
    for (const id of this.order()) {
      const r = this.rect(id)!;
      if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) return id;
    }
    return null;
  }
  /** Ist das Gerät auf dem Bild gerade klein? (dann holt der erste Klick es nur heran) */
  small(id: Geraet): boolean {
    const r = this.rect(id), f = this.free();
    if (!r) return false;
    return (r[3] - r[1]) * this.g.zoom < (f.y1 - f.y0) * NAH_GENUG && (r[2] - r[0]) * this.g.zoom < (f.x1 - f.x0) * NAH_GENUG * 1.6;
  }
  private free() {
    const g = this.g, W = g.viewW, H = g.viewH;
    let f = g.freeArea?.() ?? null;
    if (f && (f.x1 - f.x0 < W * 0.45 || f.y1 - f.y0 < H * 0.45)) f = null;
    return f ? { ...f } : { x0: 0, y0: 0, x1: W, y1: H };
  }
  /** Ziel-Kamera für ein Gerät: groß in die freie Fläche, höchstens NAH_PX_MAX Bild-Pixel je Welt-Pixel. */
  private view(id: Geraet) {
    // Rennen im Lauf: Ausschnitt um die Läufer statt der ganzen Bahn
    const r = (id === 'race' && this.g.race.follow()) || this.rect(id);
    if (!r) return null;
    const g = this.g, f = this.free(), fit = g.fitZoom();
    // unten liegt die Leiste der Nahansicht (ui/nahsicht.ts): dort nichts Wichtiges hinlegen
    const ui = typeof document !== 'undefined' ? parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1 : 1;
    f.y1 -= 60 * ui;
    const fw = f.x1 - f.x0, fh = f.y1 - f.y0;
    const zoom = Math.min(NAH_PX_MAX, fw * NAH_FILL / (r[2] - r[0]), fh * NAH_FILL / (r[3] - r[1]));
    const cx = (r[0] + r[2]) / 2 - ((f.x0 + f.x1) / 2 - g.viewW / 2) / zoom;
    const cy = (r[1] + r[3]) / 2 - ((f.y0 + f.y1) / 2 - g.viewH / 2) / zoom;
    return { x: cx, y: cy, z: zoom / fit };
  }
  /** Gerät groß ins Bild holen. */
  open(id: Geraet): boolean {
    const g = this.g;
    if (g.headless) return false;
    const v = this.view(id);
    if (!v) return false;
    this.cur = id; this.last = id; this.goal = v; this.arrived = false;
    g.lookGoal(v);
    this.onChange?.();
    return true;
  }
  /** Knopf „Stube“: zuerst das Gerät, an dem etwas wartet, sonst das zuletzt angeschaute. */
  openBest(): boolean {
    const g = this.g, G = g.s.gamble, order = this.order();
    if (!order.length) return false;
    const waits: Geraet[] = [];
    if ((G.tokens || 0) > 0) waits.push('slot');
    if ((G.diceN || 0) > 0) waits.push('dice');
    if ((G.raceN || 0) > 0) waits.push('race');
    const pick = waits.find(w => order.includes(w)) ?? (order.includes(this.last) ? this.last : order[0]);
    return this.open(pick);
  }
  step(dir: 1 | -1) {
    const n = stepGeraet(this.order(), this.cur, dir);
    if (n) this.open(n);
  }
  close() {
    if (!this.cur) return;
    this.cur = null; this.goal = null;
    this.onChange?.();
  }
  /** Ganze Stube zeigen (Knopf in der Leiste). */
  wide() {
    this.close();
    this.g.focusHall();
  }
  /** Läuft gerade etwas an diesem Gerät? (dann bleibt die Nahansicht auch ohne Eingabe stehen) */
  private busy(): boolean {
    const g = this.g;
    if (this.cur === 'slot') return !!g.px.spin && !g.px.spin.done;
    if (this.cur === 'dice' || this.cur === 'pot') return g.dice.busy();
    if (this.cur === 'race') return g.race.busy();
    return false;
  }
  /** Je Bild (nur mit Grafik): Ziel neu messen, beim Wegbewegen beenden, Kino-Modus fernhalten. */
  update() {
    const g = this.g;
    if (!this.cur || !this.goal) return;
    if (g.cinema.active || g.cinema.forced) { this.close(); return; }
    // Gerät weg (z. B. Halle neu gebacken, Kernbruch): Nahansicht aus
    const v = this.view(this.cur);
    if (!v) { this.close(); return; }
    // selbst gezogen oder gezoomt: man ist fertig
    if (g.camTouched()) { this.close(); return; }
    const at = g.camAt();
    if (this.cur === 'race' && g.race.busy()) {
      // Rennen: Kamera läuft mit den Läufern mit (Ziel wandert je Bild), danach zurück zur ganzen Bahn
      if (!this.near(this.goal, v) || g.hasCamGoal() || !this.near(at, v)) { this.goal = v; g.lookGoal(v); }
      this.arrived = false;
    } else if (!this.arrived) {
      // noch auf dem Weg: Ziel nachführen (Leisten können sich verschieben, ein Klick unterwegs löscht das Ziel)
      if (!g.hasCamGoal() && this.near(at, this.goal)) this.arrived = true;
      else { this.goal = v; g.lookGoal(v); }
    } else if (!this.near(at, this.goal)) { this.close(); return; }
    if (this.busy() || g.afkT < NAH_HOLD) g.holdIdle();
  }
  private near(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) {
    const zoom = this.g.fitZoom() * b.z;
    return Math.abs(a.z - b.z) / b.z < 0.08 && Math.abs(a.x - b.x) * zoom < 40 && Math.abs(a.y - b.y) * zoom < 40;
  }
}
