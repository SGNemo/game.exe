// Runde 8: Tagesaufgaben (HUD-Knopf "Aufgaben", Fenster, Auszahlen) und die HUD-Zeile der Lauf-Herausforderung.
// Logik: src/data/daily.ts und src/data/challenges.ts.
import { oreTxt } from '../coins';
import './daily.css';
import {
  CHAL_GEMS, CHAL_SHARDS, CHAL_TIERS, CHAL_TITLES, CHALLENGE_BY_ID, CHALLENGES, chalStars, checkChallenge, giveUpChallenge,
  nextChalTier, pickChallenge, runFresh,
} from '../data/challenges';
import { TITLE_BY_ID } from '../data/cosmetics';
import {
  CHEST_GEMS, CHEST_ORE_SECS, checkDaily, DAILY_GEMS, DAILY_ORE_SECS, DAILY_TITLES, refreshDaily, SWAP_GEMS, swapTask, taskProg, taskText,
  type DailyRewardKind,
} from '../data/daily';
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
  btn.title = 'Tagesaufgaben: drei kleine Ziele pro Tag';
  btn.hidden = true;
  btn.innerHTML = '<span class="ico dailyico"></span>Aufgaben<em id="dailycount" hidden>0</em>';
  const ico = btn.querySelector('.ico')!;
  if (hasAnim('ui_icons', 'daily')) ico.appendChild(spriteCanvas('ui_icons', 'daily', 2));
  else ico.textContent = '✔';
  const ref = document.getElementById('btn-rubbel') ?? document.getElementById('btn-packs');
  if (ref?.parentElement) ref.parentElement.insertBefore(btn, ref.nextSibling);
  btn.addEventListener('click', () => openDaily());

  chalBox = document.createElement('div');
  chalBox.id = 'chalinfo';
  chalBox.hidden = true;
  chalBox.title = 'Lauf-Herausforderung (Klick: Kern-Menü)';
  const goal = document.getElementById('goal');
  if (goal?.parentElement) goal.parentElement.insertBefore(chalBox, goal.nextSibling);
}

// ---------------- Belohnungen ----------------
const REWARD_NAME: Record<DailyRewardKind, string> = { ore: 'Erz', pack: 'Booster-Pack', ticket: 'Rubbellos', gems: 'Gems' };
function rewardText(r: DailyRewardKind, chest = false): string {
  const s = game.s;
  if (r === 'ore') return `${oreTxt(oreFor(chest ? CHEST_ORE_SECS : DAILY_ORE_SECS, s.oreRate))}`;
  if (r === 'gems') return `${chest ? CHEST_GEMS : DAILY_GEMS} Gems`;
  return '1 ' + REWARD_NAME[r];
}
const oreFor = (sec: number, rate: number) => Math.max(50, rate * sec);

function pay(r: DailyRewardKind, chest: boolean): string {
  const s = game.s, txt = rewardText(r, chest);
  const [x, y] = game.toWorld(game.viewW / 2, game.viewH / 2);
  if (r === 'ore') game.addOre(oreFor(chest ? CHEST_ORE_SECS : DAILY_ORE_SECS, s.oreRate), x, y, true);
  else if (r === 'pack') { s.packs += 1; game.emitPack(); }
  else if (r === 'ticket') game.luck.addTicket(1);
  else if (r === 'gems') { const n = chest ? CHEST_GEMS : DAILY_GEMS; s.gems = (s.gems || 0) + n; s.gemsTotal = (s.gemsTotal || 0) + n; }
  return txt;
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
  if (refreshDaily(s) && s.daily.doneTotal > 0) {
    g.banner = { text: 'Neue Tagesaufgaben!', sub: 'Drei kleine Ziele für heute. Ganz ohne Druck.', life: 2.6, color: '#ffe066' };
  }
  for (const ev of checkDaily(s)) {
    const got = ev.reward.map(r => pay(r, ev.kind === 'chest'));
    if (ev.kind === 'chest') {
      const titles: string[] = [];
      for (const t of DAILY_TITLES) {
        const key = 'title:' + t.id;
        if (s.daily.fullDays >= t.need && !s.look.owned.includes(key)) { s.look.owned.push(key); titles.push(TITLE_BY_ID[t.id]?.name ?? t.id); }
      }
      g.banner = { text: 'Tages-Truhe!', sub: 'Alle drei Aufgaben geschafft · ' + [...got, ...titles.map(t => 'neuer Titel: ' + t)].join(' · '), life: 3.6, color: '#ffe066' };
      const [x, y] = g.toWorld(g.viewW / 2, g.viewH / 3);
      g.confetti(x, y, 70);
      sfx('epic');
    } else {
      g.banner = { text: 'Tagesaufgabe geschafft!', sub: `${ev.text} · ${got.join(' · ')}`, life: 2.8, color: '#ffe066' };
      sfx('relic', 1.3);
    }
    if (btn) { btn.classList.remove('done'); void btn.offsetWidth; btn.classList.add('done'); }
  }
  const open = s.daily.tasks.filter(t => !t.done).length;
  const em = document.getElementById('dailycount');
  if (em) {
    const t = String(open);
    if (em.textContent !== t) em.textContent = t;
    em.hidden = open <= 0;
  }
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
function openDaily() {
  const s = game.s;
  refreshDaily(s);
  const p = openModal(`
    <h2 style="color:#ffe066">Tagesaufgaben</h2>
    <p class="dailynote">Drei kleine Ziele für heute. Sie passieren meist von selbst beim Spielen. Verpasst? Egal: Morgen gibt es neue, nichts geht verloren.</p>
    <div id="dailybox"></div>
    <div class="dchest"><span id="dchestimg"></span><p class="dailynote" id="dailychest"></p></div>
    ${chalSummaryHtml()}`);
  modalOpen = true;
  renderDailyRows();
  p.querySelector('#gochal')?.addEventListener('click', () => document.getElementById('btn-kern')?.click());
}

function renderDailyRows() {
  const s = game.s, box = document.getElementById('dailybox');
  if (!box) return;
  const html = s.daily.tasks.map((t, i) => {
    const pr = taskProg(s, t), pc = Math.round((pr / t.goal) * 100);
    const swap = t.done ? '' : !s.daily.swapped ? `<button class="swap" data-swap="${i}" title="Einmal am Tag darfst du eine Aufgabe tauschen">Tauschen</button>`
      : (s.gemsTotal || 0) > 0 ? `<button class="swap" data-swap="${i}" data-pay="1" ${(s.gems || 0) < SWAP_GEMS ? 'disabled' : ''} title="Noch einmal tauschen kostet ${SWAP_GEMS} Gems">Tauschen · ${SWAP_GEMS} Gems</button>` : '';
    return `<div class="dtask${t.done ? ' done' : ''}"><span class="dchk">${t.done ? '✔' : ''}</span>
      <b>${esc(taskText(t))}</b><small>${t.done ? 'geschafft' : t.kind === 'play' ? `${Math.floor(pr / 60)} / ${Math.round(t.goal / 60)} Min` : `${fmt(pr)} / ${fmt(t.goal)}`} · Belohnung: ${esc(rewardText(t.reward))}</small>
      <span class="bar"><i style="width:${pc}%"></i></span>${swap}</div>`;
  }).join('');
  if (box.dataset.h !== html) {
    box.dataset.h = html;
    box.innerHTML = html;
    if (hasAnim('ui_icons', 'daily_done')) box.querySelectorAll<HTMLElement>('.dchk').forEach((el, i) => {
      el.textContent = '';
      el.classList.add('spr');
      el.appendChild(spriteCanvas('ui_icons', s.daily.tasks[i]?.done ? 'daily_done' : 'daily', 2));
    });
    box.querySelectorAll<HTMLButtonElement>('[data-swap]').forEach(b => b.addEventListener('click', () => {
      if (swapTask(s, Number(b.dataset.swap), b.dataset.pay === '1')) { sfx('click'); renderDailyRows(); }
    }));
  }
  const ch = document.getElementById('dailychest');
  if (ch) {
    const t = s.daily.chest ? `Tages-Truhe heute schon geöffnet. Tage mit allen drei Aufgaben: ${s.daily.fullDays}.`
      : `Alle drei geschafft = Tages-Truhe (Booster-Pack und mehr). Tage mit allen drei Aufgaben: ${s.daily.fullDays}.`;
    if (ch.textContent !== t) ch.textContent = t;
    const img = document.getElementById('dchestimg'), a = s.daily.chest ? 'open' : 'closed';
    if (img && img.dataset.a !== a && hasAnim('daily_chest', a)) { img.dataset.a = a; img.replaceChildren(spriteCanvas('daily_chest', a, 2)); }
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
    : fresh ? 'Der Lauf hat gerade erst begonnen: du kannst jetzt noch eine Regel wählen.'
      : 'Wähle eine Regel für den nächsten Lauf (gilt ab dem nächsten Kernbruch).';
  return `<h3>Lauf-Herausforderung <span style="color:var(--dim)">· ${total} von ${max} ★</span></h3>
    <p style="color:var(--dim)">Freiwillig! Eine Regel macht den Lauf schwerer. Jede Stufe gibt einmalig Kernsplitter und Gems. Titel: ${esc(titles)}. ${intro}</p>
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
