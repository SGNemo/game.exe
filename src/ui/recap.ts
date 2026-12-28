// Runde 8: Kernbruch-Rückblick (nach jedem Kernbruch) und Lauf-Chronik (alle bisherigen Läufe im Kern-Menü).
// Aussehen: recap.css (wird in main.ts geladen).
// Daten: data/recap.ts. Symbole: Sheet 'recap_icons' (Grafik-Thread), sonst kleine Text-Zeichen.
import { numHtml } from './coinart';
import { oreTxt } from '../coins';
import { hasAnim, hasSheet, spriteCanvas } from '../assets';
import { workerSheet } from '../data/cards';
import { displayName, FAME_REASONS, honoredInRun } from '../data/fame';
import { fmtDur, fmtShort, RECORDS, type Recap, type RecordId } from '../data/recap';
import { fmt } from '../format';
import { sfx } from '../sfx';
import { SLIM } from '../data/schlank';
import type { GameState } from '../state';
import { KIND_NAME, type Game, type KKind } from '../world/game';
import { esc, openModal } from './modal';
import { loopCanvas } from './packs';
import { zeichen } from './zeichen';

const GLYPH: Record<string, [string, string]> = {
  depth: ['▼', '#8fd3ff'], time: ['◷', '#c8c0e0'], ore: ['◆', '#ffd166'], blocks: ['■', '#b08a6a'], layers: ['≡', '#9fe3a0'],
  boss: ['♛', '#ff7a7a'], monster: ['✸', '#9af07a'], pack: ['▣', '#c77dff'], jackpot: ['7', '#ff5f6d'], record: ['★', '#ffd166'],
  hero: ['♥', '#ff9ad0'], shiny: ['✦', '#ffe9a0'], level: ['▲', '#7aff9a'], shard: ['✧', '#ff9a5a'], animal: ['♣', '#ff9ad0'],
};
/** Symbol als Sprite (recap_icons) oder Text-Zeichen. */
export function recapIcon(name: string, scale = 2): HTMLElement {
  const sheetName = name === 'animal' ? 'hero' : name === 'monster' ? 'boss' : name;
  if (hasAnim('recap_icons', sheetName)) {
    const c = spriteCanvas('recap_icons', sheetName, scale);
    c.className = 'rc-ico';
    return c;
  }
  const [g, col] = GLYPH[name] ?? ['•', '#efe6ff'];
  const sp = document.createElement('span');
  sp.className = 'rc-ico rc-glyph';
  sp.textContent = g;
  sp.style.color = col;
  return sp;
}

/** Bild eines Krümels (Art) für Rückblick und Ruhmeshalle. */
export function krumelPic(kind: string, scale = 4): HTMLCanvasElement {
  const w = workerSheet(kind, hasSheet);
  const c = spriteCanvas(w.sheet, 'idle', Math.max(2, Math.round(scale * w.scale)), w.tint);
  c.className = 'rc-kpic';
  return c;
}
export const kindName = (k: string) => KIND_NAME[k as KKind] ?? 'Krümel';

interface Tile { id: string; icon: string; label: string; value: number; text?: (v: number) => string; rec?: RecordId }

function tiles(r: Recap): Tile[] {
  const out: Tile[] = [
    { id: 'depth', icon: 'depth', label: 'Tiefe', value: r.depth, text: v => `${Math.round(v)} m`, rec: 'depth' },
    { id: 'time', icon: 'time', label: 'Laufzeit', value: r.sec, text: v => fmtDur(v), rec: 'fastest' },
    { id: 'ore', icon: 'ore', label: 'Erz', value: r.ore, rec: 'ore' },
    { id: 'blocks', icon: 'blocks', label: 'Blöcke', value: r.blocks, rec: 'blocks' },
  ];
  if (r.layers) out.push({ id: 'layers', icon: 'layers', label: 'Ebenen', value: r.layers });
  if (r.kills) out.push({ id: 'kills', icon: 'monster', label: 'Monster', value: r.kills });
  if (r.bosses) out.push({ id: 'bosses', icon: 'boss', label: 'Bosse', value: r.bosses, rec: 'bosses' });
  if (r.packs) out.push({ id: 'packs', icon: 'pack', label: 'Packs', value: r.packs });
  if (r.jackpots) out.push({ id: 'jackpots', icon: 'jackpot', label: 'Jackpots', value: r.jackpots });
  if (r.levels) out.push({ id: 'levels', icon: 'level', label: 'Level-Ups', value: r.levels });
  if (r.shinies) out.push({ id: 'shinies', icon: 'shiny', label: 'Shiny-Krümel', value: r.shinies });
  if (r.animals) out.push({ id: 'animals', icon: 'animal', label: 'Tiere befreit', value: r.animals });
  return out;
}

/** Zählt Zahlen hoch (gestaffelt) und lässt Rekord-Stempel aufploppen. */
function animate(root: HTMLElement) {
  const els = [...root.querySelectorAll<HTMLElement>('.rc-tile')];
  const t0 = performance.now();
  const step = () => {
    const now = performance.now();
    let busy = false;
    els.forEach((el, i) => {
      const start = t0 + 180 + i * 120, dur = 900;
      const p = Math.max(0, Math.min(1, (now - start) / dur));
      if (p < 1) busy = true;
      const v = Number(el.dataset.v) * (1 - Math.pow(1 - p, 3));
      const fmtd = el.dataset.kind === 'time' ? fmtShort(v) : el.dataset.kind === 'depth' ? `${Math.round(v)} m` : fmt(Math.round(v));
      const b = el.querySelector('b')!;
      if (b.textContent !== fmtd) b.textContent = fmtd;
      if (p >= 1 && el.classList.contains('rec') && !el.classList.contains('stamp')) {
        el.classList.add('stamp');
        sfx('relic', 1 + i * 0.05);
      }
      if (p > 0 && !el.classList.contains('in')) el.classList.add('in');
    });
    if (busy && root.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/**
 * Zeigt den Rückblick eines Laufs. after = was beim Schließen passiert (z. B. Kern-Menü öffnen).
 * fresh = direkt nach dem Kernbruch (mit Fanfare und "Das bleibt"-Liste).
 */
export function openRecap(game: Game, r: Recap, fresh: boolean, after?: () => void, knopf = 'Weiter zum Kern-Baum') {
  const s = game.s;
  const recs = r.records.map(id => RECORDS[id].name);
  const p = openModal(`
    <div class="recap ${fresh ? 'fresh' : ''}">
      <div class="rc-rays"></div>
      <div class="rc-titlewrap"><h2 class="rc-title">Kernbruch #${r.n}</h2></div>
      <p class="rc-sub">${fresh ? 'Lauf geschafft!' : 'Rückblick'} · ${r.depth} m in ${esc(fmtDur(r.sec))}${recs.length ? ` · <b class="rc-newrec">${recs.length === 1 ? 'Neuer Rekord!' : recs.length + ' neue Rekorde!'}</b>` : ''}</p>
      <div class="rc-tiles"></div>
      <div class="rc-cols">
        <div class="rc-hero"></div>
        <div class="rc-moments"><h3>Beste Momente</h3><ol></ol></div>
      </div>
      <div class="rc-honor-slot"></div>
      ${fresh ? '<div class="rc-keep"><h3>Das bleibt für immer</h3><div class="rc-chips"></div></div>' : ''}
      <div class="row rc-btns"><button class="primary" id="rc-ok">${after ? knopf : 'Schließen'}</button></div>
    </div>`, true, after);
  // Sprites vom Grafik-Thread: Samtband hinter der Überschrift, kreisender Kern-Splitter darüber (nur frisch)
  const tw = p.querySelector('.rc-titlewrap')!;
  if (hasAnim('recap_ribbon', 'ribbon')) { const rb = loopCanvas('recap_ribbon', 'shine', 4); rb.className = 'rc-ribbon'; tw.prepend(rb); }
  if (fresh && hasAnim('recap_core', 'spin')) { const cc = loopCanvas('recap_core', 'spin', 2); cc.className = 'rc-core'; tw.before(cc); }
  const box = p.querySelector('.rc-tiles')!;
  // Runde 9: Vergleich mit dem Lauf davor (+/- je Zahl)
  const prevR = (s.kern.hist || []).find(h => h.n === r.n - 1);
  const prevTiles = prevR ? new Map(tiles(prevR).map(tl => [tl.id, tl.value])) : null;
  if (prevR) p.querySelector('.rc-sub')!.insertAdjacentHTML('beforeend', ` · <span class="rc-dim">▲▼ = je Minute gegen Lauf #${prevR.n}</span>`);
  for (const tl of tiles(r)) {
    const el = document.createElement('div');
    const rec = tl.rec && r.records.includes(tl.rec);
    el.className = 'rc-tile' + (rec ? ' rec' : '');
    el.dataset.v = String(tl.value);
    el.dataset.kind = tl.id;
    el.appendChild(recapIcon(tl.icon));
    el.insertAdjacentHTML('beforeend', `<b>0</b><small>${esc(tl.label)}</small>${rec ? '<i class="rc-stamp">REKORD!</i>' : ''}`);
    const pv = prevTiles?.get(tl.id);
    if (pv !== undefined && prevR) el.insertAdjacentHTML('beforeend', deltaHtml(tl.id, tl.value, pv, r.sec, prevR.sec));
    box.appendChild(el);
  }
  // Held des Laufs
  const hb = p.querySelector('.rc-hero')!;
  if (r.hero) {
    const name = displayName(s, r.hero.kind, r.hero.slot);
    hb.innerHTML = `<h3>Held des Laufs</h3>`;
    const card = document.createElement('div');
    card.className = 'rc-herocard';
    card.appendChild(krumelPic(r.hero.kind, 5));
    card.insertAdjacentHTML('beforeend', `<div><b>${esc(name)}</b><small>${esc(kindName(r.hero.kind))} · +${oreTxt(r.hero.xp, 'Erfahrung')}</small>${SLIM ? '' : `<small style="color:${FAME_REASONS.held.color}">kommt in die Ruhmeshalle</small>`}</div>`);
    hb.appendChild(card);
    if (r.deep && (r.deep.kind !== r.hero.kind || r.deep.slot !== r.hero.slot)) {
      hb.insertAdjacentHTML('beforeend', `<p class="rc-deep"> Am tiefsten war <b>${esc(displayName(s, r.deep.kind, r.deep.slot))}</b> (Kernbrecher)</p>`);
      hb.querySelector('.rc-deep')!.prepend(recapIcon('depth')); // als Element: ein Canvas im HTML-Text wäre leer
    }
  } else hb.innerHTML = `<h3>Held des Laufs</h3><p class="rc-dim">Diesmal hat niemand besonders herausgeragt.</p>`;
  // Runde 9: Ehrungs-Szene – wer in diesem Lauf in die Ruhmeshalle kam, verbeugt sich (Konfetti)
  if (SLIM) p.querySelector('.rc-honor-slot')?.remove(); else honorScene(s, r.n, p.querySelector('.rc-honor-slot') as HTMLElement, fresh);
  // Momente
  const ol = p.querySelector('.rc-moments ol')!;
  if (!r.moments.length) ol.outerHTML = '<p class="rc-dim">Ein ruhiger Lauf: keine besonderen Momente.</p>';
  for (const m of r.moments) {
    const li = document.createElement('li');
    li.appendChild(recapIcon(m.icon));
    li.insertAdjacentHTML('beforeend', `<span style="${m.color ? `color:${m.color}` : ''}">${esc(m.text)}</span><small>nach ${esc(fmtDur(m.sec))}</small>`);
    ol.appendChild(li);
  }
  // Das bleibt
  const chips = p.querySelector('.rc-chips');
  if (chips) {
    const ch: [string, string][] = [['shard', `+${oreTxt(r.shards, 'Kernsplitter')}`]];
    if (r.auto) ch.push(['record', `Neue Automatik: ${r.auto}`]);
    if (r.chal) ch.push(['record', `Schweres Thema: ${r.chal}`]);
    ch.push(['pack', `${Object.values(s.cards).filter(v => v > 0).length} Karten${r.cards ? ` (+${r.cards} neu)` : ''}`]);
    ch.push(['level', `Spieler-Level ${s.xp.lvl}`]);
    ch.push(['hero', 'Krümel-Erfahrung und Namen']);
    if (s.zoo.freed) ch.push(['animal', `${s.zoo.freed} Tiere im Tiergarten`]);
    if (r.ach) ch.push(['record', `+${r.ach} Erfolge`]);
    ch.push(['depth', `Tiefster Kern: ${Math.max(s.kern.best, r.depth)} m`]);
    for (const [ic, tx] of ch) {
      const c = document.createElement('span');
      c.className = 'rc-chip';
      c.appendChild(recapIcon(ic));
      c.insertAdjacentHTML('beforeend', esc(tx));
      chips.appendChild(c);
    }
  }
  p.querySelector('#rc-ok')!.addEventListener('click', () => { const pp = p.querySelector('.close') as HTMLElement | null; pp?.click(); });
  if (fresh) sfx('legendary');
  animate(p);
}

/**
 * Kleine Zeile unter einer Kachel: Vergleich mit dem Lauf davor. Bei der Laufzeit ist weniger besser.
 * Runde 46 (Kritiker: kurze Läufe zeigten fast nur rote Minuszahlen): Zähler (Erz, Blöcke, Monster …)
 * je Minute vergleichen, Tiefe und Laufzeit wie bisher.
 */
function deltaHtml(id: string, v: number, prev: number, sec: number, prevSec: number): string {
  const rate = id !== 'time' && id !== 'depth' && sec > 0 && prevSec > 0;
  if (rate) { v = v / sec * 60; prev = prev / prevSec * 60; }
  const better = id === 'time' ? v < prev : v > prev;
  if (Math.abs(v - prev) < 1e-9 || (prev > 0 && Math.abs(v - prev) / prev < 0.03)) return '<i class="rc-delta same">wie zuvor</i>';
  const pct = prev > 0 ? Math.round((v / prev - 1) * 100) : 0;
  const txt = id === 'time' ? `${v < prev ? '−' : '+'}${fmtShort(Math.abs(v - prev))}`
    : id === 'depth' ? `${v > prev ? '+' : '−'}${Math.round(Math.abs(v - prev))} m`
    : prev > 0 && Math.abs(pct) < 1000 ? `${pct > 0 ? '+' : '−'}${Math.abs(pct)} %` : prev > 0 && v > prev ? `×${fmt(Math.round(v / prev))}` : `${v > prev ? '+' : '−'}${fmt(Math.abs(v - prev))}`;
  return `<i class="rc-delta ${better ? 'up' : 'down'}" title="${rate ? 'je Minute, verglichen mit dem Lauf davor' : 'Vergleich mit dem Lauf davor'}">${better ? "▲" : "▼"} ${txt}</i>`;
}

/** Ehrung: neue Einträge der Ruhmeshalle aus diesem Lauf als Statuen/Porträts, die sich verbeugen. */
function honorScene(s: GameState, run: number, slot: HTMLElement, fresh: boolean) {
  const list = honoredInRun(s, run).slice(0, 5);
  if (!list.length) { slot.remove(); return; }
  slot.className = 'rc-honor';
  slot.innerHTML = `<h3>Ehrung in der Ruhmeshalle</h3><div class="rc-honor-row"></div>`;
  const row = slot.querySelector('.rc-honor-row')!;
  list.forEach(({ e, why }, i) => {
    const el = document.createElement('div');
    el.className = 'rc-honoree';
    el.style.animationDelay = `${0.4 + i * 0.25}s`;
    const c = krumelPic(e.kind, 5);
    c.style.animationDelay = `${i * 0.4}s`;
    el.appendChild(c);
    // Sockel unter dem Geehrten (Sprite fame_pedestal vom Grafik-Thread)
    const ped = why.includes('legende') ? 'legend' : why.some(w => w === 'boss' || w === 'grossmeister') ? 'gold' : why.some(w => w === 'meister' || w === 'kernbrecher') ? 'bronze' : 'stone';
    if (hasAnim('fame_pedestal', ped)) { const pc = loopCanvas('fame_pedestal', ped, 4); pc.className = 'rc-ped'; el.appendChild(pc); }
    el.insertAdjacentHTML('beforeend', `<b>${esc(displayName(s, e.kind, e.slot))}</b>${why.map(w => `<small style="color:${FAME_REASONS[w].color}">${esc(FAME_REASONS[w].name)}</small>`).join('')}`);
    row.appendChild(el);
  });
  if (!fresh) return;
  const conf = document.createElement('div');
  conf.className = 'rc-confetti';
  const cols = ['#ffd166', '#ff8af0', '#8ae8ff', '#9fe3a0', '#ff9a5a', '#ffe9a0'];
  for (let i = 0; i < 46; i++) {
    const q = document.createElement('i');
    q.style.left = `${(i * 23 + 7) % 100}%`;
    q.style.background = cols[i % cols.length];
    q.style.animationDelay = `${0.5 + (i % 12) * 0.12}s`;
    q.style.setProperty('--dx', `${((i * 37) % 60) - 30}px`);
    conf.appendChild(q);
  }
  slot.appendChild(conf);
}

/** Lauf-Chronik als HTML-Liste (im Kern-Menü). Klick öffnet den Rückblick. */
export function chronicleHtml(s: GameState): string {
  const h = s.kern.hist || [];
  if (!h.length) return '';
  const rows = h.slice().reverse().slice(0, 12).map(r => `<button class="rc-row" data-recap="${r.n}">
    <b>#${r.n}</b><span>${r.depth} m</span><span>${esc(fmtDur(r.sec))}</span><span style="color:#ff9a5a">+${numHtml(r.shards)} ${zeichen('splitter')}</span>${r.records.length ? '<span class="rc-mini">' + zeichen('stern') + ' Rekord</span>' : '<span></span>'}</button>`).join('');
  const rec = s.kern.rec || {};
  const best = [
    rec.depth !== undefined ? `tiefster Lauf ${rec.depth} m` : '',
    rec.fastest !== undefined ? `schnellster ${fmtDur(rec.fastest)}` : '',
  ].filter(Boolean).join(' · ');
  return `<h3>Lauf-Chronik <span style="color:var(--dim)">· ${h.length} ${h.length === 1 ? 'Lauf' : 'Läufe'}${best ? ' · ' + esc(best) : ''}</span></h3><div class="rc-chron">${rows}</div>`;
}
export function bindChronicle(game: Game, root: HTMLElement, back: () => void) {
  for (const b of root.querySelectorAll<HTMLElement>('[data-recap]')) {
    b.addEventListener('click', () => {
      const r = (game.s.kern.hist || []).find(x => String(x.n) === b.dataset.recap);
      if (r) openRecap(game, r, false, back);
    });
  }
}
