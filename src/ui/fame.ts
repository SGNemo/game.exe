// Runde 8: Ruhmeshalle-Fenster. Öffnet per Klick auf die Halle im Dorf (oder im Kern-Menü).
// Jeder besondere Krümel bekommt eine Ehrentafel: Bild, Name mit Beinamen, Level und warum er hier ist.
import { drawSprite, hasAnim, hasSheet, spriteCanvas } from '../assets';
import { workerSheet } from '../data/cards';
import { FAME_REASONS, fameList, fameName, type FameEntry, type FameWhy } from '../data/fame';
import { krumelLevel } from '../data/rewards';
import type { Game } from '../world/game';
import { esc, openModal } from './modal';
import { kindName, krumelPic } from './recap';

/** Rahmen je Ehre: Legende = Regenbogen, Boss/Großmeister = Gold, Meister/Kernbrecher = Silber, sonst Holz. */
function frameOf(e: FameEntry): string {
  if (e.why.legende) return 'legend';
  if (e.why.boss || e.why.grossmeister) return 'gold';
  if (e.why.meister || e.why.kernbrecher) return 'silver';
  return 'wood';
}
/** Porträt: Hintergrund, Krümel, Bilderrahmen (Sprites vom Grafik-Thread), sonst nur der Krümel. */
function portrait(e: FameEntry, scale = 4): HTMLCanvasElement {
  if (!hasSheet('portrait_frame')) return krumelPic(e.kind, 5);
  const c = document.createElement('canvas');
  c.width = 24 * scale; c.height = 28 * scale;
  c.className = 'fame-portrait';
  const cx = c.getContext('2d')!;
  cx.imageSmoothingEnabled = false;
  const bgs = ['bg_a', 'bg_b', 'bg_c', 'bg_d', 'bg_e', 'bg_f'];
  if (hasSheet('portrait_bg')) drawSprite(cx, 'portrait_bg', bgs[(e.slot * 7 + e.kind.length) % bgs.length], 0, c.width / 2, c.height / 2, { scale });
  const w = workerSheet(e.kind, hasSheet);
  drawSprite(cx, w.sheet, 'idle', 0, c.width / 2, c.height / 2 + 2 * scale, { scale: Math.max(1, Math.round(scale * w.scale)), tint: w.tint });
  const fr = frameOf(e);
  const t0 = performance.now();
  const draw = () => {
    if (!c.isConnected && performance.now() - t0 > 2000) return;
    // Rahmen über das Bild (Legende glänzt)
    drawSprite(cx, 'portrait_frame', fr, (performance.now() - t0) / 1000, c.width / 2, c.height / 2, { scale });
    if (fr === 'legend') requestAnimationFrame(draw);
  };
  draw();
  return c;
}
/** Tapete der Halle als Hintergrund (Sprite fame_wall), sonst nichts. */
function wallCss(): string {
  if (!hasAnim('fame_wall', 'wall')) return '';
  const c = spriteCanvas('fame_wall', 'wall', 2);
  return `background-image:linear-gradient(rgba(12,7,22,.62),rgba(12,7,22,.62)),url(${c.toDataURL()});background-size:auto,64px 64px;image-rendering:pixelated;`;
}

export function openFameHall(game: Game, after?: () => void) {
  const s = game.s;
  const list = fameList(s);
  const p = openModal(`
    <div class="fame">
      <h2 style="color:#ffd166" class="fame-h"><span class="fame-hico"></span>Ruhmeshalle</h2>
      <p class="rc-dim">Hier stehen deine besonderen Krümel – für immer, auch nach jedem Kernbruch. ${list.length} ${list.length === 1 ? 'Krümel' : 'Krümel'} geehrt.</p>
      <div class="fame-grid" style="${wallCss()}"></div>
      <p class="rc-dim fame-how">Wer kommt hierher? ${(Object.keys(FAME_REASONS) as FameWhy[]).map(w => `<b style="color:${FAME_REASONS[w].color}">${esc(FAME_REASONS[w].name)}</b> (${esc(FAME_REASONS[w].text)})`).join(' · ')}</p>
    </div>`, true, after);
  const grid = p.querySelector('.fame-grid')!;
  if (hasAnim('ruhmeshalle', 'idle')) p.querySelector('.fame-hico')!.appendChild(spriteCanvas('ruhmeshalle', 'idle', 1));
  if (!list.length) grid.innerHTML = '<p class="rc-dim">Noch leer. Werde Meister mit einem Krümel, besiege einen Boss oder brich den Kern.</p>';
  for (const e of list) {
    const el = document.createElement('div');
    el.className = 'fame-card';
    const lvl = Math.max(e.lvl, krumelLevel(s.crew[e.kind]?.[e.slot] || 0));
    const plaque = hasAnim('fame_plaque', 'idle') ? spriteCanvas('fame_plaque', 'idle', 2) : null;
    if (plaque) { plaque.className = 'fame-plaque'; el.appendChild(plaque); }
    if (e.why.boss && hasAnim('fame_deco', 'laurel')) { const d = spriteCanvas('fame_deco', 'laurel', 3); d.className = 'fame-deco'; el.appendChild(d); }
    el.appendChild(portrait(e));
    const why = (Object.keys(FAME_REASONS) as FameWhy[]).filter(w => (e.why[w] || 0) > 0)
      .map(w => `<span class="fame-tag" style="border-color:${FAME_REASONS[w].color};color:${FAME_REASONS[w].color}">${esc(FAME_REASONS[w].name)}${(e.why[w] || 0) > 1 ? ' ×' + e.why[w] : ''}</span>`).join('');
    el.insertAdjacentHTML('beforeend', `<b class="fame-name">${esc(fameName(s, e))}</b>
      <small>${esc(kindName(e.kind))} · Level ${lvl} · seit ${new Date(e.at).toLocaleDateString('de-DE')}</small>
      <div class="fame-tags">${why}</div>`);
    grid.appendChild(el);
  }
}
