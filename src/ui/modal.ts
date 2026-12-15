// Einfaches Overlay-Fenster (statt alert/confirm, die im Browser-Rahmen gesperrt sein können).
const overlay = () => document.getElementById('overlay')!;
const panel = () => document.getElementById('panel')!;
let onClose: (() => void) | null = null;

export function openModal(html: string, closable = true, closeCb?: () => void): HTMLElement {
  const p = panel();
  p.innerHTML = (closable ? '<button class="close" aria-label="Schließen">✕</button>' : '') + html;
  overlay().hidden = false;
  // Neues Fenster immer oben anfangen: sonst behält das Fenster die Scroll-Stelle des vorigen (z. B. Packs öffnete unten im Album)
  p.scrollTop = 0;
  onClose = closeCb ?? null;
  p.querySelector('.close')?.addEventListener('click', closeModal);
  return p;
}

export function closeModal() {
  overlay().hidden = true;
  panel().innerHTML = '';
  panel().scrollTop = 0;
  const cb = onClose;
  onClose = null;
  cb?.();
}

export function isModalOpen() {
  // die Pack-Bühne (ohne Fenster) zählt auch als offen: keine Spiel-Tastenkürzel dahinter
  return !overlay().hidden || !!document.querySelector('.packstage, .scratchstage');
}

export function initModal() {
  overlay().addEventListener('click', e => {
    if (e.target === overlay() && panel().querySelector('.close')) closeModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && isModalOpen() && panel().querySelector('.close')) closeModal();
  });
}

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
