// Reiter „Weltenbruch“ im Kernbruch-Fenster: wie weit bis zum Weltenbruch, was er zurücksetzt, was bleibt,
// was er bringt, Knopf (mit Rückfrage) und Eingang zum Kristall-Raum. Regeln: data/welt.ts.
import { SLIM } from '../data/schlank';
import { fmt } from '../format';
import { sfx } from '../sfx';
import { canWeltenbruch, doWeltenbruch, kernsHere, kernsToWelt, welt, WELT_NEED, weltGain, weltGainNext, weltRoomOpen } from '../data/welt';
import type { Game } from '../world/game';
import { closeModal } from './modal';
import { openWeltRaum, zieleHtml } from './weltraum';
import { WELT_ARTEN, weltArt } from '../data/weltfx';
import { regelOf } from '../data/weltregel';
import { URSTAUB, weltZiele } from '../data/weltziele';
import { trophyPow, WB_DEPTH, WB_STAUB, WB_STAUB_FIRST, wbRun, weltBossOf, weltBossWins } from '../data/weltboss';
import type { GameState } from '../state';
import { BREAK_END, BREAK_PEAK } from '../world/deepvista';

/** Reiter zeigen? Ab dem ersten Kernbruch (als Ausblick) bzw. sobald es den Raum gibt. */
export const weltTabShown = (game: Game) => !SLIM && ((game.s.kern?.count || 0) >= 1 || weltRoomOpen(game.s));

export function weltSectionHtml(game: Game): string {
  const s = game.s, w = welt(s);
  const here = kernsHere(s), can = canWeltenbruch(s), gain = weltGain(s), next = weltGainNext(s);
  const prog = Array.from({ length: WELT_NEED }, (_, i) => `<i class="${i < here ? 'on' : ''}"></i>`).join('');
  const left = kernsToWelt(s);
  const status = left > 0
    ? `<p><b>Noch ${left} ${left === 1 ? 'Kernbruch' : 'Kernbrüche'}</b> in dieser Welt bis zum Weltenbruch (${here} / ${WELT_NEED}).</p>`
    : can
      ? `<p><b style="color:#c9b8ff">Die Welt kann brechen!</b> Jetzt: <b>${fmt(gain)} Urkristalle</b>. Wartest du noch einen Kernbruch: ${fmt(next)}.</p>`
      : `<p><b style="color:#c9b8ff">Bereit.</b> Erreiche den Kern (wie beim Kernbruch), dann kannst du die Welt brechen: ${fmt(gain)} Urkristalle, einen Kernbruch später ${fmt(next)}.</p>`;
  const art = weltArt(s), after = WELT_ARTEN[w.n % WELT_ARTEN.length];
  const rNext = regelOf(after.id)!, rNow = regelOf(art?.id);
  return `
    <p>Die große Stufe über dem Kernbruch. Ein Weltenbruch ist ein Kernbruch, bei dem <b>auch der Kern von vorn</b> anfängt. Dafür gibt es <b>Urkristalle</b> für Dauer-Upgrades in der Kristallgrotte. In der neuen Welt warten Urkristall-Drusen und vier eigene Ziele.</p>
    <div class="wb-prog">${prog}</div>
    ${status}
    <p>Die nächste Welt: <b style="color:${after.color}">${after.name}</b>, ${after.perk}.<br><b>${rNext.name}:</b> ${rNext.text}</p>
    ${w.n ? '' : '<p><b style="color:#c9b8ff">Neu ab dem ersten Weltenbruch:</b> die Weltenkraft. Ein Kristall neben den Kugeln lädt sich auf, ein Klick löst die Kraft deiner Welt aus.</p>'}
    ${art ? `<h3 style="color:${art.color}">Ziele der ${art.name}</h3><p><b>${rNow!.name}:</b> ${rNow!.text}</p><p>Vorteil: ${art.perk}. Drusen im Feld geben Urstaub (${w.staub} / ${URSTAUB} bis zum nächsten Urkristall).</p>${zieleHtml(game)}${bossHtml(s)}` : ''}
    ${art && weltZiele(s).some(z => !z.done) ? '<p style="color:var(--dim)">Offene Ziele verfallen beim Weltenbruch, die nächste Welt bringt neue.</p>' : ''}
    <div class="wb-keep">
      <div><b style="color:#ff9a8a">Fängt von vorn an</b>alles vom Kernbruch, dazu Kern-Baum, Kernsplitter, Erinnerung, Rückenwind und die Kern-Tiefe.</div>
      <div><b style="color:#9fe3a0">Bleibt</b>Karten, Funde, Ultra, Level, Freischaltungen, Automatiken, Erfolge, Sammlungen und alle Welt-Upgrades.</div>
    </div>
    ${w.n ? `<p style="color:var(--dim)">Weltenbrüche bisher: ${w.n} · Urkristalle: ${fmt(w.kristall)}</p>` : ''}
    <div class="wb-row">
      ${can ? `<button class="primary" id="wb-go">Welt brechen (+${fmt(gain)})</button>` : ''}
      ${weltRoomOpen(s) ? '<button id="wb-room">Kristallgrotte betreten</button>' : ''}
    </div>`;
}

/** Knöpfe im Reiter verbinden. breakFx = der Kernbruch-Moment aus dem Kernbruch-Fenster (Licht, Rückblick …). */
export function bindWeltSection(game: Game, p: HTMLElement, reopen: () => void) {
  p.querySelector('#wb-room')?.addEventListener('click', () => { closeModal(); openWeltRaum(game, reopen); });
  const go = p.querySelector<HTMLButtonElement>('#wb-go');
  go?.addEventListener('click', () => {
    // Rückfrage: der Kern-Baum fängt von vorn an (nicht rückgängig zu machen)
    if (!go.classList.contains('sure')) {
      go.classList.add('sure');
      go.textContent = 'Wirklich? Kern-Baum fängt neu an';
      sfx('tab');
      return;
    }
    weltenbruch(game);
  });
}

/** Der Weltenbruch-Moment: Licht am Kern wie beim Kernbruch, dann Rückblick und der Kristall-Raum. */
export function weltenbruch(game: Game) {
  const s = game.s;
  if (!canWeltenbruch(s) || game.deepVista.breaking) return;
  closeModal();
  sfx('relic', 0.5);
  game.deepVista.startBreak();
  window.setTimeout(() => {
    const got = doWeltenbruch(s, { deep: game.deepestKrumel() });
    if (got <= 0) return;
    game.restartRun();
    game.refreshStats();
    game.hold = true; // wie beim Kernbruch: erst einkaufen, dann geht der neue Lauf los
    sfx('ultra');
    game.banner = { text: 'WELTENBRUCH!', sub: `+${fmt(got)} Urkristalle · der Kern beginnt von vorn`, life: 6, color: '#c9b8ff' };
    window.setTimeout(() => openWeltRaum(game, () => {
      if (!game.hold) return;
      game.hold = false;
      const a = weltArt(s);
      game.banner = { text: a ? `Willkommen in der ${a.name}!` : 'Eine neue Welt!', sub: a ? `${regelOf(a.id)!.name}: ${regelOf(a.id)!.text}` : 'Der Kern liegt wieder flach. Viel Glück!', life: 6, color: a?.color ?? '#c9b8ff' };
    }), (BREAK_END - BREAK_PEAK) * 1000 * 0.75);
  }, BREAK_PEAK * 1000);
}

/** Runde 50: der Boss dieser Welt, ob er in diesem Lauf schon besiegt ist, und seine Trophäe. */
function bossHtml(s: GameState): string {
  const def = weltBossOf(s);
  if (!def) return '';
  const r = wbRun(s), wins = weltBossWins(s, def.welt), first = !(s.welt.wbFirst || []).includes(s.welt.n);
  const now = r.beaten ? 'In diesem Lauf schon besiegt.' : r.hp < 1 ? `Hat sich mit ${Math.round(r.hp * 100)} % Leben zurückgezogen und kommt wieder.` : `Wartet ab ${WB_DEPTH} m.`;
  return `<p><b style="color:${def.color}">Welt-Boss: ${def.name}</b>, ${def.title}. ${def.actText} ${def.weakText} ${now}<br>Sieg: ${first ? WB_STAUB_FIRST : WB_STAUB} Urstaub${first ? ' (erster Sieg in dieser Welt)' : ''}, viel Erz, Packs. Trophäen: ${wins} (Regel dieser Welt +${Math.round((trophyPow(wins) - 1) * 100)} %).</p>`;
}
