import { DAY_LEN } from '../world/sky';
// Runde 20 (Wunsch der Person): kleines Intro beim allerersten Start. Bühne = echte Spielwelt (world/intro.ts),
// hier nur die Hülle: Kino-Balken oben/unten, Knopf „Überspringen“ oben rechts, Sprechblase über dem Krümel.
// Am Ende (oder beim Überspringen) bekommt der Spieler genau diesen Krümel als ersten Arbeiter; das Start-Tutorial
// macht danach beim Schritt „Das Feld“ weiter.
import { grantFirstKrumel } from '../data/intro';
import type { GameState } from '../state';
import { GROUND_Y } from '../world/field';
import { Intro } from '../world/intro';
import type { Game } from '../world/game';

/** Intro zeigen? Nur bei einem ganz neuen Spielstand (alte Stände und der Bot nie). */
export function wantsIntro(s: GameState, isNew: boolean): boolean {
  // Auch ein gespeicherter, aber noch unberührter Stand (Seite mitten im Intro neu geladen) bekommt das Intro wieder,
  // sonst startet man ohne Krümel und ohne Intro.
  const untouched = (s.totals.playSec || 0) < 1;
  if (!isNew && !untouched) return false;
  if (new URLSearchParams(location.search).get('intro') === '0') return false;
  return !s.tips?.intro && !(s.upgrades.more > 0) && (s.totals.playSec || 0) < 1;
}

/** Tagesstelle-Versatz fürs Intro: Spielzeit 66 s = kurz nach Sonnenaufgang (dayPhase 0,47). */
const INTRO_DAWN = 0.11;

export function startIntro(game: Game, refit: () => void): Intro {
  const intro = new Intro(game);
  game.intro = intro;
  // Runde 25 (erster Eindruck, Wunsch der Person: heller): Intro im Morgenrot statt in der Nacht, danach wird es Tag
  game.time = Math.max(game.time, INTRO_DAWN * DAY_LEN);
  const root = document.createElement('div');
  root.id = 'intro';
  root.innerHTML = `<div class="ibar top"></div><div class="ibar bot"></div><div class="ifade"></div>
    <button class="iskip" title="Intro überspringen (Esc)">Überspringen ▸</button>
    <div class="ibubble" hidden><span></span><i></i></div>`;
  document.body.appendChild(root);
  document.body.classList.add('intro', 'cine');
  refit();
  const bubble = root.querySelector<HTMLElement>('.ibubble')!, btxt = bubble.querySelector('span')!;
  requestAnimationFrame(() => root.classList.add('on'));
  const skip = () => intro.finish();
  root.querySelector('.iskip')!.addEventListener('click', e => { e.stopPropagation(); skip(); });
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); skip(); } };
  window.addEventListener('keydown', onKey);
  let lastSay = '';
  const loop = () => {
    if (!intro.active) return;
    const say = intro.say;
    if (say) {
      if (say !== lastSay) { btxt.textContent = say; bubble.hidden = false; bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop'); }
      const [x, y] = game.toScreen(intro.kx, GROUND_Y - 20);
      bubble.style.left = `${Math.round(x + game.viewX)}px`;
      bubble.style.top = `${Math.round(y)}px`;
    } else bubble.hidden = true;
    lastSay = say ?? '';
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  intro.onEnd = () => {
    window.removeEventListener('keydown', onKey);
    grantFirstKrumel(game.s);
    game.refreshStats();
    // der echte Krümel steht dort, wo der Intro-Krümel zuletzt stand
    const k = game.krumel[0];
    if (k) { k.x = intro.kx; k.y = GROUND_Y - 8; }
    game.intro = null;
    root.classList.remove('on');
    root.classList.add('off');
    document.body.classList.remove('intro', 'cine');
    refit();
    game.focus('field');
    setTimeout(() => root.remove(), 900);
  };
  return intro;
}
