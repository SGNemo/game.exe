// Schlanke Fassung: Fenster „Werkbank“, der Knopf im HUD (nutzt den Bonus-Knopf des großen Spiels) und die Ziel-Leiste.
// Regeln und Zahlen in data/schlank.ts. Karten-Bilder aus ui/boons.ts, damit alles gleich aussieht.
import { ablegen, bankOf, bankOffen, DECKE_NAME, DECKE_TIPP, DECKEN, deckeMult, deckenDurch, einschmelzen, einspannen, HINTER, kannSchmelzen, malText, plaetze, PLAETZE_NACH, SCHLAF, schwaeche, staerke, stufeKaufen, stufenPreis, TAG_COLOR, TAG_NAME, WERKZEUG_BY_ID, werkzeugDa, WERKZEUGE, wirkung, ZIEL_SATZ, type WerkzeugDef } from '../data/schlank';
import type { Game } from '../world/game';
import { boonIcon } from './boons';
import { closeModal, isModalOpen, openModal } from './modal';
import { sfx } from '../sfx';
import { oreTxt } from '../coins';
import { kernDepth } from '../data/progress';
import './boons.css';
import './werkbank.css';

const $ = (id: string) => document.getElementById(id)!;
let raus = ''; // angeklickter Platz: wird beim Einspannen ersetzt

function deckeHtml(game: Game): string {
  const s = game.s, b = bankOf(s), k = deckenDurch(s.run.maxDepth);
  if (k >= DECKEN.length) return `<div class="wbdecke"><b>Alle Steindecken sind durchbrochen.</b><p>Nur noch die Schale trennt euch vom Ur-Krümel.</p></div>`;
  const t = schwaeche(b.seed, k), m = deckeMult(b, k), fehlt = Math.max(0, DECKEN[k] - 1 - s.run.maxDepth);
  return `<div class="wbdecke" style="--tc:${TAG_COLOR[t]}">
    <b>${DECKE_NAME[t]}</b> <span class="dim">Steindecke ${k + 1} von ${DECKEN.length} · ${fehlt > 0 ? `noch ${Math.ceil(fehlt)} m` : 'ihr steht darauf'}</span>
    <p>${DECKE_TIPP[t]} Schwäche: <em class="wbtag">${TAG_NAME[t]}</em></p>
    <p>Dahinter: <strong>${HINTER[k][1]}</strong>. Eure Werkzeuge wirken auf sie <strong class="${m > 1 ? 'gut' : 'matt'}">${m > 1 ? malText(m) : 'normal, nichts passt'}</strong>.</p></div>`;
}

function plaetzeHtml(game: Game): string {
  const s = game.s, b = bankOf(s), d = deckenDurch(s.run.maxDepth), n = plaetze(d);
  let out = '';
  for (let i = 0; i < 1 + PLAETZE_NACH.length; i++) {
    const w = WERKZEUG_BY_ID[b.eq[i]];
    if (i >= n) out += `<div class="wbslot zu">nach Steindecke ${PLAETZE_NACH[i - 1]}</div>`;
    else if (w) out += `<button class="wbslot${raus === w.id ? ' raus' : ''}" data-slot="${w.id}" style="--tc:${TAG_COLOR[w.tag]}" title="Anklicken: dieses Werkzeug wird als Nächstes ersetzt"><span class="bpic" data-ico="${w.icon}"></span><span>${w.name}</span></button>`;
    else out += '<div class="wbslot frei">freier Platz</div>';
  }
  return out;
}

function karteHtml(game: Game, w: WerkzeugDef): string {
  const s = game.s, b = bankOf(s);
  if (!werkzeugDa(s, w)) return `<div class="wbkarte zu"><b>?</b><span>nach Steindecke ${w.ab}</span></div>`;
  const on = b.eq.includes(w.id), e = staerke(b, w.id, on ? b.eq : [w.id]);
  const voll = b.eq.length >= plaetze(deckenDurch(s.run.maxDepth));
  const alt = WERKZEUG_BY_ID[b.eq.includes(raus) ? raus : b.eq[b.eq.length - 1]];
  const jetzt = wirkung(w, e), dann = wirkung(w, e + 1), preis = stufenPreis(b);
  return `<div class="wbkarte${on ? ' an' : ''}" style="--tc:${TAG_COLOR[w.tag]}">
    <div class="wbkopf"><span class="bpic" data-ico="${w.icon}"></span><div><b>${w.name}</b><span><em class="wbtag">${TAG_NAME[w.tag]}</em> ${w.art} · Stufe&nbsp;${(b.lv[w.id] || 0) + 1}</span></div></div>
    <p>${w.text}</p>
    <ul>${jetzt.map(([n, v]) => { const z = dann.find(x => x[0] === n)?.[1]; return `<li>${n} <strong>${v}</strong>${z && z !== v ? ` <i>→ ${z}</i>` : ''}</li>`; }).join('')}</ul>
    <div class="wbbtn"><button data-eq="${w.id}">${on ? 'Ablegen' : voll && alt ? `Gegen ${alt.name} tauschen` : 'Einspannen'}</button>
    <button data-up="${w.id}" class="primary"${b.frei > 0 || s.ore >= preis ? '' : ' disabled'}>${b.frei > 0 ? '+1 Stufe gratis' : `+1 Stufe für ${oreTxt(preis)}`}</button></div></div>`;
}

export function openWerkbank(game: Game, neu = -1) {
  const s = game.s, b = bankOf(s);
  if (!bankOffen(s)) return;
  const p = openModal(`
    <h2>Werkbank</h2>
    ${neu >= 0 ? `<p class="wbneu"><b>Durchbrochen!</b> ${SCHLAF[neu]} Neu: ${HINTER[neu][1]}. Dazu 2 Gratis-Stufen.</p>` : ''}
    ${deckeHtml(game)}
    <div class="wbplaetze">${plaetzeHtml(game)}</div>
    <p class="bsub">${b.frei > 0 ? `<b>${b.frei} Gratis-Stufen frei.</b> ` : ''}Jede gekaufte Stufe macht alle nächsten teurer. Werkzeuge derselben Sorte stärken sich gegenseitig.</p>
    <div class="wbkarten">${WERKZEUGE.map(w => karteHtml(game, w)).join('')}</div>
    <div class="row"><button id="wb-schmelz"${kannSchmelzen(s) ? '' : ' disabled'}>Einschmelzen: alle Stufen neu verteilen</button><span class="dim">${b.schmelz > 0 ? 'einmal möglich' : 'wieder nach der nächsten Steindecke'}</span></div>`);
  p.classList.add('bankpanel');
  p.querySelectorAll<HTMLElement>('[data-ico]').forEach(el => el.appendChild(boonIcon(el.dataset.ico!)));
  const neuZeichnen = (ton: Parameters<typeof sfx>[0]) => { game.refreshStats(); sfx(ton); openWerkbank(game, neu); };
  p.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(el => el.addEventListener('click', () => { raus = raus === el.dataset.slot ? '' : el.dataset.slot!; sfx('click'); openWerkbank(game, neu); }));
  p.querySelectorAll<HTMLButtonElement>('[data-eq]').forEach(el => el.addEventListener('click', () => {
    const id = el.dataset.eq!;
    if (b.eq.includes(id)) ablegen(s, id); else einspannen(s, id, b.eq.includes(raus) ? raus : undefined);
    raus = '';
    neuZeichnen('milestone');
  }));
  p.querySelectorAll<HTMLButtonElement>('[data-up]').forEach(el => el.addEventListener('click', () => { if (stufeKaufen(s, el.dataset.up!)) neuZeichnen('buy'); }));
  p.querySelector('#wb-schmelz')?.addEventListener('click', () => { if (einschmelzen(s)) neuZeichnen('milestone'); });
}

let warte = 0;
/** Knopf im HUD: Zahl = Gratis-Stufen und freie Plätze. Nach einer Steindecke geht das Fenster von selbst auf, wenn jemand da ist. */
export function updateBankHud(game: Game, dt: number) {
  const btn = $('btn-boon'), s = game.s, on = bankOffen(s);
  if (btn.hidden === on) btn.hidden = !on;
  if (!on) return;
  const b = bankOf(s), da = WERKZEUGE.filter(w => werkzeugDa(s, w)).length;
  const n = b.frei + Math.max(0, Math.min(da, plaetze(deckenDurch(s.run.maxDepth))) - b.eq.length);
  const em = $('booncount');
  if (em.textContent !== String(n)) em.textContent = String(n);
  em.hidden = n <= 0;
  btn.classList.toggle('waiting', n > 0 || s.ore >= stufenPreis(b));
  if (game.deckenFest.length) {
    warte += dt;
    if (warte > 5.5) { // erst der Schriftzug, dann das Fenster
      warte = 0;
      const k = game.deckenFest[game.deckenFest.length - 1];
      game.deckenFest = [];
      if (game.afkT < 45 && !isModalOpen() && !game.cinema.active) openWerkbank(game, k);
    }
  }
}
export function initBankHud(game: Game) {
  const btn = $('btn-boon');
  $('ico-boon').appendChild(boonIcon('hacke'));
  for (const c of btn.childNodes) if (c.nodeType === 3 && c.textContent?.includes('Bonus')) c.textContent = 'Werkbank';
  btn.title = 'Werkbank: Werkzeuge einspannen und verbessern';
  btn.addEventListener('click', () => { if (isModalOpen()) closeModal(); openWerkbank(game); });
}

/** Ziel-Leiste: immer die nächste Steindecke, danach der Ur-Krümel. */
export function slimGoal(game: Game) {
  const s = game.s, d = s.run.maxDepth, k = deckenDurch(d), kern = kernDepth(s);
  const el = $('goal');
  if (el.title !== ZIEL_SATZ) el.title = ZIEL_SATZ;
  const von = k ? DECKEN[k - 1] : 0, bis = k < DECKEN.length ? DECKEN[k] : kern;
  $('goaltxt').textContent = k < DECKEN.length ? `Durch Steindecke ${k + 1} von ${DECKEN.length}` : 'Weckt den Ur-Krümel';
  $('goalrew').textContent = `noch ${Math.max(0, Math.ceil(bis - d))} m · ${k < DECKEN.length ? `dahinter: ${HINTER[k][1]}` : 'er schläft im Kern'}`;
  $('goalbar').style.width = Math.round(Math.min(1, Math.max(0, (d - von) / (bis - von))) * 100) + '%';
}
