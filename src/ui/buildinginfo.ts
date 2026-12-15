// Info-Blase für Gebäude im Dorf (Runde 6): Klick auf ein Gebäude zeigt, was es tut und wann es wieder etwas tut.
// Die Blase hängt über dem Gebäude, folgt der Kamera, zählt live herunter und schließt beim nächsten Klick daneben oder nach 15 s.
import { GROUND_Y } from '../world/field';
import type { Game } from '../world/game';
import type { EnvProp } from '../world/village';

let el: HTMLDivElement | null = null;
let timer = 0;
let closeAt = 0;

export function closeBuildingInfo() {
  if (timer) cancelAnimationFrame(timer);
  timer = 0;
  el?.remove();
  el = null;
  window.removeEventListener('pointerdown', outside, true);
}

function outside(e: PointerEvent) {
  if (el && e.target instanceof Node && el.contains(e.target)) return;
  closeBuildingInfo();
}

const esc = (t: string) => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));

export function openBuildingInfo(g: Game, prop: EnvProp) {
  closeBuildingInfo();
  const stage = document.getElementById('stage') ?? document.body;
  el = document.createElement('div');
  el.id = 'bldtip';
  el.className = 'px-box';
  stage.appendChild(el);
  closeAt = performance.now() + 15000;
  const kind = prop.kind, n = prop.n;
  const tick = () => {
    if (!el) return;
    // Das Dorf baut seine Liste neu, wenn etwas dazukommt: Gebäude über Art (und Hausnummer) wiederfinden
    const p = g.village.props.find(q => q.kind === kind && q.n === n) ?? g.village.props.find(q => q.kind === kind);
    const info = p && g.village.info(p);
    if (!p || !info || performance.now() > closeAt) { closeBuildingInfo(); return; }
    const bar = info.timer
      ? `<div class="bt-timer">${esc(info.timer.text)}</div><div class="bt-bar"><i style="width:${Math.round(Math.min(1, Math.max(0, info.timer.frac)) * 100)}%"></i></div>`
      : '';
    el.innerHTML = `<b>${esc(info.title)}</b>${info.lines.map(l => `<div>${esc(l)}</div>`).join('')}${bar}`;
    const [sx, sy] = g.toScreen(p.x, GROUND_Y + g.village.topY(p));
    el.style.left = `${Math.round(sx)}px`;
    el.style.top = `${Math.round(sy)}px`;
  };
  // jedes Bild: Blase folgt der Kamera; Text nur alle paar Bilder neu (zählt live herunter)
  let frame = 0;
  const loop = () => { if (!el) return; if (frame++ % 6 === 0) tick(); else place(); timer = requestAnimationFrame(loop); };
  const place = () => {
    const p = g.village.props.find(q => q.kind === kind && q.n === n) ?? g.village.props.find(q => q.kind === kind);
    if (!p || !el) return;
    const [sx, sy] = g.toScreen(p.x, GROUND_Y + g.village.topY(p));
    el.style.left = `${Math.round(sx)}px`;
    el.style.top = `${Math.round(sy)}px`;
  };
  loop();
  // erst nach diesem Klick auf den nächsten hören
  setTimeout(() => window.addEventListener('pointerdown', outside, true), 0);
}
