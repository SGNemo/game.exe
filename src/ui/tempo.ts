// Test-Tempo (Wunsch der Person): das Spiel schneller laufen lassen, während man ganz normal selbst spielt.
// Nur in der Entwicklung (localhost, ?debug, Test-Website und Desktop-Version aus develop), nie in der Demo, auf Steam oder in einem Release (Tag v*).
// Es werden nur mehr Schritte von game.update gerechnet, Zahlen und Regeln bleiben gleich. Nichts wird gespeichert: jeder Start beginnt mit ×1.
import type { Game } from '../world/game';

const TEMPI = [1, 2, 5, 10, 25];
/** Rein: Schrittweite je Tempo. Bis ×5 wie im normalen Spiel, darüber gröber (das Spiel rechnet dann selbst in Teilschritten). */
export const schritt = (mal: number) => (mal <= 5 ? 1 / 40 : mal <= 10 ? 0.05 : 0.1);

const liestGerade = () => !!document.querySelector('#overlay:not([hidden]), #neucard:not([hidden])');

export class TestTempo {
  mal = 1;
  private echt = 1;
  private anzeige: HTMLElement;
  private knoepfe: HTMLButtonElement[] = [];

  constructor(private g: Game) {
    const el = document.createElement('div');
    el.id = 'testtempo'; el.className = 'row';
    el.title = 'Nur zum Testen: Das Spiel läuft schneller, sonst ändert sich nichts';
    this.anzeige = document.createElement('span'); this.anzeige.textContent = 'Test-Tempo';
    this.anzeige.style.cssText = 'font:12px Silkscreen,monospace;color:var(--dim);background:rgba(30,18,51,.95);padding:0 8px;min-width:104px;line-height:30px';
    el.style.cssText = 'display:flex;gap:4px;align-items:center';
    el.append(this.anzeige);
    for (const t of TEMPI) {
      const b = document.createElement('button');
      b.textContent = `×${t}`; b.style.cssText = 'width:auto;min-height:30px;padding:0 8px;font:12px Silkscreen,monospace';
      b.addEventListener('click', () => { this.setze(t); b.blur(); });
      this.knoepfe.push(b); el.append(b);
    }
    document.getElementById('views')!.after(el);
    this.setze(1);
  }
  setze(t: number) {
    this.mal = this.echt = t;
    this.knoepfe.forEach((b, i) => { const an = TEMPI[i] === t; b.style.borderColor = an ? 'var(--accent, #b06bff)' : ''; b.style.color = an ? '#fff' : ''; b.setAttribute('aria-pressed', String(an)); });
    this.anzeige.textContent = 'Test-Tempo';
  }
  /** Ersetzt die normalen Schritte dieses Bildes. false = Tempo ×1, das Spiel rechnet wie immer. */
  run(dt: number): boolean {
    if (this.mal === 1 || liestGerade()) return false; // offene Fenster und Erklär-Karten: normales Tempo, damit man beim Lesen nichts verpasst
    const g = this.g, start = performance.now(), will = dt * this.mal * g.timeScale;
    let rest = will;
    while (rest > 1e-9 && performance.now() - start < 24) { const d = Math.min(schritt(this.mal), rest); g.update(d); rest -= d; }
    g.idleBack(will - rest - dt); // „niemand da“ zählt echte Sekunden, sonst fährt die Kamera gleich allein los
    this.echt += ((will - rest) / Math.max(1e-3, dt * g.timeScale) - this.echt) * 0.05;
    const t = this.echt < this.mal * 0.85 ? `schafft ×${Math.max(1, Math.round(this.echt))}` : 'Test-Tempo';
    if (this.anzeige.textContent !== t) this.anzeige.textContent = t;
    return true;
  }
}
