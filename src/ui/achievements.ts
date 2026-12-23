// Erfolge und Gem-Laden: HUD-Knopf, Freischalt-Moment (große Karte, Gems fliegen zum Knopf),
// Erfolgs-Liste und Laden für Skins, UI-Themes und Titel. Alles hier erzeugt, index.html bleibt unverändert.
import './forscher.css';
import { bisGeschenk, geschenkeOffen, geschenkWahl, GESCHENK_GEMS, GESCHENK_JE, nimmGeschenk } from '../data/erfolgsgeschenk';
import { logEvent } from './eventlog';
import './achievements.css';
import { isUnlocked } from '../data/unlocks';
import { hasSheet, sheets, spriteCanvas } from '../assets';
import {
  ACH_CATS, ACHIEVEMENTS, achGems, achProgress, checkAchievements, nearest, TIERS, TOTAL_GEMS, type AchCtx, type AchDef,
} from '../data/achievements';
import {
  BACKS, buyLook, CHEST_COST, CHEST_POOL, CHEST_REFUND, chestLeft, EARN_TITLES, equipLook, GLOWS, LOOK_BY_ID, openChest, owns, SKINS, THEME_BY_ID, THEMES, TITLE_BY_ID, TITLES, TRAILS,
  type ChestResult,
} from '../data/cosmetics';
import { fmt } from '../format';
import { sfx } from '../sfx';
import type { Game } from '../world/game';
import { kindIcon, type IconKind } from './icons';
import { esc, isModalOpen, openModal } from './modal';
import { renderVitrine } from './collect';
import { zeichen } from './zeichen';

const CAT_BY_ID = Object.fromEntries(ACH_CATS.map(c => [c.id, c]));
const THEME_VARS = ['--bg', '--panel', '--panel2', '--line', '--line2', '--ink', '--neon', '--cyan', '--dim'];

let game: Game;
let btn: HTMLButtonElement;
let gemEl: HTMLElement;
let titleEl: HTMLElement;
let popBox: HTMLElement;
const queue: { list: AchDef[]; summary: boolean }[] = [];
let showing = false;
let tab: 'ach' | 'shop' | 'vitrine' = 'ach';
let first = true;
/** offene Geschenke beim letzten Blick (-1 = noch nicht geschaut: alte Stände melden sich nur am Knopf) */
let gifts = -1;

const ctxOf = (): AchCtx => ({ s: game.s, krumel: game.crewSize() });

/** Gem-Symbol (Platzhalter per CSS, bis ein Sprite kommt) */
const gemIco = (big = false) => `<i class="gemico${big ? ' big' : ''}"></i>`;

export function initAchievements(g: Game) {
  game = g;
  // Knopf in der Knopf-Reihe (nach "Schätze")
  btn = document.createElement('button');
  btn.id = 'btn-ach';
  btn.className = 'big';
  btn.title = 'Erfolge und Gem-Laden';
  btn.innerHTML = `<span class="ico achico"></span><span class="lbl">Erfolge</span><em class="gems">${gemIco()}<b>0</b></em>`;
  btn.querySelector('.achico')!.appendChild(kindIcon('level' as IconKind));
  gemEl = btn.querySelector('em b')!;
  const ref = document.getElementById('btn-treasure');
  if (ref?.parentElement) ref.parentElement.insertBefore(btn, ref.nextSibling);
  else document.getElementById('hud')!.appendChild(btn);
  btn.addEventListener('click', () => openAchMenu());

  // Titel neben dem Spieler-Level
  titleEl = document.createElement('span');
  titleEl.className = 'ptitle';
  document.querySelector('#hud .res.xp')?.appendChild(titleEl);

  popBox = document.createElement('div');
  popBox.id = 'achpops';
  // Erfolge erscheinen oben in der Meldungs-Spur (rechts oben), nicht mehr mitten im Feld
  const lane = document.getElementById('lane');
  if (lane) lane.prepend(popBox); else document.getElementById('stage')!.appendChild(popBox);

  applyLook();
  tick();
  setInterval(() => { if (!document.hidden) tick(); }, 1000);
}

/** Theme-Farben und Titel anwenden */
export function applyLook() {
  const s = game.s, root = document.documentElement.style;
  const th = THEME_BY_ID[s.look.theme] ?? THEME_BY_ID.standard;
  for (const v of THEME_VARS) {
    const val = th.vars[v];
    if (val) root.setProperty(v, val); else root.removeProperty(v);
  }
  const t = TITLE_BY_ID[s.look.title];
  titleEl.textContent = t ? t.name : '';
  titleEl.style.color = t ? t.color : '';
  titleEl.classList.toggle('shine', !!t?.shine);
  titleEl.hidden = !t;
  updateBtn();
}

/** Kurz für das Abzeichen am Knopf (höchstens ~4 Zeichen), die ganze Zahl steht im Tooltip. */
export function gemShort(n: number): string {
  n = Math.max(0, Math.floor(n || 0));
  if (n < 1000) return String(n);
  const units = ['K', 'M', 'B', 'T'];
  let i = -1;
  while (n >= 1000 && i < units.length - 1) { n /= 1000; i++; }
  const s = n < 10 ? (Math.floor(n * 10) / 10).toFixed(1).replace('.', ',').replace(',0', '') : String(Math.floor(n));
  return s + units[i];
}

function updateBtn() {
  const v = gemShort(game.s.gems);
  if (gemEl.textContent !== v) {
    gemEl.textContent = v;
    gemEl.parentElement!.title = `${fmt(game.s.gems)} Gems`;
  }
}

function tick() {
  if (!game) return;
  // Runde 5: Erfolge kommen erst nach dem frühen Einstieg (Freischaltung "erfolge")
  const open = isUnlocked(game.s, 'erfolge');
  if (btn.hidden !== !open) btn.hidden = !open;
  if (!open) { first = true; return; }
  const got = checkAchievements(ctxOf());
  updateBtn();
  const offen = geschenkeOffen(game.s);
  btn.classList.toggle('waits', offen > 0);
  if (offen > gifts && gifts >= 0 && !game.quiet) game.rewards.toast({ text: 'Geschenk verdient!', sub: `${GESCHENK_JE} weitere Erfolge geschafft. Such es dir im Erfolge-Fenster aus.`, color: '#ffd166', icon: 'feat', life: 7 });
  gifts = offen;
  if (!got.length) { first = false; next(); return; }
  // alter Spielstand: was schon erreicht war, gesammelt in einer Karte nachreichen
  if (first && got.length > 1) queue.push({ list: got, summary: true });
  else for (const a of got) queue.push({ list: [a], summary: false });
  first = false;
  if (queue.length > 6 && !showing) { // viele auf einmal: zusammenfassen, damit es nicht ewig dauert
    const all = queue.splice(0).flatMap(q => q.list);
    queue.push({ list: all, summary: true });
  }
  next();
}

function next() {
  if (showing || !queue.length || game.splash) return; // der große Zonen-Schriftzug hat Vorrang
  // während anderer Fenster (Packs öffnen, Meldungen) warten, damit der Moment nicht untergeht
  if (isModalOpen() && !document.querySelector('.achhead')) return; // tick() versucht es jede Sekunde wieder
  const item = queue.shift();
  if (!item) return;
  showing = true;
  pop(item.list, item.summary, () => { showing = false; next(); });
}

/** Der Freischalt-Moment: Karte fällt herein, Strahlen, Glanz, Gems zählen hoch und fliegen zum Knopf. */
function pop(list: AchDef[], summary: boolean, done: () => void) {
  const a = list.reduce((x, y) => (y.tier > x.tier ? y : x), list[0]);
  const tier = TIERS[a.tier];
  const gems = list.reduce((n, x) => n + achGems(x), 0);
  const cat = CAT_BY_ID[a.cat];
  const el = document.createElement('div');
  el.className = `achpop t${a.tier}`;
  el.style.setProperty('--c', tier.color);
  el.innerHTML = `<div class="rays"></div><div class="shine"></div>
    <div class="ic"></div>
    <div class="tx"><small>${summary ? `${list.length} ERFOLGE FREIGESCHALTET` : `ERFOLG · ${tier.name.toUpperCase()}`}</small>
      <b>${esc(summary ? 'Erfolge nachgeholt!' : a.name)}</b>
      <span>${esc(summary ? list.slice(0, 4).map(x => x.name).join(', ') + (list.length > 4 ? ' …' : '') : a.desc)}</span></div>
    <div class="gm">${gemIco(true)}<b>+0</b></div>`;
  const ic = kindIcon(cat.icon as IconKind);
  el.querySelector('.ic')!.appendChild(ic);
  el.addEventListener('click', () => openAchMenu());
  popBox.appendChild(el);
  logEvent(summary ? `${list.length} Erfolge nachgeholt` : `Erfolg: ${a.name}`, summary ? list.slice(0, 4).map(x => x.name).join(', ') + (list.length > 4 ? ' …' : '') : a.desc, tier.color, 'fort');
  // Sound und Konfetti im Spiel
  sfx(a.tier >= 3 || summary ? 'legendary' : a.tier >= 2 ? 'epic' : 'holo');
  try {
    const [cx, cy] = game.toWorld(game.viewW / 2, game.viewH * 0.25);
    game.confetti(cx, cy, 20 + a.tier * 20);
  } catch { /* egal */ }
  // Gems hochzählen
  const gb = el.querySelector('.gm b')!;
  const t0 = performance.now(), countMs = 600 + a.tier * 150;
  const count = (t: number) => {
    const p = Math.min(1, (t - t0 - 350) / countMs);
    gb.textContent = '+' + Math.max(0, Math.round(gems * p));
    if (p < 1) requestAnimationFrame(count);
  };
  requestAnimationFrame(count);
  const stay = 2600 + a.tier * 450 + (summary ? 1200 : 0);
  setTimeout(() => flyGems(el.querySelector('.gm .gemico') as HTMLElement, Math.min(14, 4 + a.tier * 2 + (summary ? 4 : 0))), stay - 700);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => { el.remove(); done(); }, 450);
  }, stay);
}

/** Kleine Gems fliegen von der Karte zum Erfolge-Knopf. */
function flyGems(from: HTMLElement | null, n: number) {
  if (!from) return;
  const a = from.getBoundingClientRect(), b = btn.getBoundingClientRect();
  if (!b.width) return;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.className = 'gemico fly';
    const x0 = a.left + a.width / 2 + (Math.random() - 0.5) * 40, y0 = a.top + a.height / 2 + (Math.random() - 0.5) * 20;
    p.style.left = x0 + 'px';
    p.style.top = y0 + 'px';
    document.body.appendChild(p);
    const delay = i * 45;
    const dx = b.left + b.width * 0.75 - x0, dy = b.top + b.height / 2 - y0;
    const mid = { x: dx * 0.4 + (Math.random() - 0.5) * 120, y: dy * 0.4 - 60 - Math.random() * 60 };
    p.animate([
      { transform: 'translate(0,0) scale(1.4)', opacity: 1 },
      { transform: `translate(${mid.x}px,${mid.y}px) scale(1.1) rotate(180deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px,${dy}px) scale(.6) rotate(360deg)`, opacity: 0.9 },
    ], { duration: 650, delay, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' });
    setTimeout(() => {
      p.remove();
      btn.classList.remove('gemhit');
      void btn.offsetWidth;
      btn.classList.add('gemhit');
      if (i < 6) sfx('coin', 1 + i * 0.08);
    }, 650 + delay);
  }
}

// ---------------- Fenster ----------------
export function openAchMenu(which = tab) {
  const s = game.s, c = ctxOf();
  const vit = isUnlocked(s, 'vitrine');
  tab = which === 'vitrine' && !vit ? 'ach' : which;
  const done = Object.keys(s.ach).filter(id => ACHIEVEMENTS.some(a => a.id === id)).length;
  const p = openModal(`
    <div class="achhead">
      <h2>Erfolge <span class="achcount">${done} / ${ACHIEVEMENTS.length}</span></h2>
      <div class="gembank">${gemIco(true)}<b>${fmt(s.gems)}</b><small>Gems</small></div>
    </div>
    <div class="achbar"><i style="width:${((done / ACHIEVEMENTS.length) * 100).toFixed(1)}%"></i></div>
    <div id="achgift"></div>
    <nav class="achtabs"><button data-t="ach" class="${tab === 'ach' ? 'on' : ''}">Erfolge</button>${vit ? `<button data-t="vitrine" class="${tab === 'vitrine' ? 'on' : ''}">Vitrine</button>` : ''}<button data-t="shop" class="${tab === 'shop' ? 'on' : ''}">Gem-Laden</button></nav>
    <div id="achbody"></div>`);
  p.querySelectorAll<HTMLButtonElement>('.achtabs button').forEach(b => b.addEventListener('click', () => openAchMenu(b.dataset.t as 'ach' | 'shop' | 'vitrine')));
  const body = p.querySelector('#achbody') as HTMLElement;
  renderGift(p.querySelector<HTMLElement>('#achgift')!);
  if (tab === 'ach') renderList(body, c); else if (tab === 'vitrine') renderVitrine(body, s, c); else renderShop(body);
}

const ART: Record<string, string> = { skin: 'Krümel-Skin', theme: 'Farben fürs Spiel', title: 'Titel', trail: 'Kugel-Schweif', back: 'Kartenrücken', glow: 'Krümel-Glanz' };
/** Kleine Vorschau eines Laden-Dings (Geschenk-Karte) */
function lookBild(key: string): HTMLElement {
  const [kind, id] = key.split(':'), box = document.createElement('span');
  box.className = 'pv';
  if (kind === 'skin') {
    const sk = SKINS.find(x => x.id === id)!;
    box.appendChild(hasSheet('krumel_skin_' + id) ? spriteCanvas('krumel_skin_' + id, 'idle', 4) : spriteCanvas('krumel', 'idle', 4, sk.tint ?? sk.tints?.[0]));
  } else if (kind === 'back' && hasSheet('card_back')) {
    const b = BACKS.find(x => x.id === id)!;
    box.appendChild(spriteCanvas('card_back', 'back', 1, b.tints?.[0] ?? (b.tint || undefined)));
  } else if (kind === 'trail' || kind === 'glow') box.innerHTML = stripes((kind === 'trail' ? TRAILS : GLOWS).find(x => x.id === id)!.colors, kind === 'glow');
  else if (kind === 'theme') { const v = { ...THEME_DEFAULTS, ...THEME_BY_ID[id].vars }; box.innerHTML = stripes([v['--panel2'], v['--neon'], v['--cyan']]); }
  else if (kind === 'title') { const x = TITLE_BY_ID[id]; box.innerHTML = `<b style="color:${x.color}">„${esc(x.name)}“</b>`; }
  return box;
}

/** Runde 49: je 20 Erfolge ein Geschenk, eins aus drei (data/erfolgsgeschenk.ts). */
function renderGift(box: HTMLElement) {
  const s = game.s, n = geschenkeOffen(s);
  if (!n) { box.innerHTML = `<p class="achgiftnext">Noch ${bisGeschenk(s)} ${bisGeschenk(s) === 1 ? 'Erfolg' : 'Erfolge'}, dann darfst du dir ein Geschenk aussuchen.</p>`; return; }
  const wahl = geschenkWahl(s);
  box.innerHTML = `<div class="achgift"><h3>Such dir ein Geschenk aus!${n > 1 ? ` <small>(${n} warten)</small>` : ''}</h3><div class="shop"></div></div>`;
  const shop = box.querySelector('.shop')!;
  const karte = (key: string, name: string, art: string, bild: HTMLElement | null) => {
    const el = document.createElement('div');
    el.className = 'item';
    if (bild) el.appendChild(bild);
    el.insertAdjacentHTML('beforeend', `<b>${esc(name)}</b><small>${esc(art)}</small><button>Nehmen</button>`);
    el.querySelector('button')!.addEventListener('click', () => {
      if (!nimmGeschenk(s, key)) return;
      if (key !== 'gems') equipLook(s, key);
      sfx('legendary');
      const r = el.getBoundingClientRect();
      try { const [cx, cy] = game.toWorld(r.left - game.viewX, r.top); game.confetti(cx, cy, 30); } catch { /* egal */ }
      applyLook(); openAchMenu(tab); tick();
    });
    shop.appendChild(el);
  };
  for (const k of wahl) karte(k, LOOK_BY_ID[k].name, ART[k.split(':')[0]] ?? '', lookBild(k));
  if (wahl.length < 3) karte('gems', `${GESCHENK_GEMS} Gems`, 'Fast alles hast du schon.', null);
}

function achRow(a: AchDef, c: AchCtx): string {
  const s = c.s, got = !!s.ach[a.id], tier = TIERS[a.tier];
  const hide = a.secret && !got;
  let v = 0;
  try { v = a.get(c); } catch { v = 0; }
  const p = achProgress(a, c);
  const show = a.show ?? fmt;
  return `<div class="ach${got ? ' got' : ''}${hide ? ' secret' : ''}" style="--c:${tier.color}">
    <span class="tier">${tier.name}</span>
    <b>${esc(hide ? '???' : a.name)}</b>
    <small>${esc(hide ? 'Geheimer Erfolg' : a.desc)}</small>
    ${got ? `<span class="ok">${zeichen('haken')} ${new Date(s.ach[a.id]).toLocaleDateString('de-DE')}</span>`
      : hide ? '' : `<span class="pbar"><i style="width:${(p * 100).toFixed(1)}%"></i><em>${esc(show(Math.min(v, a.goal)))} / ${esc(show(a.goal))}</em></span>`}
    <span class="rw">${gemIco()}${achGems(a)}</span>
  </div>`;
}

function renderList(body: HTMLElement, c: AchCtx) {
  const near = nearest(c, 3);
  let html = '';
  if (near.length) html += `<h3>Fast geschafft</h3><div class="achs">${near.map(x => achRow(x.a, c)).join('')}</div>`;
  html += `<p class="achnote">Erfolge bleiben für immer, auch nach dem Kernbruch. Insgesamt gibt es ${fmt(TOTAL_GEMS)} Gems zu verdienen.</p>`;
  for (const cat of ACH_CATS) {
    const list = ACHIEVEMENTS.filter(a => a.cat === cat.id);
    const got = list.filter(a => c.s.ach[a.id]).length;
    // erledigte nach hinten, offene nach Fortschritt
    list.sort((x, y) => (c.s.ach[x.id] ? 1 : 0) - (c.s.ach[y.id] ? 1 : 0));
    html += `<h3 class="cat" style="color:${cat.color}" data-cat="${cat.id}"><span class="ci"></span>${esc(cat.name)} <small>${got} / ${list.length}</small></h3>
      <div class="achs">${list.map(a => achRow(a, c)).join('')}</div>`;
  }
  body.innerHTML = html;
  body.querySelectorAll<HTMLElement>('h3.cat').forEach(h => {
    const cat = CAT_BY_ID[h.dataset.cat!];
    h.querySelector('.ci')!.appendChild(kindIcon(cat.icon as IconKind));
  });
}

function shopBtn(key: string, cost: number, active: boolean): string {
  const s = game.s;
  if (active) return `<button class="on" disabled>Aktiv</button>`;
  if (owns(s, key)) return `<button data-equip="${key}">Anlegen</button>`;
  if (!isFinite(cost)) return `<button disabled title="Nur aus der Gem-Truhe">Truhe</button>`;
  return `<button data-buy="${key}" ${s.gems < cost ? 'disabled' : ''}>${gemIco()}${cost}</button>`;
}

let lastChest: ChestResult | null = null;

/** Kleine Farbstreifen als Vorschau (Schweif, Glanz). */
const stripes = (cols: string[], dots = false) => `<span class="sw${dots ? ' dots' : ''}" style="border-color:var(--line2)">${(cols.length ? cols : ['#8a7aa8']).map(c => `<i style="background:${c}"></i>`).join('')}</span>`;
const cls = (active: boolean, chest?: boolean) => `item${active ? ' active' : ''}${chest ? ' chest' : ''}`;

function renderShop(body: HTMLElement) {
  const s = game.s;
  let html = `<p class="achnote">Nur Schmuck, kein Vorteil. Gems gibt es für Erfolge und Aufgaben.</p>`;
  // 0.10.x: Gem-Truhe (Glück!) mit Dingen, die es nur hier gibt
  const left = chestLeft(s);
  const res = lastChest ? LOOK_BY_ID[lastChest.key] : null;
  html += `<div class="gemchest"><span class="cimg"></span><div><b>Gem-Truhe</b><small>Zufällig ein Ding, das es nur hier gibt. Doppelt = ${CHEST_REFUND} Gems zurück. Noch ${left} / ${CHEST_POOL.length}.</small>${res ? `<em class="${lastChest!.dupe ? 'dupe' : 'new'}">${lastChest!.dupe ? `Doppelt: ${esc(res.name)} (+${CHEST_REFUND} Gems)` : `Neu: ${esc(res.name)}!`}</em>` : ''}</div>
    <button id="openchest" ${left === 0 || s.gems < CHEST_COST ? 'disabled' : ''}>${left === 0 ? 'Alles gefunden' : `${gemIco()}${CHEST_COST}`}</button></div>`;
  html += `<h3>Krümel-Skins</h3>
    <label class="skinall"><input type="checkbox" id="skinall" ${s.look.skinAll ? 'checked' : ''}> Skin für alle Krümel-Arten (sonst nur die normalen Krümel)</label>
    <div class="shop">${SKINS.map(x => `<div class="item${s.look.skin === x.id ? ' active' : ''}" data-skin="${x.id}">
      <span class="pv"></span><b>${esc(x.name)}</b><small>${esc(x.desc)}</small>${shopBtn('skin:' + x.id, x.cost, s.look.skin === x.id)}</div>`).join('')}</div>`;
  html += `<h3>UI-Themes</h3><div class="shop">${THEMES.map(x => {
    const v = { ...THEME_DEFAULTS, ...x.vars };
    return `<div class="${cls(s.look.theme === x.id, x.chest)}">
      <span class="sw" style="background:${v['--bg']};border-color:${v['--line2']}"><i style="background:${v['--panel2']}"></i><i style="background:${v['--neon']}"></i><i style="background:${v['--cyan']}"></i></span>
      <b>${esc(x.name)}</b><small>${esc(x.desc)}</small>${shopBtn('theme:' + x.id, x.cost, s.look.theme === x.id)}</div>`;
  }).join('')}</div>`;
  html += `<h3>Kugel-Schweife <small>(für normale Kugeln im Nagelbrett)</small></h3><div class="shop">${TRAILS.map(x =>
    `<div class="${cls(s.look.trail === x.id, x.chest)}">${stripes(x.colors)}<b>${esc(x.name)}</b><small>${esc(x.desc)}</small>${shopBtn('trail:' + x.id, x.cost, s.look.trail === x.id)}</div>`).join('')}</div>`;
  html += `<h3>Kartenrücken <small>(beim Pack-Öffnen)</small></h3><div class="shop">${BACKS.map(x =>
    `<div class="${cls(s.look.back === x.id, x.chest)}" data-back="${x.id}"><span class="pv"></span><b>${esc(x.name)}</b><small>${esc(x.desc)}</small>${shopBtn('back:' + x.id, x.cost, s.look.back === x.id)}</div>`).join('')}</div>`;
  html += `<h3>Krümel-Glanz <small>(kleine Funken um alle Krümel)</small></h3><div class="shop">${GLOWS.map(x =>
    `<div class="${cls(s.look.glow === x.id, x.chest)}">${stripes(x.colors, true)}<b>${esc(x.name)}</b><small>${esc(x.desc)}</small>${shopBtn('glow:' + x.id, x.cost, s.look.glow === x.id)}</div>`).join('')}</div>`;
  html += `<h3>Titel <small>(steht neben deinem Level, nochmal klicken legt ihn ab)</small></h3><div class="shop titles">${TITLES.map(x => {
    const key = 'title:' + x.id, active = s.look.title === x.id;
    const b = active ? `<button data-equip="${key}">Ablegen</button>` : shopBtn(key, x.cost, false);
    return `<div class="${cls(active, x.chest)}"><b class="${x.shine ? 'shine' : ''}" style="color:${x.color}">${esc(x.name)}</b>${b}</div>`;
  }).join('')}${EARN_TITLES.map(x => {
    // Runde 8: verdiente Titel (nicht kaufbar)
    const key = 'title:' + x.id, active = s.look.title === x.id, own = owns(s, key);
    const b = active ? `<button data-equip="${key}">Ablegen</button>` : own ? `<button data-equip="${key}">Anlegen</button>` : `<button disabled title="${esc(x.earn || '')}">verdienen</button>`;
    return `<div class="item earn${active ? ' active' : ''}"><b style="color:${own ? x.color : 'var(--dim)'}">${esc(x.name)}</b><small>${esc(x.earn || '')}</small>${b}</div>`;
  }).join('')}</div>`;
  body.innerHTML = html;
  body.querySelectorAll<HTMLElement>('[data-skin]').forEach(el => {
    const sk = SKINS.find(x => x.id === el.dataset.skin)!;
    // echte Skin-Sprites (Farbe + Hut), sonst wie bisher eingefärbt
    const own = hasSheet('krumel_skin_' + sk.id);
    const cv = own ? spriteCanvas('krumel_skin_' + sk.id, 'idle', 4) : spriteCanvas('krumel', 'idle', 4, sk.tint ?? sk.tints?.[0]);
    if (sk.tints && !own) {
      // bunte Skins: Vorschau wechselt die Farbe
      let i = 0;
      const t = setInterval(() => {
        if (!el.isConnected) return clearInterval(t);
        i = (i + 1) % sk.tints!.length;
        const n = spriteCanvas('krumel', 'idle', 4, sk.tints![i]);
        el.querySelector('.pv')!.replaceChildren(n);
      }, 400);
    }
    el.querySelector('.pv')!.appendChild(cv);
  });
  body.querySelectorAll<HTMLElement>('[data-back]').forEach(el => {
    const b = BACKS.find(x => x.id === el.dataset.back)!;
    if (hasSheet('card_back')) el.querySelector('.pv')!.appendChild(spriteCanvas('card_back', 'back', 1, b.tints?.[0] ?? (b.tint || undefined)));
  });
  const ci = body.querySelector('.gemchest .cimg');
  if (ci && hasSheet('daily_chest')) ci.appendChild(spriteCanvas('daily_chest', Object.keys(sheets.daily_chest?.animations ?? {})[0] ?? 'idle', 3));
  body.querySelector<HTMLButtonElement>('#openchest')?.addEventListener('click', () => {
    const r = openChest(s);
    if (!r) return;
    lastChest = r;
    if (!r.dupe) { equipLook(s, r.key); applyLook(); sfx('legendary'); } else sfx('card');
    const btnR = body.querySelector('#openchest')!.getBoundingClientRect();
    if (!r.dupe) try { const [cx, cy] = game.toWorld(btnR.left - game.viewX, btnR.top); game.confetti(cx, cy, 40); } catch { /* egal */ }
    openAchMenu('shop');
    tick();
  });
  body.querySelector<HTMLInputElement>('#skinall')!.addEventListener('change', e => {
    s.look.skinAll = (e.target as HTMLInputElement).checked;
  });
  body.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach(b => b.addEventListener('click', () => {
    const key = b.dataset.buy!;
    if (!buyLook(s, key)) return;
    equipLook(s, key);
    sfx('legendary');
    const r = b.getBoundingClientRect();
    try { const [cx, cy] = game.toWorld(r.left - game.viewX, r.top); game.confetti(cx, cy, 30); } catch { /* egal */ }
    applyLook();
    openAchMenu('shop');
    tick(); // "Neuer Look" / "Modebewusst"
  }));
  body.querySelectorAll<HTMLButtonElement>('[data-equip]').forEach(b => b.addEventListener('click', () => {
    if (!equipLook(s, b.dataset.equip!)) return;
    sfx('card');
    applyLook();
    openAchMenu('shop');
    tick();
  }));
}

/** Standardfarben (wie in style.css) für die Theme-Vorschau */
const THEME_DEFAULTS: Record<string, string> = {
  '--bg': '#0b0714', '--panel': '#150d24', '--panel2': '#1e1233', '--line': '#3b2363', '--line2': '#5a3796',
  '--ink': '#efe6ff', '--neon': '#b56bff', '--cyan': '#5ae0ff', '--dim': '#bcaadf',
};
