// „Während du weg warst“ (Runde 34, Wunsch der Person: oft Stunden weg, zu wenig Rückmeldung).
// Kommt beim Zurückkommen: nach Offline-Zeit (Spiel zu oder Tab im Hintergrund) und nach langer Zeit ohne Eingabe
// bei offenem Spiel. Kacheln mit Pixel-Icons zählen hoch, darunter die Höhepunkte aus dem Verlauf.
// Nur Anzeige: Bot und Balancing bleiben gleich (die Offline-Rechnung macht weiter main.ts).
import { AWAY_LIVE_SEC, awayTiles, awayTitle, pickHighlights, takeSnap, type AwaySnap, type AwayTile, type OfflineExtra } from '../data/awaysum';
import { clock } from '../data/eventlog';
import { hasAnim, spriteCanvas } from '../assets';
import { fmt, fmtTime } from '../format';
import type { Game } from '../world/game';
import { numHtml } from './coinart';
import { logEntries, openLog } from './eventlog';
import { bankOffen, DECKEN, deckenDurch, WECKEN } from '../data/schlank';
import { kernDepth } from '../data/progress';
import { loopCanvas } from './packs';
import { closeModal, esc, isModalOpen, openModal } from './modal';

let game: Game | null = null;
let snap: AwaySnap | null = null;
let pending = false;

export interface OfflineInfo extends OfflineExtra {
  /** Offline-Tempo in Prozent */
  eff: number;
  /** Offline gezählt nur bis zu so vielen Stunden (nur gesetzt, wenn gekappt) */
  capH?: number;
  /** Schlanke Fassung, ab Lauf 2: so viel weicher ist das Gestein, so viele goldene Risse warten */
  weich?: number; risse?: number;
}

const snapNow = () => game ? takeSnap(game.s, game.crewSize()) : null;

export function initAwaySummary(g: Game) {
  game = g;
  snap = snapNow();
}

/** Je HUD-Takt: solange jemand zuschaut, den Vergleichsstand nachziehen. */
export function updateAwaySummary() {
  if (!game || pending) return;
  if (game.afkT < 30 && (!snap || Date.now() - snap.t > 4000)) snap = snapNow();
}

/** Bei jeder Eingabe, BEVOR `markActive` die Abwesenheit zurücksetzt. */
export function noteBack() {
  if (!game || pending || game.afkT < AWAY_LIVE_SEC) return;
  const sec = game.afkT;
  pending = true;
  const show = () => {
    if (isModalOpen() || document.querySelector('.packstage')) { setTimeout(show, 600); return; }
    showAwaySummary(sec);
  };
  setTimeout(show, 250);
}

function icon(id: string, scale: number): HTMLCanvasElement | null {
  const [sheet, anim] = id.startsWith('r:') ? ['recap_icons', id.slice(2)] : ['ui_icons', id];
  if (!hasAnim(sheet, anim)) return null;
  return spriteCanvas(sheet, anim, sheet === 'recap_icons' ? Math.max(2, scale - 1) : scale);
}

/** Zeigt die Zusammenfassung seit dem letzten Vergleichsstand. */
export function showAwaySummary(awaySec: number, off?: OfflineInfo) {
  const g = game;
  if (!g) return;
  pending = false;
  const now = snapNow()!;
  const before = snap ?? now;
  const tiles = awayTiles(before, now, off);
  const highs = pickHighlights(logEntries(), before.t);
  snap = now;
  // nichts passiert und nur kurz weg: kein Fenster
  if (!tiles.length && !highs.length && !off) return;

  const title = awayTitle(awaySec, tiles.length);
  const p = openModal(`
    <div class="awayhead">
      <div class="awaypic" aria-hidden="true"></div>
      <div>
        <h2>${esc(title)}</h2>
        <p>Du warst <b>${fmtTime(awaySec)}</b> weg.${off ? ` Deine Krümel haben mit <b>${Math.round(off.eff)} %</b> Tempo weitergearbeitet.` : ' Deine Krümel waren fleißig.'}</p>
      </div>
    </div>
    ${broeckelHtml(g, off)}
    ${tiles.length ? `<div class="awaytiles">${tiles.map((t, i) => tileHtml(t, i)).join('')}</div>`
      : '<div class="awayquiet">Es war ruhig im Stollen. Alles wartet auf dich.</div>'}
    ${highs.length ? `<h3 class="awayh3">Höhepunkte</h3><div class="awayhigh">${highs.map(e => `
      <div class="awayrow" style="--c:${esc(e.color)}"><span>${clock(e.t)}</span><b>${esc(e.text)}${e.n > 1 ? ` <em>×${e.n}</em>` : ''}</b>${e.sub ? `<small>${esc(e.sub)}</small>` : ''}</div>`).join('')}</div>` : ''}
    ${off?.capH ? `<p class="awaynote">Offline zählen höchstens ${off.capH} Stunden. Das Upgrade „Lange Träume“ verlängert das.</p>` : ''}
    <div class="row awaybtns"><button id="away-log">Ganzer Verlauf</button><button class="primary" id="away-ok">Weiter</button></div>`);
  p.classList.add('awaypanel');
  const pic = p.querySelector('.awaypic');
  const k = hasAnim('krumel', 'cheer') ? spriteCanvas('krumel', 'cheer', 4) : null;
  if (pic && k) pic.appendChild(k);
  p.querySelectorAll<HTMLElement>('.awaytile').forEach(el => {
    const c = icon(el.dataset.icon!, 3);
    if (c) el.querySelector('.ai')!.appendChild(c);
    else if (el.dataset.icon === 'stone') el.querySelector('.ai')!.innerHTML = '<span class="matico stone big"></span>'; // Runde 37: Stein hat kein Sprite
  });
  p.querySelector('#away-ok')!.addEventListener('click', () => { g.userActed(); closeModal(); if (off?.weich && off.weich >= WEICH_AB) g.klopf.blockade(); });
  p.querySelector('#away-log')!.addEventListener('click', () => { g.userActed(); closeModal(); openLog(); });
  p.querySelector('#away-hin')?.addEventListener('click', () => { g.userActed(); closeModal(); g.klopf.hin(); });
  const ur = p.querySelector<HTMLElement>('.awayur i');
  if (ur && hasAnim('urkruemel', 'schlaf')) ur.appendChild(loopCanvas('urkruemel', g.s.kern.count >= WECKEN ? 'wach' : 'schlaf', 2));
  countUp(p, tiles);
}

/** Ab so viel mal weicher zeigt es das Fenster, und die Kamera fährt danach hin. */
const WEICH_AB = 1.15;
/** Der Ur-Krümel hat mitgeholfen: sein Schnarchen macht den Berg mürbe (nach dem Ende klopft er selbst). */
function broeckelHtml(g: Game, off?: OfflineInfo): string {
  if (!off?.weich || off.weich < WEICH_AB) return '';
  const wach = g.s.kern.count >= WECKEN, k = deckenDurch(g.s.run.maxDepth), wo = g.s.run.maxDepth >= kernDepth(g.s) ? 'unter euch' : k < DECKEN.length ? `bis zur ${k + 1}. Steindecke` : 'bis hinunter zum Kern';
  return `<div class="awayur"><i aria-hidden="true"></i><div><b>${wach ? '„Ich war nur kurz unten, ein bisschen klopfen.“' : g.s.kern.count ? 'Er hat laut geschnarcht. Der ganze Berg hat gebebt.' : 'Da unten hat jemand laut geschnarcht. Der ganze Berg hat gebebt.'}</b>
    <p>Das Gestein ${wo} ist jetzt <strong>${off.weich < 9.95 ? off.weich.toFixed(1).replace('.', ',').replace(',0', '') : Math.round(off.weich)}-mal</strong> so weich.${off.risse ? ` Dazu ${off.risse === 1 ? 'wartet ein goldener Riss' : `warten ${off.risse} goldene Risse`} auf euch.` : ''}</p></div>${off.risse && bankOffen(g.s) ? '<button id="away-hin">Zum Riss</button>' : ''}</div>`;
}

function tileHtml(t: AwayTile, i: number): string {
  return `<div class="awaytile${t.big ? ' big' : ''}" data-icon="${esc(t.icon)}" style="--c:${t.color};--d:${i * 90}ms">
    <div class="ai"></div>
    <div class="at"><b data-n="${i}">${t.ore ? numHtml(0) : '0'}</b><span>${esc(t.label)}</span>${t.sub ? `<small>${esc(t.sub)}</small>` : ''}</div>
  </div>`;
}

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Zahlen zählen nacheinander weich hoch (Ease-out), am Ende genau der Wert. */
function countUp(p: HTMLElement, tiles: AwayTile[]) {
  const els = tiles.map((_, i) => p.querySelector<HTMLElement>(`b[data-n="${i}"]`));
  const put = (i: number, v: number) => {
    const el = els[i];
    if (!el) return;
    const t = tiles[i];
    const h = t.ore ? numHtml(v) : fmt(Math.round(v));
    if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
  };
  if (reduced()) { tiles.forEach((t, i) => put(i, t.gain)); return; }
  const DUR = 1300, GAP = 90, t0 = performance.now();
  const step = (now: number) => {
    if (!p.isConnected || !p.classList.contains('awaypanel')) return;
    let busy = false;
    tiles.forEach((t, i) => {
      const x = Math.min(1, Math.max(0, (now - t0 - i * GAP) / DUR));
      if (x < 1) busy = true;
      const e = 1 - Math.pow(1 - x, 3);
      // große Zahlen logarithmisch, damit man Stufen vorbeiziehen sieht
      const v = t.gain > 1000 ? Math.pow(t.gain, e) * (e > 0 ? 1 : 0) : t.gain * e;
      put(i, x >= 1 ? t.gain : v);
      if (x >= 1) els[i]?.closest('.awaytile')?.classList.add('done');
    });
    if (busy) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
