// Packs: Öffnen ohne Fenster (große Drops über dem Spiel) und das Kartenalbum mit Sets.
// Ablauf beim Öffnen: Pack fällt groß ins Bild -> man reißt es auf (wischen oder tippen, sonst reißt es von selbst)
// -> Lasche fliegt weg, Licht schießt raus -> Karten fliegen einzeln heraus und landen verdeckt
// -> seltene Karten zittern, Herzschlag, Enthüllung mit nach Seltenheit gestaffeltem Sound und Effekten.
import { drawSprite, hasAnim, hasSheet, spriteCanvas } from '../assets';
import { CARDS, RARITY, type CardDef, type CardIcon, type Rarity } from '../data/cards';
import { levelFor, levelProgress, MAX_LEVEL } from '../data/levels';
import { PACK_KINDS, RANK, rollPackCards, rollPackKind, type PackKind } from '../data/packs';
import { SET_OF, SETS, setOwned, setTier } from '../data/sets';
import { fmt } from '../format';
import type { Game } from '../world/game';
import { packSfx, sfx } from '../sfx';
import { closeModal, esc, isModalOpen, openModal } from './modal';

export interface Pull {
  def: CardDef;
  before: number; after: number;            // Level vorher/nachher
  copiesBefore: number; copiesAfter: number; // Kopien vorher/nachher
  refund: number; holo: boolean;
}

const DUP_REFUND = 5;
const RARITIES: Rarity[] = ['common', 'rare', 'epic', 'legendary'];
const RGB: Record<Rarity, string> = { common: '185,195,207', rare: '90,170,255', epic: '200,110,255', legendary: '255,205,80' };
const BANNER: Record<Rarity, string> = { common: '', rare: 'Selten!', epic: 'EPISCH!', legendary: 'LEGENDÄR!!' };

/** Öffnet ein Pack: würfelt Sorte und Karten, sammelt Kopien, Level steigt an den Schwellen 1, 3, 5, 10, 25 ... */
export function openPack(game: Game): { kind: PackKind; pulls: Pull[] } {
  const s = game.s;
  if (s.packs <= 0) return { kind: 'normal', pulls: [] };
  s.packs--;
  s.packsOpened++;
  const kind = rollPackKind(game.st.luck);
  const pulls: Pull[] = [];
  for (const { def, holo } of rollPackCards(kind, game.st.cardsPerPack, game.st.luck)) {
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
    pulls.push({ def, before, after, copiesBefore, copiesAfter, refund, holo });
  }
  game.refreshStats();
  return { kind, pulls };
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

function cardEl(def: CardDef, copies: number, tag = '', holo = false, levelOverride?: number): HTMLElement {
  const el = document.createElement('div');
  const pr = levelProgress(copies);
  const lvl = levelOverride ?? pr.level;
  const known = lvl > 0;
  el.className = `card r-${def.rarity}${known || tag ? '' : ' unknown'}${holo ? ' holo' : ''}${def.kind === 'Held' ? ' hero' : ''}`;
  const r = RARITY[def.rarity];
  const bar = known ? (pr.next
    ? `<span class="cbar" title="${pr.have} von ${pr.next} Kopien bis Level ${lvl + 1}"><i style="width:${Math.round(pr.frac * 100)}%"></i><b>${pr.have}/${pr.next}</b></span>`
    : '<span class="cbar max"><i style="width:100%"></i><b>MAX</b></span>') : '';
  el.innerHTML = `
    <span class="cl">${known ? `Lv ${lvl}` : ''}</span>
    <span class="ic"></span>
    <span class="cn">${esc(known || tag ? def.name : '???')}</span>
    <span class="cr" style="color:${r.color}">${r.name} · ${esc(def.kind)}</span>
    <span class="ce">${esc(known ? def.effect(lvl) : tag ? def.effect(1) : 'Noch nicht gefunden')}</span>
    ${bar}${tag}${holo ? '<span class="holofoil"></span>' : ''}`;
  const ic = iconCanvas(def.icon, 4);
  if (!known && !tag) ic.style.filter = 'brightness(0)';
  el.querySelector('.ic')!.appendChild(ic);
  return el;
}

// ---------------------------------------------------------------- Effekte
const CONFETTI: Record<Rarity | 'all', string[]> = {
  all: ['#f29ac8', '#ffd166', '#8fd3ff', '#8fe3a8', '#c77dff', '#ffffff'],
  common: ['#b9c3cf', '#ffffff', '#8a92a8'],
  rare: ['#5ab0ff', '#bfe0ff', '#ffffff', '#3ff0dc'],
  epic: ['#c77dff', '#ecc4ff', '#ff4fb4', '#ffffff'],
  legendary: ['#ffd04d', '#fff3a8', '#ffffff', '#ff8a4c', '#ffc94a'],
};

/** Pixel-Konfetti; Sterne (aus sparkle.png) mischen sich bei seltenen Karten mit rein. */
function confetti(x: number, y: number, n: number, rar: Rarity | 'all' = 'all', stars = 0, power = 1) {
  const cols = CONFETTI[rar];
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

function flashScreen(color: string, ms = 350, strength = 0.85) {
  const d = document.createElement('div');
  d.className = 'screenflash';
  d.style.background = color;
  document.body.appendChild(d);
  d.animate([{ opacity: strength }, { opacity: 0 }], { duration: ms, easing: 'ease-out' }).onfinish = () => d.remove();
}

function shake(el: HTMLElement, strong = false) {
  el.classList.remove('quake', 'quake2'); void el.offsetWidth;
  el.classList.add(strong ? 'quake2' : 'quake');
  setTimeout(() => el.classList.remove('quake', 'quake2'), strong ? 700 : 450);
}

/** Großer Schriftzug über der Szene ("EPISCH!", "GOLD-PACK!"). */
function banner(host: HTMLElement, text: string, rgb: string, big = false) {
  const b = document.createElement('div');
  b.className = 'banner' + (big ? ' big' : '');
  b.textContent = text;
  b.style.setProperty('--rc', rgb);
  host.appendChild(b);
  setTimeout(() => b.remove(), big ? 2200 : 1500);
}

/** Lauf-Glanz über einem Pack-Sprite (shine-Animation), bis das Canvas weg ist. */
function animatedPack(anim: string, scale: number): HTMLCanvasElement {
  const c = spriteCanvas('pack', 'closed' + anim, scale);
  if (!hasAnim('pack', 'shine' + anim)) return c;
  const cx = c.getContext('2d')!;
  cx.imageSmoothingEnabled = false;
  const t0 = performance.now();
  const loop = () => {
    if (!c.isConnected && performance.now() - t0 > 500) return;
    cx.clearRect(0, 0, c.width, c.height);
    drawSprite(cx, 'pack', 'shine' + anim, (performance.now() - t0) / 1000, c.width / 2, c.height / 2, { scale });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return c;
}

function tagFor(p: Pull): string {
  const h = p.holo ? '<span class="tag holo">HOLO ×2</span>' : '';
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
export function openPackMenu(game: Game) {
  const s = game.s;
  const { have, cost } = game.packProgress();
  const owned = CARDS.filter(c => s.cards[c.id]).length;
  const p = openModal(`
    <h2>Booster-Packs</h2>
    <p>Pack-Splitter kommen aus den ★-Fächern im Nagelbrett, aus Splitter-Blöcken und aus jedem geschafften Würfel.</p>
    <div class="packbox">
      <span class="pkimg"></span>
      <div>
        <div style="font-size:1.4em"><b>${s.packs}</b> ${s.packs === 1 ? 'Pack' : 'Packs'} bereit</div>
        <div class="row" style="margin:6px 0"><span class="bar"><i style="width:${Math.min(100, (have / cost) * 100)}%"></i></span>
        <span style="color:var(--shard)">${fmt(have)} / ${fmt(cost)} bis zum nächsten</span></div>
        <div class="row">
          <button class="primary" id="p-open" ${s.packs ? '' : 'disabled'}>Öffnen</button>
          ${s.packs > 1 ? `<button id="p-all">Alle öffnen (${Math.min(s.packs, 50)})</button>` : ''}
        </div>
        <div class="packodds">Mit Glück wird ein Pack zum <b style="color:rgb(${PACK_KINDS.moon.color})">Mond-Pack</b> (+1 Karte),
        <b style="color:rgb(${PACK_KINDS.gold.color})">Gold-Pack</b> (+1, mind. selten) oder
        <b class="rainbow">Holo-Pack</b> (+2, mind. episch). Jede Karte kann <b class="rainbow">Holo</b> sein und zählt dann doppelt.</div>
      </div>
    </div>
    <h3>Kartenalbum (${owned} von ${CARDS.length})</h3>
    <p>Jede Karte sammelt Kopien: Level 1, 2, 3, 4, 5, 6 … bei 1, 3, 5, 10, 25, 50 … Kopien. Volle Reihen sind Sets: hat jede Karte der Reihe mindestens Level X, gibt das Set Stufe X als Bonus.</p>
    <div id="album"></div>`);
  p.querySelector('.pkimg')!.appendChild(animatedPack('', 3));
  const album = p.querySelector('#album')!;
  const inSet = new Set(SETS.flatMap(st => st.cards));
  const groups = SETS.map(st => ({ st, cards: st.cards.map(id => CARDS.find(c => c.id === id)!).filter(Boolean) }));
  const loose = CARDS.filter(c => !inSet.has(c.id));
  for (const { st, cards } of groups) {
    const tier = setTier(st, s.cards);
    const n = setOwned(st, s.cards);
    const row = document.createElement('section');
    row.className = 'setrow' + (tier ? ' done' : '');
    row.innerHTML = `<header><b>${esc(st.name)}</b><span class="setn">${n}/${st.cards.length}</span>
      <span class="setstar">${tier ? `Stufe ${tier}` : 'unvollständig'}</span>
      <span class="setfx">${tier ? esc(st.text(tier)) + ` · nächste Stufe (alle Lv ${tier + 1}): ${esc(st.text(tier + 1))}` : `Volle Reihe: ${esc(st.text(1))}`}</span></header>
      <div class="cards"></div>`;
    const box = row.querySelector('.cards')!;
    for (const c of cards) box.appendChild(cardEl(c, s.cardCopies[c.id] || 0, '', false, s.cards[c.id] || 0));
    album.appendChild(row);
  }
  if (loose.length) {
    const row = document.createElement('section');
    row.className = 'setrow';
    row.innerHTML = '<header><b>Weitere Karten</b></header><div class="cards"></div>';
    for (const c of loose) row.querySelector('.cards')!.appendChild(cardEl(c, s.cardCopies[c.id] || 0, '', false, s.cards[c.id] || 0));
    album.appendChild(row);
  }
  p.querySelector('#p-open')?.addEventListener('click', () => openingScene(game));
  p.querySelector('#p-all')?.addEventListener('click', () => openAll(game));
}

// ---------------------------------------------------------------- Bühne ohne Fenster
let stageEl: HTMLElement | null = null;

/** Vollbild-Bühne über dem Spiel: kein Fenster, nur abgedunkelter Hintergrund und große Drops. */
function makeStage(cls: string): HTMLElement {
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

function closeStage(then?: () => void) {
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

// ---------------------------------------------------------------- Öffnen
function openingScene(game: Game) {
  const { kind, pulls } = openPack(game);
  if (!pulls.length) return openPackMenu(game);
  const pk0 = PACK_KINDS[kind];
  const best = pulls.reduce((b, pl) => Math.max(b, RANK[pl.def.rarity]), 0);
  const anim = hasAnim('pack', 'closed' + pk0.anim) ? pk0.anim : '';
  const scene = makeStage(`k-${kind}`);
  scene.innerHTML = `<div class="dim"></div>
    <div class="hint">${kind === 'normal' ? 'Klicken oder über das Pack wischen!' : esc(pk0.name) + '!'}</div>
    <div class="stagepk">
      <div class="rays" style="--rc:${best >= 2 ? RGB[RARITIES[best]] : pk0.color}"></div>
      <div class="beam" style="--rc:${RGB[RARITIES[best]]}"></div>
      <div class="pk drop" role="button" tabindex="0" aria-label="Pack aufreißen">
        <div class="pkbody"></div><div class="flap"></div><div class="tearline"><i></i></div>
      </div>
    </div>
    <div class="reveal"></div><div class="after"></div>`;
  const pk = scene.querySelector<HTMLElement>('.pk')!;
  const rays = scene.querySelector<HTMLElement>('.rays')!;
  const beam = scene.querySelector<HTMLElement>('.beam')!;
  const hint = scene.querySelector<HTMLElement>('.hint')!;
  const tearline = scene.querySelector<HTMLElement>('.tearline')!;
  const sc = packScale(0.5);
  const body = scene.querySelector<HTMLElement>('.pkbody')!;
  const flap = scene.querySelector<HTMLElement>('.flap')!;
  body.appendChild(animatedPack(anim, sc));
  flap.appendChild(spriteCanvas('pack', 'closed' + anim, sc));
  // Vorahnung: das Pack glüht leicht in der Farbe der besten Karte (nur ab episch spürbar)
  pk.style.setProperty('--glow', best >= 2 ? RGB[RARITIES[best]] : pk0.color);
  if (best >= 2) pk.classList.add('hot');
  setTimeout(() => { pk.classList.remove('drop'); packSfx('land'); }, 600);
  if (kind !== 'normal') {
    setTimeout(() => {
      packSfx(kind === 'holo' ? 'legendary' : kind === 'gold' ? 'epic' : 'rare');
      flashScreen(`rgb(${pk0.color})`, 400, 0.5);
      banner(scene, pk0.name.toUpperCase() + '!', pk0.color, kind === 'holo');
      const r = pk.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height / 2, kind === 'holo' ? 60 : 30, kind === 'gold' ? 'legendary' : 'all', 8);
    }, 450);
  }

  // Aufreißen: Fortschritt 0..1 entlang der Oberkante. Wischen reißt direkt mit, Tippen reißt ein Stück weiter.
  let prog = 0, done = false, dragX: number | null = null, autoT = 0;
  const setProg = (v: number) => {
    if (done) return;
    const old = prog;
    prog = Math.min(1, Math.max(prog, v));
    if (prog === old) return;
    tearline.style.setProperty('--p', String(prog));
    pk.style.setProperty('--charge', String(prog * 3));
    if (Math.floor(prog * 14) > Math.floor(old * 14)) {
      packSfx('rip', 0.8 + prog * 0.6);
      const r = pk.getBoundingClientRect();
      confetti(r.left + r.width * (0.08 + 0.84 * prog), r.top + r.height * 0.16, 3, 'all', 1, 0.4);
    }
    if (prog >= 1) tear();
  };
  const tear = () => {
    if (done) return;
    done = true;
    clearTimeout(autoT);
    hint.classList.add('gone');
    pk.classList.add('torn');
    rays.classList.add('burst');
    beam.classList.add('on');
    if (best >= 2) beam.classList.add('big');
    packSfx('ripdone');
    flashScreen(best >= 2 ? `rgb(${RGB[RARITIES[best]]})` : '#ffffff', 300, 0.7);
    shake(scene, best >= 3);
    const r = pk.getBoundingClientRect();
    confetti(r.left + r.width / 2, r.top + r.height * 0.15, 40 + best * 25, 'all', 4 + best * 4);
    setTimeout(() => dealCards(game, scene, pulls, pk), 420);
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
function dealCards(game: Game, scene: HTMLElement, pulls: Pull[], pk: HTMLElement) {
  const reveal = scene.querySelector<HTMLElement>('.reveal')!;
  scene.classList.add('dealt');
  // gewöhnliche zuerst, die besten zuletzt (Spannung)
  const ordered = [...pulls].sort((a, b) => RANK[a.def.rarity] - RANK[b.def.rarity] || (a.holo ? 1 : 0) - (b.holo ? 1 : 0));
  reveal.style.setProperty('--n', String(ordered.length));
  const from = pk.getBoundingClientRect();
  const slots = ordered.map((pl, i) => {
    const el = cardEl(pl.def, pl.copiesAfter, tagFor(pl), pl.holo, pl.after);
    const wrap = document.createElement('div');
    wrap.className = `cardwrap r-${pl.def.rarity}${pl.holo ? ' isholo' : ''}`;
    wrap.style.setProperty('--rc', RGB[pl.def.rarity]);
    wrap.innerHTML = '<div class="cardrays"></div><div class="cardback"></div>';
    if (hasSheet('card_back')) {
      const cb = wrap.querySelector<HTMLElement>('.cardback')!;
      cb.classList.add('sprite');
      cb.appendChild(spriteCanvas('card_back', 'back', 5));
    }
    if (RANK[pl.def.rarity] >= 1 || pl.holo) wrap.classList.add('tease');
    wrap.appendChild(el);
    reveal.appendChild(wrap);
    return { wrap, el, pl, open: false, busy: false, i };
  });
  // Flug aus der Pack-Öffnung an den Platz (FLIP): erst Endposition messen, dann von dort einfliegen
  slots.forEach(sl => {
    const to = sl.wrap.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height * 0.2 - (to.top + to.height / 2);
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
  const finish = () => {
    const nNew = pulls.filter(x => x.before === 0).length;
    const nUp = pulls.filter(x => x.before > 0 && x.after > x.before).length;
    const nHolo = pulls.filter(x => x.holo).length;
    const shards = pulls.reduce((a, x) => a + x.refund, 0);
    scene.classList.add('finished');
    const after = scene.querySelector('.after')!;
    after.innerHTML = `<div class="packsum">${nNew ? `<span class="tag">${nNew} neu</span>` : ''}${nUp ? `<span class="tag up2">${nUp} Level-up</span>` : ''}${nHolo ? `<span class="tag holo">${nHolo} Holo</span>` : ''}${shards ? `<span class="tag dup">+${shards} Splitter</span>` : ''}</div>
      <div class="row">${game.s.packs > 0 ? `<button class="primary" id="again">Nächstes Pack (${game.s.packs})</button>` : ''}<button id="album">Album</button><button id="back">Weiterspielen</button></div>`;
    after.querySelector('#again')?.addEventListener('click', () => openingScene(game));
    after.querySelector('#album')!.addEventListener('click', () => closeStage(() => openPackMenu(game)));
    after.querySelector('#back')!.addEventListener('click', () => closeStage());
    scene.querySelector('.dim')!.addEventListener('click', () => closeStage());
    (after.querySelector<HTMLElement>('#again') || after.querySelector<HTMLElement>('#back'))?.focus({ preventScroll: true });
  };
  const flip = (k: number) => {
    const sl = slots[k];
    if (!sl || sl.open || sl.busy) return;
    sl.busy = true;
    clearTimeout(autoTimer);
    const rar = sl.pl.def.rarity, rank = RANK[rar];
    // Spannung: je seltener, desto länger zittert die Karte (mit Herzschlag und abgedunkeltem Hintergrund)
    const suspense = sl.pl.holo ? Math.max(700, [0, 350, 1100, 1800][rank]) : [0, 350, 1100, 1800][rank];
    if (suspense) {
      sl.wrap.classList.add('charging');
      if (rank >= 2) scene.classList.add('dimmed');
      if (rank >= 2) { sfx('heartbeat'); setTimeout(() => sfx('heartbeat', 1.15), suspense * 0.5); }
      if (rank >= 3) setTimeout(() => sfx('heartbeat', 1.3), suspense * 0.8);
      sfx('riser', rank >= 2 ? 0.6 : 1.2);
    }
    setTimeout(() => {
      sl.open = true;
      sl.wrap.classList.remove('charging');
      sl.el.classList.add('in');
      sl.wrap.classList.add('flip');
      scene.classList.remove('dimmed');
      const rr = sl.wrap.getBoundingClientRect();
      const cx = rr.left + rr.width / 2, cy = rr.top + rr.height * 0.3;
      packSfx(rar);
      if (rank >= 1) burstFx(cx, rr.top + rr.height / 2, rar);
      if (rar === 'legendary') {
        flashScreen('#ffd04d', 800); banner(scene, sl.pl.def.kind === 'Held' ? 'HELD!!' : BANNER.legendary, RGB.legendary, true);
        confetti(cx, cy, 160, 'legendary', 24, 1.4); setTimeout(() => confetti(cx, cy, 90, 'all', 14, 1.6), 350);
        setTimeout(() => confetti(cx, cy, 60, 'legendary', 10, 1.2), 900);
        shake(scene, true);
      } else if (rar === 'epic') {
        flashScreen('#c86eff', 450); banner(scene, BANNER.epic, RGB.epic);
        confetti(cx, cy, 80, 'epic', 12, 1.2); shake(scene);
      } else if (rar === 'rare') {
        confetti(cx, cy, 30, 'rare', 4);
      } else {
        confetti(cx, cy, 10, 'common', 0, 0.6);
      }
      if (sl.pl.holo) { setTimeout(() => { sfx('holo'); confetti(cx, cy, 40, 'all', 8); }, 180); }
      if (sl.pl.after > sl.pl.before && sl.pl.before > 0) setTimeout(() => sfx('win', 1.2), 250);
      opened++;
      if (opened >= slots.length) finish();
      else autoTimer = window.setTimeout(() => flip(slots.findIndex(s => !s.open && !s.busy)), rank >= 2 ? 1700 : 900);
    }, suspense);
  };
  slots.forEach((sl, k) => sl.wrap.addEventListener('click', () => flip(k)));
  const after = scene.querySelector('.after')!;
  setTimeout(() => {
    if (opened) return;
    after.innerHTML = '<button id="flipall">Alle aufdecken</button>';
    after.querySelector('#flipall')!.addEventListener('click', () => {
      after.innerHTML = '';
      let delay = 0;
      slots.forEach((sl, k) => {
        if (sl.open || sl.busy) return;
        setTimeout(() => flip(k), delay);
        delay += RANK[sl.pl.def.rarity] >= 2 ? 2300 : RANK[sl.pl.def.rarity] === 1 ? 700 : 160;
      });
    });
  }, dealT);
  autoTimer = window.setTimeout(() => flip(0), dealT + 900);
}

function openAll(game: Game) {
  const agg = new Map<string, Pull & { count: number }>();
  const n = Math.min(game.s.packs, 50);
  const kinds: Record<PackKind, number> = { normal: 0, moon: 0, gold: 0, holo: 0 };
  for (let i = 0; i < n; i++) {
    const { kind, pulls } = openPack(game);
    kinds[kind]++;
    for (const pl of pulls) {
      const a = agg.get(pl.def.id);
      if (a) { a.after = pl.after; a.copiesAfter = pl.copiesAfter; a.refund += pl.refund; a.count++; a.holo ||= pl.holo; } else agg.set(pl.def.id, { ...pl, count: 1 });
    }
  }
  const special = (['holo', 'gold', 'moon'] as const).filter(k => kinds[k]).map(k => `<span class="tag" style="background:rgb(${PACK_KINDS[k].color})">${kinds[k]}× ${PACK_KINDS[k].name}</span>`).join(' ');
  const scene = makeStage('all finished');
  scene.innerHTML = `<div class="dim"></div><div class="hint">${n} Packs geöffnet</div>${special ? `<div class="packsum">${special}</div>` : ''}
    <div class="reveal grid"></div><div class="after"><div class="row"><button class="primary" id="album">Album</button><button id="back">Weiterspielen</button></div></div>`;
  const reveal = scene.querySelector('.reveal')!;
  const list = [...agg.values()].sort((a, b) => RANK[b.def.rarity] - RANK[a.def.rarity]);
  const best = list.length ? RANK[list[0].def.rarity] : 0;
  list.forEach((pl, i) => {
    const tag = (pl.before === 0 ? '<span class="tag">NEU!</span>' : pl.after > pl.before ? `<span class="tag up2">Lv ${pl.before} → ${pl.after}</span>` : '') +
      (pl.holo ? '<span class="tag holo">HOLO</span>' : '') +
      (pl.refund ? `<span class="tag dup">+${pl.refund} Splitter</span>` : '') + (pl.count > 1 ? ` <span class="tag dup">×${pl.count}</span>` : '');
    const el = cardEl(pl.def, pl.copiesAfter, tag || ' ', pl.holo, pl.after);
    reveal.appendChild(el);
    setTimeout(() => { el.classList.add('in'); if (i < 8) packSfx(i < 3 && best >= 1 ? pl.def.rarity : 'common', 1 + i * 0.05); }, 80 + i * 70);
  });
  if (best >= 2) setTimeout(() => {
    packSfx(best === 3 ? 'legendary' : 'epic');
    confetti(window.innerWidth / 2, window.innerHeight * 0.3, 120, best === 3 ? 'legendary' : 'epic', 16, 1.4);
  }, 300);
  scene.querySelector('#album')!.addEventListener('click', () => closeStage(() => openPackMenu(game)));
  scene.querySelector('#back')!.addEventListener('click', () => closeStage());
  scene.querySelector('.dim')!.addEventListener('click', () => closeStage());
}

// Set-Hinweis für andere Menüs (z. B. Tooltip)
export function setNameOf(cardId: string): string {
  return SET_OF[cardId]?.name ?? '';
}
