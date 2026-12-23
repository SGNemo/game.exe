// Runde 13: Musik-Box (Jukebox im Dorf, auch über die Einstellungen). Hier wählt man, wie die Musik läuft
// (passend zum Ort, Zufall, ein Stück immer wieder), spielt gesammelte Stücke direkt, markiert Lieblingsstücke
// (kommen öfter) oder sperrt Stücke (kommen nie). Gesammelt wird durchs Hören; Sonder-Platten schaltet der
// Fortschritt frei. Nur Ton und Anzeige, keine Wirkung aufs Spiel.
import './jukebox.css';
import { drawSprite, hasAnim } from '../assets';
import { TRACKS, trackHint } from '../data/music';
import {
  bannedTracks, currentTrack, favTracks, isCollected, isTrackOpen, musicMode, oneTrack, onTrackChange, playTrack,
  setMusicMode, skipTrack, toggleBan, toggleFav, type MusicMode,
} from '../music';
import { isMusicOn, setMusic } from '../sfx';
import { esc, openModal } from './modal';
import { setZeichen, zeichen } from './zeichen';

const MODES: { id: MusicMode; label: string; sub: string }[] = [
  { id: 'ort', label: 'Passend zum Ort', sub: 'Musik folgt Höhle, Wetter und Tageszeit' },
  { id: 'zufall', label: 'Zufall', sub: 'alle freien Stücke bunt gemischt' },
  { id: 'eins', label: 'Ein Stück', sub: 'das gewählte Stück läuft immer wieder' },
];

/** Wie viele Stücke schon gesammelt sind. */
const wishers: ((have: number) => void)[] = [];
/** Wird bei jedem Wunsch-Stück gerufen (Runde 14: Kuriosität an der Musik-Box). */
export function onWish(fn: (have: number) => void) { wishers.push(fn); }

export function jukeboxCount(): { have: number; all: number } {
  return { have: TRACKS.filter(t => isCollected(t.name)).length, all: TRACKS.length };
}

let open = false;
let listening = false;
let rerender: (() => void) | null = null;

export function openJukebox() {
  open = true;
  render();
  if (!listening) {
    listening = true;
    // Nur neu zeichnen, wenn die Musik-Box noch das offene Fenster ist: hat ein anderes Fenster sie ersetzt
    // (Pack, Doppelt oder nichts, Einstellungen …), darf ein Stückwechsel sie nicht darüber wieder aufmachen.
    onTrackChange(() => {
      if (open && rerender && !document.querySelector('#overlay:not([hidden]) #panel .jblist')) { open = false; rerender = null; }
      if (open && rerender) rerender();
    });
  }
}

function render() {
  const { have, all } = jukeboxCount();
  const mode = musicMode();
  const now = currentTrack();
  const ban = new Set(bannedTracks()), fav = new Set(favTracks());
  const one = oneTrack();
  const p = openModal(`
    <h2>Musik-Box</h2>
    <div class="jbhead">
      <canvas class="jbpic" width="128" height="160"></canvas>
      <div class="jbnow">
        <small>Läuft gerade</small>
        <b class="jbname">${now ? zeichen('note') + ' ' + esc(now) : isMusicOn() ? 'Musik startet nach dem ersten Klick' : 'Musik ist aus'}</b>
        <div class="jbrow">
          <button class="jbskip">Nächstes Stück</button>
          <button class="jbpower">${isMusicOn() ? 'Musik aus' : 'Musik an'}</button>
        </div>
        <div class="jbcount"><b>${have} / ${all} Stücke gesammelt</b><span class="bar"><i style="width:${((have / all) * 100).toFixed(1)}%"></i></span></div>
      </div>
    </div>
    <div class="jbmodes">${MODES.map(m => `<button data-mode="${m.id}" class="${m.id === mode ? 'on' : ''}" title="${m.sub}">${m.label}</button>`).join('')}</div>
    <p class="jbsub">${MODES.find(m => m.id === mode)!.sub}${mode === 'eins' && one ? `: <b>${esc(one)}</b>` : ''}. ${zeichen('stern')} = kommt öfter, ${zeichen('verbot')} = kommt nie.</p>
    <div class="jblist"></div>`, true, () => { open = false; rerender = null; });
  rerender = render;
  const list = p.querySelector('.jblist')!;
  const order = [...TRACKS].sort((a, b) => Number(isCollected(b.name)) - Number(isCollected(a.name)));
  order.forEach(t => {
    const got = isCollected(t.name), free = isTrackOpen(t.name);
    const row = document.createElement('div');
    const playing = t.name === now;
    row.className = 'jbt' + (got ? '' : ' locked') + (playing ? ' playing' : '') + (ban.has(t.name) ? ' banned' : '') + (fav.has(t.name) ? ' fav' : '');
    if (got) {
      row.innerHTML = `<span class="jbdisc"></span><span class="jbtn">${esc(t.name)}${playing ? ' <em>läuft</em>' : ''}</span>
        <button class="jbplay" title="Jetzt spielen">${zeichen('pfeil_r', 1, 2)}</button>
        <button class="jbfav" title="Lieblingsstück: kommt öfter">${zeichen(fav.has(t.name) ? 'stern' : 'stern_leer', 1, 2)}</button>
        <button class="jbban" title="Sperren: kommt nie">${zeichen('verbot', 1, 2)}</button>`;
      row.querySelector('.jbplay')!.addEventListener('click', () => {
        if (!isMusicOn()) setMusic(true);
        playTrack(t.name); render();
        for (const fn of wishers) fn(jukeboxCount().have);
        const nm = p.querySelector<HTMLElement>('.jbname'); if (nm) setZeichen(nm, 'note', ' wechselt zu ' + t.name + ' …');
      });
      row.querySelector('.jbfav')!.addEventListener('click', () => { toggleFav(t.name); render(); });
      row.querySelector('.jbban')!.addEventListener('click', () => { toggleBan(t.name); render(); });
    } else {
      row.innerHTML = `<span class="jbdisc"></span><span class="jbtn">???</span><small>${free ? '' : 'Sonder-Platte, '}${esc(trackHint(t))}</small>`;
    }
    list.appendChild(row);
  });
  p.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b => b.addEventListener('click', () => {
    setMusicMode(b.dataset.mode as MusicMode);
    render();
  }));
  p.querySelector('.jbskip')!.addEventListener('click', () => {
    skipTrack();
    const nm = p.querySelector('.jbname'); if (nm) nm.textContent = 'Wechselt gleich …';
  });
  p.querySelector('.jbpower')!.addEventListener('click', () => { setMusic(!isMusicOn()); render(); });
  animate(p.querySelector<HTMLCanvasElement>('.jbpic')!);
}

/** Die Musik-Box im Fensterkopf dreht ihre Platte, solange das Fenster offen ist. */
function animate(cv: HTMLCanvasElement) {
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const t0 = performance.now();
  const notes: { x: number; y: number; vy: number; ph: number; life: number; c: string }[] = [];
  const COLORS = ['#ff9ad0', '#ffd166', '#9fe0ff', '#c4fff8'];
  let spawn = 0;
  const step = (now: number) => {
    if (!cv.isConnected) return;
    const t = (now - t0) / 1000;
    ctx.clearRect(0, 0, cv.width, cv.height);
    const on = isMusicOn() && !!currentTrack();
    if (hasAnim('jukebox', 'play')) drawSprite(ctx, 'jukebox', on ? 'play' : 'off', t, 64, 96, { scale: 3 });
    // schwebende Noten (weich ein- und ausgeblendet, kein Blinken)
    if (on && t > spawn) { spawn = t + 0.7 + Math.random() * 0.6; notes.push({ x: 40 + Math.random() * 48, y: 34, vy: 14 + Math.random() * 6, ph: Math.random() * 6, life: 0, c: COLORS[Math.floor(Math.random() * COLORS.length)] }); }
    for (const n of notes) {
      n.life += 1 / 60; n.y -= n.vy / 60;
      const a = Math.min(1, n.life * 2) * Math.max(0, 1 - n.life / 2.2);
      ctx.globalAlpha = a;
      drawNote(ctx, Math.round(n.x + Math.sin(n.life * 2 + n.ph) * 4), Math.round(n.y), n.c);
    }
    ctx.globalAlpha = 1;
    while (notes.length && notes[0].life > 2.2) notes.shift();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** kleine Pixel-Note (Achtelnote), 3 px je Pixel */
function drawNote(ctx: CanvasRenderingContext2D, x: number, y: number, c: string) {
  const P = 3;
  ctx.fillStyle = '#120c1c';
  ctx.fillRect(x - P, y + 3 * P, 4 * P, 3 * P); ctx.fillRect(x + 2 * P, y - P, 2 * P, 5 * P);
  ctx.fillStyle = c;
  ctx.fillRect(x, y + 4 * P, 2 * P, P); ctx.fillRect(x + 2 * P, y, P, 5 * P); ctx.fillRect(x + 3 * P, y, P, P);
}
