import { HELDEN } from '../data/helden';
import { openHelden } from './helden';
// Ruhmeshalle-Fenster (Runde 8, Ausbau Runde 9). Öffnet per Klick auf die Halle im Dorf, im Kern-Menü oder im Hauptmenü.
// Aufbau: Ehren-Podest mit goldenen Statuen der drei Besten, darunter die Galerie (Porträts mit Licht, Namensschild),
// Klick auf ein Bild öffnet den Lebenslauf (Taten, Level, Lieblings-Erz, Umbenennen).
import { drawSprite, hasAnim, hasSheet, spriteCanvas } from '../assets';
import { workerSheet } from '../data/cards';
import {
  FAME_BONUS_EACH, FAME_BONUS_MAX, FAME_REASONS, fameDmg, fameList, fameName, favOre, HALL_STAGES, NICK_MAX, renameFame,
  STATUE_MATS, type FameEntry, type FameWhy, type StatueMat,
} from '../data/fame';
import { krumelName } from '../data/names';
import { krumelLevel } from '../data/rewards';
import { ZONES } from '../data/zones';
import { fmt } from '../format';
import { sfx } from '../sfx';
import type { GameState } from '../state';
import { ORE_NAME } from '../world/field';
import type { Game } from '../world/game';
import { esc, openModal } from './modal';
import { kindName, krumelPic } from './recap';

/** Rahmen je Ehre: Legende = Regenbogen, Boss/Großmeister = Gold, Meister/Kernbrecher = Silber, sonst Holz. */
function frameOf(e: FameEntry): 'legend' | 'gold' | 'silver' | 'wood' {
  if (e.why.legende) return 'legend';
  if (e.why.boss || e.why.grossmeister) return 'gold';
  if (e.why.meister || e.why.kernbrecher) return 'silver';
  return 'wood';
}
const PLATE: Record<ReturnType<typeof frameOf>, string> = { legend: 'legend', gold: 'gold', silver: 'silver', wood: 'brass' };

/** Läuft eine Animation auf einer Leinwand, solange sie im Fenster hängt. */
function animLoop(c: HTMLCanvasElement, draw: (sec: number) => void) {
  const t0 = performance.now();
  const loop = () => {
    if (!c.isConnected && performance.now() - t0 > 2000) return;
    draw((performance.now() - t0) / 1000);
    requestAnimationFrame(loop);
  };
  draw(0);
  requestAnimationFrame(loop);
}

/** Porträt: Hintergrund, Krümel, Bilderrahmen (Sprites vom Grafik-Thread), sonst nur der Krümel. */
export function portrait(e: FameEntry, scale = 4): HTMLCanvasElement {
  if (!hasSheet('portrait_frame')) { const c = krumelPic(e.kind, scale + 1); c.classList.add('fame-portrait'); return c; }
  const c = document.createElement('canvas');
  c.width = 24 * scale; c.height = 28 * scale;
  c.className = 'fame-portrait';
  const cx = c.getContext('2d')!;
  cx.imageSmoothingEnabled = false;
  const bgs = ['bg_a', 'bg_b', 'bg_c', 'bg_d', 'bg_e', 'bg_f'];
  const w = workerSheet(e.kind, hasSheet);
  const fr = frameOf(e);
  animLoop(c, sec => {
    cx.clearRect(0, 0, c.width, c.height);
    if (hasSheet('portrait_bg')) drawSprite(cx, 'portrait_bg', bgs[(e.slot * 7 + e.kind.length) % bgs.length], 0, c.width / 2, c.height / 2, { scale });
    // Krümel atmet und blinzelt (idle-Animation)
    drawSprite(cx, w.sheet, 'idle', sec + e.slot * 0.7, c.width / 2, c.height / 2 + 2 * scale, { scale: Math.max(1, Math.round(scale * w.scale)), tint: w.tint });
    drawSprite(cx, 'portrait_frame', fr, sec, c.width / 2, c.height / 2, { scale });
  });
  return c;
}

const MAT_COL: Record<StatueMat, [string, string]> = { gold: ['#ffcc4a', '#fff2b0'], bronze: ['#c27a3e', '#f0b080'], stone: ['#9a92b0', '#d8d0ec'] };
/** Statue eines Krümels: seine Form in Gold/Bronze/Stein auf einem Sockel. */
export function statue(kind: string, mat: StatueMat, scale = 4): HTMLCanvasElement {
  const W = 24, H = 34;
  const c = document.createElement('canvas');
  c.width = W * scale; c.height = H * scale;
  c.className = 'fame-statue fs-' + mat;
  const cx = c.getContext('2d')!;
  cx.imageSmoothingEnabled = false;
  // Krümel-Form einfärben (Material), Schattierung des Originals bleibt durch "overlay" erhalten
  const w = workerSheet(kind, hasSheet);
  const ks = Math.max(1, Math.round(scale * w.scale));
  const body = document.createElement('canvas');
  body.width = 16 * ks; body.height = 16 * ks;
  const bx = body.getContext('2d')!;
  bx.imageSmoothingEnabled = false;
  drawSprite(bx, w.sheet, 'idle', 0, body.width / 2, body.height / 2, { scale: ks, tint: w.tint, frame: 0 });
  const [base, hi] = MAT_COL[mat];
  bx.globalCompositeOperation = 'source-atop';
  bx.fillStyle = base; bx.fillRect(0, 0, body.width, body.height);
  bx.globalAlpha = 0.5; bx.globalCompositeOperation = 'overlay';
  drawSprite(bx, w.sheet, 'idle', 0, body.width / 2, body.height / 2, { scale: ks, tint: w.tint, frame: 0 });
  bx.globalAlpha = 1; bx.globalCompositeOperation = 'source-atop';
  bx.fillStyle = hi; bx.fillRect(0, 0, body.width, 2 * ks);
  const ped = mat === 'gold' && hasAnim('fame_pedestal', 'legend') ? 'gold' : mat;
  animLoop(c, sec => {
    cx.clearRect(0, 0, c.width, c.height);
    // Sockel
    if (hasAnim('fame_pedestal', ped)) drawSprite(cx, 'fame_pedestal', ped, sec, c.width / 2, (H - 6) * scale, { scale });
    else {
      cx.fillStyle = '#3a3252'; cx.fillRect(3 * scale, (H - 11) * scale, 18 * scale, 11 * scale);
      cx.fillStyle = '#b8b0d0'; cx.fillRect(2 * scale, (H - 12) * scale, 20 * scale, 2 * scale); cx.fillRect(2 * scale, (H - 2) * scale, 20 * scale, 2 * scale);
      cx.fillStyle = base; cx.fillRect(8 * scale, (H - 7) * scale, 8 * scale, 2 * scale);
    }
    cx.drawImage(body, (c.width - body.width) / 2, (H - 12) * scale - body.height + 2 * scale);
    // Glitzern auf Gold
    if (mat === 'gold') {
      const ph = (sec * 0.8) % 3;
      if (ph < 0.5) {
        const gx = (8 + Math.floor((sec * 7) % 8)) * scale, gy = (H - 24 + Math.floor((sec * 3) % 6)) * scale;
        cx.fillStyle = '#ffffff'; cx.fillRect(gx, gy - scale, scale, 3 * scale); cx.fillRect(gx - scale, gy, 3 * scale, scale);
      }
    }
  });
  return c;
}

/** Tapete der Halle als Hintergrund (Sprite fame_wall), sonst ein Verlauf. */
function wallCss(): string {
  if (!hasAnim('fame_wall', 'wall')) return '';
  const c = spriteCanvas('fame_wall', 'wall', 2);
  return `background-image:linear-gradient(rgba(12,7,22,.55),rgba(12,7,22,.7)),url(${c.toDataURL()});background-size:auto,64px 64px;`;
}
function floorCss(): string {
  if (!hasAnim('fame_wall', 'carpet')) return '';
  const c = spriteCanvas('fame_wall', 'carpet', 2);
  return `background-image:url(${c.toDataURL()});background-size:64px 64px;`;
}

/** Name eines Erzes für den Lebenslauf. */
function oreLabel(o: string): string {
  if (o === 'giga') return 'Riesenblöcke';
  const z = ZONES.find(zz => zz.ore === o);
  if (z) return z.oreName;
  const rock: Record<string, string> = { grass: 'Gras', dirt: 'Erde', loam: 'Lehm', stone: 'Stein', hardstone: 'Hartgestein', obsidian: 'Obsidian', magma: 'Magma' };
  return (ORE_NAME as Record<string, string>)[o] ?? rock[o] ?? o;
}

const reasonTags = (e: FameEntry) => (Object.keys(FAME_REASONS) as FameWhy[]).filter(w => (e.why[w] || 0) > 0)
  .map(w => `<span class="fame-tag" style="border-color:${FAME_REASONS[w].color};color:${FAME_REASONS[w].color}">${esc(FAME_REASONS[w].name)}${(e.why[w] || 0) > 1 ? ' ×' + e.why[w] : ''}</span>`).join('');
const lvlOf = (s: GameState, e: FameEntry) => Math.max(e.lvl, krumelLevel(s.crew[e.kind]?.[e.slot] || 0));

/** Kopfzeile: Zahl, Ruhm-Bonus und nächster Anbau. */
function headInfo(s: GameState, n: number): string {
  const bonus = Math.round((fameDmg(s) - 1) * 100);
  const next = HALL_STAGES.find(v => v > n);
  const what = next === HALL_STAGES[0] ? 'linker Flügel' : next === HALL_STAGES[1] ? 'rechter Flügel' : 'Turm';
  return `<div class="fame-info">
    <span class="fame-chip"><b>${n}</b> Krümel geehrt</span>
    <span class="fame-chip" title="Je geehrtem Krümel +${Math.round(FAME_BONUS_EACH * 100)} % Schaden für alle, höchstens +${Math.round(FAME_BONUS_MAX * 100)} %">Vorbilder: <b>+${bonus} %</b> Schaden${bonus >= FAME_BONUS_MAX * 100 ? ' (voll)' : ''}</span>
    ${next ? `<span class="fame-chip">Anbau (${what}) ab ${next} Krümeln</span>` : '<span class="fame-chip">Halle voll ausgebaut</span>'}
  </div>`;
}

export function openFameHall(game: Game, after?: () => void) {
  const p = openModal(`<div class="fame"><div class="fame-body"></div></div>`, true, after);
  const body = p.querySelector('.fame-body') as HTMLElement;
  const showHall = () => renderHall(game, body, e => renderBio(game, body, e, showHall));
  showHall();
}

function renderHall(game: Game, body: HTMLElement, open: (e: FameEntry) => void) {
  const s = game.s;
  const list = fameList(s);
  body.innerHTML = `
    <h2 class="fame-h"><span class="fame-hico"></span>Ruhmeshalle</h2>
    <p class="rc-dim">Deine besonderen Krümel, für immer. Klick = Lebenslauf.</p>
    <button class="fame-heroes">Helden-Krümel (${(s.helden ?? []).length}/${HELDEN.length})</button>
    ${headInfo(s, list.length)}
    <div class="fame-hall" style="${wallCss()}">
      <div class="fame-dust"></div>
      <div class="fame-podium"></div>
      <div class="fame-grid"></div>
      <div class="fame-floor" style="${floorCss()}"></div>
    </div>
    <p class="rc-dim fame-how">Wer kommt hierher? ${(Object.keys(FAME_REASONS) as FameWhy[]).map(w => `<b style="color:${FAME_REASONS[w].color}">${esc(FAME_REASONS[w].name)}</b> (${esc(FAME_REASONS[w].text)})`).join(' · ')}</p>`;
  if (hasAnim('ruhmeshalle', 'idle')) body.querySelector('.fame-hico')!.appendChild(spriteCanvas('ruhmeshalle', 'idle', 1));
  body.querySelector('.fame-heroes')?.addEventListener('click', () => openHelden(game, () => openFameHall(game)));
  // Staubkörnchen im Licht
  const dust = body.querySelector('.fame-dust')!;
  for (let i = 0; i < 18; i++) {
    const d = document.createElement('i');
    d.style.left = `${(i * 37) % 100}%`;
    d.style.animationDelay = `${-(i * 1.7) % 9}s`;
    d.style.animationDuration = `${7 + (i % 5)}s`;
    dust.appendChild(d);
  }
  const grid = body.querySelector('.fame-grid')!;
  const podium = body.querySelector('.fame-podium') as HTMLElement;
  if (!list.length) {
    podium.remove();
    grid.innerHTML = '<p class="rc-dim">Noch leer. Werde Meister mit einem Krümel, besiege einen Boss oder brich den Kern.</p>';
    return;
  }
  // Podest: die drei Besten als Statuen (Mitte Gold, links Bronze, rechts Stein)
  const top = list.slice(0, 3);
  const order = [1, 0, 2].filter(i => i < top.length);
  for (const i of order) {
    const e = top[i];
    const el = document.createElement('button');
    el.className = `fame-ped fp-${i}`;
    el.appendChild(spotlight());
    el.appendChild(statue(e.kind, STATUE_MATS[i], i === 0 ? 5 : 4));
    el.insertAdjacentHTML('beforeend', `<b>${esc(fameName(s, e))}</b><small>${['1. Platz', '2. Platz', '3. Platz'][i]} · Level ${lvlOf(s, e)}</small>`);
    el.addEventListener('click', () => open(e));
    podium.appendChild(el);
  }
  // Galerie: alle als Porträts mit Licht und Namensschild
  list.forEach((e, i) => {
    const el = document.createElement('button');
    el.className = 'fame-card';
    el.style.animationDelay = `${Math.min(i, 20) * 50}ms`;
    el.appendChild(spotlight());
    const pic = document.createElement('div');
    pic.className = 'fame-pic';
    if (e.why.boss && hasAnim('fame_deco', 'laurel')) { const d = spriteCanvas('fame_deco', 'laurel', 3); d.className = 'fame-deco'; pic.appendChild(d); }
    pic.appendChild(portrait(e));
    el.appendChild(pic);
    el.appendChild(namePlate(fameName(s, e), PLATE[frameOf(e)]));
    el.insertAdjacentHTML('beforeend', `<small>${esc(kindName(e.kind))} · Level ${lvlOf(s, e)}</small><div class="fame-tags">${reasonTags(e)}</div>`);
    el.addEventListener('click', () => open(e));
    grid.appendChild(el);
  });
}

/** Lichtkegel von oben (Sprite fame_fx 'spotlight' oder CSS). */
function spotlight(): HTMLElement {
  if (hasAnim('fame_fx', 'spotlight')) {
    const c = spriteCanvas('fame_fx', 'spotlight', 3);
    const cx = c.getContext('2d')!;
    cx.imageSmoothingEnabled = false;
    animLoop(c, sec => { cx.clearRect(0, 0, c.width, c.height); drawSprite(cx, 'fame_fx', 'spotlight', sec, c.width / 2, c.height / 2, { scale: 3 }); });
    c.className = 'fame-light sprite';
    return c;
  }
  const d = document.createElement('div');
  d.className = 'fame-light';
  return d;
}

/** Namensschild: Messing-/Gold-Schild als Bild hinter dem Namen. */
function namePlate(name: string, look: string): HTMLElement {
  const el = document.createElement('b');
  el.className = 'fame-name';
  el.textContent = name;
  if (hasAnim('name_plate', look)) {
    const c = spriteCanvas('name_plate', look, 2);
    el.style.backgroundImage = `url(${c.toDataURL()})`;
    el.classList.add('plate');
  }
  return el;
}

/** Lebenslauf eines Krümels mit Umbenennen. */
function renderBio(game: Game, body: HTMLElement, e: FameEntry, back: () => void) {
  const s = game.s;
  const lvl = lvlOf(s, e);
  const fav = favOre(e);
  const deeds = (e.log || []).slice().reverse();
  const orig = krumelName(s.nameSeed, e.kind, e.slot);
  body.innerHTML = `
    <div class="fame-bio">
      <button class="fame-back">‹ Zur Halle</button>
      <div class="fb-top">
        <div class="fb-pic"></div>
        <div class="fb-head">
          <h2 class="fb-name">${esc(fameName(s, e))}</h2>
          <p class="rc-dim">${esc(kindName(e.kind))} · Level ${lvl} · geehrt seit ${new Date(e.at).toLocaleDateString('de-DE')}${e.nick ? ` · eigentlich ${esc(orig)}` : ''}</p>
          <div class="fame-tags">${reasonTags(e)}</div>
          <div class="fb-rename">
            <input maxlength="${NICK_MAX}" placeholder="${esc(orig)}" value="${esc(e.nick || '')}" aria-label="Neuer Name">
            <button class="fb-save">Umbenennen</button>
            ${e.nick ? '<button class="fb-reset">Alter Name</button>' : ''}
          </div>
        </div>
      </div>
      <div class="fb-stats">
        <div><b>${lvl}</b><small>Level</small></div>
        <div><b>${fmt(e.blocks || 0)}</b><small>Blöcke seit der Ehrung</small></div>
        <div><b>${e.deep ? e.deep + ' m' : '–'}</b><small>tiefster Abbau</small></div>
        <div><b>${fav ? esc(oreLabel(fav)) : '–'}</b><small>Lieblings-Erz</small></div>
        <div><b>${e.why.boss || 0}</b><small>Bosse besiegt</small></div>
        <div><b>${(e.why.held || 0) + (e.why.kernbrecher || 0)}</b><small>Läufe als Held</small></div>
      </div>
      <h3>Taten</h3>
      <ol class="fb-deeds">${deeds.length ? deeds.map(d => `<li><span class="fb-run">Lauf ${d.run}</span><b style="color:${FAME_REASONS[d.why].color}">${esc(FAME_REASONS[d.why].name)}</b> <small>${esc(FAME_REASONS[d.why].text)}</small></li>`).join('') : '<li class="rc-dim">Die Geschichte beginnt gerade erst.</li>'}</ol>
    </div>`;
  const pic = body.querySelector('.fb-pic')!;
  pic.appendChild(portrait(e, 6));
  body.querySelector('.fame-back')!.addEventListener('click', back);
  const inp = body.querySelector('.fb-rename input') as HTMLInputElement;
  const save = (v: string) => {
    renameFame(s, e.kind, e.slot, v);
    sfx('tick', 1.3);
    renderBio(game, body, e, back);
  };
  body.querySelector('.fb-save')!.addEventListener('click', () => save(inp.value));
  inp.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') save(inp.value); });
  body.querySelector('.fb-reset')?.addEventListener('click', () => save(''));
}
