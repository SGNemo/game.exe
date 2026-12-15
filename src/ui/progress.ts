// Fortschritts-Anzeige: Ziel-Leiste, Phasen-Einführung und Kernbruch mit Kern-Baum.
import { canKernbruch, claimGoals, doKernbruch, goalAt, goalRewardText, kernDepth, KERN_UPS, kernGain, phaseOf, PHASES } from '../data/progress';
import { fmt } from '../format';
import { AUTOMATIONS, automationsOwned, nextAutomation, TAILWIND_MAX, tailwindDepth } from '../data/unlocks';
import { sfx } from '../sfx';
import type { Game } from '../world/game';
import { closeModal, esc, isModalOpen, openModal } from './modal';
import { bindChalSection, chalSectionHtml } from './daily';

const $ = (id: string) => document.getElementById(id)!;

/** Prüft das aktuelle Ziel, gibt die Belohnung und zeigt Fortschritt. Läuft mit dem HUD (10x pro Sekunde). */
export function updateGoals(game: Game) {
  const s = game.s;
  for (const g of claimGoals(s)) {
    game.banner = { text: 'Ziel geschafft!', sub: `${g.text} · ${goalRewardText(g, s.oreRate)}`, life: 2.6, color: '#9fe3a0' };
    sfx('relic', 1.2);
    const el = $('goal');
    el.classList.remove('done'); void el.offsetWidth; el.classList.add('done');
    game.emitPack();
  }
  const g = goalAt(s.goal);
  $('goaltxt').textContent = g.text;
  $('goalrew').textContent = goalRewardText(g, s.oreRate);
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
  $('kerncount').textContent = can ? '+' + fmt(kernGain(s)) : fmt(s.kern.shards);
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

export function openKernMenu(game: Game) {
  const s = game.s;
  const gain = kernGain(s);
  const can = canKernbruch(s);
  const next = nextAutomation(s);
  const owned = automationsOwned(s);
  const autoHtml = owned.length ? `<h3>Automatik <span style="color:var(--dim)">· ${owned.length} von ${AUTOMATIONS.length}</span></h3>
    <div class="autolist">${owned.map(a => `<label class="auto"><input type="checkbox" data-auto="${a.id}" ${s.autoOff[a.id] ? '' : 'checked'}> <b>${esc(a.name)}</b> ${esc(a.text)}</label>`).join('')}</div>` : '';
  const p = openModal(`
    <h2 style="color:#ff9a5a">Kernbruch</h2>
    <p>${can
      ? `Du hast den Kern erreicht (${s.run.maxDepth} m). Ein Kernbruch gibt dir <b style="color:#ff9a5a">${fmt(gain)} Kernsplitter</b>. Je tiefer du vorher gräbst, desto mehr gibt es.`
      : `Erreiche ${kernDepth(s)} m Tiefe, dann kannst du den Kern brechen. Dein tiefster Punkt in diesem Lauf: ${s.run.maxDepth} m.`}</p>
    <p>Beim Kernbruch starten Erz, Erz-Upgrades, Dorf und Feld neu. <b>Karten, Fundstücke, Ultra-Punkte, Splitter, Packs, Level, Krümel-Erfahrung und alles Freigeschaltete bleiben.</b></p>
    <ul class="kernperks">
      <li><b style="color:#9fe3a0">↺ Erinnerung:</b> Upgrade-Stufen, die du schon einmal hattest, kosten nur ein Viertel.</li>
      <li><b style="color:#8fd3ff">Rückenwind:</b> Der neue Lauf startet mit ×${TAILWIND_MAX} Schaden und Erz, bis zur halben Rekordtiefe${s.kern.best || can ? ` (${Math.floor(Math.max(s.kern.best, s.run.maxDepth) * 0.5)} m)` : ''}.</li>
      ${next ? `<li><b style="color:#ffe08a">Neue Automatik:</b> ${esc(next.name)} ${esc(next.text)}.</li>` : ''}
    </ul>
    ${autoHtml}
    <div class="row"><button class="primary" id="kb" ${can ? '' : 'disabled'}>Kern brechen${can ? ` (+${fmt(gain)})` : ''}</button></div>
    ${chalSectionHtml(game)}
    <h3>Kern-Baum <span style="color:#ff9a5a">· ${fmt(s.kern.shards)} Kernsplitter</span></h3>
    <p style="color:var(--dim)">Kern-Upgrades bleiben für immer. Kernbrüche bisher: ${s.kern.count} · tiefster Kern: ${s.kern.best} m</p>
    <div class="cards" id="kernups"></div>`);
  const box = p.querySelector('#kernups')!;
  for (const u of KERN_UPS) {
    const lvl = s.kern.ups[u.id] || 0;
    const max = u.max !== undefined && lvl >= u.max;
    const cost = u.cost(lvl);
    const el = document.createElement('div');
    el.className = 'card r-legendary';
    el.innerHTML = `<span class="cl">${lvl ? 'Lv ' + lvl + (u.max ? '/' + u.max : '') : ''}</span><span class="cn">${esc(u.name)}</span>
      <span class="ce">${esc(lvl ? u.effect(lvl) : u.effect(1))}${max || !lvl ? '' : ` → ${esc(u.effect(lvl + 1))}`}</span>
      <button ${max || s.kern.shards < cost ? 'disabled' : ''}>${max ? 'MAX' : `${fmt(cost)} Kernsplitter`}</button>`;
    el.querySelector('button')!.addEventListener('click', () => {
      if (s.kern.shards < cost || max) return;
      s.kern.shards -= cost;
      s.kern.ups[u.id] = lvl + 1;
      sfx('relic');
      game.refreshStats();
      openKernMenu(game);
    });
    box.appendChild(el);
  }
  bindChalSection(p, game, () => openKernMenu(game));
  for (const el of p.querySelectorAll<HTMLInputElement>('input[data-auto]')) {
    el.addEventListener('change', () => {
      const id = el.dataset.auto!;
      if (el.checked) delete s.autoOff[id]; else s.autoOff[id] = 1;
    });
  }
  p.querySelector('#kb')?.addEventListener('click', () => {
    if (!canKernbruch(s)) return;
    const got = doKernbruch(s);
    game.restartRun();
    sfx('ultra');
    const fresh = AUTOMATIONS[s.kern.count - 1];
    game.banner = { text: 'KERNBRUCH!', sub: `+${fmt(got)} Kernsplitter · Rückenwind ×${TAILWIND_MAX} bis ${tailwindDepth(s)} m${fresh ? ' · neu: ' + fresh.name : ''}`, life: 5, color: '#ff9a5a' };
    openKernMenu(game);
  });
}
