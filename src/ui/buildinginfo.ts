// Info-Blase für Gebäude im Dorf (Runde 6): Klick auf ein Gebäude zeigt, was es tut und wann es wieder etwas tut.
// Die Blase hängt über dem Gebäude, folgt der Kamera, zählt live herunter und schließt beim nächsten Klick daneben oder nach 15 s.
// Runde 12: dieselbe Blase als Karte für Dorfbewohner (Name, Job, Wesen, Lieblingsort, Spruch, Wunsch).
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { GROUND_Y } from '../world/field';
import type { Game } from '../world/game';
import type { EnvProp, InfoButton, Villager } from '../world/village';

let el: HTMLDivElement | null = null;
let timer = 0;
let closeAt = 0;
let onClose: (() => void) | null = null;

export function closeBuildingInfo() {
  if (timer) cancelAnimationFrame(timer);
  timer = 0;
  el?.remove();
  el = null;
  window.removeEventListener('pointerdown', outside, true);
  const f = onClose; onClose = null; f?.();
}

function outside(e: PointerEvent) {
  if (el && e.target instanceof Node && el.contains(e.target)) return;
  closeBuildingInfo();
}

const esc = (t: string) => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));

interface TipInfo {
  title: string; lines: string[]; timer?: { text: string; frac: number }; buttons?: InfoButton[];
  /** Kursiver Spruch (Bewohner) */
  quote?: string;
  /** Welt-Punkt, über dem die Blase hängt */
  wx: number; wy: number;
}

/** Gemeinsame Blase: get() liefert jedes Mal den aktuellen Inhalt (null = schließen). */
function openTip(g: Game, get: () => TipInfo | null, portrait?: (c: CanvasRenderingContext2D) => void) {
  closeBuildingInfo();
  const stage = document.getElementById('stage') ?? document.body;
  el = document.createElement('div');
  el.id = 'bldtip';
  el.className = 'px-box' + (portrait ? ' bt-person' : '');
  stage.appendChild(el);
  closeAt = performance.now() + 15000;
  let cv: HTMLCanvasElement | null = null;
  const body = document.createElement('div');
  body.className = 'bt-body';
  if (portrait) {
    cv = document.createElement('canvas');
    cv.width = 32; cv.height = 32; cv.className = 'bt-face';
    el.appendChild(cv);
  }
  el.appendChild(body);
  let buttons: InfoButton[] = [];
  let last = '';
  el.addEventListener('pointerdown', e => {
    const b = (e.target as HTMLElement | null)?.closest?.('button[data-i]') as HTMLButtonElement | null;
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    buttons[Number(b.dataset.i)]?.act();
    closeAt = performance.now() + 15000;
    tick();
  });
  const place = (info: TipInfo) => {
    if (!el) return;
    const [sx, sy] = g.toScreen(info.wx, info.wy);
    // Runde 25: Blase bleibt im Bild und legt sich nie über das HUD (vorher schob sie sich am Rand schmal über die Zahlen)
    const w = el.offsetWidth, h = el.offsetHeight, W = window.innerWidth, m = 8;
    let x = sx + g.viewX - w / 2;
    const y = sy - h - 10;
    x = Math.max(g.viewX + m, Math.min(W - w - m, x));
    const hud = document.getElementById('hud')?.getBoundingClientRect();
    if (hud && hud.width > 0 && x < hud.right + m && x + w > hud.left - m && y < hud.bottom && y + h > hud.top) {
      x = hud.left + hud.width / 2 > W / 2 ? hud.left - w - m : hud.right + m;
    }
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(Math.max(m, y))}px`;
  };
  const tick = () => {
    if (!el) return;
    const info = get();
    if (!info || performance.now() > closeAt) { closeBuildingInfo(); return; }
    const bar = info.timer
      ? `<div class="bt-timer">${esc(info.timer.text)}</div><div class="bt-bar"><i style="width:${Math.round(Math.min(1, Math.max(0, info.timer.frac)) * 100)}%"></i></div>`
      : '';
    buttons = info.buttons ?? [];
    const btns = buttons.length ? `<p class="bt-btns">${buttons.map((b, i) => `<button data-i="${i}" class="px-btn${b.on ? ' on' : ''}">${esc(b.label)}</button>`).join('')}</p>` : '';
    const quote = info.quote ? `<div class="bt-quote">„${esc(info.quote)}“</div>` : '';
    const html = `<b>${esc(info.title)}</b>${quote}${info.lines.map(l => `<div>${esc(l)}</div>`).join('')}${bar}${btns}`;
    if (html !== last) { body.innerHTML = html; last = html; } // nur bei Änderung neu bauen (Knöpfe bleiben klickbar)
    place(info);
  };
  // jedes Bild: Blase folgt der Kamera; Text nur alle paar Bilder neu (zählt live herunter)
  let frame = 0;
  const loop = () => {
    if (!el) return;
    if (frame++ % 6 === 0) tick();
    else { const info = get(); if (info) place(info); }
    if (cv && portrait) { const c = cv.getContext('2d'); if (c) { c.clearRect(0, 0, 32, 32); portrait(c); } }
    timer = requestAnimationFrame(loop);
  };
  loop();
  // erst nach diesem Klick auf den nächsten hören
  setTimeout(() => { if (el) window.addEventListener('pointerdown', outside, true); }, 0);
}

export function openBuildingInfo(g: Game, prop: EnvProp) {
  const kind = prop.kind, n = prop.n;
  // Das Dorf baut seine Liste neu, wenn etwas dazukommt: Gebäude über Art (und Hausnummer) wiederfinden.
  // Runde 10: Häuser können den Stil wechseln, also bei Häusern nur über die Nummer.
  const isHouse = kind.startsWith('house_');
  const find = () => isHouse
    ? g.village.props.find(q => q.kind.startsWith('house_') && q.n === n)
    : g.village.props.find(q => q.kind === kind && q.n === n) ?? g.village.props.find(q => q.kind === kind);
  openTip(g, () => {
    const p = find();
    const info = p && g.village.info(p);
    return p && info ? { ...info, wx: p.x, wy: GROUND_Y + g.village.topY(p) } : null;
  });
  // Runde 29: Auswahlrahmen, solange die Blase offen ist
  if (el) {
    g.village.picked = { kind, n };
    onClose = () => { if (g.village.picked?.kind === kind && g.village.picked?.n === n) g.village.picked = null; };
  }
}

/** Runde 12: Karte eines Dorfbewohners. Folgt dem Bewohner; ◀ ▶ blättert durchs Dorf. */
export function openVillagerCard(g: Game, v: Villager) {
  const vil = g.village, life = vil.life;
  openTip(g, () => {
    if (!vil.villagers.includes(v)) return null;
    const who = life.who(v);
    if (!who) return null;
    const lines: string[] = [];
    lines.push(`${v.job ? v.job.name : 'Dorfkrümel'} · ${who.trait.name}`);
    lines.push(`Gerade: ${life.status(v)}`);
    lines.push(`Lieblingsort: ${life.favName(v)}`);
    const f = life.friendOf(v);
    if (f) lines.push(`Freund: ${life.nameOf(f)}`);
    const w = life.wish(v);
    if (w && !(w.id && life.errands.of(v)?.target === w.id)) lines.push(`Wunsch: ${w.text}`);
    // Runde 18: Bitte (freiwillig) und Freundschaft
    lines.push(...life.errands.cardLines(v));
    const people = vil.people();
    const browse = (d: number) => {
      const list = vil.people(), i = list.indexOf(v);
      const q = list[(Math.max(0, i) + d + list.length) % list.length];
      if (!q || q === v) return;
      g.lookAt(q.x, GROUND_Y - 24);
      setTimeout(() => openVillagerCard(g, q), 0);
    };
    const buttons: InfoButton[] = [{ label: 'Hallo!', act: () => life.greet(v) }];
    const ask = life.errands.of(v);
    if (ask?.ready !== undefined) buttons.unshift({ label: 'Geschenk annehmen', act: () => life.errands.click(v) });
    else if (ask) buttons.push({ label: 'Nein danke', act: () => life.errands.decline(v) });
    if (people.length > 1) buttons.unshift({ label: '◀', act: () => browse(-1) }), buttons.push({ label: '▶', act: () => browse(1) });
    return { title: who.name, quote: life.line(v), lines, buttons, wx: v.x, wy: GROUND_Y - 14 };
  }, c => {
    // kleines Bild des Bewohners (Sprite wie im Dorf, doppelt so groß)
    c.imageSmoothingEnabled = false;
    const anim = 'idle' + v.variant;
    if (hasSheet('villager') && hasAnim('villager', anim)) drawSprite(c, 'villager', anim, v.phase, 16, 15, { scale: 3 });
    else {
      c.fillStyle = v.variant === '_b' ? '#5a8ad0' : v.variant === '_c' ? '#c86a8a' : '#8a6ac8'; c.fillRect(11, 16, 10, 10);
      c.fillStyle = '#ffd8b0'; c.fillRect(13, 10, 6, 6);
    }
  });
  vil.selected = v;
  onClose = () => { if (vil.selected === v) vil.selected = null; };
}
