// Runde 9: Endgame im Kern-Menü: Meister-Siegel (lange Ziele) und Kern-Schichten.
import { numHtml } from './coinart';
import { MEISTER_KERN, meister, meisterOn, SEAL_KERN, SEALS, sealCount, sealKernMult, STRATA, stratumAt } from '../data/endgame';
import { fmt } from '../format';
import { drawSprite, hasAnim } from '../assets';
import type { Game } from '../world/game';
import { esc } from './modal';

const pctOf = (cur: number, goal: number) => Math.max(0, Math.min(100, Math.round((cur / goal) * 100)));

/** Abschnitt „Meister-Siegel“ fürs Kern-Menü (leer vor dem 1. Kernbruch). */
export function meisterSectionHtml(game: Game): string {
  const s = game.s;
  if ((s.kern?.count || 0) < 1) return '';
  if (!meisterOn(s)) {
    return `<h3>Meister-Siegel <span style="color:var(--dim)">· ab dem ${MEISTER_KERN}. Kernbruch</span></h3>
      <p style="color:var(--dim)">Lange Ziele für viele Läufe: Kern-Schichten tief unten, viele Kernbrüche, das Tiefbrett, die vierte Walze. Jedes Siegel bringt Kernsplitter.</p>`;
  }
  const m = meister(s), n = sealCount(s);
  const here = stratumAt(Math.max(s.kern.best, s.run.maxDepth));
  const next = STRATA[m.strata];
  const rows = SEALS.map(d => {
    const got = !!m.seals[d.id];
    const [cur, goal] = d.prog(s);
    const p = got ? 100 : pctOf(cur, goal);
    return `<div class="ms-seal${got ? ' got' : ''}" title="${esc(d.text)}">
      <span class="ms-ico" data-icon="${d.icon}"></span>
      <span class="ms-txt"><b>${esc(d.name)}</b><small>${esc(d.text)}</small>
        <span class="ms-bar"><i style="width:${p}%"></i></span></span>
      <span class="ms-rew">${got ? '✓' : `+${numHtml(d.shards)} ✧`}</span></div>`;
  }).join('');
  return `<h3>Meister-Siegel <span style="color:#ffd25a">· ${n} von ${SEALS.length}</span>
      <span style="color:var(--dim)">· jedes Siegel +${Math.round(SEAL_KERN * 100)} % Kernsplitter (jetzt +${Math.round((sealKernMult(s) - 1) * 100)} %)</span></h3>
    <p style="color:var(--dim)">Kern-Schicht: <b style="color:${here?.color ?? 'var(--ink)'}">${esc(here?.name ?? 'noch keine (ab 200 m)')}</b>${next ? ` · nächste: ${esc(next.name)} bei ${next.depth} m` : ''}
      · Tiefbrett: ${fmt(m.deep.balls)} Kugeln, ${fmt(m.deep.chimes)} Glockenschläge · Vierlinge: ${fmt(m.vier)}</p>
    <div class="ms-grid">${rows}</div>`;
}

/** Icons aus endgame_icons (sonst ein Zeichen). */
export function bindMeisterSection(root: HTMLElement) {
  for (const el of root.querySelectorAll<HTMLElement>('.ms-ico')) {
    const icon = el.dataset.icon!;
    const got = !!el.closest('.got');
    const anim = got && hasAnim('endgame_icons', icon + '_glow') ? icon + '_glow' : icon;
    if (hasAnim('endgame_icons', anim)) {
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const cx = c.getContext('2d')!;
      cx.imageSmoothingEnabled = false;
      drawSprite(cx, 'endgame_icons', anim, 0, 16, 16, { scale: 2 });
      el.appendChild(c);
    } else el.textContent = got ? '★' : '☆';
  }
}
