// Fortschritts-Anzeige: Ziel-Leiste, Phasen-Einführung und Kernbruch mit Kern-Baum.
import { numHtml } from './coinart';
import { oreTxt } from '../coins';
import { canKernbruch, claimGoals, currentGoal, doKernbruch, goalAt, goalLock, goalRewardText, kernDepth, KERN_BY_ID, KERN_UPS, kernGain, kernUpOpen, phaseOf, PHASES } from '../data/progress';
import { bindDenkmalSection, bindMeisterSection, denkmalSectionHtml, meisterSectionHtml } from './endgame';
import { fmt } from '../format';
import { echoShare } from '../data/endgame';
import { AUTO_MAX, AUTO_TIER_COLORS, AUTO_TIERS, autoLevel, autoLevelText, AUTOMATIONS, automationOfKern, automationsOwned, autoUpCost, buyAutoLevel, isUnlocked, kernsToNextAutomation, MEMORY_COST, nextAutomation, TAILWIND_MAX, tailwindDepth } from '../data/unlocks';
import { drawSprite, hasAnim, spriteCanvas } from '../assets';
import { bindChronicle, chronicleHtml, openRecap } from './recap';
import { loopCanvas } from './packs';
import { openFameHall } from './fame';
import { sfx } from '../sfx';
import { BREAK_END, BREAK_PEAK } from '../world/deepvista';
import type { Game } from '../world/game';
import { closeModal, effectStep, esc, isModalOpen, openModal } from './modal';
import { bindChalSection, chalSectionHtml } from './daily';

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
  const g = goalAt(currentGoal(s));
  // gesperrtes Ziel (nur wenn gerade kein anderes machbar ist): sagen, was noch fehlt
  const lock = goalLock(s, g);
  const el = $('goal');
  el.classList.toggle('locked', !!lock);
  $('goaltxt').textContent = g.text;
  const need = lock ? null : g.need?.(s);
  $('goalrew').textContent = lock ? `Geht noch nicht: ${lock}` : need ?? goalRewardText(g, s.oreRate);
  ($('goalbar') as HTMLElement).style.width = Math.round(g.prog(s) * 100) + '%';

  const ph = phaseOf(s);
  const pe = $('phase');
  pe.textContent = PHASES[ph].name;
  pe.style.color = PHASES[ph].color;
  // im kompakten HUD zeigt die Farbe der Ebenen-Zeile die Phase
  ($('fieldname') as HTMLElement).style.color = PHASES[ph].color;
  if (ph > s.phaseSeen && !isModalOpen()) { s.phaseSeen = ph; showPhaseIntro(ph); }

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

type KernTab = 'bruch' | 'baum' | 'auto' | 'regeln' | 'mehr';
let kernTab: KernTab = 'baum';

/** Runde 43: der nach dem Kernbruch angehaltene Lauf geht los (Fenster zu oder Knopf „Lauf starten“). */
export function startHeldRun(game: Game) {
  if (!game.hold) return;
  game.hold = false;
  sfx('ultra', 1.2);
  game.banner = { text: 'Neuer Lauf!', sub: `Rückenwind ×${TAILWIND_MAX} bis ${tailwindDepth(game.s)} m`, life: 4, color: '#ff9a5a' };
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
      : `<button class="al-up" data-autoup="${a.id}" ${s.kern.shards < c ? 'disabled' : ''} title="Stufe ${l + 1}: ${esc(autoLevelText(a, l + 1))}">↑ ${numHtml(c)} ✧</button>`;
    return `<label class="auto"><input type="checkbox" data-auto="${a.id}" ${s.autoOff[a.id] ? '' : 'checked'}>
      <span class="al-tier" data-tier="${l}" style="border-color:${col};color:${col}">${l}/${AUTO_MAX} ${esc(AUTO_TIERS[l - 1])}</span>
      <span class="al-txt"><b>${esc(a.name)}</b> ${esc(a.text)}<small>${esc(autoLevelText(a, l))}</small></span>${up}</label>`;
  };
  const autoHtml = owned.length ? `<h3>Automatik <span style="color:var(--dim)">· ${owned.length} von ${AUTOMATIONS.length} · mit Kernsplittern ausbauen</span></h3>
    <div class="autolist">${owned.map(autoRow).join('')}</div>
    <p style="color:var(--dim)">Weitere Automatiken: Reiter „Auto“, je Lauf.</p>` : '';
  // Runde 43 (Person: Fenster verwirrend und überladen): oben immer nur Kern, Splitter und der eine Knopf,
  // darunter Reiter statt einer langen Seite. Nach einem Kernbruch wartet der neue Lauf, bis man fertig geskillt hat.
  const hold = game.hold;
  const tabs: [KernTab, string, boolean][] = [
    ['baum', 'Kern-Baum', true],
    ['bruch', 'Kernbruch', !hold],
    ['auto', 'Automatik', owned.length > 0],
    ['regeln', 'Regeln', true],
    ['mehr', 'Chronik', true],
  ];
  if (tab) kernTab = tab;
  if (hold && kernTab === 'bruch') kernTab = 'baum';
  if (!tabs.some(t => t[0] === kernTab && t[2])) kernTab = 'baum';
  const pane = (id: KernTab, html: string) => `<div class="kb-pane" data-pane="${id}"${id === kernTab ? '' : ' hidden'}>${html}</div>`;
  const head = hold
    ? `<div class="kb-head kb-wait"><div><b>Neuer Lauf wartet</b><small>Das Spiel steht still. Gib in Ruhe deine Kernsplitter aus und starte dann.</small></div>
        <button class="primary" id="kb-go">Lauf starten</button></div>`
    : `<div class="kb-head${can ? ' kb-ready' : ''}"><div><b>${can ? `Kern erreicht · ${s.run.maxDepth} m` : `Kern ab ${kernDepth(s)} m`}</b>
        <small>${can ? `Bringt ${oreTxt(gain, 'Kernsplitter')}. Tiefer graben = mehr.` : `Bisher in diesem Lauf: ${s.run.maxDepth} m.`}</small></div>
        <button class="primary" id="kb" ${can ? '' : 'disabled'}>Kern brechen${can ? ` (+${fmt(gain)})` : ''}</button></div>`;
  const p = openModal(`
    <h2>Kernbruch</h2>
    ${head}
    <div class="kb-shards">${oreTxt(s.kern.shards, 'Kernsplitter')} zum Ausgeben · Kernbrüche bisher: ${s.kern.count} · tiefster Kern: ${s.kern.best} m</div>
    <nav class="kb-tabs">${tabs.filter(t => t[2]).map(([id, name]) => `<button data-kt="${id}" class="${id === kernTab ? 'on' : ''}">${name}</button>`).join('')}</nav>
    ${pane('bruch', `
      <p>Neu starten: Erz, Erz-Upgrades, Dorf und Feld. <b>Alles andere bleibt</b> (Karten, Fundstücke, Ultra, Splitter, Packs, Level, Freischaltungen).</p>
      <ul class="kernperks">
        <li><b style="color:#9fe3a0">↺ Erinnerung:</b> Stufen, die du schon hattest, kosten nur ${MEMORY_COST === 0.5 ? 'die Hälfte' : Math.round(MEMORY_COST * 100) + ' %'}.</li>
        <li><b style="color:#8fd3ff">Rückenwind:</b> ×${TAILWIND_MAX} Schaden und Erz am Laufstart, wird bis ${Math.round(100 * echoShare(s.kern.ups?.k_echo || 0))} % der Rekordtiefe schwächer${s.kern.best || can ? ` (${Math.floor(Math.max(s.kern.best, s.run.maxDepth) * echoShare(s.kern.ups?.k_echo || 0))} m)` : ''}.</li>
        ${next ? `<li><b style="color:#ffe08a">Neue Automatik:</b> ${kernsToNextAutomation(s) <= 1 ? `${esc(next.name)} ${esc(next.text)}` : `${esc(next.name)} nach ${kernsToNextAutomation(s)} weiteren Kernbrüchen (jeder zweite Kernbruch bringt eine)`}.</li>` : ''}
      </ul>
      ${isUnlocked(s, 'ruhm') ? '<div class="row"><button id="kb-fame">Ruhmeshalle</button></div>' : ''}`)}
    ${pane('baum', `
      <p class="kb-note">Kern-Upgrades bleiben für immer.</p>
      <div class="cards" id="kernups"></div>
      ${s.kern.count > 0 ? `<h3>Tiefer Kern <span style="color:var(--dim)">· ab dem 3. Kernbruch</span></h3>
      <div class="cards" id="kernups2"></div>` : ''}`)}
    ${pane('auto', autoHtml)}
    ${pane('regeln', chalSectionHtml(game))}
    ${pane('mehr', chronicleHtml(s) + meisterSectionHtml(game) + denkmalSectionHtml(game))}`, true, hold ? () => startHeldRun(game) : undefined);
  for (const b of p.querySelectorAll<HTMLButtonElement>('[data-kt]')) {
    b.addEventListener('click', () => {
      kernTab = b.dataset.kt as KernTab;
      sfx('tab');
      for (const x of p.querySelectorAll<HTMLElement>('[data-kt]')) x.classList.toggle('on', x === b);
      for (const x of p.querySelectorAll<HTMLElement>('.kb-pane')) x.hidden = x.dataset.pane !== kernTab;
    });
  }
  p.querySelector('#kb-go')?.addEventListener('click', () => closeModal());
  const box = p.querySelector('#kernups')!, box2 = p.querySelector('#kernups2');
  for (const u of KERN_UPS) {
    const lvl = s.kern.ups[u.id] || 0;
    const max = u.max !== undefined && lvl >= u.max;
    const cost = u.cost(lvl);
    const open = kernUpOpen(s, u);
    const deep = !!u.needKern;
    if (deep && !box2) continue;
    const el = document.createElement('div');
    el.className = 'card r-legendary' + (deep ? ' k-deep' : '') + (open ? '' : ' k-locked');
    const need = open ? '' : u.needKern && s.kern.count < u.needKern ? `ab dem ${u.needKern}. Kernbruch` : u.needUp ? `braucht ${KERN_BY_ID[u.needUp]?.name ?? ''}` : '';
    el.innerHTML = `<span class="cl">${lvl ? 'Lv ' + lvl + (u.max ? '/' + u.max : '') : ''}</span><span class="cn">${esc(u.name)}</span>
      <span class="ce">${!lvl ? esc(u.effect(1)) : max ? esc(u.effect(lvl)) : effectStep(u.effect(lvl), u.effect(lvl + 1))}</span>
      ${need ? `<span class="ck-need">${esc(need)}</span>` : ''}
      <button ${max || !open || s.kern.shards < cost ? 'disabled' : ''}>${max ? 'MAX' : `${oreTxt(cost, 'Kernsplitter')}`}</button>`;
    el.querySelector('button')!.addEventListener('click', () => {
      if (s.kern.shards < cost || max || !kernUpOpen(s, u)) return;
      s.kern.shards -= cost;
      s.kern.ups[u.id] = lvl + 1;
      sfx('relic');
      game.refreshStats();
      openKernMenu(game);
    });
    (deep ? box2! : box).appendChild(el);
  }
  bindMeisterSection(p);
  bindDenkmalSection(p);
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
  bindChalSection(p, game, () => openKernMenu(game));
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
      const got = doKernbruch(s, { deep: game.deepestKrumel() });
      game.restartRun();
      game.hold = true; // Runde 43 (Wunsch der Person): erst skillen, dann geht der neue Lauf los
      sfx('ultra');
      const fresh = automationOfKern(s.kern.count);
      game.banner = { text: 'KERNBRUCH!', sub: `+${oreTxt(got, 'Kernsplitter')} · Rückenwind ×${TAILWIND_MAX} bis ${tailwindDepth(s)} m${fresh ? ' · neu: ' + fresh.name : ''}`, life: 5, color: '#ff9a5a' };
      window.setTimeout(() => {
        // Runde 8: erst der Rückblick, dann weiter zum Kern-Baum
        const rc = s.kern.hist?.[s.kern.hist.length - 1];
        if (rc) openRecap(game, rc, true, () => openKernMenu(game, 'baum'));
        else openKernMenu(game, 'baum');
      }, (BREAK_END - BREAK_PEAK) * 1000 * 0.75);
    }, BREAK_PEAK * 1000);
  });
  return p;
}
