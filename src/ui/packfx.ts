// Runde 13: Effekte für Pack-Bühne und Karten (nur Optik).
// - Motes: ein Pixel-Partikel-Canvas über der ganzen Bühne (aufsteigende Funken, Papierfetzen, Lichtring, Schwebe-Staub).
// - softGlow: weicher Lichtschein statt hartem Bildschirm-Blitz (Wunsch der Person: kein Blinken).
// Alles ist an das Bühnen-Element gebunden und hört von selbst auf, sobald es aus dem Dokument ist.

type Kind = 'spark' | 'shred' | 'mote' | 'ring';
interface P {
  k: Kind; x: number; y: number; vx: number; vy: number; g: number;
  life: number; max: number; col: string; sz: number; rot: number; vr: number;
}

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Pixelgröße der Partikel: wächst mit der Fenstergröße (gleich groß wirkend auf 720p und 1440p). */
export const pxUnit = () => Math.max(2, Math.round(window.innerHeight / 300));

export class Motes {
  readonly c: HTMLCanvasElement;
  private x: CanvasRenderingContext2D;
  private ps: P[] = [];
  private amb: { cols: string[]; rate: number; acc: number } | null = null;
  private last = performance.now();
  private t0 = performance.now();
  private alive = true;

  constructor(host: HTMLElement) {
    const c = document.createElement('canvas');
    c.className = 'pkmotes';
    host.insertBefore(c, host.children[1] ?? null); // direkt über der Abdunklung, unter Karten und Knöpfen
    this.c = c;
    this.x = c.getContext('2d')!;
    this.fit();
    requestAnimationFrame(this.loop);
  }

  private fit() {
    if (this.c.width !== window.innerWidth || this.c.height !== window.innerHeight) {
      this.c.width = window.innerWidth;
      this.c.height = window.innerHeight;
    }
  }

  /** Funken an einer Stelle (aufsteigend, glühend). */
  sparks(x: number, y: number, n: number, cols: string[], power = 1, up = 1) {
    if (calm()) n = Math.ceil(n / 3);
    const u = pxUnit();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3;
      const sp = (40 + Math.random() * 160) * power * u * 0.5;
      this.ps.push({ k: 'spark', x: x + (Math.random() - 0.5) * 10, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * up, g: -18 * u,
        life: 0, max: 0.8 + Math.random() * 1.2, col: cols[i % cols.length], sz: u * (Math.random() < 0.25 ? 2 : 1), rot: 0, vr: 0 });
    }
  }

  /** Papierfetzen beim Aufreißen: kleine Streifen, die sich drehen und fallen. */
  shreds(x: number, y: number, n: number, cols: string[], dir = 1) {
    const u = pxUnit();
    for (let i = 0; i < n; i++) {
      this.ps.push({ k: 'shred', x, y, vx: (60 + Math.random() * 220) * dir * u * 0.4 + (Math.random() - 0.5) * 80, vy: -(80 + Math.random() * 220) * u * 0.4,
        g: 260 * u * 0.4, life: 0, max: 1.2 + Math.random() * 0.8, col: cols[i % cols.length], sz: u * (1 + Math.floor(Math.random() * 2)),
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 14 });
    }
  }

  /** Lichtring: Pixel laufen kreisförmig nach außen (beim Aufdecken seltener Karten). */
  ring(x: number, y: number, col: string, n = 36, speed = 1) {
    if (calm()) n = Math.ceil(n / 2);
    const u = pxUnit();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const sp = 260 * speed * u * 0.5;
      this.ps.push({ k: 'ring', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0, life: 0, max: 0.75, col, sz: u * 2, rot: 0, vr: 0 });
    }
  }

  /** Schwebe-Staub für die ganze Bühne (steigt langsam auf); rate = Teilchen je Sekunde, 0 = aus. */
  ambient(cols: string[], rate: number) {
    this.amb = rate > 0 ? { cols, rate: calm() ? rate / 3 : rate, acc: this.amb?.acc ?? 0 } : null;
  }

  stop() { this.alive = false; }

  private loop = () => {
    const now = performance.now();
    if (!this.alive || (!this.c.isConnected && now - this.t0 > 3000)) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.fit();
    const u = pxUnit();
    if (this.amb) {
      this.amb.acc += dt * this.amb.rate;
      while (this.amb.acc >= 1) {
        this.amb.acc--;
        this.ps.push({ k: 'mote', x: Math.random() * this.c.width, y: this.c.height * (0.55 + Math.random() * 0.5), vx: (Math.random() - 0.5) * 12 * u,
          vy: -(14 + Math.random() * 26) * u, g: 0, life: 0, max: 4 + Math.random() * 4, col: this.amb.cols[Math.floor(Math.random() * this.amb.cols.length)],
          sz: u * (Math.random() < 0.2 ? 2 : 1), rot: Math.random() * 6, vr: 0.6 + Math.random() });
      }
    }
    const x = this.x;
    x.clearRect(0, 0, this.c.width, this.c.height);
    x.globalCompositeOperation = 'lighter';
    const keep: P[] = [];
    for (const p of this.ps) {
      p.life += dt;
      if (p.life >= p.max) continue;
      p.vy += p.g * dt;
      if (p.k === 'ring') { p.vx *= 1 - 2.2 * dt; p.vy *= 1 - 2.2 * dt; }
      if (p.k === 'spark') p.vx *= 1 - 1.5 * dt;
      if (p.k === 'mote') p.vx += Math.sin(p.life * p.vr + p.rot) * 6 * u * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const f = p.life / p.max;
      // weich ein- und ausblenden (kein hartes An/Aus)
      const a = p.k === 'mote' ? Math.sin(f * Math.PI) * 0.7 : f < 0.1 ? f / 0.1 : 1 - (f - 0.1) / 0.9;
      x.globalAlpha = Math.max(0, a);
      x.fillStyle = p.col;
      const px = Math.round(p.x / u) * u, py = Math.round(p.y / u) * u;
      if (p.k === 'shred') {
        // Streifen: je nach Drehung waagerecht oder senkrecht (Pixel-Look ohne echte Rotation)
        const w = Math.abs(Math.cos(p.rot)) > 0.5 ? p.sz * 3 : p.sz;
        x.fillRect(px, py, w, w === p.sz ? p.sz * 3 : p.sz);
      } else {
        x.fillRect(px, py, p.sz, p.sz);
        if (p.sz >= u * 2 && p.k !== 'ring') { // größere Funken bekommen ein kleines Kreuz
          x.globalAlpha *= 0.5;
          x.fillRect(px - u, py + p.sz / 2 - u / 2, p.sz + 2 * u, u);
          x.fillRect(px + p.sz / 2 - u / 2, py - u, u, p.sz + 2 * u);
        }
      }
      keep.push(p);
    }
    this.ps = keep;
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    requestAnimationFrame(this.loop);
  };
}

/**
 * Weicher Lichtschein von einem Punkt aus (Standard: Bildmitte): blendet sanft auf und wieder ab.
 * Ersetzt den alten harten Vollbild-Blitz; die Stärke ist gedeckelt, damit nichts blinkt.
 */
export function softGlow(color: string, ms = 600, strength = 0.5, x?: number, y?: number) {
  const d = document.createElement('div');
  d.className = 'screenflash soft';
  const cx = x ?? window.innerWidth / 2, cy = y ?? window.innerHeight / 2;
  d.style.background = `radial-gradient(circle at ${cx}px ${cy}px, ${color} 0%, transparent 62%)`;
  document.body.appendChild(d);
  // Runde 26 (Wunsch der Person: gemütlich, keine „Flashbangs“): schwächer, langsamer an, lange aus
  const peak = Math.min(0.24, strength * 0.3);
  const dur = Math.max(900, ms * 2.2);
  d.animate([{ opacity: 0 }, { opacity: peak, offset: 0.35 }, { opacity: 0 }], { duration: dur, easing: 'ease-in-out' }).onfinish = () => d.remove();
}
