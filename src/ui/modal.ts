import { diffEffect } from '../format';
// Einfaches Overlay-Fenster (statt alert/confirm, die im Browser-Rahmen gesperrt sein können).
const overlay = () => document.getElementById('overlay')!;
const panel = () => document.getElementById('panel')!;
let onClose: (() => void) | null = null;

import { sfx } from '../sfx';

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function openModal(html: string, closable = true, closeCb?: () => void): HTMLElement {
  const p = panel();
  // Runde 12: nur beim echten Aufgehen weich einblenden (nicht, wenn ein offenes Fenster neu gezeichnet wird)
  if (overlay().hidden) {
    const o = overlay();
    o.classList.remove('fadein'); void o.offsetWidth; o.classList.add('fadein');
    sfx('open');
  }
  p.innerHTML = (closable ? '<button class="close" aria-label="Schließen">✕</button>' : '') + html;
  overlay().hidden = false;
  // Neues Fenster immer oben anfangen: sonst behält das Fenster die Scroll-Stelle des vorigen (z. B. Packs öffnete unten im Album)
  p.scrollTop = 0;
  onClose = closeCb ?? null;
  p.querySelector('.close')?.addEventListener('click', closeModal);
  return p;
}

export function closeModal() {
  if (!overlay().hidden) fadeOut();
  overlay().hidden = true;
  panel().innerHTML = '';
  panel().scrollTop = 0;
  const cb = onClose;
  onClose = null;
  cb?.();
}

/**
 * Runde 12: Schließen blendet weich aus. Das echte Fenster ist sofort zu (Logik unverändert);
 * eine Kopie ohne Klicks und ohne Ids verblasst darüber. Geht gleich ein neues Fenster auf, entfällt sie.
 */
function fadeOut() {
  const o = overlay();
  if (calm() || !o.parentElement) return;
  const ghost = o.cloneNode(true) as HTMLElement;
  ghost.removeAttribute('id');
  ghost.classList.remove('fadein');
  ghost.classList.add('mghost');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.querySelectorAll('[id]').forEach(e => { if (e.id !== 'panel') e.removeAttribute('id'); });
  const gp = ghost.querySelector('#panel') as HTMLElement | null;
  const st = panel().scrollTop;
  queueMicrotask(() => {
    if (!o.hidden) return; // sofort ein neues Fenster: kein Ausblenden, kein Ton
    o.parentElement?.appendChild(ghost);
    if (gp) gp.scrollTop = st;
    sfx('close');
    window.setTimeout(() => ghost.remove(), 200);
  });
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

/** Effekt-Text vorher -> nachher als HTML: gleiche Teile einmal, Änderungen „alt → neu“ (neu hervorgehoben). */
export function effectStep(a: string, b: string): string {
  const d = diffEffect(a, b);
  if (!d) return `${esc(a)} <i class="to">→</i> <b class="nx">${esc(b)}</b>`;
  return d.map(p => 'same' in p ? esc(p.same) : (/^\s/.test(p.from || p.to) ? ' ' : '') + (!p.to.trim() ? '' : !p.from.trim() ? `<b class="nx">${esc(p.to.trim())}</b>` : `<s>${esc(p.from.trim())}</s><i class="to">→</i><b class="nx">${esc(p.to.trim())}</b>`) + (/\s$/.test(p.to || p.from) ? ' ' : '')).join('').replace(/\s{2,}/g, ' ').trim();
}

/**
 * Runde 25 (aufgeräumte Einstellungen): fasst alles nach einer <h3> in einen eigenen Kasten (`.sbox`) und
 * legt „Beschriftung (<p>) + Bedienung (.row/.slider)“ als Zeile nebeneinander (`.srow`). Ids und Knöpfe bleiben gleich.
 */
export function tidySections(p: HTMLElement) {
  const kids = [...p.children] as HTMLElement[];
  let box: HTMLElement | null = null;
  for (const el of kids) {
    if (el.tagName === 'H3') {
      box = document.createElement('section');
      box.className = 'sbox';
      el.before(box);
      box.appendChild(el);
      continue;
    }
    if (box) box.appendChild(el);
  }
  for (const b of p.querySelectorAll<HTMLElement>('.sbox')) {
    const els = [...b.children] as HTMLElement[];
    for (let i = 0; i < els.length; i++) {
      const lab = els[i], ctl = els[i + 1];
      if (lab.tagName !== 'P' || !ctl || !(ctl.classList.contains('row') || ctl.classList.contains('slider'))) continue;
      const row = document.createElement('div');
      row.className = 'srow';
      lab.before(row);
      const right = document.createElement('div');
      right.className = 'sc';
      row.append(lab, right);
      right.appendChild(ctl);
      // Hinweis direkt darunter (id …hint) gehört zur Bedienung
      const nx = els[i + 2];
      if (nx && nx.tagName === 'P' && /hint$/.test(nx.id)) { right.appendChild(nx); i++; }
      i++;
    }
  }
}
