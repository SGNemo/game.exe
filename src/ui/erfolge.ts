// Erfolge der schlanken Fassung: Knopf im HUD, ruhige Meldung in der Spur, ein Fenster mit allen auf einen Blick.
// Liste und Prüfung in data/erfolge.ts. Kein Laden, keine Gems, keine Wirkung aufs Spiel.
import { sheetFrame, sheetFrameH, spriteCanvas } from '../assets';
import { ERFOLG_GRUPPEN, ERFOLGE, erfolgeDa, erfolgePruefen, erfolgWert, type Erfolg } from '../data/erfolge';
import { fmt } from '../format';
import { sfx } from '../sfx';
import type { Game } from '../world/game';
import { kindIcon, type IconKind } from './icons';
import { esc, openModal } from './modal';
import { packOpen } from './rewards';
import { zeichen } from './zeichen';
import './erfolge.css';

let game: Game, btn: HTMLButtonElement;
/** Beim ersten Blick nach dem Laden: Altes gesammelt nachtragen statt einzeln melden. */
let erster = true;

export function initErfolge(g: Game) {
  game = g;
  btn = document.createElement('button');
  btn.id = 'btn-ach';
  btn.className = 'big';
  btn.hidden = true;
  btn.innerHTML = '<span class="ico"></span>Erfolge';
  btn.querySelector('.ico')!.appendChild(kindIcon('level' as IconKind));
  document.getElementById('btn-kern')!.after(btn);
  btn.addEventListener('click', () => openErfolge());
  tick();
  setInterval(() => { if (!document.hidden) tick(); }, 1000);
}

function tick() {
  if (packOpen()) return; // solange ein Pack offen ist, gibt es keine Meldungen: danach fällt es noch genauso auf
  const neu = erfolgePruefen(game.s, game.crewSize());
  const da = erfolgeDa(game.s) > 0;
  if (btn.hidden === da) btn.hidden = !da;
  if (neu.length) melden(neu, erster);
  erster = false;
}

function melden(neu: Erfolg[], alt: boolean) {
  const farbe = '#ffd166', go = () => openErfolge();
  if (alt && neu.length > 1) game.rewards.toast({ text: `${neu.length} Erfolge nachgetragen`, sub: 'Alles, was ihr schon geschafft habt. Klick zum Ansehen.', color: farbe, icon: 'feat', life: 7, keep: true, look: 'wichtig', go });
  else for (const a of neu) game.rewards.toast({ text: `Erfolg: ${a.name}`, sub: a.text, color: farbe, icon: 'feat', life: 6, keep: true, look: 'wichtig', go });
  if (!alt) sfx('milestone');
}

/** Bild in ganzen Pixeln so groß wie möglich ins Feld (56 px). */
const bild = (a: Erfolg) => spriteCanvas(...a.bild, Math.max(1, Math.floor(56 / Math.max(sheetFrame(a.bild[0]), sheetFrameH(a.bild[0]), 1))));

function karte(a: Erfolg): string {
  const am = game.s.ach[a.id], w = erfolgWert(a, game.s, game.crewSize());
  return `<li class="${am ? 'da' : ''}"><i data-erf="${a.id}"></i><div><b>${esc(a.name)}</b><p>${esc(a.text)}</p>${am
    ? `<small>${zeichen('haken')} ${new Date(am).toLocaleDateString('de-DE')}</small>`
    : `<span class="erfbar"><i style="width:${Math.floor(w / a.ziel * 100)}%"></i></span><small>${fmt(Math.floor(w))} / ${fmt(a.ziel)}</small>`}</div></li>`;
}

export function openErfolge() {
  const da = erfolgeDa(game.s);
  const p = openModal(`<h2>Erfolge</h2>
    <p class="erfstand"><b>${da} von ${ERFOLGE.length}</b> geschafft. Sie bleiben für immer, und keiner lässt sich verpassen.</p>
    ${ERFOLG_GRUPPEN.map(g => `<h3 style="color:${g.farbe}">${esc(g.name)} <small>${g.liste.filter(a => game.s.ach[a.id]).length} / ${g.liste.length}</small></h3>
      <ul class="erfliste" style="--c:${g.farbe}">${g.liste.map(karte).join('')}</ul>`).join('')}`);
  p.classList.add('bankpanel');
  p.querySelectorAll<HTMLElement>('[data-erf]').forEach(el => el.appendChild(bild(ERFOLGE.find(a => a.id === el.dataset.erf)!)));
}
