// Packs: Öffnen ohne Fenster (große Drops über dem Spiel) und das Kartenalbum mit Sets.
// Ablauf beim Öffnen: Pack fällt groß ins Bild -> man reißt es auf (wischen oder tippen, sonst reißt es von selbst)
// -> Lasche fliegt weg, Licht schießt raus -> Karten fliegen einzeln heraus und landen verdeckt
// -> seltene Karten zittern, Herzschlag, Enthüllung mit nach Seltenheit gestaffeltem Sound und Effekten.
import { __T } from '../lang/t';
import { numHtml } from './coinart';
import { drawSprite, hasAnim, hasSheet, sheets, spriteCanvas } from '../assets';
import { backTint } from '../data/cosmetics';
import { CARD_BY_ID, CARDS, cardOpen, RARITY, type CardDef, type CardIcon, type Rarity } from '../data/cards';
import { levelFor, levelProgress, MAX_LEVEL } from '../data/levels';
import {
  applyPity, betterKind, giftFor, nextGift, PACK_KINDS, pityDue, PITY_EPIC, PITY_LEG, RANK, rollPackCards, rollPackKind, SPECIAL_KINDS, stepPity, type PackKind,
} from '../data/packs';
import { slimCard, SLIM } from '../data/schlank';
import { SET_OF, SETS, setOwned, setTier } from '../data/sets';
import { fmt } from '../format';
import type { Game } from '../world/game';
import { packSfx, sfx } from '../sfx';
import { closeModal, esc, isModalOpen, openModal } from './modal';
import { isUnlocked } from '../data/unlocks';
import { noteMoment } from '../data/recap';
import { FUSE_COST, fuse, fusedOf, setAllShiny, shinyStars, spareCopies } from '../data/fusion';
import { addFuseButton, addShinyLook, fusionPanel, fuseAllScene } from './fusion';
import { Motes, softGlow } from './packfx';
import { addFullArt, fullArtOf, fullArtOwned, isFullArtPull } from '../data/fullart';
import { fullArtCard } from './fullart';
import { WELT_ARTEN, weltArt } from '../data/weltfx';
import { WELT_CARD, WELT_OF_CARD, WELT_PULL } from '../data/weltregel';
import { zeichen } from './zeichen';

export interface Pull {
  def: CardDef;
  before: number; after: number;            // Level vorher/nachher
  copiesBefore: number; copiesAfter: number; // Kopien vorher/nachher
  refund: number; holo: boolean;
  /** Runde 34: Doppelte verschmelzen von selbst (Fusionen dieses Packs, Sterne vorher/nachher, freie Kopien danach). */
  fuse?: { n: number; starsBefore: number; starsAfter: number; spare: number };
  /** Runde 37: Full-Art-Variante gezogen (`fullFirst` = die erste dieser Karte). */
  full?: boolean; fullFirst?: boolean;
}

const DUP_REFUND = 5;
const RARITIES: Rarity[] = ['common', 'rare', 'epic', 'legendary', 'mythic'];
const RGB: Record<Rarity, string> = { common: '185,195,207', rare: '90,170,255', epic: '200,110,255', legendary: '255,205,80', mythic: '255,111,174' };
const BANNER: Record<Rarity, string> = { common: '', rare: 'Selten!', epic: 'EPISCH!', legendary: 'LEGENDÄR!!', mythic: 'MYTHISCH!!!' };

/** Runde 10: Set-Fortschritt durch ein Pack (neue Karte in einer Reihe, Set komplett, Set-Stufe hoch). */
export interface SetChange { id: string; name: string; owned: number; total: number; tierBefore: number; tierAfter: number; ownedBefore: number }

export interface PackResult {
  kind: PackKind; pulls: Pull[];
  /** Pack-Nummer (wievieltes Pack insgesamt). */
  no: number;
  /** Sammel-Geschenk hat die Sorte verbessert. */
  gift: boolean;
  /** Glückszähler war voll: diese Seltenheit war sicher. */
  pity: Rarity | null;
  sets: SetChange[];
}

/** Öffnet ein Pack: würfelt Sorte und Karten, sammelt Kopien, Level steigt an den Schwellen 1, 3, 5, 10, 25 ... */
export function openPack(game: Game): PackResult {
  const s = game.s;
  if (s.packs <= 0) return { kind: 'normal', pulls: [], no: s.packsOpened, gift: false, pity: null, sets: [] };
  s.packs--;
  s.packsOpened++;
  const rolledKind = rollPackKind(game.st.luck);
  // Sammel-Geschenk: jedes 10./25./100./500. Pack ist mindestens Mond/Gold/Holo/Regenbogen
  // Runde 43c: Mythen-Pack aus dem Jackpot-Topf = Regenbogen-Pack, eine Karte mythisch (wenn die Tiefe es erlaubt)
  const myth = (s.gamble.mythPacks || 0) > 0;
  if (myth) s.gamble.mythPacks = (s.gamble.mythPacks || 0) - 1;
  const kind = betterKind(rolledKind, myth ? 'regen' : giftFor(s.packsOpened));
  const gift = kind !== rolledKind;
  const pulls: Pull[] = [];
  // Tiefen-Karten (Runde 11) erst ab Rekordtiefe
  const depth = Math.max(s.totals.maxDepth || 0, s.run?.maxDepth || 0);
  // Runde 48: Weltkarten erst, wenn ihre Welt schon besucht wurde
  const weltN = s.welt?.n || 0;
  const rolled = rollPackCards(kind, game.st.cardsPerPack, game.st.luck, Math.random, depth, weltN);
  // Versprochene Karte (z. B. Jäger beim ersten Monster) kommt sicher mit
  const promised = s.packPromise ? CARD_BY_ID[s.packPromise] : undefined;
  s.packPromise = '';
  if (promised && !rolled.some(r => r.def.id === promised.id)) rolled[rolled.length - 1] = { def: promised, holo: false };
  if (myth) {
    const pool = CARDS.filter(c => c.rarity === 'mythic' && cardOpen(c, depth, weltN));
    if (pool.length) rolled[0] = { def: pool[Math.floor(Math.random() * pool.length)], holo: false };
  }
  // Runde 48: Karte der aktuellen Welt. Fehlt sie noch, kommt sie sicher im nächsten Pack, sonst mit WELT_PULL.
  // Sie ersetzt die schwächste Karte (nie die versprochene). Vor dem ersten Weltenbruch passiert hier nichts.
  const art = weltArt(s), wc = art ? CARD_BY_ID[WELT_CARD[art.id]] : undefined;
  if (wc && !rolled.some(r => r.def.id === wc.id) && (!(s.cards[wc.id] > 0) || Math.random() < WELT_PULL)) {
    let low = -1;
    rolled.forEach((c, i) => { if (c.def.id !== promised?.id && (low < 0 || RANK[c.def.rarity] < RANK[rolled[low].def.rarity])) low = i; });
    if (low >= 0) rolled[low] = { def: wc, holo: rolled[low].holo };
  }
  // Glückszähler: zu lange Pech gehabt -> diese Karte ist sicher (die versprochene bleibt)
  const due = pityDue(s.packPity);
  const pity = applyPity(rolled, due, Math.random, promised?.id, depth, weltN) ? due : null;
  const setTiers = new Map(SETS.map(st => [st.id, { tier: setTier(st, s.cards), owned: setOwned(st, s.cards) }]));
  rolled.forEach(({ def, holo }, slot) => {
    const copiesBefore = s.cardCopies[def.id] || 0;
    const before = s.cards[def.id] || 0;
    const gain = holo ? 2 : 1;
    let refund = 0;
    let copiesAfter = copiesBefore;
    if (before >= MAX_LEVEL) refund = DUP_REFUND * gain * (holo ? 2 : 1); // ganz voll: Splitter statt Kopie
    else copiesAfter = copiesBefore + gain;
    const after = Math.max(before, levelFor(copiesAfter));
    s.cardCopies[def.id] = copiesAfter;
    s.cards[def.id] = after;
    s.shards += refund;
    const full = isFullArtPull(s.packsOpened, slot, def.id);
    pulls.push({ def, before, after, copiesBefore, copiesAfter, refund, holo, full, fullFirst: full && addFullArt(s, def.id) });
  });
  // Runde 34 (Wunsch der Person: nicht ständig mergen): Doppelte verschmelzen von selbst zu Shiny-Fortschritt.
  // Je Karte zählt das letzte Vorkommen im Pack (dort steht der Glanz-Balken), Sterne vorher/nachher fürs Aufdecken.
  if (isUnlocked(s, 'fusion')) {
    const seen = new Set<string>();
    for (let i = pulls.length - 1; i >= 0; i--) {
      const pl = pulls[i];
      if (seen.has(pl.def.id)) continue;
      seen.add(pl.def.id);
      const before = fusedOf(s, pl.def.id);
      const r = fuse(s, pl.def.id);
      pl.fuse = { n: r?.n ?? 0, starsBefore: shinyStars(before), starsAfter: shinyStars(r?.after ?? before), spare: spareCopies(s, pl.def.id) };
    }
  }
  const best = pulls.reduce((b, pl) => Math.max(b, RANK[pl.def.rarity]), 0);
  stepPity(s.packPity, best);
  const sets: SetChange[] = [];
  for (const st of SETS) {
    const b = setTiers.get(st.id)!;
    const tierAfter = setTier(st, s.cards), owned = setOwned(st, s.cards);
    if (tierAfter > b.tier || owned > b.owned) sets.push({ id: st.id, name: st.name, owned, total: st.cards.length, tierBefore: b.tier, tierAfter, ownedBefore: b.owned });
  }
  // Runde 8: seltene Karten sind beste Momente im Kernbruch-Rückblick
  for (const p of pulls) if (RANK[p.def.rarity] >= 2) noteMoment(s, 'pack', `${RARITY[p.def.rarity].name}: ${p.def.name}${p.holo ? ' (Holo)' : ''}`, RANK[p.def.rarity] === 3 ? 40 : 15, RARITY[p.def.rarity].color);
  for (const p of pulls) if (p.full) noteMoment(s, 'pack', `Full-Art: ${p.def.name}`, 45, '#7fe8d8');
  for (const c of sets) if (c.tierBefore === 0 && c.tierAfter > 0) noteMoment(s, 'pack', `Set komplett: ${c.name}`, 25, '#8fe3a8');
  for (const p of pulls) if (p.fuse && p.fuse.starsAfter > p.fuse.starsBefore) noteMoment(s, 'pack', `Shiny ${'★'.repeat(p.fuse.starsAfter)}: ${p.def.name}`, p.fuse.starsBefore ? 20 : 30, '#ff9ad8');
  game.refreshStats();
  return { kind, pulls, no: s.packsOpened, gift, pity, sets };
}

/** Kompatibel zum alten Aufruf (Dev-Konsole, Simulation). */
export function openOnePack(game: Game): Pull[] {
  return openPack(game).pulls;
}

/** Karten-Icon; fehlt das eigentliche Sprite noch, kommt der Ersatz. */
function iconCanvas(icon: CardIcon, scale: number): HTMLCanvasElement {
  if (icon.alt && !hasAnim(icon.sheet, icon.anim)) return spriteCanvas(icon.alt.sheet, icon.alt.anim, scale, icon.alt.tint);
  return spriteCanvas(icon.sheet, icon.anim, scale, icon.tint);
}

/**
 * Runde 33 (Wunsch der Person): neue Karten tragen im Album ein „NEU“, bis man das Album einmal mit ihnen gesehen hat.
 * Gesehene Karten nur im Browser (`kb-cards-seen`), nicht im Spielstand. Erster Aufruf: alles Vorhandene gilt als gesehen.
 */
const SEEN_KEY = 'kb-cards-seen';
let seenCache: Set<string> | null | undefined;
function readSeen(): Set<string> | null {
  if (seenCache !== undefined) return seenCache;
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    seenCache = raw ? new Set(JSON.parse(raw) as string[]) : null;
  } catch { seenCache = null; }
  return seenCache;
}
function loadSeen(owned: string[]): Set<string> {
  const seen = readSeen();
  if (seen) return new Set(seen);
  saveSeen(owned);
  return new Set(owned);
}
function saveSeen(ids: Iterable<string>) {
  seenCache = new Set(ids);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seenCache])); } catch { /* egal */ }
}
/** Wie viele gefundene Karten noch ein „NEU“ tragen (für den Packs-Knopf). Ohne Merkliste (erster Start): keine. */
export function unseenCards(owned: Record<string, number>): number {
  const seen = readSeen();
  if (!seen) return 0;
  let n = 0;
  for (const id in owned) if (owned[id] > 0 && !seen.has(id)) n++;
  return n;
}

/** Runde 48: Farbe der Welt einer Weltkarte als „r,g,b“ (sonst ''). */
export function weltRgb(id: string): string {
  const w = WELT_ARTEN.find(a => a.id === WELT_OF_CARD[id]);
  if (!w) return '';
  const h = w.color.replace('#', '');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
}

/** Karte fürs Album im großen Karten-Look (wie auf der Pack-Bühne), nur kleiner. Unbekannte Karten: dunkel, Schattenriss, „???“. */
function albumCard(def: CardDef, copies: number, level: number, game?: Game, fresh = false): HTMLElement {
  const known = level > 0;
  const fz = game ? fusedOf(game.s, def.id) : 0;
  const el = bigCard(def, copies, level, ALBUM_U, false, shinyStars(fz));
  el.classList.add('acard');
  if (!known) {
    el.classList.add('unknown');
    el.querySelector('.pn')!.textContent = '???';
    el.querySelector('.pl')!.textContent = '';
    el.querySelector('.pc')!.textContent = '';
    // Runde 33 (Wunsch der Person): fehlende Karte = schwarzer Schattenriss mit „?“ in der Mitte
    el.querySelector('.pi')!.insertAdjacentHTML('beforeend', '<i class="qmark">?</i>');
    el.querySelector('.pe')!.innerHTML = `<b style="color:${RARITY[def.rarity].color}">${esc(__T(def.kind))}</b>${def.minDepth && game && Math.max(game.s.totals.maxDepth || 0, game.s.run?.maxDepth || 0) < def.minDepth ? `Tiefen-Karte: erst ab ${def.minDepth} m in Packs` : 'Noch nicht gefunden'}`;
  } else {
    const pr = levelProgress(copies);
    el.title = pr.next ? `${pr.have} von ${pr.next} Kopien bis Level ${level + 1}` : 'höchstes Level';
    if (game && isUnlocked(game.s, 'fusion')) addFuseButton(el, game, def);
    if (fresh) { el.classList.add('fresh'); el.insertAdjacentHTML('beforeend', '<span class="newtag">NEU</span>'); }
  }
  requestAnimationFrame(() => fitCard(el));
  return el;
}
/** Bildschirm-Pixel je Sprite-Pixel im Album (das Fenster wächst über die UI-Größe mit). */
const ALBUM_U = 4;

export function cardUnit(n: number, vh = 0.44): number {
  // kleine Bildschirme (z. B. 1280x720): Karten anteilig größer, damit die Schrift lesbar bleibt
  if (window.innerHeight < 1000) vh *= 1.18;
  const byH = (window.innerHeight * vh) / 56;
  const byW = (window.innerWidth * 0.92) / (Math.max(1, n) * 43);
  return Math.max(3, Math.floor(Math.min(byH, byW)));
}

/** Spielt eine Sprite-Animation in einem eigenen Canvas ab, solange es im Dokument hängt. */
export function loopCanvas(sheet: string, anim: string, scale: number): HTMLCanvasElement {
  const c = spriteCanvas(sheet, anim, scale);
  const cx = c.getContext('2d')!;
  cx.imageSmoothingEnabled = false;
  const t0 = performance.now();
  const loop = () => {
    if (!c.isConnected && performance.now() - t0 > 3000) return;
    cx.clearRect(0, 0, c.width, c.height);
    drawSprite(cx, sheet, anim, (performance.now() - t0) / 1000, c.width / 2, c.height / 2, { scale });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return c;
}

/**
 * Große Karte für die Pack-Bühne, gebaut aus dem Sprite `card_frame` (40x56):
 * alle Karten sind gleich groß, es gibt keinen Kasten drumherum, das Spiel scheint zwischen den Karten durch.
 * `u` = Bildschirm-Pixel je Sprite-Pixel. Aufbau: Bild im Fenster, Name im Streifen, Wirkung im Textfeld, Kopien-Balken unten.
 */
export function bigCard(def: CardDef, copies: number, level: number, u: number, holo = false, stars = 0): HTMLElement {
  const el = document.createElement('div');
  el.className = `pcard r-${def.rarity}${holo ? ' holo' : ''}${stars ? ' shiny' : ''}`;
  el.style.setProperty('--u', u + 'px');
  // Runde 48: Weltkarten leuchten in der Farbe ihrer Welt (Strahlen hinter dem Bild, weicher Schein)
  const wcol = weltRgb(def.id);
  if (wcol) { el.classList.add('wk'); el.style.setProperty('--rc0', wcol); }
  const r = RARITY[def.rarity];
  const pr = levelProgress(copies);
  const lvl = Math.max(1, level);
  const nameFs = Math.min(2.9, 30 / (def.name.length * 0.82));
  // Wirkungstext so groß wie möglich: kurze Texte groß, lange kleiner, damit alles ins Textfeld passt
  const fx = def.effect(lvl);
  const fxFs = Math.max(1.9, Math.min(3.2, Math.sqrt(430 / Math.max(1, fx.length))));
  // Seltenheit zeigt schon die Rahmenfarbe; im Textfeld steht nur die Art (passt auch bei kleinen Karten ganz rein)
  const kind = __T(def.kind);
  const kindFs = Math.min(2, 28 / (kind.length * 0.8));
  el.innerHTML = `<span class="pl">Lv ${lvl}</span><span class="pc">${pr.next ? `${pr.have}/${pr.next}` : 'MAX'}</span>
    <span class="pi"></span>
    <span class="pn" style="font-size:calc(${nameFs.toFixed(2)} * var(--u))">${esc(def.name)}</span>
    <span class="pe" style="font-size:max(12px, calc(${fxFs.toFixed(2)} * var(--u)))"><b style="color:${r.color};font-size:max(9px, calc(${kindFs.toFixed(2)} * var(--u)))" title="${esc(r.name)}">${esc(kind)}</b>${esc(fx)}</span>
    <span class="pb${pr.next ? '' : ' max'}"><i style="width:${Math.round((pr.next ? pr.frac : 1) * 100)}%"></i></span>`;
  el.prepend(spriteCanvas('card_frame', def.rarity, u));
  const probe = iconCanvas(def.icon, 1);
  const s = Math.max(1, Math.floor(Math.min((26 * u) / probe.width, ((def.icon.sheet === 'card_art' ? 20 : 19) * u) / probe.height)));
  // Kartenbild lebt: hat das Sprite mehrere Bilder, läuft die Animation; sonst wippt es sacht (CSS)
  const ic = def.icon, live = !ic.tint && hasAnim(ic.sheet, ic.anim) && (sheets[ic.sheet]?.animations[ic.anim]?.frames.length ?? 0) > 1;
  const pi = el.querySelector('.pi')!;
  // Runde 13: lebendiger Hintergrund im Bildfenster je Seltenheit (Licht, Strahlen, Funkel-Sterne), Glanz über der ganzen Karte
  pi.insertAdjacentHTML('afterbegin', `<i class="pibg"></i>${RANK[def.rarity] >= 1 ? '<i class="tw t1"></i><i class="tw t2"></i><i class="tw t3"></i>' : ''}`);
  pi.appendChild(live ? loopCanvas(ic.sheet, ic.anim, s) : iconCanvas(ic, s));
  if (!live) pi.classList.add('bob');
  pi.insertAdjacentHTML('beforeend', '<i class="glint"></i>');
  if (RANK[def.rarity] >= 2) el.insertAdjacentHTML('beforeend', '<i class="psheen"></i>');
  if (holo && hasAnim('card_holo', 'holo')) {
    const foil = loopCanvas('card_holo', 'holo', u);
    foil.className = 'pfoil';
    el.appendChild(foil);
  }
  if (stars) addShinyLook(el, stars, u);
  return el;
}

/** Passt den Wirkungstext ein, sobald die Karte im Dokument hängt: Schrift schrumpft, bis nichts mehr abgeschnitten ist. */
export function fitCard(card: HTMLElement) {
  const pe = card.querySelector<HTMLElement>('.pe');
  if (!pe) return;
  let fs = parseFloat(getComputedStyle(pe).fontSize);
  for (let i = 0; i < 14 && fs > 10 && pe.scrollHeight > pe.clientHeight + 1; i++) {
    fs = Math.max(10, fs * 0.93);
    pe.style.fontSize = fs + 'px';
  }
}

// ---------------------------------------------------------------- Effekte
const CONFETTI: Record<Rarity | 'all', string[]> = {
  all: ['#f29ac8', '#ffd166', '#8fd3ff', '#8fe3a8', '#c77dff', '#ffffff'],
  common: ['#b9c3cf', '#ffffff', '#8a92a8'],
  rare: ['#5ab0ff', '#bfe0ff', '#ffffff', '#3ff0dc'],
  epic: ['#c77dff', '#ecc4ff', '#ff4fb4', '#ffffff'],
  legendary: ['#ffd04d', '#fff3a8', '#ffffff', '#ff8a4c', '#ffc94a'],
  mythic: ['#ff6fae', '#ffc2de', '#b89aff', '#8ff0e8', '#ffffff'],
};

/** Pixel-Konfetti; Sterne (aus sparkle.png) mischen sich bei seltenen Karten mit rein. */
export function confetti(x: number, y: number, n: number, rar: Rarity | 'all' | string[] = 'all', stars = 0, power = 1) {
  const cols = typeof rar === 'string' ? CONFETTI[rar] : rar;
  const sc = Math.max(1, Math.min(2.2, window.innerHeight / 720));
  for (let i = 0; i < n + stars; i++) {
    const star = i >= n;
    const d = star && hasSheet('sparkle') ? spriteCanvas('sparkle', 'star', Math.round(3 * sc)) : document.createElement('div');
    d.className = star ? 'confetti star' : 'confetti';
    if (!star) {
      d.style.background = cols[i % cols.length];
      const sz = Math.round((4 + Math.floor(Math.random() * 3) * 2) * sc);
      d.style.width = d.style.height = sz + 'px';
    }
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    document.body.appendChild(d);
    const a = Math.random() * Math.PI * 2, sp = (120 + Math.random() * (star ? 380 : 280)) * sc * power;
    const dx = Math.cos(a) * sp, dy = Math.sin(a) * sp - 140 * sc;
    d.animate([
      { transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.7}px,${dy * 0.7}px) rotate(${Math.random() * 360}deg) scale(${star ? 1.4 : 1})`, opacity: 1, offset: 0.35 },
      { transform: `translate(${dx}px,${dy + 320 * sc}px) rotate(${Math.random() * 720}deg) scale(.6)`, opacity: 0 },
    ], { duration: 1300 + Math.random() * 700, easing: 'cubic-bezier(.2,.6,.4,1)' }).onfinish = () => d.remove();
  }
}

/** Runde 13: kein harter Blitz mehr, sondern ein weicher Lichtschein aus der Mitte (kein Blinken). */
export function flashScreen(color: string, ms = 350, strength = 0.85, x?: number, y?: number) {
  softGlow(color, ms, strength, x, y);
}

export function shake(el: HTMLElement, strong = false) {
  el.classList.remove('quake', 'quake2'); void el.offsetWidth;
  el.classList.add(strong ? 'quake2' : 'quake');
  setTimeout(() => el.classList.remove('quake', 'quake2'), strong ? 700 : 450);
}

/** Großer Schriftzug über der Szene ("EPISCH!", "GOLD-PACK!"). */
export function banner(host: HTMLElement, text: string, rgb: string, big = false) {
  const b = document.createElement('div');
  b.className = 'banner' + (big ? ' big' : '');
  b.textContent = text;
  b.style.setProperty('--rc', rgb);
  host.appendChild(b);
  setTimeout(() => b.remove(), big ? 2200 : 1500);
}

/** Lauf-Glanz über einem Pack-Sprite (shine-Animation), bis das Canvas weg ist. */
function animatedPack(anim: string, scale: number): HTMLCanvasElement {
  return hasAnim('pack', 'shine' + anim) ? loopCanvas('pack', 'shine' + anim, scale) : spriteCanvas('pack', 'closed' + anim, scale);
}

/** Papierfarben je Pack-Sorte (für die Fetzen beim Aufreißen). */
const PAPER: Record<PackKind, string[]> = {
  normal: ['#b56bff', '#d9a8ff', '#ff6ad5', '#8f4fd0', '#fff2c8'],
  moon: ['#8fb4ff', '#d6e4ff', '#5a6fd0', '#fff2c8', '#b9c3cf'],
  gold: ['#ffd04d', '#fff3a8', '#e09a2a', '#ffffff', '#ff8a4c'],
  holo: ['#ff4fb4', '#ffd04d', '#5cf07a', '#3ff0dc', '#bd6bff', '#ffffff'],
  regen: ['#ff4f6a', '#ff9a3c', '#ffe14d', '#5cf07a', '#3fc0ff', '#bd6bff', '#ffffff'],
};
/** Reiß-Geräusch: das Regenbogen-Pack klingt wie ein Holo-Pack. */
const tearKind = (k: PackKind) => (k === 'regen' ? 'holo' : k);

/** Runde 10: Glückszähler und nächstes Geschenk als kleine Leiste (Pack-Bühne und Album). */
export function luckStrip(s: Game['s'], big = false): string {
  const p = s.packPity;
  const ep = Math.min(1, p.epic / (PITY_EPIC - 1)), lg = Math.min(1, p.leg / (PITY_LEG - 1));
  const g = nextGift(s.packsOpened);
  const gk = PACK_KINDS[g.kind];
  const bar = (f: number, rgb: string, label: string, left: number) =>
    `<span class="luckbar${f >= 1 ? ' full' : ''}" style="--rc:${rgb}" title="${esc(label)}"><i style="width:${Math.round(f * 100)}%"></i><b>${esc(label)}</b><em>${left <= 1 ? 'nächstes sicher!' : `noch ${left}`}</em></span>`;
  return `<div class="luckstrip${big ? ' big' : ''}">
    ${bar(ep, RGB.epic, 'Episch-Glück', PITY_EPIC - p.epic)}
    ${bar(lg, RGB.legendary, 'Legendär-Glück', PITY_LEG - p.leg)}
    <span class="giftnext" style="--rc:${gk.color}">${zeichen('geschenk')} ${g.left <= 1 ? 'Nächstes Pack' : `In ${g.left} Packs`}: <b>${esc(gk.name)}</b></span>
  </div>`;
}

/**
 * Das Pack als ein Canvas, das seinen Zustand selbst zeichnet:
 * zu (mit Lauf-Glanz) -> der Riss wandert Bild für Bild über die Oberkante (tearline) -> offen (open).
 */
function tearPack(anim: string, scale: number): { c: HTMLCanvasElement; set(p: number): void; open(): void } {
  const c = spriteCanvas('pack', 'closed' + anim, scale);
  const cx = c.getContext('2d')!;
  cx.imageSmoothingEnabled = false;
  const steps = sheets.pack?.animations['tearline' + anim]?.frames.length ?? 0;
  const t0 = performance.now();
  let prog = 0, open = false;
  const loop = () => {
    if (!c.isConnected && performance.now() - t0 > 3000) return;
    const t = (performance.now() - t0) / 1000;
    cx.clearRect(0, 0, c.width, c.height);
    const o = { scale };
    if (open && hasAnim('pack', 'open' + anim)) drawSprite(cx, 'pack', 'open' + anim, t, c.width / 2, c.height / 2, o);
    else if (prog > 0 && steps) drawSprite(cx, 'pack', 'tearline' + anim, 0, c.width / 2, c.height / 2, { scale, frame: Math.min(steps - 1, Math.floor(prog * steps)) });
    else drawSprite(cx, 'pack', (hasAnim('pack', 'shine' + anim) ? 'shine' : 'closed') + anim, t, c.width / 2, c.height / 2, o);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return { c, set: p => { prog = p; }, open: () => { open = true; } };
}

function tagFor(p: Pull): string {
  const h = (p.holo ? '<span class="tag holo">HOLO ×2</span>' : '') + (p.full ? `<span class="tag fa">${p.fullFirst && p.before > 0 ? 'NEU: ' : ''}FULL ART</span>` : '');
  if (p.refund) return `${h}<span class="tag dup">Max · +${p.refund} Splitter</span>`;
  if (p.before === 0) return `<span class="tag">NEU!</span>${h}`;
  if (p.after > p.before) return `<span class="tag up2">LEVEL ${p.after}!</span>${h}`;
  return `<span class="tag dup">+${p.copiesAfter - p.copiesBefore} Kopie${p.copiesAfter - p.copiesBefore > 1 ? 'n' : ''}</span>${h}`;
}

/** Sprite-Explosion (fx_burst) groß über einer Karte, falls die Grafik da ist. */
function burstFx(cx: number, cy: number, rar: Rarity) {
  if (!hasAnim('fx_burst', rar)) return;
  const scale = Math.max(4, Math.round(window.innerHeight / 120)) * (rar === 'legendary' ? 2 : 1);
  const c = document.createElement('canvas');
  c.width = c.height = 48 * scale;
  c.className = 'fxburst';
  c.style.left = cx - c.width / 2 + 'px';
  c.style.top = cy - c.height / 2 + 'px';
  document.body.appendChild(c);
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  const t0 = performance.now();
  const loop = () => {
    const t = (performance.now() - t0) / 1000;
    if (t > 0.6) return c.remove();
    x.clearRect(0, 0, c.width, c.height);
    drawSprite(x, 'fx_burst', rar, 0, c.width / 2, c.height / 2, { scale, frame: Math.floor(t * 10) });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------- Menü (Album)
/** Runde 13: welche Album-Karten gezeigt werden (gemerkt für die Sitzung). */
let albumFilter: 'all' | 'have' | 'miss' | 'full' = 'all';

/** Album zeigt nur Karten, die es in dieser Fassung gibt. */
const KARTEN = CARDS.filter(c => slimCard(c.id));

export function openPackMenu(game: Game) {
  const s = game.s;
  const { have, cost } = game.packProgress();
  const ownedIds = KARTEN.filter(c => s.cards[c.id]).map(c => c.id);
  const owned = ownedIds.length;
  const seen = loadSeen(ownedIds);
  const fresh = (id: string) => !!s.cards[id] && !seen.has(id);
  const freshN = ownedIds.filter(fresh).length;
  saveSeen([...seen, ...ownedIds]);
  const maxed = KARTEN.filter(c => (s.cards[c.id] || 0) >= MAX_LEVEL).length;
  const inSet = new Set(SETS.flatMap(st => st.cards));
  const groups = SETS.map(st => ({ st, cards: st.cards.map(id => CARD_BY_ID[id]).filter(Boolean) }));
  const loose = KARTEN.filter(c => !inSet.has(c.id));
  const setsDone = SETS.filter(st => setTier(st, s.cards) > 0).length;
  // Sammel-Fortschritt je Seltenheit
  const rar = RARITIES.map(r => {
    const all = KARTEN.filter(c => c.rarity === r);
    if (!all.length) return '';
    return `<span class="rarchip" style="--rc:${RGB[r]}" title="${esc(RARITY[r].name)}"><i></i>${all.filter(c => s.cards[c.id]).length}/${all.length}</span>`;
  }).join('');
  const chip = (id: string, name: string, n: number, total: number, tier: number) =>
    `<button class="setchip${tier ? ' done' : n === total ? ' full' : ''}" data-set="${id}" title="${esc(name)}: ${n} von ${total}${tier ? ` · Stufe ${tier}` : ''}">
      <b>${esc(name)}</b><span class="mbar"><i style="width:${Math.round((n / Math.max(1, total)) * 100)}%"></i></span><em>${tier ? `${zeichen('stern')}${tier}` : `${n}/${total}`}</em></button>`;
  const p = openModal(`
    <h2>Booster-Packs</h2>
    <div class="packhead">
      <span class="pkimg"></span>
      <div class="pkmain">
        <div class="pkcount"><b>${s.packs}</b> ${s.packs === 1 ? 'Pack' : 'Packs'} bereit</div>
        <div class="row"><button class="primary" id="p-open" ${s.packs ? '' : 'disabled'}>Öffnen</button>
          ${s.packs > 1 ? `<button id="p-all">Alle öffnen (${Math.min(s.packs, 50)})</button>` : ''}</div>
        <div class="row pkprog"><span class="bar"><i style="width:${Math.min(100, (have / cost) * 100)}%"></i></span>
        <span style="color:var(--shard)">${numHtml(have)} / ${numHtml(cost)} bis zum nächsten</span></div>
      </div>
      ${luckStrip(s, true)}
    </div>
    <details class="packinfo"><summary>Wie funktionieren Packs?</summary>
      <p>Pack-Splitter kommen aus den Stern-Fächern im Nagelbrett, aus Splitter-Blöcken und aus jedem geschafften Würfel.</p>
      <div class="packodds">Mit Glück wird ein Pack zum <b style="color:rgb(${PACK_KINDS.moon.color})">Mond-Pack</b> (+1 Karte),
      <b style="color:rgb(${PACK_KINDS.gold.color})">Gold-Pack</b> (+1, mind. selten) oder
      <b class="rainbow">Holo-Pack</b> (+2, mind. episch), ganz selten sogar zum <b class="rainbow">Regenbogen-Pack</b> (+2, mind. legendär). Jede Karte kann <b class="rainbow">Holo</b> sein und zählt dann doppelt.</div>
      <div class="packodds">Pech hat ein Ende: nach ${PITY_EPIC} Packs ohne epische Karte ist eine sicher, nach ${PITY_LEG} ohne legendäre ebenso. Jedes 10. Pack ist ein Geschenk (Mond, jedes 25. Gold, jedes 100. Holo).</div>
      <p>Kopien heben das Level (1, 3, 5, 10, 25, 50 …). Set = ganze Reihe mindestens Level X, gibt Bonus-Stufe X.</p>
    </details>
    ${isUnlocked(s, 'fusion') ? fusionPanel(s) : ''}
    <div class="albumnav">
      <div class="albumtop">
        <h3>Kartenalbum</h3>
        <span class="colbar" title="${owned} von ${KARTEN.length} Karten gefunden"><i style="width:${Math.round((owned / KARTEN.length) * 100)}%"></i><b>${owned} / ${KARTEN.length}</b></span>
        ${freshN ? `<span class="newtag inline">${freshN} NEU</span>` : ''}
        ${rar}
        <span class="colstat">Sets ${setsDone}/${SETS.length}${maxed ? ` · MAX ${maxed}` : ''}</span>
      </div>
      <div class="albumtools">
        <div class="seg albumfilter">${([['all', 'Alle'], ['have', 'Gefunden'], ['miss', 'Fehlt noch']] as const).map(([v, l]) => `<button data-f="${v}" class="${albumFilter === v ? 'on' : ''}">${l}</button>`).join('')}<button data-f="full" class="fabtn${albumFilter === 'full' ? ' on' : ''}" title="Full-Art-Karten: ganz seltene Fassung einer Karte mit großem Bild">Full-Art ${fullArtOwned(s)}/${KARTEN.length}</button></div>
        <div class="setchips">${groups.map(({ st }) => chip(st.id, st.name, setOwned(st, s.cards), st.cards.length, setTier(st, s.cards))).join('')}${loose.length ? chip('_loose', 'Weitere', loose.filter(c => s.cards[c.id]).length, loose.length, 0) : ''}</div>
      </div>
    </div>
    <div id="album" class="f-${albumFilter}"></div>`);
  p.querySelector('.pkimg')!.appendChild(animatedPack('', 3));
  const album = p.querySelector<HTMLElement>('#album')!;
  for (const { st, cards } of groups) {
    const tier = setTier(st, s.cards);
    const n = setOwned(st, s.cards);
    const row = document.createElement('section');
    const allShiny = isUnlocked(s, 'fusion') && setAllShiny(st, s.fused);
    row.className = 'setrow' + (tier ? ' done' : '') + (allShiny ? ' shinyset' : '') + (n === 0 ? ' empty' : '');
    row.dataset.set = st.id;
    row.innerHTML = `<header><b>${esc(st.name)}</b><span class="setbar"><i style="width:${Math.round((n / st.cards.length) * 100)}%"></i></span><span class="setn">${n}/${st.cards.length}</span>
      <span class="setstar">${tier ? `${zeichen('stern')} Stufe ${tier}` : 'unvollständig'}${allShiny ? ' <b class="rainbow">' + zeichen('funke') + ' Shiny-Set +20 %</b>' : ''}</span>
      <span class="setfx">${tier ? esc(st.text(tier)) + ` · nächste Stufe (alle Lv ${tier + 1}): ${esc(st.text(tier + 1))}` : `Volle Reihe: ${esc(st.text(1))}`}${SLIM && !s.kern.count && st.id !== 'helden' ? ' · wirkt ab dem 2. Lauf' : ''}</span></header>
      <div class="cards"></div>`;
    const box = row.querySelector('.cards')!;
    for (const c of cards) box.appendChild(albumCard(c, s.cardCopies[c.id] || 0, s.cards[c.id] || 0, game, fresh(c.id)));
    album.appendChild(row);
  }
  if (loose.length) {
    const row = document.createElement('section');
    row.className = 'setrow';
    row.dataset.set = '_loose';
    row.innerHTML = '<header><b>Weitere Karten</b></header><div class="cards"></div>';
    for (const c of loose) row.querySelector('.cards')!.appendChild(albumCard(c, s.cardCopies[c.id] || 0, s.cards[c.id] || 0, game, fresh(c.id)));
    album.appendChild(row);
  }
  // Runde 37: eigene Seite für Full-Art-Karten (gefundene mit Bild, fehlende als Schattenriss)
  const faRow = document.createElement('section');
  faRow.className = 'setrow farow';
  faRow.dataset.set = '_full';
  const faN = fullArtOwned(s);
  faRow.innerHTML = `<header><b>Full-Art-Karten</b><span class="setbar"><i style="width:${Math.round((faN / KARTEN.length) * 100)}%"></i></span><span class="setn">${faN}/${KARTEN.length}</span>
    <span class="setfx">Ganz selten ist eine Karte im Pack eine Full-Art-Fassung mit großem Bild. Sie zählt wie eine normale Kopie, ist aber ein Sammelstück.</span></header><div class="cards"></div>`;
  const faBox = faRow.querySelector('.cards')!;
  for (const c of KARTEN) {
    const n = fullArtOf(s, c.id);
    const el = fullArtCard(c, s.cards[c.id] || 1, ALBUM_U);
    el.classList.add('acard');
    if (!n) {
      el.classList.add('unknown');
      el.querySelector('.faname')!.textContent = '???';
      el.querySelector('.pl')!.textContent = '';
      el.insertAdjacentHTML('beforeend', '<i class="qmark">?</i>');
      el.title = s.cards[c.id] ? `${c.name}: Full-Art noch nicht gefunden` : 'Noch nicht gefunden';
    } else if (n > 1) el.insertAdjacentHTML('beforeend', `<span class="facount">×${n}</span>`);
    faBox.appendChild(el);
  }
  album.prepend(faRow);
  // Filter: Alle / Gefunden / Fehlt noch / Full-Art (Reihen ohne passende Karte klappen weg)
  const applyFilter = () => {
    album.className = 'f-' + albumFilter;
    for (const row of album.querySelectorAll<HTMLElement>('.setrow')) {
      if (row === faRow || albumFilter === 'full') { row.hidden = (row === faRow) !== (albumFilter === 'full'); continue; }
      const cs = [...row.querySelectorAll('.acard')];
      const any = cs.some(c => albumFilter === 'all' || (albumFilter === 'miss') === c.classList.contains('unknown'));
      row.hidden = !any;
    }
    for (const b of p.querySelectorAll<HTMLElement>('.albumfilter button')) b.classList.toggle('on', b.dataset.f === albumFilter);
    p.querySelector<HTMLElement>('.setchips')!.hidden = albumFilter === 'full';
  };
  applyFilter();
  p.querySelector('.albumfilter')!.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-f]');
    if (!b) return;
    albumFilter = b.dataset.f as typeof albumFilter;
    packSfx('page', 1.1);
    applyFilter();
  });
  // Set-Knöpfe springen zur Reihe (die Navigation bleibt oben kleben)
  p.querySelector('.setchips')!.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-set]');
    if (!b) return;
    let row = album.querySelector<HTMLElement>(`.setrow[data-set="${b.dataset.set}"]`);
    if (row?.hidden) { albumFilter = 'all'; applyFilter(); row = album.querySelector<HTMLElement>(`.setrow[data-set="${b.dataset.set}"]`); }
    if (!row) return;
    packSfx('page');
    const nav = p.querySelector<HTMLElement>('.albumnav')!;
    p.scrollTo({ top: row.offsetTop - nav.offsetHeight - 8, behavior: 'smooth' });
    row.classList.remove('jump'); void row.offsetWidth; row.classList.add('jump');
  });
  p.querySelector('#f-all')?.addEventListener('click', () => fuseAllScene(game));
  const fzi = p.querySelector('.fz-ico');
  if (fzi) fzi.appendChild(hasAnim('card_fusion', 'ready') ? loopCanvas('card_fusion', 'ready', 2) : document.createTextNode('✦'));
  p.querySelector('#p-open')?.addEventListener('click', () => openingScene(game));
  p.querySelector('#p-all')?.addEventListener('click', () => openAll(game));
}

// ---------------------------------------------------------------- Bühne ohne Fenster
let stageEl: HTMLElement | null = null;

/** Vollbild-Bühne über dem Spiel: kein Fenster, nur abgedunkelter Hintergrund und große Drops. */
export function makeStage(cls: string): HTMLElement {
  if (isModalOpen()) closeModal();
  stageEl?.remove();
  const st = document.createElement('div');
  st.className = 'packstage ' + cls;
  st.setAttribute('role', 'dialog');
  st.setAttribute('aria-modal', 'true');
  st.setAttribute('aria-label', 'Pack öffnen');
  document.body.appendChild(st);
  stageEl = st;
  requestAnimationFrame(() => st.classList.add('on'));
  return st;
}

export function closeStage(then?: () => void) {
  const st = stageEl;
  stageEl = null;
  if (!st) return then?.();
  st.classList.remove('on');
  st.classList.add('off');
  setTimeout(() => st.remove(), 250);
  then?.();
}

/** Ist gerade eine Pack-Bühne offen? (für Tastatur-Kürzel im Spiel) */
export function isPackStageOpen() {
  return !!stageEl;
}

if (typeof document !== 'undefined') document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !stageEl || !stageEl.classList.contains('finished')) return;
  closeStage();
});

/** Pixelgröße eines Pack-Sprites, sodass es etwa `vh` der Fensterhöhe füllt. */
function packScale(vh: number): number {
  const fh = 44; // Pack-Sprites sind 32x44
  return Math.max(4, Math.round((window.innerHeight * vh) / fh));
}

// ---------------------------------------------------------------- Runde 10: Set-Fortschritt
function setTags(sets: SetChange[]): string {
  return sets.map(c => c.tierAfter > c.tierBefore
    ? `<span class="tag settag done">${c.tierBefore ? `${esc(c.name)}: Stufe ${c.tierAfter}` : `${esc(c.name)} komplett!`}</span>`
    : `<span class="tag settag">${esc(c.name)} ${c.owned}/${c.total}</span>`).join('');
}

/** Großer Moment, wenn ein Set voll wird oder eine Set-Stufe steigt (nacheinander, nicht alle auf einmal). */
function celebrateSets(scene: HTMLElement, sets: SetChange[], delay: number) {
  const big = sets.filter(c => c.tierAfter > c.tierBefore).sort((a, b) => a.tierBefore - b.tierBefore);
  big.forEach((c, i) => setTimeout(() => {
    if (!scene.isConnected) return;
    const first = c.tierBefore === 0;
    sfx(first ? 'chime' : 'win', first ? 1 : 1.1);
    if (first) setTimeout(() => sfx('epic'), 300);
    banner(scene, first ? `SET KOMPLETT: ${c.name.toUpperCase()}!` : `${c.name.toUpperCase()}: STUFE ${c.tierAfter}!`, '143,227,168', first);
    flashScreen('#8fe3a8', 350, 0.4);
    confetti(window.innerWidth / 2, window.innerHeight * 0.35, first ? 110 : 50, ['#8fe3a8', '#ffd04d', '#ffffff', '#5cf07a'], first ? 14 : 6, first ? 1.3 : 1);
  }, delay + i * 1500));
}

// ---------------------------------------------------------------- Öffnen
function openingScene(game: Game) {
  const res = openPack(game);
  const { kind, pulls, gift, pity } = res;
  if (!pulls.length) return openPackMenu(game);
  const pk0 = PACK_KINDS[kind];
  const best = pulls.reduce((b, pl) => Math.max(b, RANK[pl.def.rarity]), 0);
  const anim = hasAnim('pack', 'closed' + pk0.anim) ? pk0.anim : '';
  const scene = makeStage(`k-${kind}`);
  scene.innerHTML = `<div class="dim"></div>
    <div class="hint">${kind === 'normal' ? 'Klicken oder über das Pack wischen!' : esc(pk0.name) + '!'}</div>
    <div class="packno"><span>Pack Nr. ${fmt(res.no)}</span>${gift ? `<span class="gifttag" style="--rc:${pk0.color}">${zeichen('geschenk')} Sammel-Geschenk</span>` : ''}${pity ? `<span class="gifttag pity" style="--rc:${RGB[pity]}">${zeichen('stern')} Glück voll: ${esc(RARITY[pity].name)} sicher</span>` : ''}</div>
    <div class="stagepk">
      <div class="rays" style="--rc:${best >= 2 ? RGB[RARITIES[best]] : pk0.color}"></div>
      <div class="beam" style="--rc:${RGB[RARITIES[best]]}"></div>
      <div class="pk drop" role="button" tabindex="0" aria-label="Pack aufreißen">
        <div class="pkbody"></div><div class="flap"></div><div class="tearline"><i></i></div>
      </div>
    </div>
    <div class="reveal"></div><div class="after"></div>`;
  const motes = new Motes(scene);
  const pk = scene.querySelector<HTMLElement>('.pk')!;
  const rays = scene.querySelector<HTMLElement>('.rays')!;
  const beam = scene.querySelector<HTMLElement>('.beam')!;
  const hint = scene.querySelector<HTMLElement>('.hint')!;
  const tearline = scene.querySelector<HTMLElement>('.tearline')!;
  const sc = packScale(0.5);
  const body = scene.querySelector<HTMLElement>('.pkbody')!;
  const flap = scene.querySelector<HTMLElement>('.flap')!;
  // Das Pack zeichnet den Riss selbst (tearline-Bilder); die abgerissene Lasche ist ein eigenes Sprite und fliegt später weg.
  const tp = tearPack(anim, sc);
  body.appendChild(tp.c);
  const hasFlap = hasAnim('pack', 'flap' + anim);
  flap.appendChild(spriteCanvas('pack', (hasFlap ? 'flap' : 'closed') + anim, sc));
  if (!hasFlap) flap.classList.add('clip');
  const paper = PAPER[kind];
  const glowRgb = best >= 2 ? RGB[RARITIES[best]] : pk0.color;
  // Vorahnung: das Pack glüht leicht in der Farbe der besten Karte (nur ab episch spürbar)
  pk.style.setProperty('--glow', best >= 2 ? RGB[RARITIES[best]] : pk0.color);
  if (best >= 2) pk.classList.add('hot');
  setTimeout(() => { pk.classList.remove('drop'); packSfx('land'); }, 600);
  if (kind !== 'normal') {
    setTimeout(() => {
      const jackpot = kind === 'regen';
      packSfx(kind === 'holo' || jackpot ? 'legendary' : kind === 'gold' ? 'epic' : 'rare');
      if (jackpot) { setTimeout(() => sfx('holo'), 250); setTimeout(() => sfx('ultra'), 600); shake(scene, true); }
      flashScreen(`rgb(${pk0.color})`, jackpot ? 900 : 400, jackpot ? 0.8 : 0.5);
      banner(scene, (gift ? 'GESCHENK: ' : '') + pk0.name.toUpperCase() + (jackpot ? '!!!' : '!'), pk0.color, kind === 'holo' || jackpot);
      const r = pk.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height / 2, jackpot ? 160 : kind === 'holo' ? 60 : 30, kind === 'gold' ? 'legendary' : jackpot ? PAPER.regen : 'all', jackpot ? 30 : 8, jackpot ? 1.6 : 1);
    }, 450);
  } else if (pity) {
    setTimeout(() => { sfx('chime'); banner(scene, 'GLÜCK VOLL!', RGB[pity]); }, 450);
  }

  // Aufreißen: Fortschritt 0..1 entlang der Oberkante. Wischen reißt direkt mit, Tippen reißt ein Stück weiter.
  let prog = 0, done = false, dragX: number | null = null, autoT = 0;
  const setProg = (v: number) => {
    if (done) return;
    const old = prog;
    prog = Math.min(1, Math.max(prog, v));
    if (prog === old) return;
    tp.set(prog);
    pk.classList.add('ripping');
    tearline.style.setProperty('--p', String(prog));
    pk.style.setProperty('--charge', String(prog * 3));
    if (Math.floor(prog * 14) > Math.floor(old * 14)) {
      packSfx('rip', 0.8 + prog * 0.6, tearKind(kind));
      // kleiner Ruck in Reiß-Richtung + Papierfetzen in Pack-Farbe an der Riss-Spitze
      pk.classList.remove('jerk'); void pk.offsetWidth; pk.classList.add('jerk');
      const r = body.getBoundingClientRect();
      const tx = r.left + r.width * (0.06 + 0.88 * prog), ty = r.top + r.height * 0.1;
      confetti(tx, ty, 2, paper, 0, 0.45);
      // Runde 13: Papierstreifen fliegen weg, und durch den Riss quillt Licht (wird mit dem Fortschritt mehr)
      motes.shreds(tx, ty, 3, paper, 1);
      motes.sparks(tx, ty, 2 + Math.round(prog * 4), [`rgb(${glowRgb})`, '#fff2c8'], 0.6);
    }
    if (prog >= 1) tear();
  };
  const tear = () => {
    if (done) return;
    done = true;
    clearTimeout(autoT);
    hint.classList.add('gone');
    tp.set(1);
    tp.open();
    pk.classList.remove('jerk', 'bump');
    pk.classList.add('torn');
    rays.classList.add('burst');
    beam.classList.add('on');
    if (best >= 2) beam.classList.add('big');
    packSfx('ripdone', 1, tearKind(kind));
    flashScreen(best >= 2 ? `rgb(${RGB[RARITIES[best]]})` : '#ffffff', 300, 0.7);
    shake(scene, best >= 3);
    const r = body.getBoundingClientRect();
    confetti(r.left + r.width / 2, r.top + r.height * 0.12, 20, paper, 0, 0.8);
    confetti(r.left + r.width / 2, r.top + r.height * 0.15, 14 + best * 18, 'all', 4 + best * 4);
    motes.shreds(r.left + r.width * 0.9, r.top + r.height * 0.1, 22, paper, 1);
    motes.shreds(r.left + r.width * 0.2, r.top + r.height * 0.1, 10, paper, -1);
    motes.ring(r.left + r.width / 2, r.top + r.height * 0.15, `rgb(${glowRgb})`, 40, 1.1);
    motes.sparks(r.left + r.width / 2, r.top + r.height * 0.15, 30 + best * 20, [`rgb(${glowRgb})`, '#ffffff', '#fff2c8'], 1.3);
    motes.ambient([`rgba(${pk0.color},1)`, '#fff2c8'], 6);
    setTimeout(() => dealCards(game, scene, res, body, motes), 480);
  };
  // Wischen
  let dragged = 0;
  pk.addEventListener('pointerdown', e => { dragX = e.clientX; dragged = 0; pk.setPointerCapture(e.pointerId); });
  pk.addEventListener('pointermove', e => {
    if (dragX === null || done) return;
    const r = pk.getBoundingClientRect();
    const d = Math.abs(e.clientX - dragX) / (r.width * 1.1);
    dragged += d;
    setProg(prog + d);
    dragX = e.clientX;
  });
  const up = () => { dragX = null; };
  pk.addEventListener('pointerup', up);
  pk.addEventListener('pointercancel', up);
  // Tippen: ein Klick (irgendwo auf der Szene) reißt das Pack in einer schnellen Bewegung ganz auf.
  // Vorher brauchte es 3 Treffer genau auf dem Pack, und die (noch leere) Kartenreihe lag über seiner Mitte.
  let ripping = 0;
  const rip = () => {
    if (done || ripping) return;
    pk.classList.remove('bump'); void pk.offsetWidth; pk.classList.add('bump');
    sfx('click', 1 + prog);
    clearTimeout(autoT);
    ripping = window.setInterval(() => {
      if (done) { clearInterval(ripping); return; }
      setProg(prog + 0.09);
    }, 22);
  };
  scene.addEventListener('click', e => {
    if (done || (e.target as HTMLElement).closest('button')) return;
    if (dragged > 0.25) return; // gerade per Wischen gerissen: kein Extra-Klick
    rip();
  });
  pk.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); rip(); } });
  pk.focus({ preventScroll: true });
  // Idle-Spiel: wer nichts tut, dem reißt das Pack nach kurzer Zeit von selbst auf
  const auto = () => {
    if (done) return;
    setProg(prog + 0.06);
    autoT = window.setTimeout(auto, 40);
  };
  autoT = window.setTimeout(auto, 3200);
}

/** Karten fliegen aus dem Pack, landen verdeckt in einer großen Reihe, dann wird aufgedeckt. */
function dealCards(game: Game, scene: HTMLElement, res: PackResult, pkBody: HTMLElement, motes: Motes) {
  const pulls = res.pulls;
  const pk = pkBody.parentElement!;
  const reveal = scene.querySelector<HTMLElement>('.reveal')!;
  scene.classList.add('dealt');
  // gewöhnliche zuerst, die besten zuletzt (Spannung)
  const ordered = [...pulls].sort((a, b) => (a.full ? 1 : 0) - (b.full ? 1 : 0) || RANK[a.def.rarity] - RANK[b.def.rarity] || (a.holo ? 1 : 0) - (b.holo ? 1 : 0));
  reveal.style.setProperty('--n', String(ordered.length));
  const u = cardUnit(ordered.length);
  reveal.style.setProperty('--u', u + 'px');
  const from = pkBody.getBoundingClientRect();
  const slots = ordered.map((pl, i) => {
    const starUp = !!pl.fuse && pl.fuse.starsAfter > pl.fuse.starsBefore;
    // Runde 37: Full-Art-Karte = ganz eigenes Bild, kommt immer zuletzt und wird am stärksten angekündigt
    const el = pl.full ? fullArtCard(pl.def, pl.after, u) : bigCard(pl.def, pl.copiesAfter, pl.after, u, pl.holo, pl.fuse ? pl.fuse.starsBefore : shinyStars(fusedOf(game.s, pl.def.id)));
    const wrap = document.createElement('div');
    wrap.className = `cardwrap r-${pl.def.rarity}${pl.holo ? ' isholo' : ''}${starUp ? ' starup' : ''}${pl.full ? ' isfull' : ''}`;
    // Runde 34: Vorankündigung je Seltenheit (1 = leiser Schein, 2 = wackelt, 3 = wackelt stark + Funken); Farbe bleibt geheim
    wrap.dataset.tease = pl.full ? '3' : String(Math.min(3, Math.max(RANK[pl.def.rarity], pl.holo || starUp ? 1 : 0)));
    // Vorahnung ja, aber nicht verraten: seltene Rücken leuchten erst blau, die echte Farbe steigt beim Aufdecken auf
    wrap.style.setProperty('--rc', RANK[pl.def.rarity] >= 1 ? RGB.rare : RGB[pl.def.rarity]);
    wrap.innerHTML = '<div class="cardrays"></div><div class="cardback"></div>';
    if (hasSheet('card_back')) {
      const cb = wrap.querySelector<HTMLElement>('.cardback')!;
      cb.classList.add('sprite');
      cb.appendChild(spriteCanvas('card_back', 'back', u, backTint(game.s.look, i) || undefined)); // Kartenrücken aus dem Gem-Laden
    }
    if (RANK[pl.def.rarity] >= 1 || pl.holo || pl.full) wrap.classList.add('tease');
    wrap.appendChild(el);
    const tags = document.createElement('div');
    tags.className = 'ptags';
    tags.innerHTML = tagFor(pl);
    wrap.appendChild(tags);
    const gl = glanzMeter(pl);
    if (gl) wrap.appendChild(gl.el);
    reveal.appendChild(wrap);
    fitCard(el);
    return { wrap, el, pl, open: false, busy: false, i, starUp, gl };
  });
  // Flug aus der Pack-Öffnung an den Platz (FLIP): erst Endposition messen, dann von dort einfliegen
  slots.forEach(sl => {
    const to = sl.wrap.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height * 0.14 - (to.top + to.height / 2);
    sl.wrap.style.opacity = '0';
    setTimeout(() => {
      sl.wrap.style.opacity = '';
      sl.wrap.classList.add('show');
      packSfx('fly', 0.8 + sl.i * 0.12);
      sl.wrap.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(.25) rotate(${(Math.random() - 0.5) * 50}deg)`, opacity: 0 },
        { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - window.innerHeight * 0.18}px) scale(.8) rotate(${(Math.random() - 0.5) * 30}deg)`, opacity: 1, offset: 0.45 },
        { transform: 'none', opacity: 1 },
      ], { duration: 620, easing: 'cubic-bezier(.25,.8,.35,1.15)' });
    }, 120 + sl.i * 170);
  });
  // Pack-Rest fällt weg
  setTimeout(() => pk.classList.add('away'), 300);
  const dealT = 120 + slots.length * 170 + 600;

  let opened = 0;
  let autoTimer = 0;
  let ambRank = 0;
  const finish = () => {
    const nNew = pulls.filter(x => x.before === 0).length;
    const nUp = pulls.filter(x => x.before > 0 && x.after > x.before).length;
    const nHolo = pulls.filter(x => x.holo).length;
    const shards = pulls.reduce((a, x) => a + x.refund, 0);
    const nFuse = pulls.reduce((a, x) => a + (x.fuse?.n || 0), 0);
    const nStar = pulls.filter(x => x.fuse && x.fuse.starsAfter > x.fuse.starsBefore).length;
    stopTease();
    scene.classList.add('finished');
    const after = scene.querySelector('.after')!;
    after.innerHTML = `<div class="packsum">${nNew ? `<span class="tag">${nNew} neu</span>` : ''}${nUp ? `<span class="tag up2">${nUp} Level-up</span>` : ''}${nHolo ? `<span class="tag holo">${nHolo} Holo</span>` : ''}${shards ? `<span class="tag dup">+${shards} Splitter</span>` : ''}${nFuse ? `<span class="tag fz">+${nFuse} Glanz</span>` : ''}${nStar ? `<span class="tag fz">${nStar} Shiny-Stern${nStar > 1 ? 'e' : ''}</span>` : ''}${setTags(res.sets)}</div>
      ${luckStrip(game.s)}
      <div class="row">${game.s.packs > 0 ? `<button class="primary" id="again">Nächstes Pack (${game.s.packs})</button>` : ''}<button id="album">Album</button><button id="back">Weiterspielen</button></div>`;
    after.querySelector('#again')?.addEventListener('click', () => openingScene(game));
    after.querySelector('#album')!.addEventListener('click', () => closeStage(() => openPackMenu(game)));
    after.querySelector('#back')!.addEventListener('click', () => closeStage());
    scene.querySelector('.dim')!.addEventListener('click', () => closeStage());
    (after.querySelector<HTMLElement>('#again') || after.querySelector<HTMLElement>('#back'))?.focus({ preventScroll: true });
    celebrateSets(scene, res.sets, 250);
  };
  const flip = (k: number) => {
    const sl = slots[k];
    if (!sl || sl.open || sl.busy) return;
    sl.busy = true;
    clearTimeout(autoTimer);
    const rar = sl.pl.def.rarity, rank = RANK[rar];
    // Spannung: je seltener, desto länger zittert die Karte (mit Herzschlag und abgedunkeltem Hintergrund)
    const base = [0, 350, 1100, 1800, 2400][rank];
    const suspense = sl.pl.full ? Math.max(2200, base) : sl.pl.holo ? Math.max(700, base) : base;
    let sparkT = 0;
    if (suspense) {
      sl.wrap.classList.add('charging');
      if (rank >= 2 || sl.pl.full) scene.classList.add('dimmed');
      // Runde 13: Scheinwerfer auf die Karte (die anderen treten zurück), Funken steigen auf, Spannung schwillt an
      if (rank >= 1 || sl.pl.holo || sl.pl.full) { scene.classList.add('spot'); sl.wrap.classList.add('focus'); }
      packSfx('swell', suspense / 1000);
      const t0 = performance.now();
      sparkT = window.setInterval(() => {
        if (sl.open || !scene.isConnected) return clearInterval(sparkT);
        const b = sl.wrap.getBoundingClientRect();
        const f = Math.min(1, (performance.now() - t0) / suspense);
        const col = `rgb(${getComputedStyle(sl.wrap).getPropertyValue('--rc').trim() || RGB.rare})`;
        motes.sparks(b.left + Math.random() * b.width, b.bottom - b.height * 0.05, 1 + Math.round(f * (1 + rank)), [col, '#ffffff'], 0.5 + f * 0.6);
      }, 70);
      if (rank >= 3 || sl.pl.full) setTimeout(() => { if (!sl.open) { sl.wrap.classList.add('hold'); packSfx('hush'); } }, suspense - 420);
      if (rank >= 2 || sl.pl.full) { sfx('heartbeat'); setTimeout(() => sfx('heartbeat', 1.15), suspense * 0.5); }
      if (rank >= 3) setTimeout(() => sfx('heartbeat', 1.3), suspense * 0.8);
      sfx('riser', rank >= 2 ? 0.6 : 1.2);
      // Farb-Aufstieg: blau -> lila -> gold, jede Stufe mit Glocke, Ruck und Funken
      const climb = RARITIES.slice(2, rank + 1);
      climb.forEach((r, j) => setTimeout(() => {
        if (sl.open) return;
        sl.wrap.style.setProperty('--rc', RGB[r]);
        sl.wrap.classList.remove('lvlup'); void sl.wrap.offsetWidth; sl.wrap.classList.add('lvlup');
        sfx('bell', 1.25 + j * 0.4);
        const b = sl.wrap.getBoundingClientRect();
        confetti(b.left + b.width / 2, b.top + b.height / 2, 14 + j * 10, r, 2 + j * 2, 0.7);
      }, suspense * (0.28 + 0.3 * j)));
    }
    setTimeout(() => {
      sl.open = true;
      clearInterval(sparkT);
      sl.wrap.classList.remove('charging', 'focus', 'hold');
      scene.classList.remove('spot');
      sl.el.classList.add('in');
      sl.wrap.classList.add('flip');
      scene.classList.remove('dimmed');
      const rr = sl.wrap.getBoundingClientRect();
      const cx = rr.left + rr.width / 2, cy = rr.top + rr.height * 0.3;
      packSfx(rar === 'mythic' ? 'legendary' : rar);
      if (rank >= 1) burstFx(cx, rr.top + rr.height / 2, rar);
      // Runde 13: Lichtring + Funken, danach schwebt Staub in der besten Farbe über der Bühne
      const midY = rr.top + rr.height / 2;
      if (rank >= 1 || sl.pl.holo) motes.ring(cx, midY, `rgb(${RGB[rar]})`, 28 + rank * 10, 0.8 + rank * 0.25);
      motes.sparks(cx, rr.bottom - rr.height * 0.1, 6 + rank * 14, [`rgb(${RGB[rar]})`, '#ffffff'], 0.8 + rank * 0.25);
      if (rank >= 2) {
        setTimeout(() => packSfx('sparkle', rank >= 3 ? 1 : 0.9), 700);
        if (rank > ambRank) { ambRank = rank; motes.ambient([`rgb(${RGB[rar]})`, '#ffffff', `rgb(${RGB[rar]})`], rank >= 3 ? 26 : 14); }
      }
      if (rar === 'mythic') {
        // Runde 33: Mythisch – kein Bildschirm-Blitz (Wunsch der Person: keine Flashbangs), dafür sanfter rosa Funkenregen
        banner(scene, BANNER.mythic, RGB.mythic, true);
        confetti(cx, cy, 180, 'mythic', 24, 1.3); setTimeout(() => confetti(cx, cy, 120, 'mythic', 16, 1.6), 400);
        setTimeout(() => confetti(cx, cy, 80, 'all', 12, 1.2), 1000);
      } else if (rar === 'legendary') {
        flashScreen('#ffd04d', 800); banner(scene, sl.pl.def.kind === 'Held' ? 'HELD!!' : BANNER.legendary, RGB.legendary, true);
        confetti(cx, cy, 160, 'legendary', 24, 1.4); setTimeout(() => confetti(cx, cy, 90, 'all', 14, 1.6), 350);
        setTimeout(() => confetti(cx, cy, 60, 'legendary', 10, 1.2), 900);
        shake(scene, true);
      } else if (rar === 'epic' && sl.pl.def.kind === 'Weltsplitter') {
        // Runde 48: Weltkarte in der Farbe ihrer Welt, ruhig (kein Bildschirm-Blitz)
        const wc = weltRgb(sl.pl.def.id);
        banner(scene, 'WELTKARTE!', wc);
        motes.ring(cx, rr.top + rr.height / 2, `rgb(${wc})`, 44, 1.2);
        confetti(cx, cy, 70, 'epic', 10, 1.1);
      } else if (rar === 'epic') {
        flashScreen('#c86eff', 450); banner(scene, BANNER.epic, RGB.epic);
        confetti(cx, cy, 80, 'epic', 12, 1.2); shake(scene);
      } else if (rar === 'rare') {
        confetti(cx, cy, 30, 'rare', 4);
      } else {
        confetti(cx, cy, 10, 'common', 0, 0.6);
      }
      if (sl.pl.holo) { setTimeout(() => { sfx('holo'); confetti(cx, cy, 40, 'all', 8); }, 180); }
      if (sl.pl.full) setTimeout(() => fullArtMoment(scene, sl.el, sl.pl, motes), 500);
      if (sl.pl.after > sl.pl.before && sl.pl.before > 0) setTimeout(() => sfx('win', 1.2), 250);
      // Runde 34: Doppelte füllen den Glanz-Balken; ein neuer Shiny-Stern ist der große Moment
      const extra = sl.gl ? sl.gl.play() : 0;
      if (sl.starUp) setTimeout(() => shinyUp(scene, sl.el, sl.pl, u, motes), 650);
      opened++;
      const wait = (sl.starUp ? 1900 : extra) + (rank >= 2 || sl.pl.full ? 1700 : 900);
      if (opened >= slots.length) setTimeout(finish, sl.starUp || sl.pl.full ? 1500 : 0);
      else autoTimer = window.setTimeout(() => next(), wait);
    }, suspense);
  };
  // Runde 34: Karten einzeln aufdecken. Gewöhnliche drehen sich von selbst um; vor einer besonderen Karte wartet das
  // Spiel, die Karte hebt sich, leuchtet und wackelt (je seltener, desto stärker) und will angetippt werden.
  let teaseT = 0;
  const stopTease = () => { clearInterval(teaseT); slots.forEach(x => x.wrap.classList.remove('await')); };
  const next = () => {
    const k = slots.findIndex(x => !x.open && !x.busy);
    if (k < 0) return;
    const sl = slots[k];
    const lv = Number(sl.wrap.dataset.tease || 0);
    if (!lv) return flip(k);
    sl.wrap.classList.add('await');
    let beats = 0;
    const beat = () => {
      if (sl.open || sl.busy || !scene.isConnected) return stopTease();
      packSfx('tease', 0.9 + lv * 0.12 + beats * 0.03);
      sl.wrap.classList.remove('nudge'); void sl.wrap.offsetWidth; sl.wrap.classList.add('nudge');
      const b = sl.wrap.getBoundingClientRect();
      if (lv >= 2) motes.sparks(b.left + b.width / 2, b.bottom - b.height * 0.08, lv * 3, [sl.starUp ? '#ff9ad8' : `rgb(${RGB.rare})`, '#ffffff'], 0.5);
      if (++beats >= 3) { stopTease(); flip(k); }
    };
    beat();
    teaseT = window.setInterval(beat, 1300);
  };
  slots.forEach((sl, k) => sl.wrap.addEventListener('click', () => { stopTease(); flip(k); }));
  const after = scene.querySelector('.after')!;
  setTimeout(() => {
    if (opened) return;
    after.innerHTML = '<button id="flipall">Alle aufdecken</button>';
    after.querySelector('#flipall')!.addEventListener('click', () => {
      after.innerHTML = '';
      stopTease();
      let delay = 0;
      slots.forEach((sl, k) => {
        if (sl.open || sl.busy) return;
        setTimeout(() => flip(k), delay);
        delay += (RANK[sl.pl.def.rarity] >= 2 ? 2300 : RANK[sl.pl.def.rarity] === 1 ? 700 : 160) + (sl.starUp ? 1900 : 0);
      });
    });
  }, dealT);
  autoTimer = window.setTimeout(() => next(), dealT + 900);
}

const RAINBOW = ['#ff4fb4', '#ffd04d', '#5cf07a', '#3ff0dc', '#5ab0ff', '#bd6bff'];

/** Runde 34: Glanz-Balken unter einer Karte: Doppelte füllen ihn, bei 3 verschmelzen sie von selbst (+1 Glanz). */
function glanzMeter(pl: Pull): { el: HTMLElement; play(): number } | null {
  const f = pl.fuse;
  const gained = pl.copiesAfter - pl.copiesBefore;
  if (!f || pl.before === 0 || gained <= 0) return null;
  const before = Math.max(0, f.spare + FUSE_COST * f.n - gained) % FUSE_COST;
  const el = document.createElement('div');
  el.className = 'glanz';
  el.title = `${FUSE_COST} doppelte Karten verschmelzen von selbst zu Glanz (Shiny-Stern bei 1, 3, 8, 20, 50 Mal)`;
  el.innerHTML = `<i style="width:${Math.round((before / FUSE_COST) * 100)}%"></i><b>Glanz ${before}/${FUSE_COST}</b>`;
  return {
    el,
    play() {
      const bar = el.querySelector('i')!, txt = el.querySelector('b')!;
      el.classList.add('on');
      const end = f.spare % FUSE_COST;
      if (!f.n) {
        setTimeout(() => { bar.style.width = `${Math.round((end / FUSE_COST) * 100)}%`; txt.textContent = `Glanz ${end}/${FUSE_COST}`; packSfx('tease', 1.4); }, 350);
        return 0;
      }
      setTimeout(() => { bar.style.width = '100%'; txt.textContent = `Glanz ${FUSE_COST}/${FUSE_COST}`; }, 350);
      setTimeout(() => {
        el.classList.add('pop');
        txt.textContent = `+${f.n} Glanz`;
        sfx('chime', 1.2);
        const b = el.getBoundingClientRect();
        confetti(b.left + b.width / 2, b.top, 10, RAINBOW, 2, 0.5);
      }, 850);
      setTimeout(() => { bar.style.transition = 'none'; bar.style.width = `${Math.round((end / FUSE_COST) * 100)}%`; }, 1500);
      return 700;
    },
  };
}

/** Runde 34: Neuer Shiny-Stern beim Aufdecken: die Karte bekommt ihre Glanz-Folie, Regenbogen-Funken, sanfter Schein. */
function shinyUp(scene: HTMLElement, card: HTMLElement, pl: Pull, u: number, motes: Motes) {
  if (!scene.isConnected || !pl.fuse) return;
  const st = pl.fuse.starsAfter;
  card.querySelectorAll('.sfoil, .shinyfoil, .pstars').forEach(x => x.remove());
  addShinyLook(card, st, u);
  card.classList.remove('shinyup'); void card.offsetWidth; card.classList.add('shinyup');
  const r = card.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  softGlow('#ff9ad8', 700, 0.35, cx, cy);
  motes.ring(cx, cy, '#ff9ad8', 46, 1.2);
  motes.sparks(cx, r.bottom - r.height * 0.1, 30, RAINBOW, 1.1);
  confetti(cx, cy, st === 1 ? 70 : 50, RAINBOW, 10, 1.1);
  banner(scene, st === 1 ? 'SHINY!' : `SHINY ${'★'.repeat(st)}`, '255,154,216', st === 1 || st >= 3);
  sfx('holo');
  setTimeout(() => packSfx('sparkle', 1), 300);
}

/** Runde 37: Full-Art aufgedeckt: die Karte wiegt sich sanft, türkiser Schein (kein Blitz), Funken steigen auf. */
function fullArtMoment(scene: HTMLElement, card: HTMLElement, pl: Pull, motes: Motes) {
  if (!scene.isConnected) return;
  card.classList.add('fashow');
  const r = card.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  softGlow(FA_COLOR, 900, 0.3, cx, cy);
  motes.ring(cx, cy, FA_COLOR, 52, 1.3);
  motes.sparks(cx, r.bottom - r.height * 0.1, 34, [FA_COLOR, '#ffd27a', '#ffffff'], 1.1);
  motes.ambient([FA_COLOR, '#ffd27a', FA_COLOR], 18);
  confetti(cx, cy, pl.fullFirst ? 80 : 50, [FA_COLOR, '#ffd27a', '#c9a0ff', '#ffffff'], 10, 1.1);
  banner(scene, 'FULL ART!', '127,232,216', true);
  sfx('holo');
  setTimeout(() => packSfx('sparkle', 1.1), 300);
}
const FA_COLOR = '#7fe8d8';

function openAll(game: Game) {
  const agg = new Map<string, Pull & { count: number }>();
  const n = Math.min(game.s.packs, 50);
  const kinds: Record<PackKind, number> = { normal: 0, moon: 0, gold: 0, holo: 0, regen: 0 };
  const setsDone = new Map<string, SetChange>();
  for (let i = 0; i < n; i++) {
    const { kind, pulls, sets } = openPack(game);
    kinds[kind]++;
    for (const c of sets) {
      const o = setsDone.get(c.id);
      setsDone.set(c.id, o ? { ...c, tierBefore: o.tierBefore, ownedBefore: o.ownedBefore } : c);
    }
    for (const pl of pulls) {
      const a = agg.get(pl.def.id);
      if (a) {
        a.after = pl.after; a.copiesAfter = pl.copiesAfter; a.refund += pl.refund; a.count++; a.holo ||= pl.holo; a.full ||= pl.full; a.fullFirst ||= pl.fullFirst;
        if (pl.fuse) a.fuse = a.fuse ? { n: a.fuse.n + pl.fuse.n, starsBefore: a.fuse.starsBefore, starsAfter: pl.fuse.starsAfter, spare: pl.fuse.spare } : { ...pl.fuse };
      } else agg.set(pl.def.id, { ...pl, fuse: pl.fuse && { ...pl.fuse }, count: 1 });
    }
  }
  const special = SPECIAL_KINDS.filter(k => kinds[k]).map(k => `<span class="tag" style="background:rgb(${PACK_KINDS[k].color})">${kinds[k]}× ${PACK_KINDS[k].name}</span>`).join(' ');
  const scene = makeStage('all finished');
  scene.innerHTML = `<div class="dim"></div><div class="hint">${n} Packs geöffnet</div>${special || setsDone.size ? `<div class="packsum">${special}${setTags([...setsDone.values()])}</div>` : ''}
    <div class="reveal grid"></div><div class="after">${luckStrip(game.s)}<div class="row"><button class="primary" id="album">Album</button><button id="back">Weiterspielen</button></div></div>`;
  const reveal = scene.querySelector('.reveal')!;
  const motes = new Motes(scene);
  const list = [...agg.values()].sort((a, b) => RANK[b.def.rarity] - RANK[a.def.rarity]);
  const best = list.length ? RANK[list[0].def.rarity] : 0;
  const u = cardUnit(Math.min(list.length, 9), 0.27);
  (reveal as HTMLElement).style.setProperty('--u', u + 'px');
  list.forEach((pl, i) => {
    const tag = (pl.before === 0 ? '<span class="tag">NEU!</span>' : pl.after > pl.before ? `<span class="tag up2">Lv ${pl.before} → ${pl.after}</span>` : '') +
      (pl.holo ? '<span class="tag holo">HOLO</span>' : '') + (pl.full ? `<span class="tag fa">${pl.fullFirst && pl.before > 0 ? 'NEU: ' : ''}FULL ART</span>` : '') +
      (pl.refund ? `<span class="tag dup">+${pl.refund} Splitter</span>` : '') + (pl.count > 1 ? ` <span class="tag dup">×${pl.count}</span>` : '') +
      (pl.fuse && pl.fuse.starsAfter > pl.fuse.starsBefore ? `<span class="tag fz">SHINY ${zeichen('stern', pl.fuse.starsAfter)}</span>` : pl.fuse?.n ? `<span class="tag fz">+${pl.fuse.n} Glanz</span>` : '');
    const el = document.createElement('div');
    el.className = `pslot r-${pl.def.rarity}`;
    el.appendChild(pl.full ? fullArtCard(pl.def, pl.after, u) : bigCard(pl.def, pl.copiesAfter, pl.after, u, pl.holo, shinyStars(fusedOf(game.s, pl.def.id))));
    const tags = document.createElement('div');
    tags.className = 'ptags';
    tags.innerHTML = tag;
    el.appendChild(tags);
    reveal.appendChild(el);
    fitCard(el);
    setTimeout(() => {
      el.classList.add('in');
      if (i < 8) packSfx(i < 3 && best >= 1 ? (pl.def.rarity === 'mythic' ? 'legendary' : pl.def.rarity) : 'common', 1 + i * 0.05);
      const rk = RANK[pl.def.rarity];
      if (pl.full) { el.querySelector('.pcard')?.classList.add('fashow'); const b = el.getBoundingClientRect(); motes.sparks(b.left + b.width / 2, b.bottom - b.height * 0.1, 24, [FA_COLOR, '#ffd27a', '#ffffff'], 1); }
      if (rk >= 1) { const b = el.getBoundingClientRect(); motes.sparks(b.left + b.width / 2, b.bottom - b.height * 0.1, 4 + rk * 6, [`rgb(${RGB[pl.def.rarity]})`, '#ffffff'], 0.6 + rk * 0.2); }
    }, 80 + i * 70);
  });
  celebrateSets(scene, [...setsDone.values()], best >= 2 ? 1600 : 500);
  if (best >= 1) motes.ambient([`rgb(${RGB[RARITIES[best]]})`, '#ffffff'], best >= 3 ? 20 : best * 6);
  if (best >= 2) setTimeout(() => {
    packSfx(best >= 3 ? 'legendary' : 'epic');
    confetti(window.innerWidth / 2, window.innerHeight * 0.3, 120, best >= 4 ? 'mythic' : best === 3 ? 'legendary' : 'epic', 16, 1.4);
  }, 300);
  scene.querySelector('#album')!.addEventListener('click', () => closeStage(() => openPackMenu(game)));
  scene.querySelector('#back')!.addEventListener('click', () => closeStage());
  scene.querySelector('.dim')!.addEventListener('click', () => closeStage());
}

// Set-Hinweis für andere Menüs (z. B. Tooltip)
export function setNameOf(cardId: string): string {
  return SET_OF[cardId]?.name ?? '';
}
