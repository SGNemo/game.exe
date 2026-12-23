// Runde 7 "Glück & Sammeln": Erz-Album (je Zone eine Seite mit Stickern), HUD-Knopf "Album",
// Hinweis "Fusion bereit" am Pack-Knopf und die Erfolgs-Vitrine (Pokale je Kategorie, Medaillen-Wand).
import './collect.css';
import { hasAnim, spriteCanvas } from '../assets';
import { ACH_CATS, ACHIEVEMENTS, achProgress, TIERS, type AchCtx, type AchDef } from '../data/achievements';
import { fusableCount } from '../data/fusion';
import { isUnlocked } from '../data/unlocks';
import {
  albumTotal, pageDone, STICKERS, stickersOf, ZONE_BONUS_PER_LVL, ZONES, zoneBonusText, zoneLevel, zoneNeed, type ZoneDef,
} from '../data/zones';
import { fmt, pct } from '../format';
import type { GameState } from '../state';
import type { Game } from '../world/game';
import { esc, openModal } from './modal';
import { loopCanvas } from './packs';
import { cabinetButton, openCabinet } from './curios';
import { galleryButton, openGallery, wondersFresh } from './wonders';
import { zeichen } from './zeichen';

let game: Game;
let albumBtn: HTMLButtonElement | null = null;
let badge: HTMLElement | null = null;
/** Sticker, die beim letzten Öffnen schon da waren (neue hüpfen beim Öffnen rein). */
const seenStickers = new Set<string>();
let seenInit = false;
let lastWon = 0, wonFresh = false;
const now = () => performance.now();

export function initCollect(g: Game) {
  game = g;
  albumBtn = document.createElement('button');
  albumBtn.id = 'btn-album';
  albumBtn.className = 'big';
  albumBtn.title = 'Erz-Album: Sticker für jede Zone';
  albumBtn.hidden = true;
  albumBtn.innerHTML = '<span class="ico" id="ico-album"></span>Album';
  const ico = albumBtn.querySelector('.ico')!;
  if (hasAnim('ui_icons', 'album')) ico.appendChild(spriteCanvas('ui_icons', 'album', 2));
  else if (hasAnim('zone_ore', 'saphir')) ico.appendChild(spriteCanvas('zone_ore', 'saphir', 2));
  const ref = document.getElementById('btn-treasure');
  if (ref?.parentElement) ref.parentElement.insertBefore(albumBtn, ref.nextSibling);
  albumBtn.addEventListener('click', () => openOreAlbum(game));
}

/** Läuft mit dem HUD (10x pro Sekunde). */
export function updateCollectHud(g: Game) {
  const s = g.s;
  if (albumBtn) {
    const on = isUnlocked(s, 'album');
    if (albumBtn.hidden === on) {
      albumBtn.hidden = !on;
      if (on) { albumBtn.classList.remove('newly'); void albumBtn.offsetWidth; albumBtn.classList.add('newly'); }
    }
  }
  // neue Kuriosität: kleiner Stern am Album-Knopf, bis man das Kabinett ansieht
  if (albumBtn && s.curio) {
    // neue Wunder: nur alle 2 s nachsehen (liest localStorage)
    if (now() - lastWon > 2000) { lastWon = now(); wonFresh = wondersFresh(s); }
    const fresh = wonFresh || Object.keys(s.curio.found).some(id => !s.curio.seen[id]);
    if (albumBtn.classList.contains('curionew') !== fresh) albumBtn.classList.toggle('curionew', fresh);
  }
  // "Fusion bereit" am Pack-Knopf
  const ready = isUnlocked(s, 'fusion') ? fusableCount(s) : 0;
  const pk = document.getElementById('btn-packs');
  if (pk) {
    if (ready && !badge) { badge = document.createElement('span'); badge.className = 'fzbadge'; badge.title = 'Karten können fusionieren'; pk.appendChild(badge); }
    if (badge) {
      const t = ready ? `${zeichen('funke')}${ready}` : '';
      if (badge.dataset.t !== t) { badge.dataset.t = t; badge.innerHTML = t; }
      badge.hidden = !ready;
    }
  }
}

// ---------------------------------------------------------------- Erz-Album
function oreIcon(z: ZoneDef, sheet: string, anim: string, scale: number): HTMLCanvasElement {
  const a = anim.replace('{ore}', z.ore);
  if (hasAnim(sheet, a)) return spriteCanvas(sheet, a, scale);
  return spriteCanvas('ore', z.ore, scale * 2, undefined);
}

export function openOreAlbum(g: Game) {
  game = g;
  const s = g.s;
  const tot = albumTotal(s.zoneOre, s.zoneGiga);
  const p = openModal(`
    <h2 class="eahead"><span class="ebook"></span>Erz-Album</h2>
    <p>Zonen-Erz bringt Sticker, für immer. Volle Seite = +${pct(ZONE_BONUS_PER_LVL)} auf den Zonen-Bonus.</p>
    <div class="ealbumhead"><b>${tot.have} / ${tot.all} Sticker</b><span class="bar"><i style="width:${((tot.have / tot.all) * 100).toFixed(1)}%"></i></span>
      <b>${tot.pages} / ${ZONES.length} Seiten voll</b></div>
    <div class="ealbum" id="ealbum"></div>`);
  const bk = p.querySelector('.ebook')!;
  if (hasAnim('album_book', 'turn')) bk.appendChild(loopCanvas('album_book', 'turn', 2));
  else if (hasAnim('album_book', 'open')) bk.appendChild(spriteCanvas('album_book', 'open', 2));
  const cab = cabinetButton(s, () => openCabinet(s, () => openOreAlbum(g), () => g.refreshStats()));
  if (cab) p.querySelector('.ealbumhead')!.after(cab);
  const gal = galleryButton(s, () => openGallery(s, () => openOreAlbum(g)));
  if (gal) (cab ?? p.querySelector('.ealbumhead')!).after(gal);
  const box = p.querySelector('#ealbum')!;
  const first = !seenInit;
  ZONES.forEach((z, zi) => box.appendChild(zonePage(s, z, zi, first)));
  seenInit = true;
}

function zonePage(s: GameState, z: ZoneDef, zi: number, first: boolean): HTMLElement {
  const c = s.zoneOre[z.ore] || 0, gg = s.zoneGiga?.[z.ore] || 0;
  const lvl = zoneLevel(c);
  const found = c > 0;
  const done = pageDone(z, c, gg);
  const nextNeed = zoneNeed(lvl + 1), lo = zoneNeed(lvl);
  const frac = Math.min(1, (c - lo) / Math.max(1, nextNeed - lo));
  const el = document.createElement('section');
  el.className = 'epage' + (found ? '' : ' locked') + (done ? ' done' : '');
  el.style.setProperty('--zc', z.color);
  el.innerHTML = `<header><span class="big"></span>
    <div><h3>${found ? esc(z.oreName) : '???'} <small style="color:var(--dim)">· ${esc(z.name)}</small></h3>
      <div class="ezinfo">${found ? `${fmt(c)} Brocken${gg ? ` · ${gg} Riesenbrocken` : ''} · Sammel-Stufe ${lvl}` : 'Noch kein Brocken gefunden. Grabe tiefer!'}
        <small>${found ? `${esc(zoneBonusText(z, lvl + (done ? 1 : 0)))}${done ? ' (mit voller Seite)' : ''} · nächste Stufe bei ${fmt(nextNeed)}` : `Zone ${zi + 1}`}</small></div>
      ${found ? `<span class="bar"><i style="width:${(frac * 100).toFixed(1)}%"></i></span>` : ''}
    </div></header>
    <div class="stickers"></div>`;
  for (const k of ['tl', 'tr', 'bl', 'br']) if (hasAnim('album_deco', 'corner_' + k)) {
    const cc = spriteCanvas('album_deco', 'corner_' + k, 3);
    cc.className = 'ecorner ' + k;
    el.appendChild(cc);
  }
  const big = el.querySelector('.big')!;
  const bc = oreIcon(z, 'zone_ore_giga', '{ore}', 2);
  if (!found) bc.style.filter = 'brightness(0) opacity(.6)';
  big.appendChild(bc);
  const sb = el.querySelector('.stickers')!;
  STICKERS.forEach((st, i) => {
    const got = st.has(c, gg);
    const key = z.ore + ':' + st.id;
    const d = document.createElement('div');
    d.className = 'sticker' + (got ? ' got' : '') + (got && !first && !seenStickers.has(key) ? ' fresh' : '');
    if (got) seenStickers.add(key);
    // jeder Sticker klebt etwas schief, aber immer gleich
    d.style.setProperty('--tilt', `${(((zi * 7 + i * 13) % 9) - 4) * 1.2}deg`);
    const f = st.frac(c, gg);
    d.innerHTML = `<span class="sic"></span><b>${got || found ? esc(st.name) : '???'}</b>
      ${got ? '' : `<small>${esc(st.need)}</small><span class="sbar"><i style="width:${(f * 100).toFixed(0)}%"></i></span>`}`;
    const sc = st.sheet === 'zone_ore_giga' ? 1 : st.sheet === 'ore' ? 4 : 2;
    const sic = d.querySelector('.sic')!;
    const fr = got ? 'frame' : 'empty';
    if (hasAnim('album_sticker', fr)) { const bg = spriteCanvas('album_sticker', fr, 3); bg.className = 'sbg'; sic.appendChild(bg); }
    sic.appendChild(oreIcon(z, st.sheet, st.anim, sc));
    if (got && hasAnim('album_deco', 'tape') && i % 2 === 0) { const tp = spriteCanvas('album_deco', 'tape', 3); tp.className = 'stape'; d.appendChild(tp); }
    d.title = `${st.name}: ${st.need}`;
    sb.appendChild(d);
  });
  return el;
}

/** Für Tests/Statistik: Sticker gesamt. */
export function stickerCount(s: GameState): number {
  return ZONES.reduce((a, z) => a + stickersOf(s.zoneOre[z.ore] || 0, s.zoneGiga?.[z.ore] || 0), 0);
}

// ---------------------------------------------------------------- Erfolgs-Vitrine
/** Pixel-Pokal als Platzhalter (bis das Sprite "trophy" da ist). 12x14 Pixel. */
const CUP = [
  '..XXXXXXXX..',
  'XXHHHHHHHHXX',
  'X.XHHHHHHX.X',
  'X.XHHHHHMX.X',
  '.X.XHHHHMX.X',
  '..XXHHHMMXX.',
  '....XHMMX...',
  '.....XMX....',
  '.....XMX....',
  '....XXMXX...',
  '...XHHHMMX..',
  '..XXXXXXXXX.',
  '..XDDDDDDDX.',
  '..XXXXXXXXX.',
];
const MEDAL = [
  '.R.....R.',
  '.RR...RR.',
  '..RR.RR..',
  '...RRR...',
  '..XXXXX..',
  '.XHHHHMX.',
  'XHHHHHHMX',
  'XHHWHHHMX',
  'XHHHHHHMX',
  'XHHHHHMMX',
  '.XHHHMMX.',
  '..XXXXX..',
];
function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(f >= 1 ? v + (255 - v) * (f - 1) : v * f)));
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}
function pixelArt(rows: string[], color: string | null, scale: number, ribbon = '#c03a5a'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = rows[0].length * scale; c.height = rows.length * scale;
  const x = c.getContext('2d')!;
  const pal: Record<string, string> = color
    ? { X: shade(color, 0.35), H: color, M: shade(color, 0.7), W: '#ffffff', D: '#3c2412', R: ribbon }
    : { X: '#3a2a55', H: '#1c1030', M: '#1c1030', W: '#1c1030', D: '#2a1a40', R: '#2a1a40' };
  rows.forEach((r, yy) => [...r].forEach((ch, xx) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(xx * scale, yy * scale, scale, scale); } }));
  return c;
}
const TROPHY_ANIM = ['bronze', 'silber', 'gold', 'platin', 'diamant'];
export function trophyCanvas(tier: number, scale: number): HTMLCanvasElement {
  if (tier < 0) return hasAnim('trophy', 'leer') ? spriteCanvas('trophy', 'leer', scale) : pixelArt(CUP, null, scale * 2);
  if (hasAnim('trophy', TROPHY_ANIM[tier])) return tier >= 1 ? loopCanvas('trophy', TROPHY_ANIM[tier], scale) : spriteCanvas('trophy', TROPHY_ANIM[tier], scale);
  return pixelArt(CUP, TIERS[tier].color, scale * 2);
}
function medalCanvas(tier: number, scale: number): HTMLCanvasElement {
  return pixelArt(MEDAL, TIERS[tier].color, scale, ['#c03a5a', '#3a6ac0', '#3ac07a', '#c0a03a', '#8a3ac0'][tier]);
}

/** Vitrine: Pokal je Kategorie (Farbe = beste erreichte Stufe), Medaillen-Wand aller Erfolge nach Datum, Glanzstücke. */
export function renderVitrine(body: HTMLElement, s: GameState, c?: AchCtx) {
  const got = ACHIEVEMENTS.filter(a => s.ach[a.id]);
  const byCat = ACH_CATS.filter(c => c.id !== 'geheim' || got.some(a => a.cat === 'geheim'));
  const shelves: string[][] = [];
  const cups = byCat.map(cat => {
    const list = ACHIEVEMENTS.filter(a => a.cat === cat.id);
    const mine = list.filter(a => s.ach[a.id]);
    const best = mine.reduce((b, a) => Math.max(b, a.tier), -1);
    const t = best >= 0 ? TIERS[best] : null;
    return { cat, best, html: `<button class="trophy t${best} ${best < 0 ? 'none' : ''}" style="--c:${t?.color ?? '#5a4a70'}" data-tier="${best}" data-cat="${cat.id}"
      title="Ansehen: ${esc(cat.name)} (${mine.length} von ${list.length})"><span class="cup"></span>
      <b>${esc(cat.name)}</b><small>${mine.length}/${list.length}</small></button>` };
  });
  for (let i = 0; i < cups.length; i += 6) shelves.push(cups.slice(i, i + 6).map(c => c.html));
  const recent = [...got].sort((a, b) => s.ach[b.id] - s.ach[a.id]);
  const fresh = new Set(recent.slice(0, 3).map(a => a.id));
  const stars = got.filter(a => a.tier >= 3).sort((a, b) => b.tier - a.tier || s.ach[a.id] - s.ach[b.id]).slice(0, 8);
  const pctAll = ACHIEVEMENTS.length ? got.length / ACHIEVEMENTS.length : 0;
  const tierCount = TIERS.map((t, i) => `<span style="color:${t.color}">${t.name}: <b>${got.filter(a => a.tier === i).length}</b></span>`).join('');
  body.innerHTML = `
    <div class="vstats"><span class="vbig"></span><span class="vhint">Klick auf einen Pokal oder eine Medaille zum Ansehen</span><span>Erfolge: <b>${got.length} / ${ACHIEVEMENTS.length}</b> (${Math.round(pctAll * 100)} %)</span>${tierCount}</div>
    <div class="vitrine">
      ${shelves.map(row => `<div class="vshelf">${row.join('')}</div>`).join('')}
      <div class="vdetail"></div>
      <div class="vmedals" title="Alle Medaillen, neueste zuerst">${recent.length ? '' : '<small style="color:var(--dim)">Noch keine Medaillen. Erfolge landen hier.</small>'}</div>
    </div>
    ${stars.length ? `<h3>Glanzstücke</h3><div class="vstars">${stars.map(a => starRow(a, s)).join('')}</div>` : ''}`;
  const vb = body.querySelector('.vbig')!;
  if (hasAnim('vitrine', 'idle')) vb.appendChild(loopCanvas('vitrine', got.length ? 'idle' : 'empty', 2)); else vb.remove();
  const cupEls = body.querySelectorAll<HTMLElement>('.trophy');
  cupEls.forEach(el => el.querySelector('.cup')!.appendChild(trophyCanvas(Number(el.dataset.tier), 3)));
  const shelfImg = hasAnim('vitrine_shelf', 'wood');
  if (shelfImg) body.querySelectorAll<HTMLElement>('.vshelf').forEach(sh => {
    sh.classList.add('img');
    sh.style.setProperty('--shelf', `url(${spriteCanvas('vitrine_shelf', 'wood', 2).toDataURL()})`);
  });
  const wall = body.querySelector('.vmedals')!;
  for (const a of recent) {
    const m = document.createElement('span');
    m.className = 'medal' + (fresh.has(a.id) ? ' fresh' : '');
    m.dataset.cat = a.cat; m.dataset.id = a.id;
    m.title = `${a.name} (${TIERS[a.tier].name}) · ${a.desc} · ${new Date(s.ach[a.id]).toLocaleDateString('de-DE')}`;
    m.appendChild(medalCanvas(a.tier, 3));
    wall.appendChild(m);
  }
  body.querySelectorAll<HTMLElement>('.vstar .ic').forEach(el => el.appendChild(medalCanvas(Number(el.dataset.tier), 3)));
  // Interaktiv (Wunsch der Person): Pokal oder Medaille anklicken zeigt die Erfolge der Kategorie mit Fortschritt
  const detail = body.querySelector<HTMLElement>('.vdetail')!;
  let open = '';
  const show = (cat: string, focus?: string) => {
    if (open === cat && !focus) { open = ''; detail.innerHTML = ''; cupEls.forEach(e => e.classList.remove('sel')); return; }
    open = cat;
    cupEls.forEach(e => e.classList.toggle('sel', e.dataset.cat === cat));
    const info = ACH_CATS.find(x => x.id === cat);
    const list = ACHIEVEMENTS.filter(a => a.cat === cat && (s.ach[a.id] || !a.secret));
    const rows = list.map(a => {
      const has = !!s.ach[a.id], t = TIERS[a.tier];
      const p = has ? 1 : c ? achProgress(a, c) : 0;
      return `<div class="vrow ${has ? 'got' : 'open'} ${a.id === focus ? 'focus' : ''}" style="--c:${t.color}"><span class="ic" data-tier="${a.tier}" data-got="${has ? 1 : 0}"></span>
        <div><b>${esc(a.name)}</b> <small>${esc(t.name)}${has ? ' · ' + new Date(s.ach[a.id]).toLocaleDateString('de-DE') : ''}</small><small>${esc(a.desc)}</small>
        ${has ? '' : `<span class="vbar"><i style="width:${Math.round(p * 100)}%"></i></span>`}</div></div>`;
    }).join('');
    detail.innerHTML = `<div class="vdhead"><b>${esc(info?.name ?? cat)}</b><small>${list.filter(a => s.ach[a.id]).length} / ${list.length} geschafft</small><button class="vclose" title="Schließen">${zeichen('kreuz')}</button></div><div class="vrows">${rows}</div>`;
    detail.querySelectorAll<HTMLElement>('.vrow .ic').forEach(el => el.appendChild(el.dataset.got === '1' ? medalCanvas(Number(el.dataset.tier), 3) : pixelArt(MEDAL, null, 3)));
    detail.querySelector('.vclose')!.addEventListener('click', () => show(cat));
    (detail.querySelector('.vrow.focus') ?? detail).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  cupEls.forEach(el => el.addEventListener('click', () => show(el.dataset.cat!)));
  wall.querySelectorAll<HTMLElement>('.medal').forEach(el => el.addEventListener('click', () => show(el.dataset.cat!, el.dataset.id)));
}

function starRow(a: AchDef, s: GameState): string {
  const t = TIERS[a.tier];
  return `<div class="vstar" style="--c:${t.color}"><span class="ic" data-tier="${a.tier}"></span>
    <div><b>${esc(a.name)}</b> <small>${esc(t.name)} · ${new Date(s.ach[a.id]).toLocaleDateString('de-DE')}</small><small>${esc(a.desc)}</small></div></div>`;
}

