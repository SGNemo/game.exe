// Packs-Menü: Packs öffnen (mit viel Spannung) und die eigenen Karten ansehen.
// Ablauf beim Öffnen: Pack-Sorte wird gewürfelt (Mond/Gold/Holo) -> Pack fällt rein -> antippen lädt auf ->
// Pack reißt -> Karten liegen verdeckt da, die besten zuletzt -> seltene Karten zittern, Herzschlag, dann Enthüllung.
import { drawSprite, hasAnim, hasSheet, spriteCanvas } from '../assets';
import { CARDS, RARITY, type CardDef, type Rarity } from '../data/cards';
import { PACK_KINDS, RANK, rollPackCards, rollPackKind, type PackKind } from '../data/packs';
import { fmt } from '../format';
import type { Game } from '../world/game';
import { sfx } from '../sfx';
import { esc, openModal } from './modal';

export interface Pull { def: CardDef; before: number; after: number; refund: number; holo: boolean }

const DUP_REFUND = 5;
const RARITIES: Rarity[] = ['common', 'rare', 'epic', 'legendary'];
const RGB: Record<Rarity, string> = { common: '185,195,207', rare: '90,170,255', epic: '200,110,255', legendary: '255,205,80' };
const BANNER: Record<Rarity, string> = { common: '', rare: 'Selten!', epic: 'EPISCH!', legendary: 'LEGENDÄR!!' };
/** Öffnet ein Pack: würfelt Sorte und Karten, levelt auf, gibt bei Max-Level Splitter zurück. */
export function openPack(game: Game): { kind: PackKind; pulls: Pull[] } {
  const s = game.s;
  if (s.packs <= 0) return { kind: 'normal', pulls: [] };
  s.packs--;
  s.packsOpened++;
  const kind = rollPackKind(game.st.luck);
  const pulls: Pull[] = [];
  for (const { def, holo } of rollPackCards(kind, game.st.cardsPerPack, game.st.luck)) {
    const before = s.cards[def.id] || 0;
    const max = RARITY[def.rarity].maxLevel;
    const gain = holo ? 2 : 1;
    const after = Math.min(max, before + gain);
    const lost = before + gain - after;
    if (lost > 0) s.shards += DUP_REFUND * lost * (holo ? 2 : 1);
    s.cards[def.id] = after;
    pulls.push({ def, before, after, refund: lost > 0 ? DUP_REFUND * lost * (holo ? 2 : 1) : 0, holo });
  }
  game.refreshStats();
  return { kind, pulls };
}

/** Kompatibel zum alten Aufruf (Dev-Konsole). */
export function openOnePack(game: Game): Pull[] {
  return openPack(game).pulls;
}

function cardEl(def: CardDef, lvl: number, tag = '', holo = false): HTMLElement {
  const el = document.createElement('div');
  const known = lvl > 0;
  el.className = `card r-${def.rarity}${known || tag ? '' : ' unknown'}${holo ? ' holo' : ''}`;
  const r = RARITY[def.rarity];
  el.innerHTML = `
    <span class="cl">${known ? `Lv ${lvl}/${r.maxLevel}` : ''}</span>
    <span class="ic"></span>
    <span class="cn">${esc(known || tag ? def.name : '???')}</span>
    <span class="cr" style="color:${r.color}">${r.name} · ${esc(def.kind)}</span>
    <span class="ce">${esc(known ? def.effect(lvl) : tag ? def.effect(1) : 'Noch nicht gefunden')}</span>
    ${tag}${holo ? '<span class="holofoil"></span>' : ''}`;
  const ic = spriteCanvas(def.icon.sheet, def.icon.anim, 4, def.icon.tint);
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
function confetti(x: number, y: number, n: number, rar: Rarity | 'all' = 'all', stars = 0) {
  const cols = CONFETTI[rar];
  for (let i = 0; i < n + stars; i++) {
    const star = i >= n;
    const d = star && hasSheet('sparkle') ? spriteCanvas('sparkle', 'star', 3) : document.createElement('div');
    d.className = star ? 'confetti star' : 'confetti';
    if (!star) {
      d.style.background = cols[i % cols.length];
      const sz = 4 + Math.floor(Math.random() * 3) * 2;
      d.style.width = d.style.height = sz + 'px';
    }
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    document.body.appendChild(d);
    const a = Math.random() * Math.PI * 2, sp = 120 + Math.random() * (star ? 380 : 280);
    const dx = Math.cos(a) * sp, dy = Math.sin(a) * sp - 140;
    d.animate([
      { transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.7}px,${dy * 0.7}px) rotate(${Math.random() * 360}deg) scale(${star ? 1.4 : 1})`, opacity: 1, offset: 0.35 },
      { transform: `translate(${dx}px,${dy + 320}px) rotate(${Math.random() * 720}deg) scale(.6)`, opacity: 0 },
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
  if (p.after === p.before) return `${h}<span class="tag dup">Max · +${p.refund} Splitter</span>`;
  if (p.before === 0) return `<span class="tag">NEU!</span>${h}`;
  return `<span class="tag up2">Level ${p.after}!</span>${h}`;
}

// ---------------------------------------------------------------- Menü
export function openPackMenu(game: Game) {
  const s = game.s;
  const { have, cost } = game.packProgress();
  const p = openModal(`
    <h2>Booster-Packs</h2>
    <p>Pack-Splitter kommen aus den ★-Fächern im Nagelbrett, aus Splitter-Blöcken und aus jedem geschafften Würfel.</p>
    <div class="packbox">
      <span class="pkimg"></span>
      <div>
        <div style="font-size:22px"><b>${s.packs}</b> ${s.packs === 1 ? 'Pack' : 'Packs'} bereit</div>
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
    <h3>Deine Karten (${CARDS.filter(c => s.cards[c.id]).length} von ${CARDS.length})</h3>
    <p>Doppelte Karten leveln die vorhandene Karte auf. Je ${game.st.cardsPerPack} Karten pro Pack.</p>
    <div class="cards" id="collection"></div>`);
  p.querySelector('.pkimg')!.appendChild(animatedPack('', 3));
  const col = p.querySelector('#collection')!;
  const order = ['legendary', 'epic', 'rare', 'common'];
  const sorted = [...CARDS].sort((a, b) => (s.cards[b.id] ? 1 : 0) - (s.cards[a.id] ? 1 : 0) || order.indexOf(a.rarity) - order.indexOf(b.rarity));
  for (const c of sorted) col.appendChild(cardEl(c, s.cards[c.id] || 0));
  p.querySelector('#p-open')?.addEventListener('click', () => openingScene(game));
  p.querySelector('#p-all')?.addEventListener('click', () => openAll(game));
}

// ---------------------------------------------------------------- Öffnen
function openingScene(game: Game) {
  const { kind, pulls } = openPack(game);
  if (!pulls.length) return openPackMenu(game);
  const pk0 = PACK_KINDS[kind];
  const best = pulls.reduce((b, pl) => Math.max(b, RANK[pl.def.rarity]), 0);
  const anim = hasAnim('pack', 'closed' + pk0.anim) ? pk0.anim : '';
  const p = openModal(`<div class="opening k-${kind}"><div class="dim"></div><h2>${kind === 'normal' ? 'Tippe auf das Pack!' : esc(pk0.name) + '!'}</h2>
    <div class="stagepk"><div class="rays" style="--rc:${pk0.color}"></div><span class="pk drop" role="button" tabindex="0" aria-label="Pack aufreißen"></span></div>
    <div class="reveal"></div><div class="row" id="after"></div></div>`, false);
  const scene = p.querySelector<HTMLElement>('.opening')!;
  const pk = p.querySelector<HTMLElement>('.pk')!;
  const rays = p.querySelector<HTMLElement>('.rays')!;
  pk.appendChild(animatedPack(anim, 5));
  // Vorahnung: das Pack glüht leicht in der Farbe der besten Karte (nur ab episch spürbar)
  pk.style.setProperty('--glow', best >= 2 ? RGB[RARITIES[best]] : pk0.color);
  if (best >= 2) pk.classList.add('hot');
  setTimeout(() => pk.classList.remove('drop'), 650);
  if (kind !== 'normal') {
    setTimeout(() => {
      sfx(kind === 'holo' ? 'legendary' : kind === 'gold' ? 'epic' : 'relic');
      flashScreen(`rgb(${pk0.color})`, 400, 0.5);
      banner(scene, pk0.name.toUpperCase() + '!', pk0.color, kind === 'holo');
      const r = pk.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height / 2, kind === 'holo' ? 60 : 30, kind === 'gold' ? 'legendary' : 'all', 8);
    }, 450);
  }

  let done = false, taps = 0;
  const tear = () => {
    if (done) return;
    done = true;
    pk.innerHTML = '';
    pk.appendChild(spriteCanvas('pack', 'open' + anim, 5));
    pk.classList.add('tear');
    rays.classList.add('burst');
    sfx('tear');
    flashScreen('#ffffff', 300);
    shake(p);
    const r = pk.getBoundingClientRect();
    confetti(r.left + r.width / 2, r.top + r.height / 2, 40 + best * 25, 'all', 4 + best * 4);
    setTimeout(() => dealCards(game, p, scene, pulls), 380);
  };
  // Antippen lädt das Pack auf (wackelt stärker, Ton steigt, Funken fliegen), beim 3. Tipp reißt es
  const tap = () => {
    if (done) return;
    taps++;
    sfx('click', 1 + taps * 0.25);
    sfx('riser', 0.8 + taps * 0.3);
    pk.style.setProperty('--charge', String(taps));
    pk.classList.remove('bump'); void pk.offsetWidth; pk.classList.add('bump');
    const r = pk.getBoundingClientRect();
    confetti(r.left + r.width / 2, r.top + r.height * 0.3, 6 + taps * 4, 'all', taps);
    if (taps >= 3) tear();
  };
  pk.addEventListener('click', tap);
  pk.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') tap(); });
  setTimeout(tear, 4000); // öffnet sich nach kurzer Zeit auch von selbst
}

/** Karten verdeckt austeilen (beste zuletzt), dann eine nach der anderen aufdecken. */
function dealCards(game: Game, p: HTMLElement, scene: HTMLElement, pulls: Pull[]) {
  p.querySelector('.stagepk')?.remove();
  p.querySelector('h2')!.textContent = 'Tippe die Karten an!';
  const reveal = p.querySelector<HTMLElement>('.reveal')!;
  // Reihenfolge: gewöhnliche zuerst, die besten zum Schluss (Spannung!)
  const order = pulls.map((pl, i) => ({ pl, i })).sort((a, b) =>
    RANK[a.pl.def.rarity] - RANK[b.pl.def.rarity] || Number(a.pl.holo) - Number(b.pl.holo) || a.i - b.i).map(o => o.pl);
  const slots = order.map((pl, i) => {
    const el = cardEl(pl.def, pl.after, tagFor(pl), pl.holo);
    const wrap = document.createElement('div');
    wrap.className = `cardwrap r-${pl.def.rarity}${pl.holo ? ' isholo' : ''}`;
    wrap.style.setProperty('--rc', RGB[pl.def.rarity]);
    wrap.innerHTML = '<div class="cardrays"></div><div class="cardback"></div>';
    if (hasSheet('card_back')) {
      const cb = wrap.querySelector<HTMLElement>('.cardback')!;
      cb.classList.add('sprite');
      cb.appendChild(spriteCanvas('card_back', 'back', 5));
    }
    // Vorahnung auf der Rückseite: selten = leichter Schimmer, episch+ = Zittern und farbiger Rand
    if (RANK[pl.def.rarity] >= 1 || pl.holo) wrap.classList.add('tease');
    wrap.appendChild(el);
    reveal.appendChild(wrap);
    setTimeout(() => { wrap.classList.add('show'); sfx('card', 0.7 + i * 0.08); }, 80 + i * 110);
    return { wrap, el, pl, open: false, busy: false };
  });
  let opened = 0;
  let autoTimer = 0;
  const finish = () => {
    const nNew = pulls.filter(x => x.before === 0).length;
    const nUp = pulls.filter(x => x.before > 0 && x.after > x.before).length;
    const nHolo = pulls.filter(x => x.holo).length;
    const shards = pulls.reduce((a, x) => a + x.refund, 0);
    p.querySelector('h2')!.textContent = 'Deine Karten';
    const after = p.querySelector('#after')!;
    after.innerHTML = `<div class="packsum">${nNew ? `<span class="tag">${nNew} neu</span>` : ''}${nUp ? `<span class="tag up2">${nUp} Level-up</span>` : ''}${nHolo ? `<span class="tag holo">${nHolo} Holo</span>` : ''}${shards ? `<span class="tag dup">+${shards} Splitter</span>` : ''}</div>
      ${game.s.packs > 0 ? `<button class="primary" id="again">Nächstes Pack (${game.s.packs})</button>` : ''}<button id="back">Fertig</button>`;
    after.querySelector('#again')?.addEventListener('click', () => openingScene(game));
    after.querySelector('#back')!.addEventListener('click', () => openPackMenu(game));
  };
  const flip = (k: number) => {
    const sl = slots[k];
    if (!sl || sl.open || sl.busy) return;
    sl.busy = true;
    clearTimeout(autoTimer);
    const rar = sl.pl.def.rarity, rank = RANK[rar];
    // Spannung: je seltener, desto länger zittert die Karte (mit Herzschlag und abgedunkeltem Hintergrund)
    const suspense = sl.pl.holo ? Math.max(700, [0, 350, 1100, 1700][rank]) : [0, 350, 1100, 1700][rank];
    if (suspense) {
      sl.wrap.classList.add('charging');
      if (rank >= 2) scene.classList.add('dimmed');
      if (rank >= 2) { sfx('heartbeat'); setTimeout(() => sfx('heartbeat', 1.15), suspense * 0.55); }
      sfx('riser', rank >= 2 ? 0.6 : 1.2);
    }
    setTimeout(() => {
      sl.open = true;
      sl.wrap.classList.remove('charging');
      sl.el.classList.add('in');
      sl.wrap.classList.add('flip');
      scene.classList.remove('dimmed');
      const rr = sl.wrap.getBoundingClientRect();
      const cx = rr.left + rr.width / 2, cy = rr.top + 50;
      if (rar === 'legendary') {
        sfx('legendary'); flashScreen('#ffd04d', 700); banner(scene, BANNER.legendary, RGB.legendary, true);
        confetti(cx, cy, 160, 'legendary', 24); setTimeout(() => confetti(cx, cy, 80, 'all', 10), 350);
        shake(p, true);
      } else if (rar === 'epic') {
        sfx('epic'); flashScreen('#c86eff', 450); banner(scene, BANNER.epic, RGB.epic);
        confetti(cx, cy, 80, 'epic', 12); shake(p);
      } else if (rar === 'rare') {
        sfx('card', 1.3); sfx('relic'); confetti(cx, cy, 30, 'rare', 4);
      } else {
        sfx('card', 1 + k * 0.12); confetti(cx, cy, 12, 'common');
      }
      if (sl.pl.holo) { setTimeout(() => { sfx('holo'); confetti(cx, cy, 40, 'all', 8); }, 180); }
      opened++;
      if (opened >= slots.length) finish();
      else autoTimer = window.setTimeout(() => flip(slots.findIndex(s => !s.open && !s.busy)), 1400);
    }, suspense);
  };
  slots.forEach((sl, k) => sl.wrap.addEventListener('click', () => flip(k)));
  const after = p.querySelector('#after')!;
  after.innerHTML = '<button id="flipall">Alle aufdecken</button>';
  after.querySelector('#flipall')!.addEventListener('click', () => {
    after.innerHTML = '';
    // alle gewöhnlichen sofort, die seltenen nacheinander mit Spannung
    let delay = 0;
    slots.forEach((sl, k) => {
      if (sl.open || sl.busy) return;
      setTimeout(() => flip(k), delay);
      delay += RANK[sl.pl.def.rarity] >= 2 ? 2200 : RANK[sl.pl.def.rarity] === 1 ? 700 : 180;
    });
  });
  autoTimer = window.setTimeout(() => flip(0), 80 + slots.length * 110 + 1600);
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
      if (a) { a.after = pl.after; a.refund += pl.refund; a.count++; a.holo ||= pl.holo; } else agg.set(pl.def.id, { ...pl, count: 1 });
    }
  }
  const special = (['holo', 'gold', 'moon'] as const).filter(k => kinds[k]).map(k => `<span class="tag" style="background:rgb(${PACK_KINDS[k].color})">${kinds[k]}× ${PACK_KINDS[k].name}</span>`).join(' ');
  const p = openModal(`<div class="opening"><h2>${n} Packs geöffnet</h2>${special ? `<div class="packsum">${special}</div>` : ''}<div class="reveal" style="margin-top:12px"></div><div class="row" style="justify-content:center;margin-top:14px"><button class="primary" id="back">Fertig</button></div></div>`, true, () => {});
  const reveal = p.querySelector('.reveal')!;
  const order = ['legendary', 'epic', 'rare', 'common'];
  const list = [...agg.values()].sort((a, b) => order.indexOf(a.def.rarity) - order.indexOf(b.def.rarity));
  const best = list.length ? RANK[list[0].def.rarity] : 0;
  list.forEach((pl, i) => {
    const tag = (pl.before === 0 ? '<span class="tag">NEU!</span>' : pl.after > pl.before ? `<span class="tag up2">Lv ${pl.before} → ${pl.after}</span>` : '') +
      (pl.holo ? '<span class="tag holo">HOLO</span>' : '') +
      (pl.refund ? `<span class="tag dup">+${pl.refund} Splitter</span>` : '') + (pl.count > 1 ? ` <span class="tag dup">×${pl.count}</span>` : '');
    const el = cardEl(pl.def, pl.after, tag || ' ', pl.holo);
    reveal.appendChild(el);
    setTimeout(() => { el.classList.add('in'); if (i < 6) sfx('card', 1 + i * 0.1); }, 80 + i * 90);
  });
  if (best >= 2) setTimeout(() => {
    const r = p.getBoundingClientRect();
    sfx(best === 3 ? 'legendary' : 'epic');
    confetti(r.left + r.width / 2, r.top + 120, 90, best === 3 ? 'legendary' : 'epic', 12);
  }, 300);
  p.querySelector('#back')!.addEventListener('click', () => openPackMenu(game));
}
