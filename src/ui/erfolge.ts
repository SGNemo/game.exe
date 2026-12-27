// Erfolge der schlanken Fassung: Knopf im HUD, ruhige Meldung in der Spur, ein Fenster mit allen auf einen Blick.
// Liste und Prüfung in data/erfolge.ts. Kein Laden, keine Gems, keine Wirkung aufs Spiel.
import { spriteCanvas } from '../assets';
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

/** Bild ohne leeren Rand, in ganzen Pixeln so groß, wie es ins Feld (60 px) passt. */
function bild(a: Erfolg): HTMLCanvasElement {
  const roh = spriteCanvas(...a.bild, 1), w = roh.width, d = roh.getContext('2d')!.getImageData(0, 0, w, roh.height).data;
  let l = w, r = -1, o = roh.height, u = -1;
  for (let i = 3; i < d.length; i += 4) if (d[i]) { const x = (i >> 2) % w, y = Math.floor((i >> 2) / w); l = Math.min(l, x); r = Math.max(r, x); o = Math.min(o, y); u = Math.max(u, y); }
  if (r < 0) return roh;
  const b = r - l + 1, h = u - o + 1, n = Math.max(1, Math.floor(60 / Math.max(b, h))), c = document.createElement('canvas');
  c.width = b * n; c.height = h * n;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(roh, l, o, b, h, 0, 0, c.width, c.height);
  return c;
}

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
