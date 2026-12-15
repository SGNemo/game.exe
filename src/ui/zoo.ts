// Tiergarten-Sammlung: alle Tierarten mit Seltenheit, Freundschaft und dauerhaftem Bonus.
// Öffnet sich per Klick auf den Tiergarten im Dorf (neben ein Tier = streicheln).
import { ANIMAL_BY_ID, ANIMALS, BABY_LEVEL, BONUS_NAME, FEED_PER, FRIEND_STEPS, friendLevel, friendPoints, HELPER_BY_ID, RARITY_COLOR, RARITY_NAME, SHINY_POINTS, ZOO_DEPTH } from '../data/zoo';
import { fmt, pct } from '../format';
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
  const favs = game.zoo.favs();
  const p = openModal(`
    <h2>Tiergarten</h2>
    <p>Ab ${ZOO_DEPTH} m stecken Tiere in Käfigen im Untergrund. Die Krümel graben sie frei und knacken das Schloss, ein Klick auf den Käfig hilft mit.
    Befreite Tiere wohnen für immer hier, auch nach dem Kernbruch. Jede Art gibt einen kleinen Bonus, der mit der Freundschaft wächst
    (Stufen bei ${FRIEND_STEPS.join(', ')} Punkten: jedes Tier, jedes Baby und Füttern zählt). Klick auf ein Tier mit Herz-Bläschen: streicheln, dann gibt es eine Weile ${pct(st.petBuff)} mehr Erz.</p>
    <p>Futter (Beeren, Pilze, Moos aus dem Untergrund) fressen die Tiere von selbst an der Krippe: alle ${FEED_PER} Fütterungen +1 Freundschaft.
    Ab Freundschaft ${BABY_LEVEL} gibt es manchmal Nachwuchs. Ganz selten ist ein Tier golden (Shiny, zählt ${SHINY_POINTS}-fach). Manche Tiere helfen unten mit.</p>
    <p>Nachts schlafen die meisten Tiere (Nachteulen wie Kauz und Motte dafür tagsüber). Jedes Biom hat Lieblingstiere: Sie hüpfen dort vor Freude, und Streicheln wirkt bei ihnen länger.${favs.length ? ` Hier fühlen sich gerade besonders wohl: ${favs.map(id => esc(ANIMAL_BY_ID[id].name)).join(', ')}.` : ''}
    Ganz tief unten, in den Kern-Schichten, bewachen Wächter die seltensten Tiere.</p>
    <p>Arten: ${species} von ${ANIMALS.length} · befreit: ${z.freed} · gestreichelt: ${z.pets} · Futter: ${fmt(z.food)} · Babys: ${Object.values(z.babies).reduce((a, b) => a + b, 0)} · Shiny: ${Object.values(z.shiny).reduce((a, b) => a + b, 0)}</p>
    <div class="cards" id="zoo-cards"></div>`);
  const box = p.querySelector('#zoo-cards')!;
  const order = ['legendary', 'epic', 'rare', 'common'];
  for (const a of [...ANIMALS].sort((x, y) => order.indexOf(x.rarity) - order.indexOf(y.rarity))) {
    const have = z.animals[a.id] || 0;
    const n = friendPoints(z, a.id);
    const lvl = friendLevel(n);
    const extra = [
      z.babies[a.id] ? `${z.babies[a.id]} Baby` : '',
      z.shiny[a.id] ? `${z.shiny[a.id]}× Shiny ✦` : '',
      HELPER_BY_ID[a.id] ? `Helfer: ${HELPER_BY_ID[a.id].text}` : '',
    ].filter(Boolean).join(' · ');
    const next = FRIEND_STEPS[lvl];
    const lo = lvl ? FRIEND_STEPS[lvl - 1] : 0;
    const frac = next ? (n - lo) / (next - lo) : 1;
    const el = document.createElement('div');
    el.className = `card relic r-${a.rarity}` + (have ? '' : ' unknown');
    el.innerHTML = `<span class="cl">${n ? '♥ ' + lvl : ''}</span><span class="ic"></span>
      <span class="cn">${esc(have ? a.name : '???')}${z.shiny[a.id] ? ' ✦' : ''}</span>
      <span class="cr" style="color:${RARITY_COLOR[a.rarity]}">${RARITY_NAME[a.rarity]}</span>
      <span class="ce">${esc(have ? `${a.desc}. ${BONUS_NAME[a.bonus]} +${pct(a.per * lvl)} (je Stufe +${pct(a.per)})${extra ? ' · ' + extra : ''}` : a.deep ? `ab ${a.from} m im Käfig, ein Wächter bewacht es` : `ab ${a.from} m im Käfig`)}</span>
      ${have ? `<span class="cbar${next ? '' : ' max'}"><i style="width:${Math.round(frac * 100)}%"></i><b>${next ? `${n}/${next}` : 'MAX'}</b></span>` : ''}`;
    el.querySelector('.ic')!.appendChild(animalCanvas(a.id, have > 0));
    box.appendChild(el);
  }
}
