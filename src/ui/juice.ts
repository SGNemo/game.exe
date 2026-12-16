// „Alles belohnen“ (Runde 7): kleine Dopamin-Momente, rein optisch, keine Zahlen-Boni.
// - Feuerwerk über dem Spielfeld bei Meilensteinen und runden Leveln
// - Zähler-Pop: Erz-Zähler knallt kurz, wenn er eine neue Zehnerpotenz erreicht (1K, 10K, 100K …),
//   Level-Zahl und Pack-Zähler hüpfen, wenn sie steigen
// - Funken beim Kaufen eines Upgrades (mehr beim letzten Stufen-Kauf)
// Alles folgt dem Regler „Effekte“ (FX.count) und prefers-reduced-motion.
import { COIN_TIERS, coinSplit, coinTierOf, fmtCoin } from '../coins';
import { sfx } from '../sfx';
import { FX, fxN } from '../world/fx';
import type { Game } from '../world/game';
import type { Celebrate } from '../world/rewards';
import { isModalOpen } from './modal';
import { packOpen } from './rewards';

const COLORS = ['#ffd04d', '#7aff9a', '#5ab0ff', '#ff6fb4', '#c77dff', '#3ff0dc', '#ff9a4a'];
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
/** Pixelgröße in CSS-Pixeln (Effekte sitzen außerhalb des gezoomten HUD). */
const px = () => Math.max(2, Math.round(Math.min(3, window.innerHeight / 480)));

/** Ein Pixel-Teilchen, das sich per Web-Animation bewegt und danach verschwindet. */
function bit(x: number, y: number, c: string, dx: number, dy: number, ms: number, size = px(), fall = 0) {
  const d = document.createElement('div');
  d.className = 'jbit';
  d.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${c}`;
  document.body.appendChild(d);
  d.animate([
    { transform: 'translate(0,0)', opacity: 1 },
    { transform: `translate(${dx * 0.75}px,${dy * 0.75}px)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px,${dy + fall}px)`, opacity: 0 },
  ], { duration: ms, easing: 'cubic-bezier(.15,.7,.3,1)' }).onfinish = () => d.remove();
}

/** Kleine Funken an einem Element (Kauf, Zähler-Pop). */
export function sparks(el: Element | null, n = 10, colors: string[] = ['#ffd04d', '#fff3a8', '#ffffff']) {
  if (!el || reduced()) return;
  const r = el.getBoundingClientRect();
  if (!r.width) return;
  const k = fxN(n), s = px();
  for (let i = 0; i < k; i++) {
    const x = r.left + Math.random() * r.width, y = r.top + Math.random() * r.height;
    const a = Math.random() * Math.PI * 2, sp = (20 + Math.random() * 40) * s / 2;
    bit(x, y, pick(colors), Math.cos(a) * sp, Math.sin(a) * sp - 10 * s, 450 + Math.random() * 350, s, 12 * s);
  }
}

/** Lässt ein Element einmal hüpfen (CSS-Klasse neu starten). */
export function bump(el: Element | null, cls = 'jbump') {
  if (!el) return;
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
}

/** Kurzer Schriftzug, der über einem Element aufsteigt und verblasst (z. B. „10K!“ am Erz-Zähler). */
export function tag(el: Element | null, text: string, color: string) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  const t = document.createElement('div');
  t.className = 'jtag';
  t.textContent = text;
  t.style.cssText = `left:${r.right + 6}px;top:${r.top}px;color:${color}`;
  document.body.appendChild(t);
  if (reduced()) { window.setTimeout(() => t.remove(), 1500); return; }
  t.animate([{ transform: 'translateY(0) scale(.6)', opacity: 0 }, { transform: 'translateY(-6px) scale(1.15)', opacity: 1, offset: 0.2 },
    { transform: 'translateY(-26px) scale(1)', opacity: 0 }], { duration: 1600, easing: 'ease-out' }).onfinish = () => t.remove();
}

/**
 * Runde 12: Kauf zieht sichtbar Erz ab: unter dem Erz-Zähler gleitet „−Preis“ ruhig nach unten und verblasst,
 * der Zähler selbst sinkt kurz ein (die Zahl rollt in main.ts weich auf den neuen Wert).
 */
export function spent(cost: number) {
  const el = document.getElementById('ore');
  if (!el || !(cost > 0)) return;
  bump(el, 'jspend');
  if (reduced()) return;
  const r = el.getBoundingClientRect();
  if (!r.width) return;
  const t = document.createElement('div');
  t.className = 'jtag jminus';
  const ct = coinSplit(cost).t;
  t.textContent = '−' + fmtCoin(cost) + (ct ? ' ' + COIN_TIERS[ct].name : '');
  t.style.cssText = `left:${r.left}px;top:${r.bottom}px`;
  document.body.appendChild(t);
  t.animate([{ transform: 'translateY(-4px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1, offset: 0.15 },
    { transform: 'translateY(14px)', opacity: 0 }], { duration: 1100, easing: 'ease-out' }).onfinish = () => t.remove();
}

/**
 * Runde 12: Zähler rollen weich auf ihren Wert, statt zu springen (vor allem nach einem Kauf).
 * Großer Sprung (Kernbruch, Laden, ×1000) = sofort, damit nichts ewig hinterherläuft.
 */
export function roll(shown: number, target: number, dt: number) {
  if (!isFinite(shown) || reduced() || shown <= 0 || target <= 0) return target;
  const r = target / shown;
  if (r > 1000 || r < 0.001) return target;
  const next = shown + (target - shown) * (1 - Math.exp(-dt * 9));
  return Math.abs(next - target) <= Math.max(0.5, target * 1e-4) ? target : next;
}

let fwBusy = 0;
/**
 * Feuerwerk über dem Spielfeld: n Raketen steigen auf und zerplatzen in Pixel-Sternen.
 * Läuft nicht, solange ein Pack offen ist (dort gibt es eigenes Konfetti).
 */
export function fireworks(game: Game, n: number) {
  if (reduced() || packOpen() || n <= 0) return;
  // nicht stapeln: läuft schon eins, nur ein Teil dazu
  const now = performance.now();
  if (now < fwBusy) n = Math.min(n, 1);
  const k = Math.max(1, Math.round(n * (FX.level === 'low' ? 0.5 : FX.level === 'high' ? 1.4 : 1)));
  fwBusy = now + 1200;
  const w = game.viewW || window.innerWidth, h = window.innerHeight, s = px();
  for (let i = 0; i < k; i++) {
    const delay = i * (220 + Math.random() * 200);
    window.setTimeout(() => {
      const x0 = w * (0.18 + Math.random() * 0.64), y0 = h * 0.92;
      const x1 = x0 + (Math.random() - 0.5) * w * 0.15, y1 = h * (0.14 + Math.random() * 0.26);
      const c = pick(COLORS);
      // Rakete: ein heller Punkt mit kurzem Schweif
      const rk = document.createElement('div');
      rk.className = 'jbit jrocket';
      rk.style.cssText = `left:${x0}px;top:${y0}px;width:${s}px;height:${s * 3}px;background:${c}`;
      document.body.appendChild(rk);
      const up = 520 + Math.random() * 160;
      rk.animate([{ transform: 'translate(0,0)', opacity: 0.9 }, { transform: `translate(${x1 - x0}px,${y1 - y0}px)`, opacity: 1 }],
        { duration: up, easing: 'cubic-bezier(.2,.8,.4,1)' }).onfinish = () => {
        rk.remove();
        sfx('pop', 0.8 + Math.random() * 0.5);
        const m = fxN(36), c2 = Math.random() < 0.4 ? pick(COLORS) : c;
        // Blitz in der Mitte, dann Ring aus Pixel-Sternen, die langsam absinken
        bit(x1 - s * 3, y1 - s * 3, '#ffffff', 0, 0, 220, s * 6);
        for (let j = 0; j < m; j++) {
          const a = (j / m) * Math.PI * 2 + Math.random() * 0.2, sp = (40 + Math.random() * 35) * s;
          bit(x1, y1, j % 5 === 0 ? '#ffffff' : (j % 2 ? c : c2), Math.cos(a) * sp, Math.sin(a) * sp, 1000 + Math.random() * 600, s * 2 + (j % 3 === 0 ? s : 0), 30 * s);
        }
      };
    }, delay);
  }
}

/** Hängt die kleinen Belohnungs-Momente ans Spiel. Läuft mit dem HUD (10× pro Sekunde) über update(). */
export class Juice {
  private oreTop: number;
  private packs: number;
  private gems: number;
  /** Münzstufe, die das HUD gerade zeigt */
  private coinNow: number;

  constructor(private game: Game) {
    const s = game.s;
    this.coinNow = coinSplit(s.ore).t;
    this.oreTop = this.mark(s.ore);
    this.packs = s.packs;
    this.gems = s.gems || 0;
    game.rewards.onCelebrate(c => this.party(c));
  }

  /** Höchste schon erreichte Zehnerpotenz (ab 1.000). */
  private mark(v: number) { return v >= 1000 ? Math.pow(10, Math.floor(Math.log10(v))) : 100; }

  /**
   * Münzstufen: springt die Erz-Anzeige auf eine höhere Stufe (Bronze, Silber, …), knallt der Zähler.
   * Zum allerersten Mal (s.coinTop, bleibt für immer): große Meldung mit Feuerwerk.
   */
  private coinStep() {
    const s = this.game.s;
    const t = coinSplit(s.ore).t;
    if (t <= this.coinNow) { this.coinNow = t; return; }
    this.coinNow = t;
    const tier = COIN_TIERS[t], prev = COIN_TIERS[t - 1];
    const el = document.getElementById('ore');
    const cols = [tier.color, tier.pal[3], tier.pal[2], '#ffffff'];
    if (el && !isModalOpen()) { bump(el, 'jbumpbig'); sparks(el, 26, cols); sparks(document.getElementById('ore-coin'), 18, cols); }
    // erstes Mal je Stufe (für immer gemerkt), auch wenn die Anzeige aus ist
    const real = coinTierOf(s.ore);
    if (real > (s.coinTop || 0)) {
      s.coinTop = real;
      this.game.banner = { text: `${tier.name.toUpperCase()}${t < 5 ? '-MÜNZEN' : ''}!`, sub: `Neue Münzstufe: 1 ${tier.name} = 1 Mio ${prev.name} · dein Erz zählt jetzt in ${tier.name}`, life: 4.5, color: tier.color };
      sfx('chime');
      sfx('coin', 0.8);
      fireworks(this.game, Math.min(8, 2 + t));
    } else sfx('coin', 1.1);
  }

  private party(c: Celebrate) {
    const g = this.game;
    if (c.kind === 'level') {
      bump(document.querySelector('#hud .res.xp .lv b'), 'jbumpbig');
      sparks(document.querySelector('#hud .res.xp'), 16, ['#7aff9a', '#c8ffd4', '#ffffff']);
      const l = c.lvl ?? 0;
      if (l % 5 === 0) fireworks(g, l % 10 === 0 ? 6 : 3);
    } else if (c.kind === 'feat') {
      // Meilenstein: ein kleines Feuerwerk, die letzte Stufe einer Reihe ein großes
      fireworks(g, c.last ? 6 : (c.step ?? 0) >= 3 ? 3 : 2);
    }
  }

  update() {
    const s = this.game.s;
    // Erz-Zähler: neue Zehnerpotenz erreicht (nach Kernbruch/Ausgeben weit darunter: neu zählen)
    if (s.ore < this.oreTop / 1000) this.oreTop = this.mark(s.ore);
    if (s.ore >= this.oreTop * 10) {
      this.oreTop = this.mark(s.ore);
      const el = document.getElementById('ore');
      if (el && !isModalOpen()) {
        bump(el, 'jbumpbig');
        sparks(el, 18);
        const t = coinSplit(this.oreTop).t;
        tag(el, `${fmtCoin(this.oreTop)}${t ? ' ' + COIN_TIERS[t].name : ''}!`, t ? COIN_TIERS[t].color : '#ffd04d');
        sfx('coin', 1.2);
      }
    }
    this.coinStep();
    if (s.packs > this.packs) bump(document.getElementById('packcount'));
    this.packs = s.packs;
    const gems = s.gems || 0;
    if (gems > this.gems) { const el = document.querySelector('#btn-ach, .achbtn'); bump(el); sparks(el, 8, ['#7ef0ff', '#ffffff', '#c77dff']); }
    this.gems = gems;
  }
}
