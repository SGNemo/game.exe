// Runde 7: Rubbellose (Bühne zum Freirubbeln mit der Maus) und das Fenster "Doppelt oder nichts".
// Logik: src/world/luck.ts, Regeln/Zahlen: src/data/luck.ts.
import { drawSprite, hasAnim, hasSheet, sheetFrame } from '../assets';
import { DON_CHANCE, DON_MAX_STEPS, DON_TIMEOUT, SYM_NAME, type TicketSym } from '../data/luck';
import { isUnlocked } from '../data/unlocks';
import { sfx } from '../sfx';
import type { Game } from '../world/game';
import { describePayout, FLIP_SECS } from '../world/luck';
import { closeModal, esc, isModalOpen } from './modal';

// ---------------- Zeichnen der Los-Bilder ----------------
const CELL = 32, GAP = 4, PAD = 6;
const SIZE = PAD * 2 + CELL * 3 + GAP * 2;
const SYM_COLOR: Record<TicketSym, string> = {
  ore: '#c9b48a', orebig: '#ffd166', coin: '#ffe066', ball: '#ffffff', shard: '#ff8fd0', key: '#ffe066', tools: '#7dff9a', pack: '#6fc8ff', jackpot: '#ff5f6d',
};
/** Ersatz aus dem Glücksautomaten, bis der Grafik-Thread eigene Bilder liefert (Sheet "scratch_symbols"). */
const SLOT_SYM: Record<TicketSym, string> = { ore: 'ore', orebig: 'ore', ball: 'ball', shard: 'shard', key: 'key', tools: 'clover', coin: 'seven', pack: 'star', jackpot: 'seven' };
/** Bilder aus dem Grafik-Thread (Runde 7, Sheet scratch_symbols 14×14). Schlüssel kommt aus dem Automaten. */
const SCRATCH_SYM: Partial<Record<TicketSym, string>> = { ore: 'muenze', orebig: 'diamant', ball: 'kugel', shard: 'gem', tools: 'kleeblatt', coin: 'muenze', pack: 'pack', jackpot: 'krone' };

function drawSym(ctx: CanvasRenderingContext2D, sym: TicketSym, cx: number, cy: number, t: number) {
  // eigene 24×24-Bilder (Grafik-Thread, Runde 7); ältere 14×14-Fassung über SCRATCH_SYM
  if (hasAnim('scratch_symbols', sym)) { drawSprite(ctx, 'scratch_symbols', sym, t, cx, cy, { scale: symScale() }); return; }
  const a = SCRATCH_SYM[sym];
  if (a && hasAnim('scratch_symbols', a)) { drawSprite(ctx, 'scratch_symbols', a, t, cx, cy, { scale: symScale() }); return; }
  if (sym === 'pack' && hasSheet('pack')) { drawSprite(ctx, 'pack', 'closed', t, cx, cy, { scale: 0.5 }); return; }
  if (hasSheet('slot_symbols')) {
    if (sym === 'orebig') {
      drawSprite(ctx, 'slot_symbols', 'ore', t, cx - 5, cy + 3, { tint: '#ffd166' });
      drawSprite(ctx, 'slot_symbols', 'ore', t, cx + 5, cy + 3, { tint: '#ffd166' });
      drawSprite(ctx, 'slot_symbols', 'ore', t, cx, cy - 5, { tint: '#ffd166' });
      return;
    }
    drawSprite(ctx, 'slot_symbols', SLOT_SYM[sym], t, cx, cy, { scale: 2 });
    return;
  }
  ctx.fillStyle = SYM_COLOR[sym];
  ctx.font = '10px Silkscreen, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sym === 'jackpot' ? '777' : sym.slice(0, 3).toUpperCase(), cx, cy);
}
/** 24er-Bilder einfach, 14er doppelt. */
const symScale = () => (sheetFrame('scratch_symbols') >= 20 ? 1 : 2);
const cellXY = (i: number): [number, number] => [PAD + (i % 3) * (CELL + GAP), PAD + Math.floor(i / 3) * (CELL + GAP)];

function drawBase(ctx: CanvasRenderingContext2D, cells: TicketSym[], win: TicketSym[], t: number, gold = false) {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, SIZE, SIZE);
  // Los-Papier
  ctx.fillStyle = gold ? '#cdb47a' : '#f3e6c4'; // Runde 31: Gold gedämpft (war grell)
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = gold ? '#a98a4e' : '#d9c49a';
  for (let y = 0; y < SIZE; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < SIZE; x += 4) ctx.fillRect(x, y, 1, 1);
  ctx.fillStyle = gold ? '#7a5424' : '#7a4a9a';
  ctx.fillRect(0, 0, SIZE, 2); ctx.fillRect(0, SIZE - 2, SIZE, 2); ctx.fillRect(0, 0, 2, SIZE); ctx.fillRect(SIZE - 2, 0, 2, SIZE);
  cells.forEach((sym, i) => {
    const [x, y] = cellXY(i);
    const hit = win.includes(sym);
    ctx.fillStyle = hit ? (Math.floor(t * 4) % 2 ? '#ffe066' : '#ffb347') : '#2a1a40';
    ctx.fillRect(x, y, CELL, CELL);
    ctx.fillStyle = hit ? '#3a1e10' : '#1a1026';
    ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
    drawSym(ctx, sym, x + CELL / 2, y + CELL / 2, t);
    if (hit && hasAnim('scratch_symbols', 'win')) drawSprite(ctx, 'scratch_symbols', 'win', t, x + CELL / 2, y + CELL / 2, { scale: symScale() });
  });
}

/** Silberne Rubbel-Schicht mit kleinem Muster und Fragezeichen. */
function drawCover(ctx: CanvasRenderingContext2D, gold = false) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 9; i++) {
    const [x, y] = cellXY(i);
    ctx.fillStyle = '#a8a4b8';
    ctx.fillRect(x - 1, y - 1, CELL + 2, CELL + 2);
    ctx.fillStyle = '#c9c6d8';
    for (let yy = 0; yy < CELL; yy += 3) for (let xx = (yy / 3) % 2 ? 1 : 0; xx < CELL; xx += 3) ctx.fillRect(x + xx, y + yy, 1, 1);
    ctx.fillStyle = '#e8e6f2';
    ctx.fillRect(x - 1, y - 1, CELL + 2, 1);
    if (hasAnim('scratch_cover', 'cover')) { drawSprite(ctx, 'scratch_cover', gold ? 'cover_gold' : 'cover', 0, x + CELL / 2, y + CELL / 2, { scale: 2, frame: i % 3 }); continue; }
    ctx.fillStyle = '#7d7990';
    ctx.font = '16px Silkscreen, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', x + CELL / 2, y + CELL / 2 + 1);
  }
  // Runde 31 (Bewertung: Gold-Felder zu grell): goldene Rubbel-Schicht abdunkeln, Form bleibt
  if (gold) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(46,24,64,0.38)';
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** Anteil freigerubbelt je Feld (0..1). */
function clearedPerCell(ctx: CanvasRenderingContext2D): number[] {
  const data = ctx.getImageData(0, 0, SIZE, SIZE).data;
  const out: number[] = [];
  for (let i = 0; i < 9; i++) {
    const [x0, y0] = cellXY(i);
    let clear = 0, n = 0;
    for (let y = y0; y < y0 + CELL; y += 2) for (let x = x0; x < x0 + CELL; x += 2) { n++; if (data[(y * SIZE + x) * 4 + 3] < 40) clear++; }
    out.push(clear / n);
  }
  return out;
}

// ---------------- Rubbel-Bühne ----------------
let stage: HTMLElement | null = null;
let raf = 0;

export function isScratchOpen() { return !!stage; }

function closeScratch() {
  cancelAnimationFrame(raf);
  stage?.remove();
  stage = null;
}

// Runde 31: Escape schließt das Rubbellos wie „Weiterspielen“ (halb gerubbelt wird aufgedeckt)
if (typeof document !== 'undefined') document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !stage) return;
  const close = stage.querySelector<HTMLButtonElement>('#sc-close');
  if (close) close.click(); else closeScratch();
});

export function openScratch(game: Game) {
  if (!isUnlocked(game.s, 'rubbel')) return;
  if (isModalOpen()) closeModal();
  closeScratch();
  game.userActed();
  const st = document.createElement('div');
  st.className = 'scratchstage';
  st.setAttribute('role', 'dialog');
  st.setAttribute('aria-modal', 'true');
  st.setAttribute('aria-label', 'Rubbellos');
  document.body.appendChild(st);
  stage = st;
  showTicket(game, st);
}

function showTicket(game: Game, st: HTMLElement) {
  cancelAnimationFrame(raf);
  const tk = game.luck.openTicket();
  if (!tk) {
    st.innerHTML = `<div class="dim"></div><div class="sc-card"><h2>Keine Rubbellose</h2>
      <p>Lose gibt es beim Level-Up, am Automaten (Stern-Paar) und im Los-Fach.</p>
      <div class="row"><button class="primary" id="sc-close">Weiterspielen</button></div></div>`;
    st.querySelector('#sc-close')!.addEventListener('click', closeScratch);
    st.querySelector('.dim')!.addEventListener('click', closeScratch);
    return;
  }
  const scale = Math.max(2, Math.floor(Math.min(window.innerHeight * 0.42, window.innerWidth * 0.8, 720) / SIZE));
  st.innerHTML = `<div class="dim"></div><div class="sc-card">
      <h2>${tk.gold ? '<span style="color:#ffd166">GOLD-LOS</span> · Gewinne ×2' : 'Rubbellos'}</h2>
      <p class="sc-hint">Rubbel frei! Drei gleiche gewinnen.</p>
      <div class="sc-wrap" style="width:${SIZE * scale}px;height:${SIZE * scale}px">
        <canvas class="sc-base" width="${SIZE}" height="${SIZE}"></canvas>
        <canvas class="sc-cover" width="${SIZE}" height="${SIZE}"></canvas>
      </div>
      <div class="sc-result" aria-live="polite"></div>
      <div class="row sc-btns">
        <button id="sc-reveal">Aufdecken</button>
        <button class="primary" id="sc-next" hidden></button>
        <button id="sc-all" hidden></button>
        <button id="sc-close">Weiterspielen</button>
      </div></div>`;
  const base = st.querySelector<HTMLCanvasElement>('.sc-base')!.getContext('2d')!;
  const coverC = st.querySelector<HTMLCanvasElement>('.sc-cover')!;
  const cover = coverC.getContext('2d', { willReadFrequently: true })!;
  drawCover(cover, tk.gold);
  const result = st.querySelector<HTMLElement>('.sc-result')!;
  const next = st.querySelector<HTMLButtonElement>('#sc-next')!;
  const all = st.querySelector<HTMLButtonElement>('#sc-all')!;
  const reveal = st.querySelector<HTMLButtonElement>('#sc-reveal')!;
  let done = false, last: [number, number] | null = null, checkT = 0, fade = 1, rubT = 0;
  const t0 = performance.now();

  const finish = () => {
    if (done) return;
    done = true;
    reveal.hidden = true;
    const label = game.luck.claimTicket();
    const big = tk.def.sym === 'jackpot' || tk.def.sym === 'pack' || tk.gold || !!tk.def2;
    const don = game.luck.offer && game.luck.offer.src === 'ticket' && !game.luck.offer.end;
    const name = SYM_NAME[tk.def.sym];
    const rest = label.toLowerCase().startsWith(name.toLowerCase()) ? label.slice(name.length).replace(/^[\s:!]+/, '') : label;
    result.innerHTML = `${tk.def2 ? '<b style="color:#7dff9a">DOPPEL-GEWINN!</b> ' : ''}<b style="color:${SYM_COLOR[tk.def.sym]}">${esc(name)}!</b> ${esc(don ? rest + ' · Doppelt oder nichts?' : rest)}`;
    result.classList.add(big ? 'big' : 'win');
    const n = game.luck.tickets;
    next.hidden = n <= 0;
    next.textContent = `Nächstes Los (${n})`;
    all.hidden = n <= 1;
    all.textContent = `Alle aufdecken (${n})`;
  };
  const scratchAt = (e: PointerEvent) => {
    const r = coverC.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * SIZE, y = ((e.clientY - r.top) / r.height) * SIZE;
    cover.globalCompositeOperation = 'destination-out';
    cover.lineWidth = 9;
    cover.lineCap = 'round';
    cover.beginPath();
    cover.moveTo(last ? last[0] : x, last ? last[1] : y);
    cover.lineTo(x, y);
    cover.stroke();
    // Silber-Krümel fliegen weg (nur ein paar)
    last = [x, y];
    const now = performance.now();
    if (now - rubT > 70) { rubT = now; sfx('tick', 1.8 + Math.random() * 0.6); }
  };
  coverC.addEventListener('pointerdown', e => { coverC.setPointerCapture(e.pointerId); last = null; scratchAt(e); });
  coverC.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'mouse' && e.shiftKey) scratchAt(e); else last = null; });
  coverC.addEventListener('pointerup', () => { last = null; });
  reveal.addEventListener('click', () => { fade = 0.999; finish(); });
  next.addEventListener('click', () => showTicket(game, st));
  all.addEventListener('click', () => openAll(game, st));
  st.querySelector('#sc-close')!.addEventListener('click', () => {
    // halb gerubbeltes Los nicht verlieren: wird beim Schließen aufgedeckt
    if (!done) finish();
    closeScratch();
  });

  const loop = () => {
    const t = (performance.now() - t0) / 1000;
    drawBase(base, tk.cells, done ? [tk.def.sym, ...(tk.def2 ? [tk.def2.sym] : [])] : [], t, tk.gold);
    if (!done && t - checkT > 0.15) {
      checkT = t;
      const c = clearedPerCell(cover);
      const wins = tk.cells.map((s, i) => s === tk.def.sym || s === tk.def2?.sym ? c[i] : 1);
      const total = c.reduce((a, b) => a + b, 0) / 9;
      if (wins.every(v => v > 0.5) || total > 0.7) { fade = 0.999; finish(); }
    }
    if (done && fade > 0) {
      fade = Math.max(0, fade - 0.06);
      coverC.style.opacity = String(fade);
    }
    raf = requestAnimationFrame(loop);
  };
  loop();
}

/** Alle restlichen Lose auf einmal (ohne Doppelt oder nichts). */
function openAll(game: Game, st: HTMLElement) {
  cancelAnimationFrame(raf);
  const lines: string[] = [];
  let jack = false;
  for (let i = 0; i < 50; i++) {
    const tk = game.luck.openTicket();
    if (!tk) break;
    if (tk.def.sym === 'jackpot') jack = true;
    lines.push(`<li>${tk.gold ? '<b style="color:#ffd166">Gold</b> ' : ''}<b style="color:${SYM_COLOR[tk.def.sym]}">${esc(SYM_NAME[tk.def.sym])}</b> ${esc(game.luck.claimTicket(false))}</li>`);
  }
  sfx(jack ? 'legendary' : 'epic');
  st.innerHTML = `<div class="dim"></div><div class="sc-card"><h2>${lines.length} Lose aufgedeckt</h2>
    <ul class="sc-list">${lines.join('')}</ul>
    <div class="row"><button class="primary" id="sc-close">Weiterspielen</button></div></div>`;
  st.querySelector('#sc-close')!.addEventListener('click', closeScratch);
}

// ---------------- HUD: Knopf und Doppelt-oder-nichts-Fenster ----------------
let donEl: HTMLElement | null = null;
let donKey = '';

function ensureDon(game: Game): HTMLElement {
  if (donEl) return donEl;
  const el = document.createElement('div');
  el.id = 'donbox';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Doppelt oder nichts');
  document.body.appendChild(el);
  el.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    game.userActed();
    if (b.id === 'don-take') game.luck.take();
    else if (b.id === 'don-double') game.luck.double();
  });
  donEl = el;
  return el;
}

/** 10× pro Sekunde mit dem HUD. */
export function updateLuckHud(game: Game) {
  const s = game.s;
  const btn = document.getElementById('btn-rubbel');
  if (btn) {
    const on = isUnlocked(s, 'rubbel');
    if (btn.hidden === on) btn.hidden = !on;
    const em = document.getElementById('rubbelcount')!;
    const n = s.gamble.tickets || 0;
    if (em.textContent !== String(n)) em.textContent = String(n);
    em.hidden = n <= 0;
  }
  // Runde 43b: Abkürzung zur Spielstube, mit sanftem Glanz, wenn etwas auf dich wartet (Münzen, Würfe)
  const sb = document.getElementById('btn-stube');
  if (sb) {
    const on = isUnlocked(s, 'rubbel');
    if (sb.hidden === on) sb.hidden = !on;
    const n = (s.gamble.tokens || 0) + (s.gamble.diceN || 0);
    const em = document.getElementById('stubecount')!;
    if (em.textContent !== String(n)) em.textContent = String(n);
    em.hidden = n <= 0;
    sb.classList.toggle('waits', n > 0);
  }
  const el = ensureDon(game);
  const o = game.luck.offer;
  // Runde 14: nicht über anderen Fenstern (Album, Einstellungen …) aufpoppen; das Angebot wartet, bis das Fenster zu ist
  const scratch = !!document.querySelector('.scratchstage .sc-card');
  game.luck.hold = !scratch && isModalOpen() && !!o && !o.flip && !o.end;
  if (game.luck.hold) { if (!el.hidden) el.hidden = true; return; }
  if (!o) { if (!el.hidden) { el.hidden = true; donKey = ''; } if (el.parentElement !== document.body) document.body.appendChild(el); return; }
  const cur = game.luck.current()!;
  const mult = Math.pow(2, o.step);
  const state = o.end ? o.end.kind : o.flip ? 'flip' : 'ask';
  const key = `${state}|${o.step}|${o.src}`;
  if (key !== donKey) {
    donKey = key;
    const from = o.src === 'slot' ? 'Glücksautomat' : o.src === 'ticket' ? 'Rubbellos' : 'Fieber-Topf';
    const nextTxt = describePayout(cur);
    let body: string;
    if (state === 'lost') body = `<div class="don-res lost">WEG!</div><p>Der Gewinn ist futsch. Nächstes Mal!</p>`;
    else if (state === 'taken') body = `<div class="don-res won">${mult > 1 ? `×${mult} GEWONNEN!` : 'Genommen'}</div><p>${esc(o.end!.label)}</p>`;
    else if (state === 'flip') body = `<div class="don-coin"><i></i></div><p>Die Münze fliegt …</p>`;
    else body = `<p class="don-win">${mult > 1 ? `<b>×${mult}</b> ` : ''}Gewinn: <b>${esc(nextTxt)}</b></p>
      <p class="don-rule">${Math.round(DON_CHANCE * 100)}:${Math.round((1 - DON_CHANCE) * 100)} – klappt es, verdoppelt sich der Gewinn${o.step < DON_MAX_STEPS ? ` (bis ×${Math.pow(2, DON_MAX_STEPS)})` : ''}. Sonst ist er weg. Nichts tun = behalten.</p>
      <div class="row"><button id="don-take">Nehmen</button><button class="primary" id="don-double" ${o.step >= DON_MAX_STEPS ? 'disabled' : ''}>Doppelt! (×${mult * 2})</button></div>
      <span class="don-bar"><i></i></span>`;
    if (hasSheet('double_coin')) body = `<canvas class="don-sprite" width="48" height="48"></canvas>` + body.replace('<div class="don-coin"><i></i></div>', '');
    el.className = 'don-' + state;
    el.innerHTML = `<h3>Doppelt oder nichts? <small>${from}</small></h3>${body}`;
    if (state === 'ask') sfx('coin', 1.1);
  }
  // über dem Rubbellos: im Los-Fenster statt darüber (sonst verdeckt es die Bilder)
  const host = document.querySelector<HTMLElement>('.scratchstage .sc-card') ?? document.body;
  if (el.parentElement !== host) { host.appendChild(el); el.classList.toggle('inline', host !== document.body); }
  el.classList.toggle('inline', host !== document.body);
  el.hidden = false;
  const bar = el.querySelector<HTMLElement>('.don-bar i');
  if (bar) bar.style.width = Math.max(0, 100 - (o.t / DON_TIMEOUT) * 100) + '%';
  const cv = el.querySelector<HTMLCanvasElement>('.don-sprite');
  if (cv) {
    const c = cv.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, 48, 48);
    const anim = o.flip ? 'spin' : o.end?.kind === 'lost' ? 'lose' : o.end ? 'win' : 'idle';
    drawSprite(c, 'double_coin', anim, o.flip ? o.flip.t : performance.now() / 1000, 24, 24, { scale: 2 });
  }
  const coin = el.querySelector<HTMLElement>('.don-coin i');
  if (coin && o.flip) coin.style.transform = `rotateY(${Math.round((o.flip.t / FLIP_SECS) * 1440)}deg)`;
}
