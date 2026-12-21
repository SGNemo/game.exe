// Runde 34: Fenster „Wähle einen Bonus“ (Boni-Wahl bei neuen Ebenen, Regeln in data/boons.ts).
// Karten im Pixel-Stil mit eigenen kleinen Bildern (im Code gemalt, dunkler Rand automatisch), keine grellen Effekte.
import { BOON_BY_ID, BOON_QUEUE, BOON_SETS, RARITY_NAME, THEME_BY_ID, boonLevelTxt, setCount, setDone, setsOf, type BoonDef } from '../data/boons';
import type { Game } from '../world/game';
import { ZONES } from '../data/zones';
import { closeModal, esc, isModalOpen, openModal } from './modal';
import { sfx } from '../sfx';
import './boons.css';

const PAL: Record<string, string> = {
  w: '#fff3c8', y: '#ffd36a', o: '#e0903a', b: '#9a6a44', g: '#8fd16a', c: '#7ad7ff', p: '#c58aff',
  r: '#ff8a7a', s: '#c8c0d8', d: '#6a5a7a', n: '#4a8a4a',
};
const OUT = '#1a1024';

/** 12×12-Bilder je Bonus ('.' = leer). */
const ICONS: Record<string, string[]> = {
  hacke: ['....ssss....', '..ssddddss..', '.sd..bb..ds.', 's....bb....s', '.....bb.....', '.....bb.....', '.....bb.....', '.....bb.....', '.....bb.....', '.....bb.....', '....bbbb....', '............'],
  glanz: ['..........w.', '.........www', '...cccc...w.', '..cwcccc....', '.cwccccpc...', 'cccccccppc..', '.cccccppc...', '..cccppc....', '...ccpc.....', '....cc......', '............', '............'],
  fuesse: ['............', '....bbb.....', '....bbb.....', '....bbb.....', 'w...bbb.....', '....bbbb....', 'ww..bbbbbb..', '....bbbbbbb.', 'www.ddddddd.', '............', '............', '............'],
  brotzeit: ['............', '....bbbb....', '...b....b...', '..b.oooo.b..', '..ooyyyyoo..', 'bbbbbbbbbbbb', '.bdbdbdbdbb.', '.bbbbbbbbbb.', '.bdbdbdbdbb.', '..bbbbbbbb..', '............', '............'],
  erzregen: ['..y.....y...', '.yoy...yoy..', '..y.....y...', '.....y......', '....yoy.....', '.y...y...y..', 'yoy.....yoy.', '.y.......y..', '....y.......', '...yoy......', '....y.......', '............'],
  kugelregen: ['...pp.......', '..pwpp..cc..', '..pppp.cwcc.', '...pp..cccc.', '........cc..', '.yy.........', 'ywyy...rr...', 'yyyy..rwrr..', '.yy...rrrr..', '.......rr...', '............', '............'],
  funken: ['.....y......', '.....y......', '....yoy.....', 'y..ywwwy..y.', '.yywwwwwyy..', '..ywwwwwy...', '.yywwwwwyy..', 'y..ywwwy..y.', '....yoy.....', '.....y......', '.....y......', '............'],
  takt: ['....wwww....', '..ww....ww..', '.w....d...w.', '.w....d...w.', 'w.....d....w', 'w.....dddd.w', 'w..........w', '.w........w.', '.w........w.', '..ww....ww..', '....wwww....', '............'],
  lehrling: ['............', '.pppp..pppp.', 'pwwwwppwwwwp', 'pwddwppwddwp', 'pwwwwppwwwwp', 'pwddwppwddwp', 'pwwwwppwwwwp', 'pwddwppwddwp', 'pwwwwppwwwwp', '.pppppppppp.', '............', '............'],
  schatz: ['oooooooooo..', 'owwwwwwwwo..', 'ow.r...r.wo.', 'ow..r.r..wo.', 'ow...r...wo.', 'ow..r.r..wo.', 'ow.r...r.wo.', 'owwwwwwwwwo.', '.oooooooooo.', '............', '............', '............'],
  pack: ['..pppppppp..', '..pyyyyyyp..', '..pppppppp..', '..pccccccp..', '..pcwwwwcp..', '..pcwyywcp..', '..pcwyywcp..', '..pcwwwwcp..', '..pccccccp..', '..pppppppp..', '..pyyyyyyp..', '..pppppppp..'],
  traum: ['......www...', '....wwyy....', '...wyy......', '..wyy...ccc.', '..wyy....c..', '..wyy...ccc.', '..wyy.......', '...wyy......', '....wwyy....', '......www...', '............', '............'],
  riese: ['.oo.oo.oo...', '.oo.oo.oo...', '............', '..ooooooo...', '.ooooooooo..', '.oooobooooo.', '.ooooboooo..', '..oooooooo..', '...oooooo...', '....oooo....', '............', '............'],
  muenze: ['....yyyy....', '..yyyyyyyy..', '.yyoooooyyy.', '.yoyyyyyyoy.', 'yyoyywwyyoyy', 'yyoywyywyoyy', 'yyoyyywyyoyy', 'yyoyywyyyoyy', '.yoyyyyyyoy.', '.yyoyyyyyoy.', '..yyoooooy..', '....yyyy....'],
  klee: ['...gg..gg...', '..gggggggg..', '..ggnggngg..', '...gggggg...', '.gggg..gggg.', 'gngggggggngg', 'gggggggggggg', '.gggg..gggg.', '......n.....', '.....n......', '....n.......', '............'],
  zwilling: ['............', '..pp....pp..', '.pwpp..pwpp.', '.pppp..pppp.', '..pp....pp..', '............', '....y..y....', '.....yy.....', '....y..y....', '............', '............', '............'],
  wackel: ['r...ssss...r', '.rssddddss..', '.sd..bb..ds.', 's....bb....s', '.....bb..r..', '.....bb.....', '..r..bb.....', '.....bb...r.', '.....bb.....', '.r...bb.....', '....bbbb....', '............'],
  goldrausch: ['............', '.....y......', '....ywy.....', '....yyo.....', '.y.........y', 'yoy..yy..yoy', '.y..ywyy..y.', '...yyyyoy...', '..ywyyyyoo..', '.yyyyyyyyoo.', '............', '............'],
  hetze: ['............', '....rrr.....', '....rrr.....', 'w...rrr.....', '....rrr.....', 'ww..rrrr....', '....rrrrrr..', 'www.rrrrrrr.', '....ddddddd.', '............', '............', '............'],
  nachtwache: ['.....dd.....', '....d..d....', '...dddddd...', '...dyyyyd...', '...dywwyd...', '...dywwyd...', '...dyyyyd...', '...dyyyyd...', '...dddddd...', '....dddd....', '............', '............'],
  wurzelpfad: ['bbbbbbbbbbbb', '..b...b..b..', '..b..bb..b..', '.bb..b...bb.', '.b...b....b.', '.b..bb....bb', 'bb..b......b', 'b...bg.....g', 'g...g.......', '............', '............', '............'],
  lehmkrug: ['............', '....oooo....', '.....oo.....', '....oooo.o..', '...oooooo.o.', '..oooooooo.o', '..ogggggoo.o', '..oooooooo..', '...oooooo...', '....oooo....', '............', '............'],
  tropfquelle: ['.....c......', '.....c......', '....ccc.....', '....ccc.....', '...ccwcc....', '...cwccc....', '..ccwcccc...', '..cccccpc...', '..ccccccc...', '...ccccc....', '....ccc.....', '............'],
  kristallklang: ['..........w.', '.....p...ww.', '....pwp...w.', '....pwp..ww.', '...pwppp....', '...pwppp....', '..pwppppp...', '..pwppppp...', '..ppppppp...', '...ppppp....', '....ppp.....', '............'],
  obsidian: ['..........ss', '.........sdd', '........sdd.', '.......sdd..', '......sdd...', '.....sdd....', '....sdd.....', '..bsdd......', '..bbd.......', '.bbb........', 'bb..........', '............'],
  glutherz: ['............', '.rr....rr...', 'roorr.rroo..', 'royyorroyor.', 'roywyyoyyor.', '.royyyyyyr..', '..royyyyor..', '...royyor...', '....roor....', '.....rr.....', '............', '............'],
};

/** Bild eines Bonus als kleine Leinwand (14×14 mit Rand), per CSS ganzzahlig hochskaliert. */
export function boonIcon(id: string): HTMLCanvasElement {
  const rows = ICONS[id] ?? ICONS.funken;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 14;
  const ctx = cv.getContext('2d')!;
  const at = (x: number, y: number) => y >= 0 && y < 12 && x >= 0 && x < 12 && rows[y][x] !== '.';
  for (let y = -1; y <= 12; y++) for (let x = -1; x <= 12; x++) {
    if (at(x, y)) { ctx.fillStyle = PAL[rows[y][x]] ?? PAL.w; ctx.fillRect(x + 1, y + 1, 1, 1); }
    else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) { ctx.fillStyle = OUT; ctx.fillRect(x + 1, y + 1, 1, 1); }
  }
  return cv;
}

const AUTO_KEY = 'kb-boon-auto';
export const boonAutoOn = (): boolean => { try { return localStorage.getItem(AUTO_KEY) === '1'; } catch { return false; } };

/** Runde 36: kleines Set-Schild auf der Karte („Set Bergmann 1/3“, mit dieser Karte gezählt). */
function setTags(id: string, have: Record<string, number>): string {
  return setsOf(id).map(t => {
    const done = setDone(t, have);
    const n = setCount(t, { ...have, [id]: 1 });
    return `<span class="bset${done ? ' done' : n >= t.ids.length ? ' full' : ''}" title="${esc(t.text)}">Set ${esc(t.name)} ${done ? '✓' : `${n}/${t.ids.length}`}</span>`;
  }).join('');
}

function setsHtml(have: Record<string, number>): string {
  return `<div class="bsets">${BOON_SETS.map(t => {
    const done = setDone(t, have);
    return `<div class="bsetrow${done ? ' done' : ''}"><b>${esc(t.name)}</b> <em>${setCount(t, have)}/${t.ids.length}</em>
      <span class="bsetids">${t.ids.map(id => `<span class="${(have[id] || 0) > 0 ? 'on' : ''}">${esc(BOON_BY_ID[id].name)}</span>`).join(' · ')}</span>
      <span class="bsettxt">${esc(t.text)}</span></div>`;
  }).join('')}</div>`;
}

function autoHtml(): string {
  return `<label class="bauto"><input type="checkbox" class="bauto-cb"${boonAutoOn() ? ' checked' : ''}> Boni automatisch wählen <small>(nimmt den stärksten, nie einen mit Haken; gut, wenn du lange weg bist)</small></label>`;
}

function wireAuto(p: HTMLElement, game: Game) {
  const cb = p.querySelector<HTMLInputElement>('.bauto-cb');
  cb?.addEventListener('change', () => {
    try { localStorage.setItem(AUTO_KEY, cb.checked ? '1' : '0'); } catch { /* egal */ }
    const had = game.boonState().offers.length;
    game.setBoonAuto(cb.checked);
    if (cb.checked && had) openBoons(game);
  });
}

function cardHtml(d: BoonDef, have: number, i: number, all: Record<string, number> = {}): string {
  const lv = d.max > 0 ? boonLevelTxt(d, have + 1) : '';
  const kind = d.max === 0 ? 'sofort' : have > 0 ? 'stärker' : 'neu';
  return `<button class="bcard r-${d.rarity}${d.haken ? ' haken' : ''}" data-id="${d.id}" style="--i:${i}">
    <span class="brar">${RARITY_NAME[d.rarity]}</span>
    <span class="bpic" data-icon="${d.id}"></span>
    <b>${esc(d.name)}</b>
    <span class="btxt">${esc(d.text).replace(/ %/g, '&nbsp;%')}</span>
    <small class="bkind">${kind === 'sofort' ? 'Sofort' : kind === 'stärker' ? `Stufe ${lv}` : lv ? `Stufe ${lv}` : 'Für diesen Lauf'}</small>
    ${d.haken ? '<span class="btag haken" title="Stärker als sonst, aber mit Nachteil. Die automatische Wahl nimmt das nie.">Mit Haken</span>' : ''}${d.zone !== undefined ? `<span class="btag zone" title="Kommt nur in dieser Zone">Nur hier: ${esc(ZONES[d.zone]?.name ?? '')}</span>` : ''}
    ${setTags(d.id, all)}
  </button>`;
}

function haveHtml(game: Game): string {
  return themeHtml(game) + haveList(game);
}
function haveList(game: Game): string {
  const have = game.boonState().have;
  const list = Object.entries(have).filter(([, n]) => n > 0);
  if (!list.length) return '<p class="bnone">Noch keine Boni in diesem Lauf.</p>';
  return `<div class="bhave">${list.map(([id, n]) => {
    const d = BOON_BY_ID[id];
    return `<span class="bchip r-${d.rarity}" title="${esc(d.text)}"><span class="bpic sm" data-icon="${id}"></span>${esc(d.name)}${d.max > 1 ? ` <em>${boonLevelTxt(d, n)}</em>` : ''}</span>`;
  }).join('')}</div>`;
}

function fillIcons(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('[data-icon]').forEach(el => { if (!el.firstChild) el.appendChild(boonIcon(el.dataset.icon!)); });
}

/** Runde 43: Schild „Lauf-Thema“ über den Boni. */
function themeHtml(game: Game): string {
  const t = THEME_BY_ID[game.boonState().theme ?? ''];
  if (!t) return '';
  return `<div class="btheme" style="--tc:${t.color}"><span class="bpic sm" data-icon="${t.icon}"></span><b>Lauf-Thema: ${esc(t.name)}</b> <span>${esc(t.text).replace(/ %/g, '&nbsp;%')}</span></div>`;
}

/** Runde 43: Thema für den Lauf wählen (ab dem 1. Kernbruch, einmal je Lauf). */
function openThemes(game: Game, ids: string[]) {
  const p = openModal(`
    <h2>Wähle ein Thema für diesen Lauf</h2>
    <p class="bsub">Jeder Lauf nach einem Kernbruch bekommt ein Thema: ein Plus, ein Minus, und passende Boni kommen öfter.</p>
    <div class="bcards">${ids.map((id, i) => {
      const t = THEME_BY_ID[id];
      const favs = t.boons.map(x => BOON_BY_ID[x]?.name).filter(Boolean).slice(0, 3).join(', ');
      return `<button class="bcard tcard" data-id="${id}" style="--i:${i};--tc:${t.color}">
        <span class="brar">Lauf-Thema</span>
        <span class="bpic" data-icon="${t.icon}"></span>
        <b>${esc(t.name)}</b>
        <span class="btxt">${esc(t.text).replace(/ %/g, '&nbsp;%')}</span>
        <small class="bkind">Öfter: ${esc(favs)}</small>
      </button>`;
    }).join('')}</div>
    <div class="bres" aria-live="polite"></div>
    <p class="bfoot">Das Thema gilt bis zum nächsten Kernbruch. Das vom letzten Lauf kommt nicht gleich wieder.</p>${autoHtml()}`);
  p.classList.add('boonpanel');
  fillIcons(p);
  wireAuto(p, game);
  let done = false;
  p.querySelectorAll<HTMLButtonElement>('.tcard').forEach(btn => btn.addEventListener('click', () => {
    if (done) return;
    done = true;
    if (!game.takeTheme(btn.dataset.id!)) { closeModal(); return; }
    btn.classList.add('picked');
    p.querySelectorAll('.tcard').forEach(c => { if (c !== btn) c.classList.add('gone'); });
    sfx('milestone');
    const res = p.querySelector<HTMLElement>('.bres')!;
    res.innerHTML = `<b>${esc(THEME_BY_ID[btn.dataset.id!].name)}</b> gilt für diesen Lauf`;
    res.classList.add('show');
    window.setTimeout(() => { if (game.boonState().offers.length) openBoons(game); else if (p.classList.contains('boonpanel')) closeModal(); }, 1100);
  }));
}

export function openBoons(game: Game) {
  const b = game.boonState();
  if (b.themeOffer?.length) { openThemes(game, b.themeOffer); return; }
  const offer = b.offers[0];
  if (!offer) {
    const p = openModal(`<h2>Boni in diesem Lauf</h2><p class="bsub">Nach manchen Ebenen darfst du einen Bonus wählen. Er gilt bis zum nächsten Kernbruch.</p>${haveHtml(game)}
      <h3>Sets</h3>${setsHtml(b.have)}${autoHtml()}`);
    p.classList.add('boonpanel');
    fillIcons(p);
    wireAuto(p, game);
    return;
  }
  const more = b.offers.length - 1;
  // Runde 39 (erster Eindruck): allererste Wahl ohne leere „Deine Boni“, Sets und Kleingedrucktes
  const first = !Object.keys(b.have).length && !game.s.kern.count;
  const p = openModal(first ? `
    <h2>Wähle einen Bonus</h2>
    <p class="bsub">Gilt bis zum nächsten Kernbruch. Ab jetzt darfst du nach manchen Ebenen wieder wählen.</p>
    <div class="bcards${offer.length > 3 ? ' four' : ''}">${offer.map((id, i) => cardHtml(BOON_BY_ID[id], b.have[id] || 0, i, b.have)).join('')}</div>
    <div class="bres" aria-live="polite"></div>
    <p class="bfoot">„Mit Haken“ = Plus und Minus. 3 Boni eines Sets geben extra etwas.</p>` : `
    <h2>Wähle einen Bonus</h2>
    <p class="bsub">Gilt bis zum nächsten Kernbruch.${more > 0 ? ` <b>Noch ${more} ${more === 1 ? 'Wahl wartet' : 'Wahlen warten'}.</b>` : ''}</p>
    <div class="bcards${offer.length > 3 ? ' four' : ''}">${offer.map((id, i) => cardHtml(BOON_BY_ID[id], b.have[id] || 0, i, b.have)).join('')}</div>
    <div class="bres" aria-live="polite"></div>
    <h3>Deine Boni</h3><div class="bhavebox">${haveHtml(game)}</div>
    <h3>Sets</h3><div class="bsetbox">${setsHtml(b.have)}</div>
    <p class="bfoot">Lässt du die Wahl liegen, wartet sie. Warten schon ${BOON_QUEUE} Wahlen, nimmt das Spiel beim ältesten selbst den besten Bonus.</p>${autoHtml()}`);
  p.classList.add('boonpanel');
  fillIcons(p);
  wireAuto(p, game);
  let done = false;
  p.querySelectorAll<HTMLButtonElement>('.bcard').forEach(btn => btn.addEventListener('click', () => {
    if (done) return;
    done = true;
    const r = game.chooseBoon(btn.dataset.id!);
    if (!r) { closeModal(); return; }
    btn.classList.add('picked');
    p.querySelectorAll('.bcard').forEach(c => { if (c !== btn) c.classList.add('gone'); });
    sfx('milestone');
    const res = p.querySelector<HTMLElement>('.bres')!;
    res.innerHTML = r.coin ? `<b>${r.coin === 'kopf' ? 'Kopf!' : 'Zahl!'}</b> ${esc(r.got.slice(1).join(' + '))}` : `<b>${esc(r.got[0])}</b> gewählt`;
    res.classList.add('show');
    // Runde 37: „Deine Boni“ und Sets gleich mit dem neuen Bonus zeigen (stand sonst noch auf dem alten Stand)
    const hb = p.querySelector<HTMLElement>('.bhavebox'), sb = p.querySelector<HTMLElement>('.bsetbox');
    if (hb) hb.innerHTML = haveHtml(game);
    if (sb) sb.innerHTML = setsHtml(game.boonState().have);
    fillIcons(p);
    window.setTimeout(() => { if (game.boonState().offers.length) openBoons(game); else if (p.classList.contains('boonpanel')) closeModal(); }, r.coin ? 1700 : 900);
  }));
}

let waitT = 0;
/** HUD-Knopf und sanftes Selbst-Öffnen (nur wenn du gerade da bist und nichts anderes offen ist). */
export function updateBoonHud(game: Game, dt: number) {
  const btn = document.getElementById('btn-boon');
  if (!btn) return;
  const b = game.s.run.boon;
  const n = (b?.offers.length ?? 0) + (b?.themeOffer?.length ? 1 : 0);
  const show = n > 0 || Object.keys(b?.have ?? {}).length > 0 || !!b?.theme;
  if (btn.hidden === show) btn.hidden = !show;
  btn.classList.toggle('waiting', n > 0);
  const em = document.getElementById('booncount')!;
  if (em.textContent !== String(n)) em.textContent = String(n);
  em.hidden = n <= 0;
  if (game.boonFresh) {
    waitT += dt;
    if (waitT > 2.2) {
      waitT = 0;
      game.boonFresh = false;
      // nur wenn jemand zuschaut (kürzlich eine Eingabe) und kein Fenster/Pack offen ist; sonst wartet der Knopf
      if (n > 0 && game.afkT < 45 && !isModalOpen() && !game.cinema.active) openBoons(game);
    }
  }
}

/** Kleines Bild auf dem HUD-Knopf. */
export function initBoonHud(game: Game) {
  const ico = document.getElementById('ico-boon');
  if (ico && !ico.firstChild) ico.appendChild(boonIcon('funken'));
  game.setBoonAuto(boonAutoOn());
  document.getElementById('btn-boon')?.addEventListener('click', () => openBoons(game));
}
