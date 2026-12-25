// Fortschritts-Anzeige: Ziel-Leiste, Phasen-Einführung und Kernbruch mit Kern-Baum.
import { schnittSetzen } from './bergschnitt';
import { numHtml } from './coinart';
import { oreTxt } from '../coins';
import { canKernbruch, claimGoals, currentGoal, doKernbruch, goalAt, goalLock, goalRewardText, kernDepth, kernGain, phaseOf, PHASES } from '../data/progress';
import { bindDenkmalSection, bindMeisterSection, denkmalSectionHtml, meisterSectionHtml } from './endgame';
import { fmt } from '../format';
import { echoShare } from '../data/endgame';
import { AUTO_MAX, AUTO_TIER_COLORS, AUTO_TIERS, autoLevel, autoLevelText, AUTOMATIONS, automationsOpen, automationsOwned, autoUpCost, buyAutoLevel, isUnlocked, MEMORY_COST, nextAutomation, TAILWIND_MAX, tailwindDepth, UNLOCK_BY_ID } from '../data/unlocks';
import { drawSprite, hasAnim, spriteCanvas } from '../assets';
import { bindChronicle, chronicleHtml, openRecap } from './recap';
import { loopCanvas } from './packs';
import { openFameHall } from './fame';
import { sfx } from '../sfx';
import { BREAK_END, BREAK_PEAK } from '../world/deepvista';
import { bindWeltSection, weltSectionHtml, weltTabShown } from './weltbruch';
import { SLIM, traumOffen, urOffen, WECKEN } from '../data/schlank';
import { bilderSetzen, laufBeginnt, mitnahmeHtml, openTraum, openUr, slimGoal } from './werkbank';
import type { Game } from '../world/game';
import { closeModal, esc, isModalOpen, openModal } from './modal';
import { mountKernTree } from './kerntree';
import type { GameState } from '../state';
import { KERN_WEG, UNTERWEGS } from '../data/kernweg';
import { SPAETER, unterwegs, type SpaeterId } from '../data/spaeter';
import './stollenkarte.css';
import { zeichen } from './zeichen';

const $ = (id: string) => document.getElementById(id)!;

/** Prüft das aktuelle Ziel, gibt die Belohnung und zeigt Fortschritt. Läuft mit dem HUD (10x pro Sekunde). */
export function updateGoals(game: Game) {
  const s = game.s;
  const done = claimGoals(s);
  if (done.length) {
    // mehrere auf einmal: eine Meldung statt einer Kette (Runde 39, ruhiger Anfang)
    const g = done[done.length - 1];
    game.banner = done.length > 1
      ? { text: `${done.length} Ziele geschafft!`, sub: done.map(d => d.text).join(' · '), life: 3, color: '#9fe3a0' }
      : { text: 'Ziel geschafft!', sub: `${g.text} · ${goalRewardText(g, s.oreRate)}`, life: 2.6, color: '#9fe3a0' };
    sfx('relic', 1.2);
    const el = $('goal');
    el.classList.remove('done'); void el.offsetWidth; el.classList.add('done');
    for (let n = 0; n < done.length; n++) game.emitPack();
  }
  if (SLIM) slimGoal(game); else {
  const g = goalAt(currentGoal(s));
  // gesperrtes Ziel (nur wenn gerade kein anderes machbar ist): sagen, was noch fehlt
  const lock = goalLock(s, g);
  const el = $('goal');
  el.classList.toggle('locked', !!lock);
  $('goaltxt').textContent = g.text;
  const need = lock ? null : g.need?.(s);
  $('goalrew').textContent = lock ? `Geht noch nicht: ${lock}` : need ?? goalRewardText(g, s.oreRate);
  ($('goalbar') as HTMLElement).style.width = Math.round(g.prog(s) * 100) + '%';
  }

  const ph = phaseOf(s);
  const pe = $('phase');
  pe.textContent = PHASES[ph].name;
  pe.style.color = PHASES[ph].color;
  // im kompakten HUD zeigt die Farbe der Ebenen-Zeile die Phase
  ($('fieldname') as HTMLElement).style.color = PHASES[ph].color;
  if (!SLIM && ph > s.phaseSeen && !isModalOpen()) { s.phaseSeen = ph; showPhaseIntro(ph); }

  const kb = $('btn-kern');
  const can = canKernbruch(s);
  kb.hidden = !can && s.kern.count === 0;
  kb.classList.toggle('ready', can);
  const kc = can ? '+' + numHtml(kernGain(s)) : numHtml(s.kern.shards);
  const kce = $('kerncount');
  if (kce.dataset.h !== kc) { kce.dataset.h = kc; kce.innerHTML = kc; }
}

function showPhaseIntro(ph: number) {
  const p = PHASES[ph];
  if (!p.intro.length) return;
  sfx('ultra');
  openModal(`
    <h2 style="color:${p.color}">Neue Phase: ${esc(p.name)}</h2>
    ${p.intro.map(t => `<p>${esc(t)}</p>`).join('')}
    <div class="row" style="margin-top:14px"><button class="primary" id="ok">Los geht's</button></div>`);
  $('ok').addEventListener('click', closeModal);
}

export type KernTab = 'bruch' | 'baum' | 'auto' | 'mehr' | 'siegel' | 'denkmal' | 'welt';
/** Runde 46 (Kritiker: 7–8 Reiter in zwei Zeilen): nur noch Kern-Baum, Lauf, Chronik, Weltenbruch. Alte Namen zeigen auf den neuen Reiter. */
type KernPane = 'baum' | 'lauf' | 'mehr' | 'welt';
const PANE_OF: Record<KernTab, KernPane> = { baum: 'baum', bruch: 'lauf', auto: 'lauf', mehr: 'mehr', siegel: 'mehr', denkmal: 'mehr', welt: 'welt' };
let kernTab: KernPane = 'baum';

/** Runde 43: der nach dem Kernbruch angehaltene Lauf geht los (Fenster zu oder Knopf „Lauf starten“). */
export function startHeldRun(game: Game) {
  if (!game.hold) return;
  game.hold = false;
  sfx('ultra', 1.2);
  if (SLIM) { delete game.s.run.wartet; laufBeginnt(game); return; }
  game.banner = { text: 'Neuer Lauf!', sub: `Rückenwind ×${TAILWIND_MAX} bis ${tailwindDepth(game.s)} m`, life: 4, color: '#ff9a5a' };
}

/** Schlanke Fassung: zuerst wacht der Ur-Krümel auf (darum ging es den ganzen Lauf), dann die Zahlen, dann sein Traum, dann der Kern-Baum. */
function nachKernbruch(game: Game) {
  const rc = game.s.kern.hist?.[game.s.kern.hist.length - 1];
  openUr(game, () => openKernMenu(game, 'baum'), traum => (rc ? openRecap(game, rc, true, traum, 'Und wovon träumt er jetzt?') : traum()));
}
/** Schlanke Fassung: das Spiel wurde vor „Lauf starten“ geschlossen. Weiter bei dem, was noch offen ist. */
export function wartendWeiter(game: Game) {
  if (urOffen(game.s) || (game.s.kern.count === WECKEN && traumOffen(game.s))) nachKernbruch(game); // beim 4. Mal gehört das Ende dazu
  else if (traumOffen(game.s)) openTraum(game, () => openKernMenu(game, 'baum'));
  else openKernMenu(game, 'baum');
}

/** Runde 48: was jeder Kernbruch zum Spielen mitbringt. */
function kernWegHtml(count: number): string {
  if (count >= KERN_WEG.length) return '';
  return `<h3>Das bringt jeder Kernbruch</h3><div class="kernweg">${KERN_WEG.map(k => {
    const st = k.n <= count ? 'done' : k.n === count + 1 ? 'next' : 'later';
    return `<div class="${st}"><i>${st === 'done' ? zeichen('haken') + ' hast du' : st === 'next' ? 'als Nächstes' : `${k.n}. Kernbruch`}</i><span data-kw="${k.icon}"></span><b>${esc(k.name)}</b><small>${esc(k.text)}</small></div>`;
  }).join('')}</div>`;
}

/** Runde 54: was in diesem (wartenden) oder im nächsten Lauf unterwegs dazukommt. Steht über den Reitern, damit man es immer sieht. */
function unterwegsHtml(s: GameState, hold: boolean): string {
  const lauf = s.kern.count + (hold ? 1 : 2), ids = unterwegs(s, lauf);
  if (!ids.length || (!hold && !s.unlocked?.kernblick)) return '';
  return `<div class="kb-unterwegs"><i>${hold ? 'In diesem Lauf' : 'Im nächsten Lauf'} unterwegs</i>${ids.map(id =>
    `<div><span data-uw="${id}"></span><p><b>${esc(UNLOCK_BY_ID[id].name)}</b> <em>ab ${SPAETER[id].tief} m</em><small>${esc(UNTERWEGS[id].text)}</small></p></div>`).join('')}</div>`;
}

export function openKernMenu(game: Game, tab?: KernTab): HTMLElement {
  const s = game.s;
  const gain = kernGain(s);
  const can = canKernbruch(s);
  const next = nextAutomation(s);
  const owned = automationsOwned(s);
  // Runde 8: Automatik-Stufen (Lehrling .. Großmeister), Ausbau mit Kernsplittern
  const autoRow = (a: (typeof AUTOMATIONS)[number]) => {
    const l = autoLevel(s, a.id), c = autoUpCost(s, a.id), col = AUTO_TIER_COLORS[l - 1];
    const up = l >= AUTO_MAX ? '<button class="al-up max" disabled>MAX</button>'
      : `<button class="al-up" data-autoup="${a.id}" ${s.kern.shards < c ? 'disabled' : ''} title="Stufe ${l + 1}: ${esc(autoLevelText(a, l + 1))}">↑ ${numHtml(c)} ${zeichen('splitter')}</button>`;
    return `<label class="auto"><input type="checkbox" data-auto="${a.id}" ${s.autoOff[a.id] ? '' : 'checked'}>
      <span class="al-tier" data-tier="${l}" style="border-color:${col};color:${col}">${l}/${AUTO_MAX} ${esc(AUTO_TIERS[l - 1])}</span>
      <span class="al-txt"><b>${esc(a.name)}</b> ${esc(a.text)}<small>${esc(autoLevelText(a, l))}</small></span>${up}</label>`;
  };
  // Runde 45: welche Automatik der nächste Kernbruch für immer bringt, wählt man hier (vor dem Kernbruch)
  const pickHtml = next ? `<h3>Nächster Kernbruch bringt</h3>
    <p style="color:var(--dim)">Jeder Kernbruch schaltet eine Automatik für immer frei. Welche zuerst?</p>
    <div class="autolist autopick">${automationsOpen(s).map(a => `<label class="auto${a.id === next.id ? ' on' : ''}"><input type="radio" name="autowish" data-wish="${a.id}" ${a.id === next.id ? 'checked' : ''}>
      <span class="al-txt"><b>${esc(a.name)}</b> ${esc(a.text)}</span></label>`).join('')}</div>` : '';
  const autoHtml = (owned.length ? `<h3>Automatik <span style="color:var(--dim)">· ${owned.length} von ${AUTOMATIONS.length} · mit Kernsplittern ausbauen</span></h3>
    <div class="autolist">${owned.map(autoRow).join('')}</div>
    ` : '') + pickHtml;
  // Runde 43 (Person: Fenster verwirrend und überladen): oben immer nur Kern, Splitter und der eine Knopf,
  // darunter Reiter statt einer langen Seite. Nach einem Kernbruch wartet der neue Lauf, bis man fertig geskillt hat.
  const hold = game.hold;
  // Runde 43: Chronik, Meister-Siegel und Denkmäler je ein eigener Reiter
  const siegelHtml = SLIM ? '' : meisterSectionHtml(game), denkHtml = SLIM ? '' : denkmalSectionHtml(game);
  const shardsLine = () => `${oreTxt(s.kern.shards, 'Kernsplitter')} zum Ausgeben · Kernbrüche bisher: ${s.kern.count} · tiefster Kern: ${s.kern.best} m`;
  const tabs: [KernPane, string, boolean][] = [
    ['baum', 'Kern-Baum', true],
    ['lauf', 'Lauf', !hold || !!autoHtml], // Kernbruch und Automatik
    ['mehr', 'Chronik', true], // Chronik, Meister-Siegel, Denkmäler
    ['welt', 'Weltenbruch', weltTabShown(game)], // Vorbild „It's Fine“: große Reset-Stufe ab 5 Kernbrüchen
  ];
  if (tab) kernTab = PANE_OF[tab];
  if (!tabs.some(t => t[0] === kernTab && t[2])) kernTab = 'baum';
  const pane = (id: KernPane, html: string) => `<div class="kb-pane" data-pane="${id}"${id === kernTab ? '' : ' hidden'}>${html}</div>`;
  const sec = (...parts: string[]) => parts.filter(Boolean).map(h => `<section class="kb-sec">${h}</section>`).join('');
  // schlanke Fassung: neben Text und Listen steht der gemalte Schnitt durch den Berg
  const neben = (html: string) => (SLIM ? `<div class="bsneben"><div>${html}</div><div class="bsbild" data-schnitt="216"></div></div>` : html);
  const head = hold
    ? `<div class="kb-head kb-wait"><div><b>Neuer Lauf wartet</b><small>Das Spiel steht still. Gib in Ruhe deine Kernsplitter aus und starte dann.</small></div>
        <button class="primary" id="kb-go">Lauf starten</button></div>`
    : `<div class="kb-head${can ? ' kb-ready' : ''}"><div><b>${can ? `Kern erreicht · ${s.run.maxDepth} m` : `Kern ab ${kernDepth(s)} m`}</b>
        <small>${can ? `Bringt ${oreTxt(gain, 'Kernsplitter')}. ${SLIM && s.kern.count ? 'Darunter liegt Urgestein, dort geht es kaum weiter.' : 'Tiefer graben = mehr.'}` : `Bisher in diesem Lauf: ${s.run.maxDepth} m.`}</small></div>
        <button class="primary" id="kb" ${can ? '' : 'disabled'}>Kern brechen${can ? ` (+${fmt(gain)})` : ''}</button></div>`;
  const p = openModal(`
    <h2>Kernbruch</h2>
    ${head}
    ${SLIM ? (hold ? mitnahmeHtml(s, owned[owned.length - 1]?.name, tailwindDepth(s)) : '') : unterwegsHtml(s, hold)}
    <div class="kb-shards">${shardsLine()}</div>
    <nav class="kb-tabs">${tabs.filter(t => t[2]).map(([id, name]) => `<button data-kt="${id}" class="${id === kernTab ? 'on' : ''}">${name}</button>`).join('')}</nav>
    ${pane('lauf', neben(sec(SLIM ? '' : kernWegHtml(s.kern.count), hold ? '' : `<h3>Kernbruch</h3>
      <p>Neu starten: Erz, Erz-Upgrades, Dorf und Feld. <b>Alles andere bleibt</b> (${SLIM ? 'Karten, Packs, Splitter, Level, Geschenke und Träume' : 'Karten, Fundstücke, Ultra, Splitter, Packs, Level, Freischaltungen'}).</p>
      <ul class="kernperks">
        <li><b style="color:#9fe3a0">↺ Erinnerung:</b> Stufen, die du schon hattest, kosten nur ${MEMORY_COST === 0.5 ? 'die Hälfte' : Math.round(MEMORY_COST * 100) + ' %'}.</li>
        <li><b style="color:#8fd3ff">Rückenwind:</b> ×${TAILWIND_MAX} Schaden und Erz am Laufstart, wird bis ${Math.round(100 * echoShare(s.kern.ups?.k_echo || 0))} % der Rekordtiefe schwächer${s.kern.best || can ? ` (${Math.floor(Math.max(s.kern.best, s.run.maxDepth) * echoShare(s.kern.ups?.k_echo || 0))} m)` : ''}.</li>
        ${next ? `<li><b style="color:#ffe08a">Neue Automatik:</b> ${esc(next.name)} ${esc(next.text)}, für immer (Wahl unten).</li>` : ''}
      </ul>
      ${isUnlocked(s, 'ruhm') ? '<div class="row"><button id="kb-fame">Ruhmeshalle</button></div>' : ''}`, autoHtml)))}
    ${pane('baum', `<div id="kerntree"></div>`)}
    ${pane('mehr', neben(sec(chronicleHtml(s), siegelHtml, denkHtml) || `<p style="color:var(--dim)">Noch kein Kernbruch. Hier stehen später deine Läufe${SLIM ? '' : ', Siegel und Denkmäler'}.</p>`))}
    ${pane('welt', weltTabShown(game) ? weltSectionHtml(game) : '')}`, true, hold ? () => startHeldRun(game) : undefined);
  for (const b of p.querySelectorAll<HTMLButtonElement>('[data-kt]')) {
    b.addEventListener('click', () => {
      kernTab = b.dataset.kt as KernPane;
      sfx('tab');
      for (const x of p.querySelectorAll<HTMLElement>('[data-kt]')) x.classList.toggle('on', x === b);
      for (const x of p.querySelectorAll<HTMLElement>('.kb-pane')) x.hidden = x.dataset.pane !== kernTab;
    });
  }
  if (SLIM && hold) bilderSetzen(p);
  p.querySelector('#kb-go')?.addEventListener('click', () => closeModal());
  const kshards = p.querySelector<HTMLElement>('.kb-shards');
  const tree = p.querySelector<HTMLElement>('#kerntree');
  if (tree) mountKernTree(game, tree, () => { if (kshards) kshards.textContent = shardsLine(); });
  if (SLIM) {
    const info = tree?.querySelector<HTMLElement>('.kt-body.side > .kt-info');
    if (info) {
      const spalte = document.createElement('div'); // unter den Werten war die rechte Spalte leer
      spalte.className = 'bsspalte'; info.replaceWith(spalte); spalte.append(info);
      const bild = document.createElement('div'); bild.className = 'bsbild'; bild.dataset.schnitt = 'unten'; spalte.append(bild);
    }
    schnittSetzen(p, s);
  }
  for (const x of p.querySelectorAll<HTMLElement>('[data-kw]')) x.appendChild(spriteCanvas('karte_icon', x.dataset.kw!, 2));
  for (const x of p.querySelectorAll<HTMLElement>('[data-uw]')) x.appendChild(spriteCanvas(...UNTERWEGS[x.dataset.uw as SpaeterId].icon));
  bindMeisterSection(p);
  bindDenkmalSection(p);
  bindWeltSection(game, p, () => openKernMenu(game, 'welt'));
  for (const el of p.querySelectorAll<HTMLElement>('span.al-tier')) {
    const l = Number(el.dataset.tier);
    if (hasAnim('auto_badge', 'idle')) {
      // Stufe = Frame (fps 0): Frames 0..4 = Stufen 1..5
      const c = spriteCanvas('auto_badge', 'idle', 2);
      const cx = c.getContext('2d')!;
      cx.clearRect(0, 0, c.width, c.height);
      drawSprite(cx, 'auto_badge', 'idle', 0, c.width / 2, c.height / 2, { scale: 2, frame: l - 1 });
      el.prepend(c);
    }
  }
  for (const b of p.querySelectorAll<HTMLButtonElement>('button[data-autoup]')) {
    b.addEventListener('click', e => {
      e.preventDefault();
      const id = b.dataset.autoup!;
      if (!buyAutoLevel(s, id)) return;
      sfx('relic', 1.2);
      game.refreshStats();
      const np = openKernMenu(game);
      // kleiner Zahnrad-Blitz an der neuen Stufe (Sprite auto_levelup)
      const tag = np.querySelector(`input[data-auto="${id}"]`)?.closest('.auto')?.querySelector('.al-tier');
      if (tag && hasAnim('auto_levelup', 'burst')) {
        const c = loopCanvas('auto_levelup', 'burst', 2);
        c.className = 'al-burst';
        tag.appendChild(c);
        setTimeout(() => c.remove(), 900);
      }
    });
  }
  p.querySelector('#kb-fame')?.addEventListener('click', () => openFameHall(game, () => openKernMenu(game)));
  bindChronicle(game, p, () => openKernMenu(game));
  for (const el of p.querySelectorAll<HTMLInputElement>('input[data-wish]')) {
    el.addEventListener('change', () => {
      s.kern.autoWish = el.dataset.wish;
      sfx('toggle', 1.1);
      openKernMenu(game, 'auto');
    });
  }
  for (const el of p.querySelectorAll<HTMLInputElement>('input[data-auto]')) {
    el.addEventListener('change', () => {
      const id = el.dataset.auto!;
      if (el.checked) delete s.autoOff[id]; else s.autoOff[id] = 1;
    });
  }
  p.querySelector('#kb')?.addEventListener('click', () => {
    if (!canKernbruch(s) || game.deepVista.breaking) return;
    // Runde 16: erst der Kernbruch-Moment (Licht sammelt sich am Kern, Bild wird hell), dann der neue Lauf
    closeModal();
    sfx('relic', 0.6);
    game.deepVista.startBreak();
    window.setTimeout(() => {
      if (!canKernbruch(s)) return;
      const fresh = nextAutomation(s);
      const got = doKernbruch(s, { deep: game.deepestKrumel() });
      game.restartRun();
      game.hold = true; // Runde 43 (Wunsch der Person): erst skillen, dann geht der neue Lauf los
      if (SLIM) s.run.wartet = true;
      sfx('ultra');
      game.banner = { text: SLIM ? (s.kern.count >= WECKEN ? 'Der Ur-Krümel ist wach!' : 'Der Ur-Krümel wacht auf!') : 'KERNBRUCH!', sub: `+${oreTxt(got, 'Kernsplitter')} · Rückenwind ×${TAILWIND_MAX} bis ${tailwindDepth(s)} m${fresh ? ' · neu: ' + fresh.name : ''}`, life: 5, color: '#ff9a5a', keep: true };
      window.setTimeout(() => {
        // Runde 8: erst der Rückblick, dann weiter zum Kern-Baum
        const rc = s.kern.hist?.[s.kern.hist.length - 1];
        const weiter = () => openKernMenu(game, 'baum');
        if (SLIM) nachKernbruch(game);
        else if (rc) openRecap(game, rc, true, weiter);
        else weiter();
      }, (BREAK_END - BREAK_PEAK) * 1000 * 0.75);
    }, BREAK_PEAK * 1000);
  });
  return p;
}
