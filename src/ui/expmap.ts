// Expeditions-Karte (Runde 6): kleine Pixel-Karte der aktuellen Ebene mit Seitenstollen, Brücken,
// Expeditions-Ziel, Wasser-/Gastaschen, Fundstellen und Ultra-Punkten, dazu Bauten und entdeckte Ziele.
// Öffnet sich über den Knopf ⌖ rechts unten (#camctl, ab der Freischaltung „Expedition“).
import { GOALS, GOAL_BY_ID, pocketCost } from '../data/expedition';
import { fmt } from '../format';
import type { Game } from '../world/game';
import { BUILD_COSTS } from '../world/expedition2';
import { ORE_VALUE } from '../world/field';
import { esc, isModalOpen, openModal } from './modal';
import { RANKS, questText, rewardText } from '../data/expquest';

const CELL = 4;

/** Karte des Feldes als Canvas (eine Zelle = 4×4 Pixel). */
export function drawExpMap(game: Game): HTMLCanvasElement {
  const f = game.field, w = f.wing;
  const c = document.createElement('canvas');
  c.width = f.cols * CELL; c.height = (f.rows + 2) * CELL;
  const scale = Math.max(1, Math.min(4, Math.floor(560 / c.width)));
  c.style.width = c.width * scale + 'px'; c.style.height = c.height * scale + 'px';
  c.style.imageRendering = 'pixelated';
  c.className = 'expmap-canvas';
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#120c1c'; ctx.fillRect(0, 0, c.width, c.height);
  // Schacht oben
  const sx = Math.floor(f.cols / 2) - 2;
  ctx.fillStyle = '#2a2036'; ctx.fillRect(sx * CELL, 0, 5 * CELL, 2 * CELL);
  const oy = 2 * CELL;
  const goal = new Set(w.goal && !w.goal.done ? w.goal.cells : []);
  const goalCol = w.goal ? GOAL_BY_ID[w.goal.kind]?.color ?? '#fff' : '#fff';
  const pocket = new Map<number, string>();
  for (const p of w.pockets || []) if (!p.secured) for (const i of p.cells) pocket.set(i, p.kind === 'wasser' ? '#5aaaff' : '#96e65a');
  const found = game.expedition.plus.ultraFound;
  for (let i = 0; i < f.hp.length; i++) {
    const x = f.x(i) * CELL, y = f.y(i) * CELL + oy;
    let col: string;
    if (f.isChasm(i) && f.solid[i]) col = '#05030a';
    else if (f.build[i] === 2) col = '#c08a50';
    else if (f.solid[i]) col = '#4a4256';
    else if (!f.isAlive(i)) col = '#1e1630';
    else if (goal.has(i)) col = goalCol;
    else if (pocket.has(i)) col = pocket.get(i)!;
    else if (found.has(i)) col = '#ffffff';
    else if (w.scanned?.includes(i)) col = '#8af0ff';
    else if (f.vein[i]) col = (ORE_VALUE[f.vein[i]] || 1) > 6 ? '#b08ad0' : '#8a6aa0';
    else col = f.sideOf(i) ? '#5a4a3a' : '#6a5a48';
    ctx.fillStyle = col;
    ctx.fillRect(x, y, CELL, CELL);
    // Nebel über unerforschten Stollen
    const sd = f.sideOf(i);
    if ((sd === -1 && !w.open[0]) || (sd === 1 && !w.open[1])) { ctx.fillStyle = 'rgba(18,12,28,0.55)'; ctx.fillRect(x, y, CELL, CELL); }
  }
  // Ziel klar markieren: pulsierender Rahmen + Fähnchen darüber
  if (w.goal && !w.goal.done && w.goal.cells.length) {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (const i of w.goal.cells) { x0 = Math.min(x0, f.x(i)); x1 = Math.max(x1, f.x(i)); y0 = Math.min(y0, f.y(i)); y1 = Math.max(y1, f.y(i)); }
    const p = 0.5 + 0.5 * Math.sin(performance.now() / 160);
    ctx.strokeStyle = `rgba(255,255,255,${0.45 + 0.5 * p})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 * CELL - 1.5, y0 * CELL + oy - 1.5, (x1 - x0 + 1) * CELL + 3, (y1 - y0 + 1) * CELL + 3);
    const fx = Math.round((x0 + x1 + 1) * CELL / 2), fy = y0 * CELL + oy - 3;
    ctx.fillStyle = '#e8e0f0'; ctx.fillRect(fx, fy - 7, 1, 7);
    ctx.fillStyle = game.expedition.plus.perks().flag ? '#ffd166' : goalCol; ctx.fillRect(fx + 1, fy - 7, 4, 3);
  }
  // Krümel als Punkte
  ctx.fillStyle = '#ffd166';
  for (const k of game.krumel) {
    if (k.mode === 'sleep' || k.y < -2 * 16) continue;
    const kx = Math.floor((k.x - f.left) / 16 * CELL), ky = Math.floor(k.y / 16 * CELL) + oy;
    ctx.fillRect(kx, ky, 1, 1);
  }
  return c;
}

/**
 * Runde 31 (Bewertung: Karte zeigte nur Text): Fehler beim Zeichnen dürfen die Karte nicht leer lassen.
 * Dann bleibt die zuletzt gute Karte stehen bzw. es kommt ein leerer Rahmen mit Hinweis.
 */
let lastGood: HTMLCanvasElement | null = null;
function safeMap(game: Game): HTMLElement {
  try { lastGood = drawExpMap(game); return lastGood; } catch (e) {
    console.warn('Expeditions-Karte:', e);
    if (lastGood) return lastGood;
    const d = document.createElement('div');
    d.className = 'expmap-empty';
    d.textContent = 'Die Karte wird gleich gezeichnet …';
    return d;
  }
}

function buildRow(name: string, lvl: number, built: boolean, cost: { holz: number; zahnrad: number; kristall: number }, extra = ''): string {
  if (!lvl) return `<li class="off">${esc(name)}: noch nicht gekauft</li>`;
  const parts = [cost.holz ? `${cost.holz} Holz` : '', cost.zahnrad ? `${cost.zahnrad} Zahnräder` : '', cost.kristall ? `${cost.kristall} Leuchtkristalle` : ''].filter(Boolean).join(' + ');
  return `<li>${esc(name)}: ${built ? '<b class="ok">steht</b>' : `wird gebaut, sobald da: ${parts}`}${extra}</li>`;
}

export function openExpMap(game: Game) {
  const s = game.s, f = game.field, ex = game.st.expedition, m = s.mats;
  const gl = f.wing.goal;
  const goalTxt = gl
    ? gl.done ? `${GOAL_BY_ID[gl.kind].name}: schon geplündert` : `${GOAL_BY_ID[gl.kind].name} im ${gl.side < 0 ? 'linken' : 'rechten'} Seitenstollen (${gl.total - gl.cells.length}/${gl.total} abgebaut)${f.wing.open[gl.side < 0 ? 0 : 1] ? '' : ' · erst die Brücke bauen'}`
    : ex.goal ? 'Auf dieser Ebene liegt kein Ziel.' : 'Mit dem Upgrade „Expeditions-Karte“ verstecken Seitenstollen besondere Ziele.';
  const pockets = (f.wing.pockets || []).filter(p => !p.secured);
  const pTxt = pockets.length
    ? pockets.map(p => { const c = pocketCost(p.kind, f.layer, ex.secure); return `${p.kind === 'wasser' ? 'Wassertasche (Pumpe' : 'Gastasche (Lüfter'}: ${c.holz} Holz${c.zahnrad ? ` + ${c.zahnrad} Zahnräder` : ''})${p.prog >= 0 ? ' · wird gesichert' : ''}`; }).join('<br>')
    : 'Keine ungesicherten Taschen.';
  const known = GOALS.map(g => {
    const n = s.expLog[g.id] || 0;
    return `<div class="card relic${n ? '' : ' unknown'}"><span class="cl">${n ? '×' + n : ''}</span>
      <span class="cn" style="color:${n ? g.color : 'inherit'}">${esc(n ? g.name : '???')}</span>
      <span class="ce">${esc(n || g.minDepth === 0 ? g.text : `ab ${g.minDepth} m`)}</span></div>`;
  }).join('');
  const plus = game.expedition.plus;
  plus.fillQuests();
  const ri = plus.rankInfo();
  const rankHtml = `<div class="exprank">
      <div class="exprank-top"><b>Forscher-Rang ${ri.rank}: ${esc(ri.name)}</b><span>${fmt(Math.floor(ri.ruf))} Ruf${ri.next ? ` / ${fmt(ri.next.ruf)}` : ''}</span></div>
      <div class="expbar"><i style="width:${Math.round(ri.prog * 100)}%"></i></div>
      <div class="exprank-next">${ri.next ? `Nächster Rang „${esc(ri.next.name)}“: ${esc(ri.next.perk)}` : 'Höchster Rang erreicht!'}</div>
    </div>`;
  const quests = s.expRank.quests;
  const questHtml = quests.length
    ? quests.map(q => `<li><div class="expq-top"><span>${esc(questText(q))}</span><span>${q.have}/${q.need}</span></div>
        <div class="expbar small"><i style="width:${Math.round(q.have / q.need * 100)}%"></i></div>
        <div class="expq-rew">+${q.ruf} Ruf · ${esc(rewardText(q.reward))}</div></li>`).join('')
    : '<li class="off">Aufträge gibt es, sobald Seitenstollen gekauft sind.</li>';
  const perkHtml = RANKS.slice(1).map((r, n) => `<li class="${ri.rank > n ? 'got' : 'off'}">${ri.rank > n ? '✔' : '·'} <b>${esc(r.name)}</b> (${fmt(r.ruf)} Ruf): ${esc(r.perk)}</li>`).join('');
  const p = openModal(`
    <h2>Expeditions-Karte · Ebene ${f.layer + 1} (${f.depth0}–${f.depth0 + f.span} m)</h2>
    ${rankHtml}
    <div class="expmap" id="expmap-box"></div>
    <p class="legend"><span style="color:#c08a50">■ Brücke</span> <span style="color:#5aaaff">■ Wasser</span> <span style="color:#96e65a">■ Gas</span>
      <span style="color:#8af0ff">■ Fundstelle</span> <span style="color:#fff">■ Ultra</span> <span style="color:#ffd166">· Krümel</span> <span style="color:#f0c8ff">⚑ Ziel</span></p>
    <p><b>Ziel:</b> ${esc(goalTxt)}</p>
    <h3>Aufträge <small>(${s.expRank.done} erledigt)</small></h3>
    <ul class="expquests">${questHtml}</ul>
    <p><b>Taschen:</b> ${pTxt}</p>
    <p><b>Material:</b> ${fmt(Math.floor(m.holz || 0))} Holz · ${fmt(Math.floor(m.zahnrad || 0))} Zahnräder · ${fmt(Math.floor(m.kristall || 0))} Leuchtkristalle</p>
    <ul class="expbuild">
      ${buildRow('Basislager', ex.camp, s.exp.campBuilt, BUILD_COSTS.camp)}
      ${buildRow('Seilbahn', ex.cable, s.exp.cableBuilt, BUILD_COSTS.cable)}
      ${buildRow('Tiefen-Scanner', ex.deep, s.exp.deepBuilt, BUILD_COSTS.deep, s.exp.deepBuilt ? ` · ${game.expedition.plus.ultraFound.size} Ultra-Punkte geortet` : '')}
    </ul>
    <h3>Entdeckte Ziele</h3>
    <div class="cards">${known}</div>
    <h3>Rang-Vorteile</h3>
    <ul class="expperks">${perkHtml}</ul>`);
  const box = p.querySelector('#expmap-box')!;
  box.appendChild(safeMap(game));
  // Karte lebt: alle 0,5 s neu zeichnen, solange das Fenster offen ist
  const iv = setInterval(() => {
    if (!isModalOpen() || !document.body.contains(box)) { clearInterval(iv); return; }
    box.replaceChildren(safeMap(game));
  }, 500);
}
