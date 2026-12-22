// Runde 30 (Wunsch der Person): kleine Ebenen-Leiste über dem Kugel-Knopf: wie viel Prozent der Ebene noch fehlen.
// Nur Anzeige. Zahlen aus der Ebene (`Field.alive` / `Field.peak`), Aussehen in clean.css (#layerbar).

/** Text für „noch X %“: nie 0 %, solange noch ein Block fehlt; nie 100 %, sobald einer weg ist. */
export function leftText(alive: number, peak: number): string {
  if (alive <= 0) return 'geschafft!';
  if (peak <= 0) return 'noch 100 %';
  const p = (alive / peak) * 100;
  const v = p >= 99.5 && alive < peak ? 99 : p < 1 ? (p < 0.95 ? Math.max(0.1, Math.round(p * 10) / 10) : 1) : Math.round(p);
  return `noch ${String(v).replace('.', ',')} %`;
}

interface LayerField { alive: number; peak: number; layer: number; appear: number }

export class LayerBar {
  private el = document.getElementById('layerbar') as HTMLElement;
  private fill = document.getElementById('lbfill') as HTMLElement;
  private name = document.getElementById('lbname') as HTMLElement;
  private left = document.getElementById('lbleft') as HTMLElement;
  private drop = document.getElementById('drop') as HTMLElement;
  /** Runde 50: Geode, Herzschlag, Weltenkraft und Grabwurm als Stapel in der Spalte über dem Kugel-Knopf (statt daneben übers Bild). */
  private dock = document.getElementById('actdock') as HTMLElement | null;
  private key = '';
  private posKey = '';
  private placedAt = -1e9;

  constructor() {
    const place = () => this.place();
    new ResizeObserver(place).observe(this.drop);
    window.addEventListener('resize', place);
    // Leiste links/rechts umgeschaltet: Kugel-Knopf wechselt die Seite
    new MutationObserver(place).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  /** Direkt über dem Kugel-Knopf, gleich breit. */
  place() {
    const r = this.drop.getBoundingClientRect();
    if (!r.width) { this.el.style.visibility = 'hidden'; return; }
    const ui = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1;
    const k = `${Math.round(r.left)}|${Math.round(r.top)}|${Math.round(r.width)}|${ui}|${this.el.hidden}`;
    if (k === this.posKey) return;
    this.posKey = k;
    const s = this.el.style;
    s.visibility = '';
    s.left = `${Math.round(r.left)}px`;
    s.width = `${Math.round(r.width)}px`;
    s.bottom = `${Math.round(innerHeight - r.top + 4 * ui)}px`;
    if (this.dock) {
      const d = this.dock.style, lb = this.el.hidden ? 0 : this.el.getBoundingClientRect().height + 4 * ui;
      d.left = s.left; d.width = s.width;
      d.bottom = `${Math.round(innerHeight - r.top + 4 * ui + lb)}px`;
    }
  }

  update(f: LayerField, show: boolean) {
    if (this.el.hidden === show) { this.el.hidden = !show; this.place(); }
    if (!show) return;
    const grow = f.appear < 1;
    const done = f.peak > 0 ? 1 - Math.min(1, f.alive / f.peak) : 0;
    const k = `${f.layer}|${grow ? 'g' : f.alive}|${f.peak}`;
    if (k === this.key) return;
    this.key = k;
    this.name.textContent = `Ebene ${f.layer + 1}`;
    this.left.textContent = grow ? 'wächst …' : leftText(f.alive, f.peak);
    this.fill.style.width = grow ? '0%' : `${(done * 100).toFixed(1)}%`;
    this.el.classList.toggle('done', !grow && f.alive <= 0);
    // Leistung (Runde 43): Lage abfragen erzwingt ein Layout; Größe/Seite melden die Beobachter, sonst höchstens 1× je Sekunde
    const now = performance.now();
    if (now - this.placedAt > 1000) { this.placedAt = now; this.place(); }
  }
}
