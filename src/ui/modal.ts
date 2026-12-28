import { diffEffect } from '../format';
import { splitFirst } from '../data/shorttext';
// Einfaches Overlay-Fenster (statt alert/confirm, die im Browser-Rahmen gesperrt sein können).
const overlay = () => document.getElementById('overlay')!;
const panel = () => document.getElementById('panel')!;
let onClose: (() => void) | null = null;

import { sfx } from '../sfx';
import { zeichen } from './zeichen';

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let lastTitle = '';

export function openModal(html: string, closable = true, closeCb?: () => void): HTMLElement {
  const p = panel();
  // Runde 43 (Fehler der Person: nach einem Kauf sprang das Fenster nach oben): zeichnet ein offenes Fenster sich selbst
  // neu (gleiche Überschrift, z. B. Kern-Baum nach einem Kauf), bleibt die Scroll-Stelle.
  const titleOf = (h: string) => /<h2[^>]*>([\s\S]*?)<\/h2>/.exec(h)?.[1].replace(/<[^>]*>/g, '').trim() ?? '';
  const same = !overlay().hidden && !!lastTitle && titleOf(html) === lastTitle;
  const keep = same ? p.scrollTop : 0;
  lastTitle = titleOf(html);
  // Runde 12: nur beim echten Aufgehen weich einblenden (nicht, wenn ein offenes Fenster neu gezeichnet wird)
  if (overlay().hidden) {
    const o = overlay();
    o.classList.remove('fadein'); void o.offsetWidth; o.classList.add('fadein');
    sfx('open');
  }
  // Runde 33 (Fehler der Person „Wundergalerie lässt sich nicht scrollen“): Sonder-Klassen eines vorigen Fensters
  // (z. B. Verlauf `logpanel` mit overflow: hidden) blieben am Fenster hängen, danach scrollte kein Fenster mehr.
  p.className = '';
  p.innerHTML = (closable ? '<button class="close" aria-label="Schließen">' + zeichen('kreuz', 1, 2) + '</button>' : '') + html;
  overlay().hidden = false;
  // Neues Fenster immer oben anfangen: sonst behält das Fenster die Scroll-Stelle des vorigen (z. B. Packs öffnete unten im Album)
  p.scrollTop = keep;
  // der Aufrufer füllt das Fenster oft erst danach (z. B. Kern-Karten): dann noch einmal setzen
  if (keep) queueMicrotask(() => { if (!overlay().hidden && p.scrollTop < keep) p.scrollTop = keep; });
  onClose = closeCb ?? null;
  p.querySelector('.close')?.addEventListener('click', closeModal);
  // Runde 44: lange Erklär-Absätze kürzen (erst nach dem Füllen durch den Aufrufer)
  const title = lastTitle;
  queueMicrotask(() => { if (!overlay().hidden && lastTitle === title) shortenText(p, title); });
  return p;
}

export function closeModal() {
  if (!overlay().hidden) fadeOut();
  overlay().hidden = true;
  panel().innerHTML = '';
  panel().className = '';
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

/** Fenster, in denen „mehr“ schon geöffnet wurde (bleibt bis zum Neuladen offen). */
const opened = new Set<string>();
export function shortenText(p: HTMLElement, title: string) {
  if (p.querySelector('.kb-tabs, .kb-head, .kt-stage')) return;
  const open = opened.has(title);
  for (const el of p.querySelectorAll<HTMLElement>('p')) {
    if (el.id || el.children.length || el.closest('.srow, .sbox, .kb-pane, [data-keep], .mm-cap')) continue;
    const parts = splitFirst(el.textContent ?? '');
    if (!parts) continue;
    el.classList.add('shortp');
    el.textContent = parts[0] + ' ';
    const rest = document.createElement('span');
    rest.className = 'restp';
    rest.textContent = parts[1];
    rest.hidden = !open;
    const more = document.createElement('button');
    more.className = 'morep';
    more.textContent = 'mehr';
    more.hidden = open;
    more.addEventListener('click', e => {
      e.stopPropagation();
      opened.add(title);
      p.querySelectorAll<HTMLElement>('.restp').forEach(r => { r.hidden = false; });
      p.querySelectorAll<HTMLElement>('.morep').forEach(b => { b.hidden = true; });
    });
    el.append(rest, more);
  }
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
  // Runde 30 (Fehler der Person „Einstellungen lassen sich nicht scrollen“): das Mausrad neben dem Fenster
  // (dunkler Rand, bei 1440p links und rechts je 400 px) scrollt jetzt auch das Fenster.
  overlay().addEventListener('wheel', e => {
    const p = panel();
    if (overlay().hidden || p.contains(e.target as Node)) return;
    p.scrollTop += wheelPx(e, p);
  }, { passive: true });
}

/** Mausrad-Weg in Pixeln des Fensters (Zeilen-/Seiten-Modus, UI-Zoom des Fensters herausgerechnet). */
export function wheelPx(e: WheelEvent, p: HTMLElement): number {
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? p.clientHeight : 1;
  const zoom = p.offsetHeight > 0 ? p.getBoundingClientRect().height / p.offsetHeight : 1;
  return (e.deltaY * unit) / (zoom > 0 ? zoom : 1);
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
