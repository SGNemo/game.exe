import './style.css';
import { loadAssets, spriteCanvas } from './assets';
import { fmt, fmtTime } from './format';
import { computeOffline, exportSave, importSave, loadLocal, newState, saveLocal, SAVE_KEY, type GameState } from './state';
import { computeStats } from './stats';
import { closeModal, initModal, isModalOpen, openModal } from './ui/modal';
import { openOnePack, openPackMenu } from './ui/packs';
import { bulkCost, upgradeCost, UPGRADES } from './data/upgrades';
import { UpgradePanel } from './ui/upgrades';
import { Game } from './world/game';
import { H, W } from './world/layout';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const OFFLINE_MIN_SEC = 60;

let game: Game;
let panel: UpgradePanel;

function applyOffline(s: GameState, now: number) {
  const st = computeStats(s);
  const r = computeOffline(s, now, st.offlineCapH, st.offlineEff);
  if (r.away < OFFLINE_MIN_SEC) return;
  s.ore += r.ore;
  s.totals.ore += r.ore;
  s.shards += r.shards;
  s.packs += r.giftPacks;
  s.lastSave = now;
  const capped = r.away > r.seconds;
  openModal(`
    <h2>Willkommen zurück!</h2>
    <p>Du warst ${fmtTime(r.away)} weg. Deine Krümel haben ${capped ? `${fmtTime(r.seconds)} lang ` : ''}mit ${Math.round(st.offlineEff * 100)} % Tempo weitergearbeitet.</p>
    <div class="packbox" style="margin-top:12px">
      <div style="font-size:20px">+<b style="color:var(--ore)">${fmt(r.ore)}</b> Erz</div>
      <div style="font-size:20px">+<b style="color:var(--shard)">${fmt(r.shards)}</b> Splitter</div>
      ${r.giftPacks ? `<div style="font-size:20px">+<b>${r.giftPacks}</b> Geschenk-${r.giftPacks === 1 ? 'Pack' : 'Packs'}</div>` : ''}
    </div>
    ${capped ? `<p>Offline zählen höchstens ${st.offlineCapH} Stunden. Das Upgrade „Lange Träume“ verlängert das.</p>` : ''}
    <div class="row" style="margin-top:14px"><button class="primary" id="ok">Weiter</button></div>`);
  document.getElementById('ok')!.addEventListener('click', closeModal);
}

function settings() {
  const p = openModal(`
    <h2>Einstellungen</h2>
    <h3>Spielstand</h3>
    <p>Das Spiel speichert alle 10 Sekunden in diesem Browser. Mit dem Code kannst du deinen Spielstand sichern oder auf ein anderes Gerät mitnehmen.</p>
    <div class="row"><button id="exp">Code anzeigen und kopieren</button><span id="expmsg" style="color:var(--ok)"></span></div>
    <textarea id="code" placeholder="Hier einen Spielstand-Code einfügen"></textarea>
    <div class="row" style="margin-top:8px"><button id="imp">Code laden</button><span id="impmsg"></span></div>
    <h3>Statistik</h3>
    <p>Spielzeit ${fmtTime(game.s.totals.playSec)} · ${fmt(game.s.totals.ore)} Erz gesammelt · ${fmt(game.s.totals.blocks)} Blöcke · ${game.s.totals.cubes} Würfel · ${fmt(game.s.totals.clicks)} Klicks · ${game.s.packsOpened} Packs</p>
    <h3>Neu anfangen</h3>
    <div class="row"><button id="reset">Alles löschen</button><span id="resetmsg"></span></div>`);
  const code = p.querySelector<HTMLTextAreaElement>('#code')!;
  p.querySelector('#exp')!.addEventListener('click', async () => {
    game.saveCube();
    code.value = exportSave(game.s);
    code.select();
    try { await navigator.clipboard.writeText(code.value); $('expmsg').textContent = 'Kopiert!'; } catch { $('expmsg').textContent = 'Markiert, bitte selbst kopieren.'; }
  });
  p.querySelector('#imp')!.addEventListener('click', () => {
    const s = importSave(code.value);
    if (!s) { $('impmsg').textContent = 'Der Code ist ungültig.'; return; }
    s.lastSave = Date.now();
    saveLocal(s);
    location.reload();
  });
  let armed = false;
  p.querySelector('#reset')!.addEventListener('click', () => {
    if (!armed) { armed = true; $('resetmsg').textContent = 'Sicher? Nochmal tippen zum Löschen.'; $('reset').textContent = 'Ja, wirklich löschen'; return; }
    try { localStorage.removeItem(SAVE_KEY); } catch { /* egal */ }
    resetting = true;
    location.reload();
  });
}

let resetting = false;
function save() {
  if (resetting) return;
  game.saveCube();
  saveLocal(game.s);
}

function fitCanvas(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
  const stage = $('stage');
  const dpr = window.devicePixelRatio || 1;
  let scale = Math.min(stage.clientWidth / W, (stage.clientHeight - 8) / H);
  if (scale >= 2) scale = Math.floor(scale * dpr) / dpr; // möglichst ganzzahlige Pixel
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
  canvas.width = Math.floor(W * scale * dpr);
  canvas.height = Math.floor(H * scale * dpr);
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  return scale;
}

async function start() {
  initModal();
  await loadAssets();
  const now = Date.now();
  const loaded = loadLocal();
  const s = loaded ?? newState();
  game = new Game(s);
  panel = new UpgradePanel(game);
  if (loaded) applyOffline(s, now);
  else s.lastSave = now;

  $('ico-ore').appendChild(spriteCanvas('ore', 'stone', 3));
  $('ico-shard').appendChild(spriteCanvas('ore', 'shard', 2));
  const pk = spriteCanvas('pack', 'closed', 1);
  $('ico-pack').appendChild(pk);

  const canvas = $<HTMLCanvasElement>('game');
  const ctx = canvas.getContext('2d')!;
  let scale = fitCanvas(canvas, ctx);
  new ResizeObserver(() => { scale = fitCanvas(canvas, ctx); }).observe($('stage'));

  let clicks = 0;
  canvas.addEventListener('pointerdown', e => {
    const r = canvas.getBoundingClientRect();
    game.click((e.clientX - r.left) / scale, (e.clientY - r.top) / scale);
    if (++clicks === 5) $('hint').style.opacity = '0';
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); game.zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
  $('zin').addEventListener('click', () => game.zoomBy(1.25));
  $('zout').addEventListener('click', () => game.zoomBy(0.8));
  $('btn-packs').addEventListener('click', () => openPackMenu(game));
  $('btn-settings').addEventListener('click', settings);

  // Speichern
  setInterval(save, 10000);
  window.addEventListener('beforeunload', save);
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { save(); hiddenAt = Date.now(); }
    else if (hiddenAt) {
      // Tab war im Hintergrund: wie Offline-Zeit werten
      if (!isModalOpen()) applyOffline(game.s, Date.now());
      hiddenAt = 0;
    }
  });

  // HUD
  const oreEl = $('ore'), rateEl = $('rate');
  let lastOre = -1;
  function hud() {
    const s = game.s;
    const o = fmt(s.ore);
    if (o !== oreEl.textContent) oreEl.textContent = o;
    oreEl.classList.toggle('pulse', game.hudPulse.ore > 0.5);
    rateEl.textContent = fmt(s.oreRate) + '/s';
    const { have, cost } = game.packProgress();
    $('shardtxt').textContent = `${fmt(have)} / ${fmt(cost)}`;
    $('shardbar').style.width = Math.min(100, (have / cost) * 100) + '%';
    const pc = $('packcount');
    pc.hidden = s.packs <= 0;
    pc.textContent = String(s.packs);
    const c = game.cube;
    $('cubename').textContent = `Würfel ${c.index + 1}`;
    $('cubeleft').textContent = c.appear < 1 ? 'baut sich auf …' : `${c.alive} Blöcke übrig`;
    if (Math.abs(s.ore - lastOre) > 0 || true) panel.update();
    lastOre = s.ore;
  }

  // Hauptschleife mit festem Zeitschritt
  const STEP = 1 / 60;
  let acc = 0;
  let last = performance.now();
  let hudT = 0;
  function frame(t: number) {
    let dt = (t - last) / 1000;
    last = t;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 8) { game.update(STEP); acc -= STEP; steps++; }
    if (steps === 8) acc = 0;
    game.render(ctx);
    hudT += dt;
    if (hudT > 0.1) { hudT = 0; hud(); }
    requestAnimationFrame(frame);
  }
  hud();
  requestAnimationFrame(frame);
  // zum Testen in der Konsole / für automatische Tests
  Object.assign(window, { game, dev: { UPGRADES, bulkCost, upgradeCost, openOnePack, panel } });
}

start();
