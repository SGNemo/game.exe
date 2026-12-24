// Runde 34: Fenster „Wähle einen Bonus“ (Boni-Wahl bei neuen Ebenen, Regeln in data/boons.ts).
// Karten im Pixel-Stil mit eigenen kleinen Bildern (im Code gemalt, dunkler Rand automatisch), keine grellen Effekte.
import { BOON_BY_ID, BOON_QUEUE, BOON_SETS, HARD_THEMES, RARITY_NAME, THEME_BY_ID, boonGains, hardId, boonLevelTxt, setCount, setDone, setsOf, type BoonDef } from '../data/boons';
import { CHAL_GEMS, CHAL_SHARDS, CHAL_TIERS, CHAL_TITLES, chalStars, HARD_KERN, HARD_UNTIL, hardOpen, suggestRule } from '../data/challenges';
import { TITLE_BY_ID } from '../data/cosmetics';
import { hasAnim, spriteCanvas } from '../assets';
import type { Game } from '../world/game';
import { ZONES } from '../data/zones';
import { closeModal, esc, isModalOpen, openModal } from './modal';
import { sfx } from '../sfx';
import { oreTxt } from '../coins';
import { fmt } from '../format';
import './boons.css';
import { zeichen } from './zeichen';

// Runde 44 (Detail-Runde): je Farbe hell/mittel/dunkel, Licht oben links, Schatten unten rechts
const PAL: Record<string, string> = {
  w: '#fff3c8', y: '#ffd36a', o: '#e0903a', b: '#9a6a44', g: '#8fd16a', c: '#7ad7ff', p: '#c58aff',
  r: '#ff8a7a', s: '#c8c0d8', d: '#6a5a7a', n: '#4a8a4a', Y: '#ffe9a0', O: '#a8582a', B: '#c08a5a',
  k: '#6a4228', G: '#c4ee9a', N: '#2e5a36', C: '#d4f4ff', e: '#3a8ac8', P: '#e8c8ff', q: '#8a52d0',
  Q: '#5a3290', R: '#ffc4b4', x: '#c8484a', X: '#8a2a3a', S: '#eae4f4', D: '#463a58',
};
const OUT = '#1a1024';

/** 12×12-Bilder je Bonus ('.' = leer). */
const ICONS: Record<string, string[]> = {
  hacke: ['....SSss....', '..SSsddDss..', '.Ss..Bk..dd.', 'S....Bk....D', '.....Bk.....', '.....Bk.....', '.....Bk.....', '.....oO.....', '.....oO.....', '.....Bk.....', '....Bbbk....', '............'],
  glanz: ['..........w.', '.........www', '...CCcc...w.', '..CwCccc....', '.CwCcccpc...', 'Ccccccqppc..', '.cccccqpq...', '..ccceqq....', '...ceqq.....', '....ee......', '............', '............'],
  fuesse: ['............', '....Bbk.....', '....Byk.....', '....Byk.....', 'w...Bbk.....', '....Bbbk....', 'ww..BBbbbb..', '....bbbbbbk.', 'www.DDDDDDD.', '............', '............', '............'],
  brotzeit: ['............', '....kkkk....', '...k....k...', '..k.oYyo.k..', '..oYyyyyoO..', 'BBBBBBBBbbbk', '.bdbdbdbdbk.', '.Bbbbbbbbbk.', '.bdbdbdbdbk.', '..kkkkkkkk..', '............', '............'],
  erzregen: ['..Y.....Y...', '.Ywo...Ywo..', '..o.....o...', '.....Y......', '....Ywo.....', '.Y...o...Y..', 'Ywo.....Ywo.', '.o.......o..', '....Y.......', '...Ywo......', '....o.......', '............'],
  kugelregen: ['...Pp.......', '..Pwpq..Cc..', '..ppqq.Cwce.', '...qQ..ccee.', '........ee..', '.Yy.........', 'Ywyo...Rr...', 'yyoo..Rwrx..', '.oO...rrxx..', '.......xX...', '............', '............'],
  funken: ['.....y......', '.....y......', '....yYy.....', 'y..yYwwy..y.', '.yyYwwwwyo..', '..yYwwwwo...', '.yyywwwYoo..', 'y..yyYYo..o.', '....yoo.....', '.....o......', '.....o......', '............'],
  takt: ['....SSss....', '..SSwwwwss..', '.SwwwwDwwwd.', '.SwwwwDwwwd.', 'SwwwwwDwwwwd', 'SwwwwwDDDwwd', 'swwwwwwwwwwD', '.swwwwwwwYD.', '.sYwwwwwYYD.', '..ddYYYYDD..', '....DDDD....', '............'],
  lehrling: ['............', '.Pppp..pppq.', 'pwwwwYqwwwwq', 'pwddwYqwddwq', 'pwwwwYqwwwwq', 'pwddwYqwddwq', 'pwwwwYqwwwwq', 'pwddwYqwddwq', 'pwwwwYqwwwYq', '.qqqqqqqqqq.', '..QQQQQQQQ..', '............'],
  schatz: ['yyyyyyyyyo..', 'ywwwwwwwwYo.', 'ywwxwwwxwYo.', 'ywwwxwxwwYo.', 'ywwwwXwwwYo.', 'ywwwxwxwwYo.', 'ywwxwwwxwYo.', 'yYYYYYYYYYo.', '.ooooooooOO.', '............', '............', '............'],
  pack: ['..Pppppppq..', '..pYyyyyoq..', '..pppppppq..', '..pCCCCCeq..', '..pCwwwweq..', '..pCwyyweq..', '..pCwyoweq..', '..pCwwwYeq..', '..peeeeeeq..', '..pppppppq..', '..pyyyyooq..', '..qqqqqqqQ..'],
  traum: ['......wwY...', '....wwyy....', '...wyyo.....', '..wyyo..CCc.', '..wyyo...c..', '..wyyo..cce.', '..Yyyo......', '...Yyyo.....', '....Yyoo....', '......ooO...', '............', '............'],
  riese: ['............', '.YyOYyOYyO..', '.yyOyyOyyOo.', '.yyOyyOyyOo.', '.ooOooOooOO.', '.yYYYYyoyyo.', 'yyyyyyyoyyo.', '.oooooooyyo.', '..yyyyyyyo..', '...yyyyyo...', '...Bbbbbk...', '...kkkkkk...'],
  muenze: ['....YYyy....', '..YYyyyyyo..', '.YyOOOOOyyo.', '.YOYyyyyyOo.', 'YyOYywwyyOyO', 'YyOywyywyOyO', 'yyOyyywyyOyO', 'yyOyywyyyOoO', '.yOyyyyyyOo.', '.yoOyyyyyOo.', '..ooOOOOOo..', '....oOOO....'],
  klee: ['...GG..GG...', '..Gggggggg..', '..ggnggngg..', '...ggggnn...', '.GGgg..GGgg.', 'gngggggggngn', 'ggggggggggnn', '.nnnn..nnnn.', '......n.....', '.....n......', '....N.......', '............'],
  zwilling: ['............', '..Pp....Pp..', '.Pwpq..Pwpq.', '.pppq..pppq.', '..qQ....qQ..', '............', '....y..y....', '.....yo.....', '....o..o....', '............', '............', '............'],
  wackel: ['r...SSss...r', '.rSSsddDss..', '.Ss..Bk..dd.', 'S....Bk....D', '.....Bk..r..', '.....Bk.....', '..r..Bk.....', '.....oO...r.', '.....oO.....', '.r...Bk.....', '....Bbbk....', '............'],
  goldrausch: ['............', '.....Y......', '....Ywy.....', '....yoO.....', '.Y.........Y', 'Ywo..Yy..Ywo', '.o..YwyY..o.', '...Yyyyoy...', '..Ywyyyyoo..', '.YyyyyoyoOO.', '............', '............'],
  hetze: ['............', '....Rrx.....', '....Ryx.....', '....Ryx.....', 'w...Rrx.....', '....Rrrx....', 'ww..RRrrrr..', '....rrrrrrx.', 'www.DDDDDDD.', '............', '............', '............'],
  nachtwache: ['.....sd.....', '....s..D....', '...ssdddD...', '...sYyyoD...', '...sYwwoD...', '...sywwoD...', '...syyyoD...', '...sooooD...', '...sdddDD...', '....DDDD....', '............', '............'],
  wurzelpfad: ['BBBBBBBBBBBB', 'kkkkkkkkkkkk', '..b...b..b..', '..b..bb..b..', '.bb..b...bb.', '.b...b....b.', '.b..bb....bb', 'bb..b......b', 'b...bG.....G', 'G...G.......', '............', '............'],
  lehmkrug: ['............', '....yooO....', '.....oO.....', '....yooO.o..', '...yyoooO.O.', '..yYooooOO.O', '..yGgggnOO.O', '..yoooooOO..', '...ooooOO...', '....OOOO....', '............', '............'],
  tropfquelle: ['.....C......', '.....c......', '....Cce.....', '....Cce.....', '...Cwcce....', '...cwcce....', '..Ccwccce...', '..cccccpe...', '..cccccee...', '...ceeee....', '....eee.....', '............'],
  kristallklang: ['..........w.', '.....P...ww.', '....Pwq...w.', '....Pwq..ww.', '...Pwpqq....', '...Pwpqq....', '..Pwppqqq...', '..Pwppqqq...', '..ppppqqQ...', '...pqqQQ....', '....QQQ.....', '............'],
  obsidian: ['..........Ss', '.........SdD', '........SdD.', '.......SdD..', '......SdD...', '.....SdD....', '....SdD.....', '..ySdD......', '..yyD.......', '.Bbk........', 'Bk..........', '............'],
  glutherz: ['............', '.RR....Rx...', 'Roorr.rroox.', 'Royyorroyox.', 'roywyyoyyox.', '.royyyyyyx..', '..royyyyox..', '...royyox...', '....xoox....', '.....xX.....', '............', '............'],
  // Runde 46: Wendepunkte
  kette: ['............', '..Yy....Rr..', '.YwyO..Rwrx.', '..oO....xX..', '.....kk.....', '....k..Y....', '..DDDDD.w...', '.DSsDDDD....', 'DSsDDDDDD...', 'DDDDDDDDD...', '.DDDDDDD....', '..DDDDD.....'],
  kugelflut: ['............', '.Pp....Cc...', 'Pwpq..Cwce..', 'ppqq..ccee..', '.qQ....ee...', '....Yy....Pp', '...Ywyo..Pwp', '...yyoo..ppq', 'Rr..oO....qQ', 'Rwrx....Cc..', 'rrxx...Cwce.', '.xX....ccee.'],
  monsterlauf: ['............', '....GGgg....', '...Gggggn...', '..GgSgSggn..', '..ggDgDggn..', '.Ggggggggnn.', '.ggwgwgwggn.', '.ggggggggnn.', '.ggggggggnn.', '..gn.gn.gn..', '..N..N..N...', '............'],
  goldadern: ['ddDDddDDddDD', 'dYyDddDDddDd', 'DyyoDdddDDdD', 'ddoyyDddddDD', 'dDdoyyoDdDdd', 'DddDoyyyoDdD', 'ddDddoYwyoDd', 'dDddDdoyyyoD', 'DddDddDdoyyo', 'ddDdDddDddoy', 'dDddDdDddDdo', 'DDddDDddDDdd'],
  gewitter: ['...SSss.....', '.SSwwwsss...', 'SwwwwwwsssD.', 'swwsswsssDD.', '.DDDDDDDDD..', '.....Cc.....', '....Cwc.....', '...Cwc......', '..CwwwwC....', '....Cwc.....', '...Cc.......', '..c.........'],
  // Schlanke Fassung: Werkzeuge der Werkbank
  wb_hammer: ['.SSSSSSSs...', 'SwSSSSssdD..', 'SSssssssdD..', 'sssssssddD..', '.ddDDBkDD...', '.....Bk.....', '.....Bk.....', '.....Bk.....', '.....Bk.....', '.....oO.....', '.....oO.....', '............'],
  wb_gabel: ['..Cc....Cc..', '..Cc....Cc..', '..Cc....Cc..', '..Cc....Cc..', '..Cc....Cc..', '..Ccc..cce..', '...Ccccce...', '....Ccce....', '.....Ce.....', '.....Ce.....', '.....Ce.....', '.....ee.....'],
  wb_kanone: ['.........Pp.', '........Pwpq', '.........pq.', '.SSssss.....', 'SssssssdD.Rr', 'sssdddddD.rx', 'sdddddddD...', '.dddDDDD....', '..kBbbk.....', '.kBokobk....', '.kbbbbbk....', '..kkkkk.....'],
  wb_glocke: ['.....Yy.....', '....y..o....', '.....yo.....', '....Ywyo....', '...Ywyyoo...', '...Yyyyoo...', '...Yyyyoo...', '..YyyyyooO..', '.YyyyyyyooO.', '.oooooooOOO.', '.....yo.....', '.....OO.....'],
  wb_kessel: ['....S..S....', '...S..S.....', '....S..S....', '............', '..SSssssdd..', '..sddddddD..', '.kSssssdddk.', '.kSsssssddk.', '..Sssssddd..', '..sssssddD..', '...dddddD...', '..Oo.yo.oO..'],
  wb_donner: ['.....Yy.....', '....Yyyo....', '...Yyyyoo...', '...Yyyyoo...', '..YyyyyooO..', '..oooooOOO..', '....C.......', '...Cwc..C...', '..CwwC.Cc...', '...Cwc.Cwc..', '..Cc....c...', '..c.........'],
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
    return `<span class="bset${done ? ' done' : n >= t.ids.length ? ' full' : ''}" title="${esc(t.text)}">Set ${esc(t.name)} ${done ? zeichen('haken') : `${n}/${t.ids.length}`}</span>`;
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
    const had = game.boonState().offers.length || game.boonState().themeOffer;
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
    ${d.rarity === 'wende' ? '<span class="btag wende" title="Verändert sichtbar, wie dieser Lauf aussieht. Jede Wahl bietet einen an, solange es noch welche gibt.">Verändert den Lauf</span>' : ''}${d.haken ? '<span class="btag haken" title="Stärker als sonst, aber mit Nachteil. Die automatische Wahl nimmt das nie.">Mit Haken</span>' : ''}${d.zone !== undefined ? `<span class="btag zone" title="Kommt nur in dieser Zone">Nur hier: ${esc(ZONES[d.zone]?.name ?? '')}</span>` : ''}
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
    return `<span class="bchip r-${d.rarity}" title="${esc(d.text)}"><span class="bpic sm" data-icon="${id}"></span><span class="bcn">${esc(d.name)}${d.max > 1 ? ` <em>${boonLevelTxt(d, n)}</em>` : ''}${gainHtml(game, id)}</span></span>`;
  }).join('')}</div>`;
}

/** Runde 46: „hat gebracht“ (grobe Schätzung seit der Wahl bzw. Zähler der Wendepunkte). */
function gainHtml(game: Game, id: string): string {
  const g = boonGains(id, game.s.run.boon, game.s.totals.ore, game.s.totals.blocks);
  if (!g.length) return '';
  const parts = g.map(x => x.kind === 'ore' ? `+${oreTxt(x.v)}` : x.kind === 'blocks' ? `${x.v > 0 ? '+' : '−'}${fmt(Math.abs(x.v))} Blöcke` : `${fmt(Math.round(x.v))} ${x.what}`);
  return `<small class="bgain" title="Grob geschätzt seit der Wahl: so viel mehr (oder weniger) als ohne">brachte ≈ ${esc(parts.join(' · '))}</small>`;
}

function fillIcons(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('[data-icon]').forEach(el => { if (!el.firstChild) el.appendChild(boonIcon(el.dataset.icon!)); });
  root.querySelectorAll<HTMLElement>('[data-badge]').forEach(el => {
    if (el.firstChild) return;
    el.appendChild(hasAnim('challenge_badge', el.dataset.badge!) ? spriteCanvas('challenge_badge', el.dataset.badge!, 3) : boonIcon('hacke'));
  });
}

// ---------------- Schwere Themen (Runde 47, früher Lauf-Herausforderungen im Kern-Menü) ----------------
/** Bilder je Regel (Sheet challenge_badge 24×24). */
const BADGE: Record<string, string> = { trupp: 'solo', stein: 'hart', mager: 'dunkel', brett: 'chain', zelt: 'flag', hand: 'tempo' };
const themePic = (t: { icon: string; rule?: string }, sm = '') => `<span class="bpic${sm}" ${t.rule ? `data-badge="${BADGE[t.rule] ?? 'flag'}"` : `data-icon="${t.icon}"`}></span>`;
const pctKern = Math.round(HARD_KERN * 100);
const starsHtml = (n: number) => `<span class="hstars" title="${n} von ${CHAL_TIERS.length} Stufen geschafft"><i>${zeichen('stern', n)}</i>${zeichen('stern_leer', CHAL_TIERS.length - n)}</span>`;
/** Was die nächste noch nie geschaffte Stufe einmalig bringt. */
function firstReward(best: number): string {
  return best < CHAL_TIERS.length ? `Bei ${CHAL_TIERS[best]} m: +${CHAL_SHARDS[best]} Kernsplitter, +${CHAL_GEMS[best]} Gems` : 'Alle Stufen geschafft';
}
function hardCardInner(game: Game, rule: string): string {
  const t = THEME_BY_ID[hardId(rule)], best = game.s.chal.best[rule] || 0;
  return `<span class="brar">Schweres Thema</span>${themePic(t)}
    <b>${esc(t.name)}</b>${starsHtml(best)}
    <span class="btxt">${esc(t.text)}</span>
    <small class="bkind hrw">${firstReward(best)}</small>`;
}
/** Sammlung der schweren Themen (Sterne, nächste Belohnung), im Fenster „Boni in diesem Lauf“. */
function hardListHtml(game: Game): string {
  const s = game.s;
  if (s.kern.count < 1) return '';
  const titles = CHAL_TITLES.map(x => `${TITLE_BY_ID[x.id]?.name ?? x.id} (${x.need} ${zeichen('stern')})`).join(', ');
  return `<h3>Schwere Themen <span class="hsum">${chalStars(s)} von ${HARD_THEMES.length * CHAL_TIERS.length} ${zeichen('stern')}</span></h3>
    <div class="hlist">${HARD_THEMES.map(t => {
      const best = s.chal.best[t.rule!] || 0;
      return `<div class="hrow${s.chal.cur === t.rule ? ' on' : ''}" title="${esc(t.text)}">${themePic(t, ' sm')}<b>${esc(t.name)}</b>${starsHtml(best)}<small>${firstReward(best)}</small></div>`;
    }).join('')}</div>
    <p class="bfoot">Wählbar am Anfang jedes Laufs. Titel: ${esc(titles)}</p>`;
}

/** Runde 43: Schild „Lauf-Thema“ über den Boni. Alte Stände können bis zum nächsten Kernbruch Thema und Regel zugleich haben. */
function themeHtml(game: Game): string {
  const s = game.s, ids = [game.boonState().theme ?? ''];
  if (s.chal.cur && ids[0] !== hardId(s.chal.cur)) ids.push(hardId(s.chal.cur));
  return ids.map(id => THEME_BY_ID[id]).filter(Boolean).map(t => {
    const won = t.rule && s.chal.tier > 0 ? ` <small class="bgain">+${s.chal.tier * pctKern} % Kernsplitter in diesem Lauf</small>` : '';
    return `<div class="btheme" style="--tc:${t.color}">${themePic(t, ' sm')}<b>${t.rule ? 'Schweres Thema' : 'Lauf-Thema'}: ${esc(t.name)}</b> <span>${esc(t.text).replace(/ %/g, '&nbsp;%')}</span>${gainHtml(game, t.id)}${won}${t.rule
      ? '<button class="hgive" title="Regel aus. Was du schon bekommen hast, bleibt.">Aufgeben</button>' : ''}</div>`;
  }).join('');
}
function wireGiveUp(p: HTMLElement, game: Game) {
  const btn = p.querySelector<HTMLButtonElement>('.hgive');
  btn?.addEventListener('click', () => {
    if (btn.textContent !== 'Wirklich?') { btn.textContent = 'Wirklich?'; sfx('click'); return; } // zweiter Klick zählt
    game.giveUpRule();
    game.boonFresh = false;
    sfx('click', 0.7);
    openBoons(game);
  });
}

/** Runde 43: Thema für den Lauf wählen (ab dem 1. Kernbruch, einmal je Lauf). Runde 47: vierte Karte = ein schweres Thema. */
function openThemes(game: Game, ids: string[]) {
  const s = game.s, hard = hardOpen(s);
  let rule = suggestRule(s, THEME_BY_ID[s.kern.lastTheme ?? '']?.rule);
  const p = openModal(`
    <h2>Wähle ein Thema für diesen Lauf</h2>
    <p class="bsub">Es gilt bis zum nächsten Kernbruch, und passende Boni kommen öfter.</p>
    <div class="bcards${hard ? ' four' : ''}">${ids.map((id, i) => {
      const t = THEME_BY_ID[id];
      const favs = t.boons.map(x => BOON_BY_ID[x]?.name).filter(Boolean).slice(0, 3).join(', ');
      return `<button class="bcard tcard" data-id="${id}" style="--i:${i};--tc:${t.color}">
        <span class="brar">Lauf-Thema</span>
        ${themePic(t)}
        <b>${esc(t.name)}</b>
        <span class="btxt">${esc(t.text).replace(/ %/g, '&nbsp;%')}</span>
        <small class="bkind">Öfter: ${esc(favs)}</small>
      </button>`;
    }).join('')}${hard ? `<div class="hslot"><button class="bcard tcard hcard" data-id="${hardId(rule)}" style="--i:${ids.length};--tc:${THEME_BY_ID[hardId(rule)].color}">${hardCardInner(game, rule)}</button>
      <button class="hswap">Andere Regel</button></div>` : ''}</div>
    <div class="bres" aria-live="polite"></div>
    <p class="bfoot">${hard ? `Schweres Thema: jede Stufe bringt einmal Kernsplitter und Gems, dazu jedes Mal +${pctKern} % Kernsplitter beim nächsten Kernbruch. Kein Rückenwind. Aufgeben geht jederzeit. Wählbar bis ${HARD_UNTIL} m.`
      : `Schwere Themen gibt es wieder am Anfang des nächsten Laufs (bis ${HARD_UNTIL} m).`}</p>${autoHtml()}`);
  p.classList.add('boonpanel');
  fillIcons(p);
  wireAuto(p, game);
  let done = false;
  p.querySelector('.hswap')?.addEventListener('click', () => {
    if (done) return;
    rule = HARD_THEMES[(HARD_THEMES.findIndex(t => t.rule === rule) + 1) % HARD_THEMES.length].rule!;
    const c = p.querySelector<HTMLElement>('.hcard')!;
    c.dataset.id = hardId(rule);
    c.innerHTML = hardCardInner(game, rule);
    fillIcons(c);
    sfx('click');
  });
  p.querySelectorAll<HTMLButtonElement>('.tcard').forEach(btn => btn.addEventListener('click', () => {
    if (done) return;
    const id = btn.dataset.id!;
    // zu tief für ein schweres Thema (Fenster lange offen): normal weiter wählen
    if (game.boonState().theme || !game.takeTheme(id)) { openBoons(game); return; }
    done = true;
    btn.classList.add('picked');
    p.querySelectorAll('.tcard').forEach(c => { if (c !== btn) c.classList.add('gone'); });
    p.querySelector('.hswap')?.classList.add('gone');
    sfx('milestone');
    const res = p.querySelector<HTMLElement>('.bres')!;
    res.innerHTML = `<b>${esc(THEME_BY_ID[id].name)}</b> gilt für diesen Lauf`;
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
      <h3>Sets</h3>${setsHtml(b.have)}${hardListHtml(game)}${autoHtml()}`);
    p.classList.add('boonpanel');
    fillIcons(p);
    wireAuto(p, game);
    wireGiveUp(p, game);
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
  wireGiveUp(p, game);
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
  if (game.boonFresh && !game.runde.lauf) {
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
