// Packs-Menü: Packs öffnen (mit Animation) und die eigenen Karten ansehen.
import { drawSprite, hasAnim, hasSheet, spriteCanvas } from '../assets';
import { CARDS, RARITY, rollCard, type CardDef } from '../data/cards';
import { fmt } from '../format';
import type { Game } from '../world/game';
import { sfx } from '../sfx';
import { esc, openModal } from './modal';

interface Pull { def: CardDef; before: number; after: number; refund: number }

const DUP_REFUND = 5;

/** Öffnet ein Pack: würfelt Karten, levelt auf, gibt bei Max-Level Splitter zurück. */
export function openOnePack(game: Game): Pull[] {
  const s = game.s;
  if (s.packs <= 0) return [];
  s.packs--;
  s.packsOpened++;
  const out: Pull[] = [];
  for (let i = 0; i < game.st.cardsPerPack; i++) {
    const def = rollCard(game.st.luck);
    const before = s.cards[def.id] || 0;
    const max = RARITY[def.rarity].maxLevel;
    if (before < max) {
      s.cards[def.id] = before + 1;
      out.push({ def, before, after: before + 1, refund: 0 });
    } else {
      s.shards += DUP_REFUND;
      out.push({ def, before, after: before, refund: DUP_REFUND });
    }
  }
  game.refreshStats();
  return out;
}

function cardEl(def: CardDef, lvl: number, tag = ''): HTMLElement {
  const el = document.createElement('div');
  const known = lvl > 0;
  el.className = `card r-${def.rarity}${known || tag ? '' : ' unknown'}`;
  const r = RARITY[def.rarity];
  el.innerHTML = `
    <span class="cl">${known ? `Lv ${lvl}/${r.maxLevel}` : ''}</span>
    <span class="ic"></span>
    <span class="cn">${esc(known || tag ? def.name : '???')}</span>
    <span class="cr" style="color:${r.color}">${r.name} · ${esc(def.kind)}</span>
    <span class="ce">${esc(known ? def.effect(lvl) : tag ? def.effect(1) : 'Noch nicht gefunden')}</span>
    ${tag}`;
  const ic = spriteCanvas(def.icon.sheet, def.icon.anim, 4, def.icon.tint);
  if (!known && !tag) ic.style.filter = 'brightness(0)';
  el.querySelector('.ic')!.appendChild(ic);
  return el;
}

function confetti(x: number, y: number, n: number) {
  const cols = ['#f29ac8', '#ffd166', '#8fd3ff', '#8fe3a8', '#c77dff', '#ffffff'];
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div');
    d.className = 'confetti';
    d.style.background = cols[i % cols.length];
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    document.body.appendChild(d);
    const a = Math.random() * Math.PI * 2, sp = 120 + Math.random() * 260;
    const dx = Math.cos(a) * sp, dy = Math.sin(a) * sp - 120;
    d.animate([
      { transform: 'translate(0,0) rotate(0)', opacity: 1 },
      { transform: `translate(${dx}px,${dy + 300}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
    ], { duration: 1200 + Math.random() * 600, easing: 'cubic-bezier(.2,.6,.4,1)' }).onfinish = () => d.remove();
  }
}

function tagFor(p: Pull): string {
  if (p.refund) return `<span class="tag dup">Max · +${p.refund} Splitter</span>`;
  if (p.before === 0) return '<span class="tag">NEU!</span>';
  return `<span class="tag up2">Level ${p.after}!</span>`;
}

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
      </div>
    </div>
    <h3>Deine Karten (${CARDS.filter(c => s.cards[c.id]).length} von ${CARDS.length})</h3>
    <p>Doppelte Karten leveln die vorhandene Karte auf. Je ${game.st.cardsPerPack} Karten pro Pack.</p>
    <div class="cards" id="collection"></div>`);
  p.querySelector('.pkimg')!.appendChild(spriteCanvas('pack', 'closed', 3));
  const col = p.querySelector('#collection')!;
  const order = ['legendary', 'epic', 'rare', 'common'];
  const sorted = [...CARDS].sort((a, b) => (s.cards[b.id] ? 1 : 0) - (s.cards[a.id] ? 1 : 0) || order.indexOf(a.rarity) - order.indexOf(b.rarity));
  for (const c of sorted) col.appendChild(cardEl(c, s.cards[c.id] || 0));
  p.querySelector('#p-open')?.addEventListener('click', () => openingScene(game));
  p.querySelector('#p-all')?.addEventListener('click', () => openAll(game));
}

const RANK = { common: 0, rare: 1, epic: 2, legendary: 3 } as const;
const RAYS = { common: '181,107,255', rare: '90,170,255', epic: '200,110,255', legendary: '255,205,80' } as const;

function flashScreen(color: string, ms = 350) {
  const d = document.createElement('div');
  d.className = 'screenflash';
  d.style.background = color;
  document.body.appendChild(d);
  d.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' }).onfinish = () => d.remove();
}

function openingScene(game: Game) {
  // Karten schon vorher ziehen: das Pack glüht in der Farbe der besten Karte (Vorahnung!)
  const pulls = openOnePack(game);
  const best = pulls.reduce((b, pl) => Math.max(b, RANK[pl.def.rarity]), 0);
  const bestR = (Object.keys(RANK) as (keyof typeof RANK)[])[best];
  const p = openModal(`<div class="opening"><h2>Tippe auf das Pack!</h2><div class="stagepk"><div class="rays" style="--rc:${RAYS[bestR]}"></div><span class="pk" role="button" tabindex="0" aria-label="Pack aufreißen"></span></div><div class="reveal"></div><div class="row" id="after"></div></div>`, false);
  const pk = p.querySelector<HTMLElement>('.pk')!;
  const rays = p.querySelector<HTMLElement>('.rays')!;
  if (hasAnim('pack', 'shine')) {
    // Glanzband läuft über das Pack, bis es aufgerissen wird
    const c = spriteCanvas('pack', 'closed', 5);
    const cx = c.getContext('2d')!;
    const t0 = performance.now();
    const loop = () => {
      if (!c.isConnected && performance.now() - t0 > 500) return;
      cx.clearRect(0, 0, c.width, c.height);
      drawSprite(cx, 'pack', 'shine', (performance.now() - t0) / 1000, c.width / 2, c.height / 2, { scale: 5 });
      requestAnimationFrame(loop);
    };
    pk.appendChild(c);
    requestAnimationFrame(loop);
  } else pk.appendChild(spriteCanvas('pack', 'closed', 5));
  pk.style.setProperty('--glow', RAYS[bestR]);
  if (best >= 2) pk.classList.add('hot');
  let done = false, taps = 0;
  const tear = () => {
    if (done) return;
    done = true;
    pk.innerHTML = '';
    pk.appendChild(spriteCanvas('pack', 'open', 5));
    pk.classList.add('tear');
    rays.classList.add('burst');
    sfx('tear');
    flashScreen('#ffffff', 300);
    const r = pk.getBoundingClientRect();
    confetti(r.left + r.width / 2, r.top + r.height / 2, 40 + best * 30);
    setTimeout(() => {
      p.querySelector('.stagepk')?.remove();
      p.querySelector('h2')!.textContent = 'Deine Karten';
      const reveal = p.querySelector('.reveal')!;
      const step = 520;
      pulls.forEach((pl, i) => {
        const el = cardEl(pl.def, pl.after, tagFor(pl));
        const wrap = document.createElement('div');
        wrap.className = `cardwrap r-${pl.def.rarity}`;
        wrap.innerHTML = '<div class="cardrays"></div><div class="cardback"></div>';
        if (hasSheet('card_back')) {
          const cb = wrap.querySelector<HTMLElement>('.cardback')!;
          cb.classList.add('sprite');
          cb.appendChild(spriteCanvas('card_back', 'back', 5));
        }
        wrap.appendChild(el);
        reveal.appendChild(wrap);
        setTimeout(() => wrap.classList.add('show'), 60 + i * 120);
        setTimeout(() => {
          el.classList.add('in');
          wrap.classList.add('flip');
          const rr = wrap.getBoundingClientRect();
          const rar = pl.def.rarity;
          if (rar === 'legendary') {
            sfx('legendary'); flashScreen('#ffd75a', 600); confetti(rr.left + rr.width / 2, rr.top + 40, 140);
            p.classList.add('quake'); setTimeout(() => p.classList.remove('quake'), 500);
          } else if (rar === 'epic') {
            sfx('epic'); flashScreen('#c86eff', 400); confetti(rr.left + rr.width / 2, rr.top + 40, 70);
          } else {
            sfx('card', 1 + i * 0.15); confetti(rr.left + rr.width / 2, rr.top + 40, rar === 'rare' ? 26 : 12);
          }
        }, 450 + i * step);
      });
      setTimeout(() => {
        const after = p.querySelector('#after')!;
        after.innerHTML = `${game.s.packs > 0 ? `<button class="primary" id="again">Nächstes Pack (${game.s.packs})</button>` : ''}<button id="back">Fertig</button>`;
        after.querySelector('#again')?.addEventListener('click', () => openingScene(game));
        after.querySelector('#back')!.addEventListener('click', () => openPackMenu(game));
      }, 450 + pulls.length * step);
    }, 380);
  };
  // Antippen lädt das Pack auf (wackelt stärker), beim 3. Tipp reißt es
  const tap = () => {
    if (done) return;
    taps++;
    sfx('click', 1 + taps * 0.25);
    pk.style.setProperty('--charge', String(taps));
    pk.classList.remove('bump'); void pk.offsetWidth; pk.classList.add('bump');
    if (taps >= 3) tear();
  };
  pk.addEventListener('click', tap);
  pk.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') tap(); });
  setTimeout(tear, 3500); // öffnet sich nach kurzer Zeit auch von selbst
}

function openAll(game: Game) {
  const agg = new Map<string, Pull & { count: number }>();
  const n = Math.min(game.s.packs, 50);
  for (let i = 0; i < n; i++) {
    for (const pl of openOnePack(game)) {
      const a = agg.get(pl.def.id);
      if (a) { a.after = pl.after; a.refund += pl.refund; a.count++; } else agg.set(pl.def.id, { ...pl, count: 1 });
    }
  }
  const p = openModal(`<h2>${n} Packs geöffnet</h2><div class="reveal" style="margin-top:12px"></div><div class="row" style="justify-content:center;margin-top:14px"><button class="primary" id="back">Fertig</button></div>`, true, () => {});
  const reveal = p.querySelector('.reveal')!;
  const order = ['legendary', 'epic', 'rare', 'common'];
  [...agg.values()].sort((a, b) => order.indexOf(a.def.rarity) - order.indexOf(b.def.rarity)).forEach((pl, i) => {
    const tag = (pl.before === 0 ? '<span class="tag">NEU!</span>' : pl.after > pl.before ? `<span class="tag up2">Lv ${pl.before} → ${pl.after}</span>` : '') +
      (pl.refund ? `<span class="tag dup">+${pl.refund} Splitter</span>` : '') + (pl.count > 1 ? ` <span class="tag dup">×${pl.count}</span>` : '');
    const el = cardEl(pl.def, pl.after, tag || ' ');
    reveal.appendChild(el);
    setTimeout(() => el.classList.add('in'), 80 + i * 90);
  });
  p.querySelector('#back')!.addEventListener('click', () => openPackMenu(game));
}
