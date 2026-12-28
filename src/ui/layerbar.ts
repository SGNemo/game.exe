// Runde 30 (Wunsch der Person): kleine Ebenen-Leiste über dem Kugel-Knopf: wie viel Prozent der Ebene noch fehlen.
// Nur Anzeige. Zahlen aus der Ebene (`Field.alive` / `Field.peak`), Aussehen in clean.css (#layerbar).
import { ETAPPEN, hatEtappen } from '../data/etappen';
import { FUNDE, FUND_MARKEN, SLIM } from '../data/schlank';

/** Text für „noch X %“: nie 0 %, solange noch ein Block fehlt; nie 100 %, sobald einer weg ist. */
export function leftText(alive: number, peak: number): string {
  if (alive <= 0) return 'geschafft!';
  if (peak <= 0) return 'noch 100 %';
  const p = (alive / peak) * 100;
  const v = p >= 99.5 && alive < peak ? 99 : p < 1 ? (p < 0.95 ? Math.max(0.1, Math.round(p * 10) / 10) : 1) : Math.round(p);
  return `noch ${String(v).replace('.', ',')} %`;
}

/** Schlanke Fassung: kurz vor einer Marke kündigt sich der Fund an (geschaffter Anteil → Text, sonst leer). */
export const FUND_NAH = 0.1;
export function fundText(done: number, geholt = 0): string {
  const k = FUND_MARKEN.findIndex((m, i) => i >= geholt && done < m), d = k < 0 ? 1 : FUND_MARKEN[k] - done;
  return d > FUND_NAH ? '' : `Fund in ${Math.max(1, Math.ceil(d * 100))} %`;
}

interface LayerField { depth0: number; alive: number; peak: number; layer: number; appear: number }

export class LayerBar {
  private el = document.getElementById('layerbar') as HTMLElement;
  private fill = document.getElementById('lbfill') as HTMLElement;
  private name = document.getElementById('lbname') as HTMLElement;
  private left = document.getElementById('lbleft') as HTMLElement;
  private drop = document.getElementById('drop') as HTMLElement;
  /** Runde 50: Geode, Herzschlag, Weltenkraft und Grabwurm als Stapel in der Spalte über dem Kugel-Knopf (statt daneben übers Bild). */
  private dock = document.getElementById('actdock') as HTMLElement | null;
  /** Runde 51: Marken bei 25/50/75 % (große Ebenen), hell sobald geschafft */
  private marks: HTMLElement[] = [];
  private key = '';
  private posKey = '';
  private placedAt = -1e9;

  constructor() {
    for (const m of ETAPPEN) {
      const u = document.createElement('u');
      u.style.left = `${m * 100}%`;
      this.fill.parentElement!.append(u);
      this.marks.push(u);
    }
    const place = () => this.place();
    new ResizeObserver(place).observe(this.drop);
    window.addEventListener('resize', place);
    // Runde 51: vier Kästen im Stapel reichen bis an die HUD-Spalte. Dann ruht die Zeile „arbeiten/ruhen“, statt halb verdeckt zu sein.
    const crew = document.querySelector<HTMLElement>('#hud .crew');
    if (this.dock && crew) {
      const dock = this.dock, eng = () => {
        const d = dock.getBoundingClientRect(), k = crew.getBoundingClientRect();
        crew.style.visibility = d.height > 0 && d.top < k.bottom && d.left < k.right && d.right > k.left ? 'hidden' : '';
      };
      const ro = new ResizeObserver(eng);
      for (const e of [dock, crew, document.getElementById('hud')!]) ro.observe(e);
    }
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

  /** Schlanke Fassung: kommen Blöcke dazu, läuft „noch X %“ nicht rückwärts (Ebene, höchster Anteil). */
  private weit = { l: -1, d: 0 };

  /** geholt = so viele Funde dieser Ebene sind schon da */
  update(f: LayerField, show: boolean, funde = false, geholt = 0) {
    if (this.el.hidden === show) { this.el.hidden = !show; this.place(); }
    if (!show) return;
    const grow = f.appear < 1;
    let done = f.peak > 0 ? 1 - Math.min(1, f.alive / f.peak) : 0;
    if (SLIM && !grow && f.alive > 0) {
      if (this.weit.l !== f.layer) this.weit = { l: f.layer, d: 0 };
      done = this.weit.d = Math.max(this.weit.d, done);
    }
    const k = `${f.layer}|${grow ? 'g' : f.alive}|${f.peak}|${funde}|${geholt}`;
    if (k === this.key) return;
    this.key = k;
    const nah = funde && !grow ? fundText(done, geholt) : '';
    this.name.textContent = nah || `Ebene ${f.layer + 1}`;
    this.el.classList.toggle('fund', !!nah);
    this.left.textContent = grow ? 'wächst …' : f.alive <= 0 ? leftText(0, f.peak) : leftText((1 - done) * f.peak, f.peak);
    this.fill.style.width = grow ? '0%' : `${(done * 100).toFixed(1)}%`;
    const et = hatEtappen(f.depth0), wo = funde ? FUND_MARKEN : ETAPPEN;
    this.marks.forEach((u, i) => { u.hidden = !et; u.style.left = `${wo[i] * 100}%`; u.className = `${!grow && (done >= wo[i] || (funde && i < geholt)) ? 'on' : ''}${funde ? ` ${FUNDE[i]}` : ''}`; });
    this.el.classList.toggle('done', !grow && f.alive <= 0);
    // Leistung (Runde 43): Lage abfragen erzwingt ein Layout; Größe/Seite melden die Beobachter, sonst höchstens 1× je Sekunde
    const now = performance.now();
    if (now - this.placedAt > 1000) { this.placedAt = now; this.place(); }
  }
}
