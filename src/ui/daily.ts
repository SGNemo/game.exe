// Dorfbrett (HUD-Knopf und Fenster: Bitten der Bewohner, Geschenke, Dorfkiste) und die HUD-Zeile der
// Lauf-Herausforderung. Logik: src/data/errands.ts, src/data/daily.ts, src/world/errands.ts, src/data/challenges.ts.
import { oreTxt } from '../coins';
import './daily.css';
import {
  CHAL_GEMS, CHAL_SHARDS, CHAL_TIERS, CHAL_TITLES, CHALLENGE_BY_ID, CHALLENGES, chalStars, checkChallenge, giveUpChallenge,
  nextChalTier, pickChallenge, runFresh,
} from '../data/challenges';
import { TITLE_BY_ID } from '../data/cosmetics';
import { canSwap, CRATE_GEMS, CRATE_NEED, crateGifts, paySwap, SWAP_GEMS, type CrateGift } from '../data/daily';
import { errandProg, heartRow, heartsOf, swapErrand, VILLAGE_V, type Errand } from '../data/errands';
import { isUnlocked } from '../data/unlocks';
import { hasAnim, spriteCanvas } from '../assets';
import { fmt } from '../format';
import { sfx } from '../sfx';
import type { Game } from '../world/game';
import { esc, isModalOpen, openModal } from './modal';

let game: Game;
let btn: HTMLButtonElement | null = null;
let chalBox: HTMLElement | null = null;
let modalOpen = false;
let checkT = 0;

export function initDaily(g: Game) {
  game = g;
  btn = document.createElement('button');
  btn.id = 'btn-daily';
  btn.className = 'big';
  btn.title = 'Dorfbrett: Bitten der Bewohner und die Dorfkiste';
  btn.hidden = true;
  btn.innerHTML = '<span class="ico dailyico"></span>Dorfbrett<em id="dailycount" hidden>0</em>';
  const ico = btn.querySelector('.ico')!;
  if (hasAnim('ui_icons', 'daily')) ico.appendChild(spriteCanvas('ui_icons', 'daily', 2));
  else ico.textContent = '✔';
  const ref = document.getElementById('btn-rubbel') ?? document.getElementById('btn-packs');
  if (ref?.parentElement) ref.parentElement.insertBefore(btn, ref.nextSibling);
  btn.addEventListener('click', () => openDaily());

  g.onBoard = openDaily;

  chalBox = document.createElement('div');
  chalBox.id = 'chalinfo';
  chalBox.hidden = true;
  chalBox.title = 'Lauf-Herausforderung (Klick: Kern-Menü)';
  const goal = document.getElementById('goal');
  if (goal?.parentElement) goal.parentElement.insertBefore(chalBox, goal.nextSibling);
}

// ---------------- Schleife (10x pro Sekunde mit dem HUD) ----------------
export function updateDaily(g: Game, dt = 0.1) {
  const s = g.s;
  const on = isUnlocked(s, 'daily');
  if (btn && btn.hidden === on) {
    btn.hidden = !on;
    if (on) { btn.classList.remove('newly'); void btn.offsetWidth; btn.classList.add('newly'); }
  }
  updateChalHud(g);
  checkT += dt;
  if (checkT < 1) return;
  checkT = 0;
  // Lauf-Herausforderung: neue Stufe?
  for (const r of checkChallenge(s)) {
    const c = CHALLENGE_BY_ID[s.chal.cur];
    const parts = r.first ? [`+${r.shards} Kernsplitter`, `+${r.gems} Gems`] : ['schon einmal geschafft'];
    for (const t of r.titles) parts.push(`neuer Titel: ${TITLE_BY_ID[t]?.name ?? t}`);
    g.banner = { text: `${c?.name ?? 'Herausforderung'}: Stufe ${r.tier}!`, sub: `${r.depth} m mit Regel · ${parts.join(' · ')}`, life: 3.6, color: '#ff8a4a' };
    const [x, y] = g.toWorld(g.viewW / 2, g.viewH / 3);
    g.confetti(x, y, r.first ? 60 : 20);
    sfx(r.first ? 'legendary' : 'relic');
    g.refreshStats();
  }
  if (!on) return;
  // Zahl am Knopf: Geschenke und Kisten, die auf einen Klick warten (offene Bitten laufen ja von selbst)
  const n = s.daily.crates + s.errands.list.filter(e => e.ready !== undefined).length;
  const em = document.getElementById('dailycount');
  if (em) {
    const t = String(n);
    if (em.textContent !== t) em.textContent = t;
    em.hidden = n <= 0;
  }
  btn?.classList.toggle('crateready', s.daily.crates > 0);
  if (modalOpen && isModalOpen() && document.getElementById('dailybox')) renderDailyRows();
  else modalOpen = false;
}

function updateChalHud(g: Game) {
  if (!chalBox) return;
  const s = g.s, c = CHALLENGE_BY_ID[s.chal?.cur || ''];
  if (!c) { if (!chalBox.hidden) chalBox.hidden = true; return; }
  const nx = nextChalTier(s);
  const d = s.run.maxDepth;
  let html: string;
  if (!nx) html = `<b>★ ${esc(c.name)}</b><span>alle 5 Stufen geschafft!</span>`;
  else {
    const from = nx.tier > 1 ? CHAL_TIERS[nx.tier - 2] : 0;
    const prog = Math.max(0, Math.min(1, (d - from) / (nx.depth - from)));
    html = `<b>★ ${esc(c.name)}</b><span>Stufe ${nx.tier}: ${nx.depth} m (${d} m)</span><span class="bar"><i style="width:${Math.round(prog * 100)}%"></i></span>`;
  }
  if (chalBox.innerHTML !== html) chalBox.innerHTML = html;
  chalBox.hidden = false;
}

// ---------------- Fenster ----------------
const er = () => game.village.life.errands;

function openDaily() {
  const p = openModal(`
    <h2>Dorfbrett</h2>
    <p class="dailynote">Das wünschen sich die Bewohner. Es passiert beim Spielen fast von selbst.</p>
    <div id="dailybox"></div>
    <div id="dcrate"></div>
    ${chalSummaryHtml()}`);
  modalOpen = true;
  renderDailyRows();
  p.querySelector('#gochal')?.addEventListener('click', () => document.getElementById('btn-kern')?.click());
}

function rowHtml(e: Errand, i: number): string {
  const s = game.s, ready = e.ready !== undefined, pr = Math.min(e.goal, errandProg(s, e));
  const h = e.v === VILLAGE_V ? '' : `<i class="dhearts">${heartRow(heartsOf(s.errands, e.v))}</i>`;
  const free = !s.daily.swapped;
  const knob = ready ? `<button class="take" data-take="${i}">Annehmen</button>`
    : free || (s.gemsTotal || 0) > 0 ? `<button class="swap" data-swap="${i}" ${canSwap(s) ? '' : 'disabled'} title="${free ? 'Einmal am Tag frei' : `Noch einmal tauschen kostet ${SWAP_GEMS} Gems`}">Tauschen${free ? '' : ` · ${SWAP_GEMS} Gems`}</button>` : '';
  const what = ready ? 'Geschenk liegt bereit' : e.goal > 1 ? `${fmt(Math.floor(pr))} / ${fmt(e.goal)}` : 'noch offen';
  return `<div class="dtask${ready ? ' done' : ''}"><span class="dchk"></span>
    <b>${esc(er().nameFor(e))} ${h}</b><small class="dsay">${esc(er().text(e))}</small>
    <small>${what} · ${esc(oreTxt(er().oreFor(e, true)))}</small>
    <span class="bar"><i style="width:${ready ? 100 : Math.round((pr / e.goal) * 100)}%"></i></span>${knob}</div>`;
}

const CRATE_ICON: Record<CrateGift, [string, string]> = { ore: ['ui_icons', 'ore'], pack: ['ui_icons', 'pack'], ticket: ['ui_icons', 'scratch'] };

function renderDailyRows() {
  const s = game.s, box = document.getElementById('dailybox'), cr = document.getElementById('dcrate');
  if (!box || !cr) return;
  const list = s.errands.list;
  const html = (list.map(rowHtml).join('') || '<p class="dailynote">Gerade ist alles erledigt. Die nächste Bitte hängt bald hier.</p>');
  if (box.dataset.h !== html) {
    box.dataset.h = html;
    box.innerHTML = html;
    box.querySelectorAll<HTMLElement>('.dchk').forEach((el, i) => {
      const a = list[i]?.ready !== undefined ? 'gift' : 'daily';
      if (hasAnim('ui_icons', a)) { el.classList.add('spr'); el.appendChild(spriteCanvas('ui_icons', a, 2)); }
    });
    box.querySelectorAll<HTMLButtonElement>('[data-take]').forEach(b => {
      const e = list[Number(b.dataset.take)];
      b.addEventListener('click', () => { er().collect(e, true); renderDailyRows(); });
    });
    box.querySelectorAll<HTMLButtonElement>('[data-swap]').forEach(b => {
      const e = list[Number(b.dataset.swap)];
      b.addEventListener('click', () => {
        if (!canSwap(s) || !swapErrand(s, e)) return;
        paySwap(s);
        sfx('click');
        renderDailyRows();
      });
    });
  }
  const gifts = crateGifts(s), full = s.daily.crates > 0;
  const pips = Array.from({ length: CRATE_NEED }, (_, i) => `<i class="${full || i < s.daily.part ? 'on' : ''}"></i>`).join('');
  const gem = !s.daily.chest && s.unlocked?.erfolge ? ` Heute noch mit ${CRATE_GEMS} Gems!` : '';
  const h2 = `<div class="dchest${full ? ' full' : ''}"><span id="dchestimg"></span><div><b>${full ? `Dorfkiste: such dir eins aus${s.daily.crates > 1 ? ` (noch ${s.daily.crates})` : ''}` : 'Dorfkiste'}</b>
    <span class="dpips">${pips}</span><small>${full ? gem.trim() || 'Danke für deine Hilfe!' : `Noch ${CRATE_NEED - s.daily.part} ${CRATE_NEED - s.daily.part === 1 ? 'Bitte' : 'Bitten'}.${gem}`}</small></div></div>
    ${full ? `<div class="dpick">${gifts.map(c => `<button data-crate="${c}"><span class="dico"></span>${esc(er().crateText(c))}</button>`).join('')}</div>` : ''}`;
  if (cr.dataset.h !== h2) {
    cr.dataset.h = h2;
    cr.innerHTML = h2;
    const a = full ? 'open' : 'closed';
    if (hasAnim('daily_chest', a)) cr.querySelector('#dchestimg')!.appendChild(spriteCanvas('daily_chest', a, 2));
    cr.querySelectorAll<HTMLButtonElement>('[data-crate]').forEach(b => {
      const c = b.dataset.crate as CrateGift, [sh, an] = CRATE_ICON[c];
      if (hasAnim(sh, an)) b.querySelector('.dico')!.appendChild(spriteCanvas(sh, an, 2));
      b.addEventListener('click', () => { er().crate(c, true); renderDailyRows(); });
    });
  }
}

function chalSummaryHtml(): string {
  const s = game.s;
  if (!isUnlocked(s, 'chal') && s.kern.count <= 0) return '';
  const c = CHALLENGE_BY_ID[s.chal.cur];
  const nx = nextChalTier(s);
  return `<h3>Lauf-Herausforderung</h3><p class="dailynote">${c
    ? `Aktiv: <b>${esc(c.name)}</b> – ${esc(c.rule)}${nx ? ` Nächste Stufe bei ${nx.depth} m.` : ' Alle Stufen geschafft!'}`
    : 'Gerade keine. Wähle eine im Kern-Menü: freiwillige Regel für einen Lauf, Belohnung Kernsplitter, Gems und Titel.'}</p>
    <div class="row"><button id="gochal">Zum Kern-Menü</button></div>`;
}

// ---------------- Abschnitt im Kern-Menü ----------------
const stars = (n: number) => `<i class="on">${'★'.repeat(n)}</i><i class="off">${'★'.repeat(CHAL_TIERS.length - n)}</i>`;

/** Bilder aus dem Grafik-Thread (Runde 8, Sheet challenge_badge 24×24). */
const BADGE: Record<string, string> = { trupp: 'solo', stein: 'hart', mager: 'dunkel', brett: 'chain', zelt: 'flag', hand: 'tempo' };

export function chalSectionHtml(g: Game): string {
  const s = g.s;
  if (!isUnlocked(s, 'chal') && s.kern.count <= 0) return '';
  const fresh = runFresh(s) && !s.chal.cur;
  const total = chalStars(s), max = CHALLENGES.length * CHAL_TIERS.length;
  const titles = CHAL_TITLES.map(t => `${TITLE_BY_ID[t.id]?.name ?? t.id} (${t.need} ★)`).join(', ');
  const rows = CHALLENGES.map(c => {
    const best = s.chal.best[c.id] || 0;
    const nextRw = best < CHAL_TIERS.length ? `Stufe ${best + 1} bei ${CHAL_TIERS[best]} m: +${CHAL_SHARDS[best]} Kernsplitter, +${CHAL_GEMS[best]} Gems` : 'alle Belohnungen geholt';
    let b: string;
    if (s.chal.cur === c.id) b = `<button data-giveup="1" title="Regel aus. Was du schon bekommen hast, bleibt.">Aufgeben</button>`;
    else if (fresh) b = `<button class="primary" data-chal="${c.id}">Jetzt starten</button>`;
    else if (s.chal.next === c.id) b = `<button class="on" data-chal="">Gewählt ✓</button>`;
    else b = `<button data-chal="${c.id}">Nächster Lauf</button>`;
    return `<div class="chal${s.chal.cur === c.id ? ' active' : ''}"><span class="cbadge" data-badge="${best >= CHAL_TIERS.length ? 'done' : BADGE[c.id] ?? 'flag'}"></span><b>${esc(c.name)} <span class="stars">${stars(best)}</span></b>
      <small>${esc(c.rule)}</small><small class="rw">${esc(nextRw)}</small>${b}</div>`;
  }).join('');
  const cur = CHALLENGE_BY_ID[s.chal.cur];
  const intro = cur ? `Aktiv in diesem Lauf: <b>${esc(cur.name)}</b>.`
    : fresh ? 'Lauf gerade begonnen: jetzt noch wählbar.'
      : 'Gilt ab dem nächsten Kernbruch.';
  return `<h3>Lauf-Herausforderung <span style="color:var(--dim)">· ${total} von ${max} ★</span></h3>
    <p style="color:var(--dim)">Freiwillig: eine Regel macht den Lauf schwerer. Jede Stufe gibt einmal Kernsplitter und Gems. ${intro}<br>Titel: ${esc(titles)}</p>
    <div class="chals">${rows}</div>`;
}

export function bindChalSection(p: HTMLElement, g: Game, reopen: () => void) {
  p.querySelectorAll<HTMLElement>('[data-badge]').forEach(el => {
    const a = el.dataset.badge!;
    if (hasAnim('challenge_badge', a)) el.appendChild(spriteCanvas('challenge_badge', a, 2));
    else el.remove();
  });
  p.querySelectorAll<HTMLButtonElement>('[data-chal]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.chal || '';
    const r = pickChallenge(g.s, id);
    if (r === 'now' && id) {
      g.refreshStats();
      g.banner = { text: 'Herausforderung: ' + CHALLENGE_BY_ID[id].name, sub: CHALLENGE_BY_ID[id].rule, life: 3.2, color: '#ff8a4a' };
      sfx('relic');
    } else sfx('click');
    reopen();
  }));
  p.querySelector('[data-giveup]')?.addEventListener('click', () => {
    giveUpChallenge(g.s);
    g.refreshStats();
    sfx('click', 0.7);
    reopen();
  });
}
