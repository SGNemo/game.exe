// Runde 49: Fenster des Forscherhauses. Reiter „Reisen“ (Trupps losschicken, Kisten öffnen), „Ausstellung“
// (Kuriositäten ins Regal stellen, ui/curios.ts) und „Karte“ (die alte Expeditions-Karte, ui/expmap.ts).
import './forscher.css';
import { drawSprite, hasSheet, spriteCanvas } from '../assets';
import { workerSheet, WORKERS } from '../data/cards';
import { ETAPPEN, etappe, isGold, KISTEN_MAX, RAST_SEC, REISEZIELE, vorschau, zielOpen, ZIEL_BY_ID, type Kiste, type ReiseLoot, type ReiseZiel } from '../data/reisen';
import { EXPEDITION_DEPTH, isUnlocked } from '../data/unlocks';
import { RANKS } from '../data/expquest';
import { SLIM } from '../data/schlank';
import { curioCount } from '../data/curios';
import { renderHelden } from './helden';
import type { GameState } from '../state';
import { sfx } from '../sfx';
import type { Game } from '../world/game';
import { lootTeile } from '../world/reisen';
import { renderCabinet } from './curios';
import { rankHead, renderMap } from './expmap';
import { esc, openModal } from './modal';

type Tab = 'reisen' | 'regal' | 'karte' | 'helden';
let tab: Tab = 'reisen';
/** Trupp, für den man gerade ein Ziel wählt */
let wahl = 0;
/** gerade geöffnete Kisten (bleiben offen stehen, bis man das Fenster schließt) */
let offen: { k: Kiste; teile: string[] }[] = [];

const dauer = (sec: number) => {
  const m = Math.max(0, Math.ceil(sec / 60));
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
};
const KEINE_KISTE = 'Noch keine Kiste da. Kommt ein Trupp zurück, steht sie hier.';

/** Zahl der wartenden Kisten am Knopf ⌖ */
export function updateForscherHud(s: GameState) {
  const b = document.getElementById('expmap'), em = b?.querySelector('em');
  if (!b || !em) return;
  const n = s.reise.kisten.length;
  if (em.hidden !== !n) { em.hidden = !n; b.classList.toggle('waits', n > 0); }
  if (n && em.textContent !== String(n)) em.textContent = String(n);
}

export function openForscher(game: Game, which?: Tab) {
  const s = game.s, reisen = !SLIM && isUnlocked(s, 'expedition');
  tab = which ?? (reisen && (s.reise.kisten.length || tab === 'karte') ? 'reisen' : reisen ? tab : 'regal');
  if (SLIM) tab = which === 'helden' || !curioCount(s) ? 'helden' : 'regal'; else if (!reisen) tab = 'regal';
  offen = [];
  const tabs: [Tab, string][] = SLIM ? [['regal', 'Kuriositäten'], ['helden', 'Helden']] : [['reisen', 'Reisen'], ['regal', 'Ausstellung'], ['karte', 'Karte']];
  const p = openModal(`
    <h2>Forscherhaus</h2>
    <nav class="achtabs fstabs">${tabs.filter(t => SLIM || reisen || t[0] === 'regal').map(([id, n]) => `<button data-t="${id}">${n}</button>`).join('')}</nav>
    ${reisen || SLIM ? '' : `<p>Reisen und Karte kommen ab ${EXPEDITION_DEPTH} m dazu.</p>`}
    <div class="fsbody"></div>`, true, () => { offen = []; });
  const body = p.querySelector<HTMLElement>('.fsbody')!;
  const show = () => {
    p.querySelectorAll<HTMLElement>('.fstabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
    body.replaceChildren();
    const seite = document.createElement('div');
    body.appendChild(seite);
    if (tab === 'helden') renderHelden(game, seite);
    else if (tab === 'reisen') renderReisen(game, seite);
    else if (tab === 'karte') { renderMap(game, seite); seite.insertAdjacentHTML('afterbegin', rankHead(game)); }
    else renderCabinet(seite, s, () => game.refreshStats());
  };
  p.querySelectorAll<HTMLElement>('.fstabs button').forEach(b => b.addEventListener('click', () => { tab = b.dataset.t as Tab; p.scrollTop = 0; show(); }));
  show();
}

const chips = (l: ReiseLoot, ore: number) => lootTeile(l, ore).map(t => `<i>${esc(t)}</i>`).join('');

/** Bild eines Ziels in ganzen Pixeln */
function zielBild(id: string, scale: number): HTMLCanvasElement {
  const c = spriteCanvas('reiseziel', id, scale);
  c.classList.add('fsziel');
  return c;
}

function renderReisen(game: Game, body: HTMLElement) {
  const s = game.s, R = game.expedition.reisen, r = s.reise, rank = R.rank();
  R.update(0); // Trupps auffüllen (neuer Rang)
  if (wahl >= r.trupps.length) wahl = 0;
  body.innerHTML = `
    <div class="fskisten"></div>
    <div class="fstrupps"></div>
    <h3>${r.trupps.length > 1 ? `Ziel für Trupp ${wahl + 1}` : 'Wohin als Nächstes?'}</h3>
    <div class="fsziele"></div>
    <p>Ein Trupp zieht von allein wieder los. Mehr als ${KISTEN_MAX} Kisten packt er selbst aus, von Hand geöffnet ist die Hälfte mehr drin.</p>
    ${rankHead(game)}`;
  const neu = () => { if (body.isConnected) renderReisen(game, body); };

  // ---------------- Kisten ----------------
  const kb = body.querySelector('.fskisten')!;
  const kiste = (k: Kiste, auf: boolean) => {
    const g = isGold(k), z = ZIEL_BY_ID[k.ziel], el = document.createElement(auf ? 'div' : 'button');
    el.className = 'fskiste' + (g ? ' gold' : '') + (auf ? ' auf' : '');
    el.appendChild(spriteCanvas('reisekiste', (g ? 'gold_' : '') + (auf ? 'auf' : 'zu'), 3));
    el.insertAdjacentHTML('beforeend', `<b>${esc(g ? 'Goldene Kiste' : z.name)}</b>`);
    return el;
  };
  const oeffnen = (alle: boolean, i = 0) => {
    for (let n = alle ? r.kisten.length : 1; n > 0; n--) {
      const o = R.oeffne(alle ? 0 : i);
      if (o) offen.push({ k: o.k, teile: lootTeile(o.loot, o.ore) });
    }
    offen = offen.slice(-4);
    updateForscherHud(s);
    neu();
  };
  offen.forEach((o, n) => {
    const el = kiste(o.k, true);
    if (n === offen.length - 1) el.classList.add('neu');
    el.insertAdjacentHTML('beforeend', `<span class="fschips">${o.teile.map((t, i) => `<i style="animation-delay:${0.12 + i * 0.1}s">${esc(t)}</i>`).join('')}</span>`);
    kb.appendChild(el);
  });
  r.kisten.slice(0, 5).forEach((k, i) => {
    const el = kiste(k, false);
    el.insertAdjacentHTML('beforeend', `<small>${k.et < ETAPPEN ? `${k.et} von ${ETAPPEN} Etappen` : 'Öffnen'}</small>`);
    el.addEventListener('click', () => oeffnen(false, i));
    kb.appendChild(el);
  });
  if (r.kisten.length > 1) {
    const b = document.createElement('button');
    b.className = 'fsalle'; b.textContent = `Alle ${r.kisten.length} öffnen`;
    b.addEventListener('click', () => oeffnen(true));
    kb.appendChild(b);
  }
  if (!kb.childElementCount) kb.innerHTML = `<p class="fsleer">${KEINE_KISTE}</p>`;

  // ---------------- Trupps ----------------
  const tb = body.querySelector('.fstrupps')!;
  const live: (() => void)[] = [];
  r.trupps.forEach((t, i) => {
    const z = ZIEL_BY_ID[t.ziel || t.next], el = document.createElement('div');
    el.className = 'fstrupp' + (i === wahl && r.trupps.length > 1 ? ' on' : '');
    el.style.setProperty('--c', z.color);
    el.appendChild(zielBild(z.id, 2));
    const inf = document.createElement('div');
    const wer = t.wer.map(w => w[0]);
    inf.innerHTML = `<b>${esc(t.ziel ? z.name : 'Rast im Forscherhaus')}</b>
      <span class="fszeit"></span>
      <canvas class="fsweg" width="560" height="64"></canvas>
      <small>${wer.length ? esc(wer.slice(0, -1).join(', ') + (wer.length > 1 ? ' und ' : '') + wer[wer.length - 1]) + (t.ziel ? ' sind unterwegs.' : ' ruhen sich aus.') : 'Der Trupp packt gerade die Rucksäcke.'}${t.ziel && t.next !== t.ziel ? ` Danach: ${esc(ZIEL_BY_ID[t.next].name)}.` : ''}</small>
      ${t.ziel ? '<button class="fsheim"></button>' : ''}`;
    el.appendChild(inf);
    const heim = inf.querySelector<HTMLButtonElement>('.fsheim');
    heim?.addEventListener('click', e => { e.stopPropagation(); R.zurueck(i); sfx('pop'); neu(); });
    if (r.trupps.length > 1) el.addEventListener('click', () => { if (wahl !== i) { wahl = i; neu(); } });
    const cv = inf.querySelector('canvas')!, zeit = inf.querySelector('.fszeit')!;
    live.push(() => {
      const ziel = ZIEL_BY_ID[t.ziel];
      const txt = ziel ? `zurück in ${dauer((ziel.min * 60 - t.t) / R.tempo())}` : `zieht in ${dauer(RAST_SEC - t.t)} wieder los`;
      if (zeit.textContent !== txt) zeit.textContent = txt;
      if (heim) { const et = etappe(t), h = et ? `Zurückrufen (${et} von ${ETAPPEN} Etappen)` : 'Zurückrufen (noch ohne Fund)'; if (heim.textContent !== h) heim.textContent = h; }
      malWeg(cv, ziel ? t.t / (ziel.min * 60) : 0, t.wer.map(w => w[1]), !!ziel, z.color);
    });
    tb.appendChild(el);
  });

  // ---------------- Ziele ----------------
  const zb = body.querySelector('.fsziele')!, tr = r.trupps[wahl];
  const karte = (z: ReiseZiel) => {
    const frei = zielOpen(z.id, rank), v = vorschau(z.id, s.totals.maxDepth || 0), el = document.createElement('button');
    el.className = 'fskarte' + (frei ? '' : ' zu') + (tr.next === z.id ? ' on' : '');
    el.style.setProperty('--c', z.color);
    el.disabled = !frei;
    const bild = zielBild(z.id, 4);
    el.appendChild(bild);
    el.insertAdjacentHTML('beforeend', frei
      ? `<span class="fskopf"><b>${esc(z.name)}</b><em>${dauer(z.min * 60 / R.tempo())}</em></span><small>${esc(z.text)}</small><span class="fschips">${chips(v, R.ore(v))}</span>`
      : `<span class="fskopf"><b>???</b></span><small>ab Rang ${z.rank}: ${esc(RANKS[z.rank].name)}</small>`);
    el.addEventListener('click', () => { const a = R.schicke(wahl, z.id); if (a) { if (a === 'danach') sfx('card'); neu(); } });
    return el;
  };
  [...REISEZIELE].sort((a, b) => a.rank - b.rank || a.min - b.min).forEach(z => zb.appendChild(karte(z)));

  // lebt: Zeit und Weg; kommt ein Trupp an oder zieht los, alles neu
  const sig = () => r.trupps.map(t => t.ziel + '/' + t.next).join('|') + '#' + r.kisten.map(k => k.nr).join(',') + r.trupps.length;
  const start = sig();
  const tick = () => {
    if (!body.isConnected || !body.contains(tb)) return;
    if (sig() !== start) { neu(); return; }
    for (const f of live) f();
    requestAnimationFrame(tick);
  };
  tick();
}

/** Weg eines Trupps: Forscherhaus links, vier Etappen-Fahnen, drei Krümel laufen (2-fach vergrößerte Pixel). */
function malWeg(cv: HTMLCanvasElement, frac: number, wer: string[], los: boolean, color: string) {
  const ctx = cv.getContext('2d')!, Z = 2, W = cv.width / Z, H = cv.height / Z, t = performance.now() / 1000;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(Z, 0, 0, Z, 0, 0);
  const y = H - 5, x0 = 26, x1 = W - 14, x = x0 + (x1 - x0) * Math.min(1, frac);
  // Weg: gestampfte Erde mit Steinchen, der gegangene Teil heller
  for (let i = 4; i < W - 2; i++) {
    const h = ((i * 2654435761) >>> 0) / 4294967296;
    ctx.fillStyle = i <= x && los ? (h < 0.3 ? '#c89a62' : '#9c7248') : (h < 0.3 ? '#5a4668' : '#443454');
    ctx.fillRect(i, y, 1, 2);
    ctx.fillStyle = '#1a1028'; ctx.fillRect(i, y + 2, 1, 1);
    if (h > 0.9) { ctx.fillStyle = '#3e6a44'; ctx.fillRect(i, y - 1, 1, 1); ctx.fillRect(i + 1, y - 2, 1, 2); }
  }
  // Start: Wegweiser
  ctx.fillStyle = '#1a1028'; ctx.fillRect(7, y - 14, 4, 14); ctx.fillRect(2, y - 16, 15, 8);
  ctx.fillStyle = '#8e5e37'; ctx.fillRect(8, y - 13, 2, 13); ctx.fillStyle = '#b0804e'; ctx.fillRect(3, y - 15, 12, 6); ctx.fillStyle = '#d8ac70'; ctx.fillRect(3, y - 15, 12, 1);
  ctx.fillStyle = '#50301f'; ctx.fillRect(5, y - 12, 6, 1); ctx.fillRect(9, y - 13, 1, 3);
  for (let e = 1; e <= ETAPPEN; e++) {
    const fx = Math.round(x0 + (x1 - x0) * e / ETAPPEN), da = los && frac >= e / ETAPPEN - 1e-9;
    ctx.fillStyle = '#1a1028'; ctx.fillRect(fx - 1, y - 18, 3, 18); ctx.fillRect(fx, y - 19, 10, 9);
    ctx.fillStyle = da ? '#e8c48c' : '#6a5878'; ctx.fillRect(fx, y - 17, 1, 17);
    ctx.fillStyle = da ? color : '#4a3a5c'; ctx.fillRect(fx + 1, y - 18, 8, 3); ctx.fillRect(fx + 1, y - 15, 6, 2); ctx.fillRect(fx + 1, y - 13, 8, 2);
    if (da) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#fff'; ctx.fillRect(fx + 1, y - 18, 7, 1); ctx.globalAlpha = 1; }
  }
  (wer.length ? wer : ['normal']).forEach((kind, n) => {
    const ws = workerSheet(WORKERS[kind] ? kind : 'normal', hasSheet), kx = (los ? x : x0) - n * 17 + (los ? 0 : 2);
    if (kx < -8) return;
    ctx.fillStyle = 'rgba(4,1,10,.4)'; ctx.fillRect(Math.round(kx) - 4, y, 8, 1);
    drawSprite(ctx, ws.sheet, los ? 'walk' : 'idle', t + n * 0.2, kx, y - 8, { tint: ws.tint });
  });
}
