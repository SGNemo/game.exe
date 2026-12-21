// Runde 43 (Leistung, Wunsch der Person: prüfen, wie flüssig es auf dem eigenen PC läuft):
// kleine Anzeige oben am Spielfeld: Bilder je Sekunde und Rechenzeit je Bild (Spiel + Zeichnen), alle 0,5 s neu.
export class FpsMeter {
  private el: HTMLElement | null = null;
  private n = 0;
  private work = 0;
  private worst = 0;
  private t0 = performance.now();
  constructor(on: boolean) { this.show(on); }
  show(on: boolean) {
    if (on && !this.el) {
      const el = this.el = document.createElement('div');
      el.id = 'fpsmeter';
      el.title = 'Bilder je Sekunde · Rechenzeit je Bild (Durchschnitt / langsamstes)';
      (document.getElementById('stage') ?? document.body).appendChild(el);
      this.n = 0; this.work = 0; this.worst = 0; this.t0 = performance.now();
    } else if (!on && this.el) { this.el.remove(); this.el = null; }
  }
  /** Ein gezeichnetes Bild melden; `ms` = Rechenzeit dafür. */
  frame(ms: number) {
    if (!this.el) return;
    this.n++; this.work += ms; if (ms > this.worst) this.worst = ms;
    const now = performance.now(), d = now - this.t0;
    if (d < 500) return;
    const fps = (this.n * 1000) / d;
    this.el.textContent = `${fps.toFixed(0)} FPS · ${(this.work / this.n).toFixed(1)} ms · max ${this.worst.toFixed(0)} ms`;
    this.el.classList.toggle('slow', fps < 40);
    this.n = 0; this.work = 0; this.worst = 0; this.t0 = now;
  }
}
