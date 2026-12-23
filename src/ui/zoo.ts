// Tiergarten-Sammlung: alle Tierarten mit Seltenheit, Freundschaft und dauerhaftem Bonus.
// Öffnet sich per Klick auf den Tiergarten im Dorf (neben ein Tier = streicheln).
import { CARE_PER, LURE_FOOD, zooBonusText } from '../data/zoo';
import { ANIMAL_BY_ID, ANIMALS, BABY_LEVEL, BONUS_NAME, FEED_PER, FRIEND_STEPS, friendLevel, friendPoints, HELPER_BY_ID, RARITY_COLOR, RARITY_NAME, SHINY_POINTS, ZOO_DEPTH } from '../data/zoo';
import { fmt, pct } from '../format';
import type { Game } from '../world/game';
import { drawAnimal } from '../world/zoo';
import { drawSprite, hasAnim } from '../assets';
import { esc, openModal } from './modal';
import { zeichen } from './zeichen';

/** Tier als kleines Bild (Platzhalter-Grafik, 4-fach vergrößert). */
function animalCanvas(id: string, known: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 26; c.height = 20;
  c.style.width = '104px'; c.style.height = '80px';
  c.style.imageRendering = 'pixelated';
  const ctx = c.getContext('2d')!;
  const a = ANIMALS.find(x => x.id === id)!;
  // Runde 25: neu gemalte Tiere in voller Auflösung
  if (hasAnim('tier_' + id, id + '_idle')) {
    c.width = 40; c.height = 32;
    drawSprite(ctx, 'tier_' + id, id + '_idle', 0, 20, 14);
  } else drawAnimal(ctx, a, 13, 18, 0, 1, 0, 1);
  if (!known) c.style.filter = 'brightness(0)';
  return c;
}

export function openZooAlbum(game: Game) {
  const s = game.s, z = s.zoo;
  const species = ANIMALS.filter(a => z.animals[a.id]).length;
  const st = game.st.zoo;
  const favs = game.zoo.favs();
  const zb = zooBonusText(z);
  const p = openModal(`
    <h2>Tiergarten</h2>
    <div class="zoo-sum">${zb ? `Deine Tiere geben dir für immer: <b>${esc(zb)}</b>` : 'Jedes befreite Tier gibt dir für immer einen Bonus.'}<br><span>Mehr Tiere einer Art = mehr Freundschaft (${zeichen('herz')}) = mehr Bonus. Streicheln gibt kurz mehr Erz.</span></div>
    <p>Ab ${ZOO_DEPTH} m warten Tiere in Käfigen. Befreit bleiben sie für immer und geben einen Bonus, der mit der Freundschaft wächst (${FRIEND_STEPS.join(', ')} Punkte).</p>
    <p>Herz-Bläschen = streicheln (${pct(st.petBuff)} Erz). Futter an der Krippe: alle ${FEED_PER} Mal +1 Freundschaft. Ab ${BABY_LEVEL} Babys, selten golden (${SHINY_POINTS}-fach).</p>
    <p>Nachts schlafen die meisten Tiere, Nachteulen am Tag. Lieblingstiere im Biom hüpfen vor Freude, Streicheln wirkt länger.${favs.length ? ` Gerade: ${favs.map(id => esc(ANIMAL_BY_ID[id].name)).join(', ')}.` : ''} Tief unten bewachen Wächter seltene Tiere.</p>
    <p>Manche Tiere stecken im Bernstein (die Krümel klopfen sie frei) oder verstecken sich scheu in einem Bau (${LURE_FOOD} Tierfutter locken sie schneller heraus). Wunsch-Bläschen (Ball, Bürste, Leckerli) anklicken: alle ${CARE_PER} erfüllten Wünsche +1 Freundschaft.</p>
    <p>Arten: ${species} von ${ANIMALS.length} · befreit: ${z.freed} · gestreichelt: ${z.pets} · Futter: ${fmt(z.food)} · Babys: ${Object.values(z.babies).reduce((a, b) => a + b, 0)} · Shiny: ${Object.values(z.shiny).reduce((a, b) => a + b, 0)} · Wünsche erfüllt: ${z.wishes || 0}</p>
    <div class="cards" id="zoo-cards"></div>`);
  const box = p.querySelector('#zoo-cards')!;
  const order = ['legendary', 'epic', 'rare', 'common'];
  for (const a of [...ANIMALS].sort((x, y) => order.indexOf(x.rarity) - order.indexOf(y.rarity))) {
    const have = z.animals[a.id] || 0;
    const n = friendPoints(z, a.id);
    const lvl = friendLevel(n);
    const extra = [
      z.babies[a.id] ? `${z.babies[a.id]} Baby` : '',
      z.shiny[a.id] ? `${z.shiny[a.id]}× Shiny` : '',
      z.care?.[a.id] ? `${z.care[a.id]}× gepflegt` : '',
      HELPER_BY_ID[a.id] ? `Helfer: ${HELPER_BY_ID[a.id].text}` : '',
    ].filter(Boolean).join(' · ');
    const next = FRIEND_STEPS[lvl];
    const lo = lvl ? FRIEND_STEPS[lvl - 1] : 0;
    const frac = next ? (n - lo) / (next - lo) : 1;
    const el = document.createElement('div');
    el.className = `card relic r-${a.rarity}` + (have ? '' : ' unknown');
    el.innerHTML = `<span class="cl">${n ? zeichen('herz') + ' ' + lvl : ''}</span><span class="ic"></span>
      <span class="cn">${esc(have ? a.name : '???')}${z.shiny[a.id] ? ' ' + zeichen('funke') : ''}</span>
      <span class="cr" style="color:${RARITY_COLOR[a.rarity]}">${RARITY_NAME[a.rarity]}</span>
      ${have ? `<span class="zb">gibt dir ${BONUS_NAME[a.bonus]} +${pct(a.per * lvl)}</span>` : `<span class="zb dim">bringt ${BONUS_NAME[a.bonus]} +${pct(a.per)} je ${zeichen('herz')}</span>`}<span class="ce">${esc(have ? `${a.desc}. Je Herz +${pct(a.per)} ${BONUS_NAME[a.bonus]}${extra ? ' · ' + extra : ''}` : a.deep ? `ab ${a.from} m im Käfig, ein Wächter bewacht es` : a.via === 'amber' ? `ab ${a.from} m im Bernstein` : a.via === 'burrow' ? `ab ${a.from} m scheu in einem Bau` : `ab ${a.from} m im Käfig`)}</span>
      ${have ? `<span class="cbar${next ? '' : ' max'}"><i style="width:${Math.round(frac * 100)}%"></i><b>${next ? `${n}/${next}` : 'MAX'}</b></span>` : ''}`;
    el.querySelector('.ic')!.appendChild(animalCanvas(a.id, have > 0));
    box.appendChild(el);
  }
}
