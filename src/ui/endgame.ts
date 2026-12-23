// Runde 9: Endgame im Kern-Menü: Meister-Siegel (lange Ziele) und Kern-Schichten.
import { numHtml } from './coinart';
import { spaeterText } from '../data/spaeter';
import { meister, meisterOn, SEAL_KERN, SEALS, sealCount, sealKernMult, STRATA, stratumAt } from '../data/endgame';
import { fmt } from '../format';
import { drawSprite, hasAnim } from '../assets';
import type { Game } from '../world/game';
import { esc } from './modal';
import { denkmal, denkmalOn, GLANZ_GEMS, glanzTotal, MON_GEMS, MON_KERN, MON_SHARDS, MON_STAGES, MON_TIERS, MONUMENTS, monKernMult, monProgress, nextGoal, rankOfStages, stagesDone } from '../data/denkmal';
import { zeichen } from './zeichen';

const pctOf = (cur: number, goal: number) => Math.max(0, Math.min(100, Math.round((cur / goal) * 100)));

/** Abschnitt „Meister-Siegel“ fürs Kern-Menü (leer vor dem 1. Kernbruch). */
export function meisterSectionHtml(game: Game): string {
  const s = game.s;
  if ((s.kern?.count || 0) < 1) return '';
  if (!meisterOn(s)) {
    return `<h3>Meister-Siegel <span style="color:var(--dim)">· ${spaeterText('meister')}</span></h3>
      <p style="color:var(--dim)">Lange Ziele über viele Läufe. Jedes Siegel bringt Kernsplitter.</p>`;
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
      <span class="ms-rew">${got ? zeichen('haken') : `+${numHtml(d.shards)} ${zeichen('splitter')}`}</span></div>`;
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

/** Runde 14: Abschnitt „Denkmäler“ fürs Kern-Menü (ab dem 1. Kernbruch sichtbar, ab dem 4. aktiv). */
export function denkmalSectionHtml(game: Game): string {
  const s = game.s;
  if ((s.kern?.count || 0) < 1) return '';
  if (!denkmalOn(s)) {
    return `<h3 id="kb-denkmal">Denkmäler <span style="color:var(--dim)">· ${spaeterText('denkmal')}</span></h3>
      <p style="color:var(--dim)">Acht Denkmäler im Dorf wachsen mit langen Zielen: Bronze bis Sternen.</p>`;
  }
  const d = denkmal(s), n = stagesDone(s), r = rankOfStages(n), gl = glanzTotal(s);
  const cards = MONUMENTS.map(m => {
    const tier = Math.min(MON_TIERS.length, d.tier[m.id] || 0), glanz = d.glanz[m.id] || 0;
    const v = m.get(s), next = nextGoal(m, tier, glanz);
    const show = m.show ?? ((x: number) => fmt(Math.floor(x)));
    const pips = MON_TIERS.map((t, i) => `<i title="${t.name}" style="${i < tier ? `background:${t.color};border-color:${t.color}` : ''}"></i>`).join('');
    const p = Math.round(monProgress(m, v, tier, glanz) * 100);
    const goal = next ? (m.less ? `unter ${show(next.goal)}` : show(next.goal)) : '';
    const rew = !next ? 'alles geschafft ' + zeichen('haken') : next.glanz ? `Glanz-Stern: +${GLANZ_GEMS} Gems` : `${MON_TIERS[tier].name}: +${numHtml(MON_SHARDS[tier])} ${zeichen('splitter')} +${MON_GEMS[tier]} Gems`;
    return `<div class="dm-card"><span class="dm-ico" data-mon="${m.id}" data-tier="${tier}"></span>
      <span><b style="color:${tier ? MON_TIERS[tier - 1].color : 'var(--ink)'}">${esc(m.name)}${glanz ? ` <span style="color:#fffbe0">${zeichen('stern', Math.min(5, glanz))}${glanz > 5 ? '+' + (glanz - 5) : ''}</span>` : ''}</b>
        <small>${esc(m.what)}</small>
        <span class="dm-pips">${pips}</span>
        <span class="dm-val">${esc(show(v))}${goal ? ` / ${esc(goal)}` : ''}</span>
        ${next ? `<span class="ms-bar"><i style="width:${p}%"></i></span>` : ''}
        <span class="dm-rew">${rew}</span></span></div>`;
  }).join('');
  return `<h3 id="kb-denkmal">Denkmäler <span style="color:#ffd25a">· ${n} von ${MON_STAGES} Stufen</span>
      <span style="color:var(--dim)">· jede Stufe +${Math.round(MON_KERN * 100)} % Kernsplitter (jetzt +${Math.round((monKernMult(s) - 1) * 100)} %)</span></h3>
    <p class="dm-rank">Rang: <b style="color:#ffd25a">${esc(r.name)}</b>${r.next ? ` <span style="color:var(--dim)">· nächster: ${esc(r.next.name)} bei ${r.next.need} Stufen</span>` : ''}${gl ? ` · ${gl} Glanz-Sterne` : ''}</p>
    <p style="color:var(--dim)">Die Denkmäler stehen im Dorf. Nach Sternen gibt es Glanz-Sterne ohne Ende.</p>
    <div class="dm-grid">${cards}</div>`;
}

/** Sprites der Denkmäler (Sheet denkmal) in die Karten setzen. */
export function bindDenkmalSection(root: HTMLElement) {
  for (const el of root.querySelectorAll<HTMLElement>('.dm-ico')) {
    const id = el.dataset.mon!, tier = Number(el.dataset.tier) || 0;
    const anim = tier ? `${id}_${tier - 1}` : `${id}_ghost`;
    if (!hasAnim('denkmal', anim)) { el.textContent = tier ? '★' : '☆'; continue; }
    const c = document.createElement('canvas');
    c.width = 32; c.height = 64;
    const cx = c.getContext('2d')!;
    cx.imageSmoothingEnabled = false;
    drawSprite(cx, 'denkmal', anim, 0, 16, 32, { scale: 2 });
    el.appendChild(c);
  }
}
