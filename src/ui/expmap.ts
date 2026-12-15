// Expeditions-Karte (Runde 6): kleine Pixel-Karte der aktuellen Ebene mit Seitenstollen, Brücken,
// Expeditions-Ziel, Wasser-/Gastaschen, Fundstellen und Ultra-Punkten, dazu Bauten und entdeckte Ziele.
// Öffnet sich über den Knopf ⌖ rechts unten (#camctl, ab der Freischaltung „Expedition“).
import { GOALS, GOAL_BY_ID, pocketCost } from '../data/expedition';
import { fmt } from '../format';
import type { Game } from '../world/game';
import { BUILD_COSTS } from '../world/expedition2';
import { ORE_VALUE } from '../world/field';
import { esc, isModalOpen, openModal } from './modal';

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
    else if (w.scanned.includes(i)) col = '#8af0ff';
    else if (f.vein[i]) col = (ORE_VALUE[f.vein[i]] || 1) > 6 ? '#b08ad0' : '#8a6aa0';
    else col = f.side(f.x(i)) ? '#5a4a3a' : '#6a5a48';
    ctx.fillStyle = col;
    ctx.fillRect(x, y, CELL, CELL);
    // Nebel über unerforschten Stollen
    const sd = f.side(f.x(i));
    if ((sd === -1 && !w.open[0]) || (sd === 1 && !w.open[1])) { ctx.fillStyle = 'rgba(18,12,28,0.55)'; ctx.fillRect(x, y, CELL, CELL); }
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
  const p = openModal(`
    <h2>Expeditions-Karte · Ebene ${f.layer + 1} (${f.depth0}–${f.depth0 + f.span} m)</h2>
    <div class="expmap" id="expmap-box"></div>
    <p class="legend"><span style="color:#c08a50">■ Brücke</span> <span style="color:#5aaaff">■ Wasser</span> <span style="color:#96e65a">■ Gas</span>
      <span style="color:#8af0ff">■ Fundstelle</span> <span style="color:#fff">■ Ultra</span> <span style="color:#ffd166">· Krümel</span></p>
    <p><b>Ziel:</b> ${esc(goalTxt)}</p>
    <p><b>Taschen:</b> ${pTxt}</p>
    <p><b>Material:</b> ${fmt(Math.floor(m.holz || 0))} Holz · ${fmt(Math.floor(m.zahnrad || 0))} Zahnräder · ${fmt(Math.floor(m.kristall || 0))} Leuchtkristalle</p>
    <ul class="expbuild">
      ${buildRow('Basislager', ex.camp, s.exp.campBuilt, BUILD_COSTS.camp)}
      ${buildRow('Seilbahn', ex.cable, s.exp.cableBuilt, BUILD_COSTS.cable)}
      ${buildRow('Tiefen-Scanner', ex.deep, s.exp.deepBuilt, BUILD_COSTS.deep, s.exp.deepBuilt ? ` · ${game.expedition.plus.ultraFound.size} Ultra-Punkte geortet` : '')}
    </ul>
    <h3>Entdeckte Ziele</h3>
    <div class="cards">${known}</div>`);
  const box = p.querySelector('#expmap-box')!;
  box.appendChild(drawExpMap(game));
  // Karte lebt: alle 0,5 s neu zeichnen, solange das Fenster offen ist
  const iv = setInterval(() => {
    if (!isModalOpen() || !document.body.contains(box)) { clearInterval(iv); return; }
    box.replaceChildren(drawExpMap(game));
  }, 500);
}
