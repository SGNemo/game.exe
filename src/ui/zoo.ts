// Tiergarten-Sammlung: alle Tierarten mit Seltenheit, Freundschaft und dauerhaftem Bonus.
// Öffnet sich per Klick auf den Tiergarten im Dorf (neben ein Tier = streicheln).
import { ANIMALS, BONUS_NAME, FRIEND_STEPS, friendLevel, RARITY_COLOR, RARITY_NAME, ZOO_DEPTH } from '../data/zoo';
import { pct } from '../format';
import type { Game } from '../world/game';
import { drawAnimal } from '../world/zoo';
import { esc, openModal } from './modal';

/** Tier als kleines Bild (Platzhalter-Grafik, 4-fach vergrößert). */
function animalCanvas(id: string, known: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 26; c.height = 20;
  c.style.width = '104px'; c.style.height = '80px';
  c.style.imageRendering = 'pixelated';
  const ctx = c.getContext('2d')!;
  const a = ANIMALS.find(x => x.id === id)!;
  drawAnimal(ctx, a, 13, 18, 0, 1, 0, 1);
  if (!known) c.style.filter = 'brightness(0)';
  return c;
}

export function openZooAlbum(game: Game) {
  const s = game.s, z = s.zoo;
  const species = ANIMALS.filter(a => z.animals[a.id]).length;
  const st = game.st.zoo;
  const p = openModal(`
    <h2>Tiergarten</h2>
    <p>Ab ${ZOO_DEPTH} m stecken Tiere in Käfigen im Untergrund. Die Krümel graben sie frei und knacken das Schloss, ein Klick auf den Käfig hilft mit.
    Befreite Tiere wohnen für immer hier, auch nach dem Kernbruch. Jede Art gibt einen kleinen Bonus, der mit der Freundschaft wächst
    (Stufen bei ${FRIEND_STEPS.join(', ')} Tieren). Klick auf ein Tier mit Herz-Bläschen: streicheln, dann gibt es eine Weile ${pct(st.petBuff)} mehr Erz.</p>
    <p>Arten: ${species} von ${ANIMALS.length} · befreit: ${z.freed} · gestreichelt: ${z.pets}</p>
    <div class="cards" id="zoo-cards"></div>`);
  const box = p.querySelector('#zoo-cards')!;
  const order = ['legendary', 'epic', 'rare', 'common'];
  for (const a of [...ANIMALS].sort((x, y) => order.indexOf(x.rarity) - order.indexOf(y.rarity))) {
    const n = z.animals[a.id] || 0;
    const lvl = friendLevel(n);
    const next = FRIEND_STEPS[lvl];
    const lo = lvl ? FRIEND_STEPS[lvl - 1] : 0;
    const frac = next ? (n - lo) / (next - lo) : 1;
    const el = document.createElement('div');
    el.className = `card relic r-${a.rarity}` + (n ? '' : ' unknown');
    el.innerHTML = `<span class="cl">${n ? '♥ ' + lvl : ''}</span><span class="ic"></span>
      <span class="cn">${esc(n ? a.name : '???')}</span>
      <span class="cr" style="color:${RARITY_COLOR[a.rarity]}">${RARITY_NAME[a.rarity]}</span>
      <span class="ce">${esc(n ? `${a.desc}. ${BONUS_NAME[a.bonus]} +${pct(a.per * lvl)} (je Stufe +${pct(a.per)})` : `ab ${a.from} m im Käfig`)}</span>
      ${n ? `<span class="cbar${next ? '' : ' max'}"><i style="width:${Math.round(frac * 100)}%"></i><b>${next ? `${n}/${next}` : 'MAX'}</b></span>` : ''}`;
    el.querySelector('.ic')!.appendChild(animalCanvas(a.id, n > 0));
    box.appendChild(el);
  }
}
