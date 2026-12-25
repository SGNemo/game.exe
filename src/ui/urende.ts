// Schlanke Fassung: das große Ende nach dem 4. Kernbruch. Erst „Er bleibt wach!“, dann die ganze Reise in Zahlen, danach feiert
// das Dorf (world/urfest.ts). Die Zahlen lassen sich am Andenken im Dorf jederzeit wieder ansehen.
import { displayName } from '../data/fame';
import { fmtDur } from '../data/recap';
import { SLIM, TRAEUME, WECKEN, fixMischungen, fixTraeume, MISCHUNGEN } from '../data/schlank';
import { oreTxt } from '../coins';
import { fmt } from '../format';
import { sfx } from '../sfx';
import type { Game } from '../world/game';
import { esc, openModal } from './modal';
import { schnittSetzen } from './bergschnitt';
import { bilderSetzen, hintergrund, urBild } from './werkbank';

/** Der Moment selbst. danach = was nach beiden Fenstern kommt (Traum-Wahl). */
export function openEnde(game: Game, danach: () => void) {
  const p = openModal(`
    <h2>Er bleibt wach!</h2>
    <div class="urszene" data-bg="urstube/stube"><i data-ur></i></div>
    <div class="urtext" data-keep><p><b>„So. Jetzt bin ich ausgeschlafen.“</b></p><p>Diesmal rollt er sich nicht wieder ein. Er setzt die Mütze gerade, nimmt euch bei der Hand und fährt mit dem Förderkorb nach oben. Im ganzen Dorf riecht es nach frischen Keksen.</p></div>
    <p class="urtext"><b>Damit habt ihr es geschafft!</b></p>
    <div class="row"><button class="primary" id="ur-ok">Unsere Reise ansehen</button></div>`);
  p.classList.add('bankpanel');
  urBild(p, 'wach', 3); hintergrund(p);
  sfx('relic', 0.8);
  p.querySelector('#ur-ok')!.addEventListener('click', () => openReise(game, danach));
}

/** Die ganze Reise in Zahlen. Ohne danach: vom Andenken im Dorf aus. */
export function openReise(game: Game, danach?: () => void) {
  const s = game.s, e = s.kern.ende;
  if (!SLIM || !e) { danach?.(); return; }
  const laeufe = (s.kern.hist || []).filter((h, i, l) => h.n <= WECKEN && l.findIndex(x => x.n === h.n) === i), offen = TRAEUME.length - fixTraeume(s.kern.traum).length, misch = fixMischungen(s.kern.misch).length;
  const zahl = (wert: string, was: string) => `<div class="rzahl"><b>${wert}</b><span>${was}</span></div>`;
  const p = openModal(`
    <h2>Unsere Reise</h2>
    <div class="bsneben links"><div class="bsbild" data-schnitt="250"></div><div>
    <div class="reisekopf"><span class="bpic" data-ico="andenken"></span>
      <p><b>„Ihr habt ${esc(fmtDur(e.sec))} gegraben, nur um mich zum Kuchen zu holen?“</b><br>Der Ur-Krümel wischt sich etwas aus dem Bart. Es waren bestimmt nur Krümel.</p></div>
    <div class="rzahlen">${zahl(esc(fmtDur(e.sec)), 'unterwegs')}${zahl(`${e.depth} m`, 'tief gegraben')}${zahl(fmt(e.blocks), 'Blöcke abgebaut')}${zahl(fmt(e.balls), 'Kugeln im Nagelbrett')}${zahl(oreTxt(e.ore), 'gesammelt')}${zahl(`${7 * WECKEN}`, 'Steindecken durchbrochen')}</div>
    ${laeufe.length ? `<h3>Wer ihn geweckt hat</h3><ol class="rlaeufe">${laeufe.map(h => `<li><b>${h.n}. Mal</b><span>${esc(fmtDur(h.sec))} · ${h.depth} m</span><em>${h.hero ? `mit ${esc(displayName(s, h.hero.kind, h.hero.slot))}` : ''}</em></li>`).join('')}</ol>` : ''}
    <p class="urtext" data-keep>${danach ? 'Oben wartet ein Fest auf euch. Danach steht im Dorf für immer ein Andenken an diese Reise.' : 'Das Andenken steht hier für immer.'}${offen ? ` Und wer mag, gräbt noch seine Träume nach: ${offen === TRAEUME.length ? `alle ${offen}` : offen} sind offen.` : misch ? ` ${misch} von ${MISCHUNGEN.length} Traum-Mischungen habt ihr auch schon nachgegraben.` : ''}</p></div></div>
    <div class="row"><button class="primary" id="ur-ok">${danach ? 'Weiter' : 'Schön war’s'}</button></div>`);
  p.classList.add('bankpanel');
  bilderSetzen(p); schnittSetzen(p, s, true);
  sfx('milestone');
  p.querySelector('#ur-ok')!.addEventListener('click', () => { if (danach) danach(); else (p.querySelector('.close') as HTMLElement | null)?.click(); });
}
