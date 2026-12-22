// Runde 51: Knopf „Dorfrunde“ im Stapel über dem Kugel-Knopf. Er kommt nur, wenn sich im Dorf genug angesammelt hat.
// Regeln in data/dorfrunde.ts, Ablauf in world/dorfrunde.ts, Aussehen in klang.css (.feldbox).
import { spriteCanvas } from '../assets';
import type { Game } from '../world/game';

const el = () => document.getElementById('rundebox') as HTMLButtonElement;
let key = '', next = 0, shown = false;

export function initDorfrunde(game: Game) {
  el().addEventListener('click', () => { if (game.runde.start()) { next = 0; updateDorfrunde(game); } });
}

export function updateDorfrunde(game: Game) {
  const b = el(), R = game.runde, L = R.lauf, now = performance.now();
  if (!L && now < next) return;
  next = now + 500;
  // im Stapel ist nur für vier Kästen Platz: Wichtigeres (Geode, Herzschlag) geht vor
  const voll = [...b.parentElement!.children].filter(e => e !== b && !(e as HTMLElement).hidden).length > 3;
  const show = !voll && (!!L && L.end < 0 || R.ready());
  if (show !== shown || b.hidden === show) { shown = show; b.hidden = !show; }
  if (!show) return;
  game.s.village.rundeDa ??= 1; // für den Tipp beim ersten Mal
  if (!b.querySelector('canvas')) b.querySelector('.kl-ico')!.replaceChildren(spriteCanvas('krumel', 'cheer', 2));
  const txt = L ? `unterwegs ${L.i + 1}/${L.weg.length}` : `${R.count()} Sachen abholen`;
  if (txt === key) return;
  key = txt;
  b.querySelector('small')!.textContent = txt;
  b.querySelector<HTMLElement>('.fill')!.style.width = L ? `${(L.i / L.weg.length) * 100}%` : '0';
  b.classList.toggle('ready', !L);
  b.title = 'Ein Krümel mit Korb läuft durchs Dorf und holt alles ab, was wartet: Drehungen, Wünsche, Geschenke und Kisten. Alles zählt wie selbst geklickt.';
}
