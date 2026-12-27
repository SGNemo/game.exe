// Schlanke Fassung: nach dem 4. Kernbruch bleibt der Ur-Krümel wach. Das Dorf feiert ihn einmal groß (Kuchen, Girlande, tanzende
// Krümel), danach steht dort, wo der Kuchen war, für immer ein Andenken. Nur mit Grafik, keine Wirkung aufs Spiel, kein rnd().
// Zahlen dazu im Spielstand (s.kern.ende, gesetzt in doKernbruch), Fenster in ui/urende.ts, Bilder im Sheet `urfest` (120×84).
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { SLIM } from '../data/schlank';
import { sfx } from '../sfx';
import type { Game } from './game';
import { GROUND_Y } from './field';

export const URFEST_SEC = 120;
/** erst der Schriftzug „Neuer Lauf“, dann das Fest */
const WARTE = 4.5;
const TAENZER = ['krumel', 'krumel_bohrer', 'krumel_magier', 'krumel_riese', 'krumel_frost', 'krumel_sammler', 'krumel', 'krumel_jaeger'];

export class Urfest {
  /** Restzeit des Fests */
  t = 0;
  private vor = 0;
  private party = 0;
  constructor(private g: Game) {}
  private ort(kind: string) { return this.g.village.props.find(p => p.kind === kind); }
  get on() { return this.t > 0; }

  update(dt: number) {
    const g = this.g, e = g.s.kern.ende;
    if (!SLIM || g.headless || !e) return;
    if (!e.fest) {
      this.vor += dt;
      if (this.vor > WARTE && this.start()) e.fest = 1;
    }
    if (!(this.t > 0)) return;
    this.t = Math.max(0, this.t - dt);
    this.party -= dt;
    if (this.party <= 0) { this.party = 9; g.village.placeParty('urandenken', '#ffcf6a'); }
    if (this.t === 0) g.rewards.toast({ text: 'Der Kuchen ist aufgegessen', sub: 'darunter stand die ganze Zeit ein Andenken', color: '#ffcf6a' });
  }
  /** Fest beginnen (auch noch einmal über die Info-Blase). */
  start(): boolean {
    const g = this.g, bett = this.ort('urkruemel'), platz = this.ort('urandenken');
    if (!bett || !platz) return false;
    this.t = URFEST_SEC; this.party = 0;
    g.banner = { text: 'Kuchen für alle!', sub: 'das ganze Dorf feiert den Ur-Krümel', life: 5, color: '#ffcf6a' };
    sfx('relic', 0.9);
    if (g.tourOn && !g.cinema.forced) g.focusRect([bett.x - bett.w / 2 - 20, GROUND_Y - 100, platz.x + platz.w / 2 + 20, GROUND_Y + 16]);
    return true;
  }

  /** ctx steht auf Bodenhöhe. */
  render(ctx: CanvasRenderingContext2D) {
    if (!(this.t > 0) || !hasSheet('urfest')) return;
    const g = this.g, bett = this.ort('urkruemel'), platz = this.ort('urandenken');
    if (!bett || !platz) return;
    drawSprite(ctx, 'urfest', 'girlande', 0, Math.round(bett.x), -48);
    g.ambience.lights.push([bett.x, -62, 70], [platz.x, -40, 66]);
    // Tanzreihe vor Bett und Kuchen: jeder hüpft in seinem eigenen Takt
    const x0 = bett.x - bett.w / 2 + 8, x1 = platz.x + platz.w / 2 - 8, n = TAENZER.length;
    TAENZER.forEach((kind, i) => {
      const sheet = hasSheet(kind) ? kind : 'krumel', t = g.time + i * 0.63, froh = Math.floor(t / 4 + i * 0.37) % 3;
      const anim = froh === 0 && hasAnim(sheet, 'cheer') ? 'cheer' : hasAnim(sheet, 'dance') ? 'dance' : 'idle';
      const x = x0 + (x1 - x0) * (i + 0.5) / n + Math.sin(t * 0.7) * 5;
      drawSprite(ctx, sheet, anim, t, Math.round(x), -8 - Math.round(Math.abs(Math.sin(t * 5)) * 3), { flip: Math.sin(t * 0.7 + 1.57) < 0 });
    });
  }
}
