// Schlanke Fassung: Fenster „Werkbank“, der Knopf im HUD (nutzt den Bonus-Knopf des großen Spiels) und die Ziel-Leiste.
// Regeln und Zahlen in data/schlank.ts. Karten-Bilder aus ui/boons.ts, damit alles gleich aussieht.
import { passende, rissMult, rissSatz, deckenLage, urNehmen, urOffen, urPose, urWahl, UR_BY_ID, WECKEN, schwaechen, ablegen, bankOf, bankOffen, DECKE_NAME, DECKE_TIPP, DECKEN, deckeMult, deckenDurch, einschmelzen, einspannen, HINTER, kannSchmelzen, malText, plaetze, PLAETZE_NACH, SCHLAF, staerke, stufeKaufen, stufenPreis, TAG_COLOR, TAG_NAME, WERKZEUG_BY_ID, werkzeugDa, WERKZEUGE, wirkung, ZIEL_SATZ, type WerkzeugDef } from '../data/schlank';
import type { Game } from '../world/game';
import { boonIcon } from './boons';
import { hasAnim, spriteCanvas } from '../assets';
import { zeichen } from './zeichen';
import { loopCanvas } from './packs';
import { closeModal, isModalOpen, openModal } from './modal';
import { sfx } from '../sfx';
import { oreTxt } from '../coins';
import { kernDepth } from '../data/progress';
import './boons.css';
import './werkbank.css';

const $ = (id: string) => document.getElementById(id)!;
/** Großes Werkzeug-Bild (Sheet `werkzeug`, 28×28 in 2×), Rückfall kleines Bonus-Icon. Geschenke heißen dort `ur_<id>`. */
const bilderSetzen = (p: HTMLElement) => p.querySelectorAll<HTMLElement>('[data-ico]').forEach(el => {
  const id = el.dataset.ico!, g = id.startsWith('ur_') ? UR_BY_ID[id.slice(3)] : WERKZEUG_BY_ID[id];
  el.appendChild(hasAnim('werkzeug', id) ? spriteCanvas('werkzeug', id, 2) : boonIcon(g.icon));
});
/** Gemalter Hintergrund (ein Bild je Sheet, einmal als Adresse gemerkt) für [data-bg]. */
const bg = new Map<string, string>();
const hintergrund = (p: HTMLElement) => p.querySelectorAll<HTMLElement>('[data-bg]').forEach(el => {
  const [sheet, anim] = el.dataset.bg!.split('/');
  if (!hasAnim(sheet, anim)) return;
  if (!bg.has(sheet)) bg.set(sheet, `url(${spriteCanvas(sheet, anim, 1).toDataURL()})`);
  el.style.backgroundImage = bg.get(sheet)!;
});
let raus = ''; // angeklickter Platz: wird beim Einspannen ersetzt

function deckeHtml(game: Game): string {
  const s = game.s, b = bankOf(s), k = deckenDurch(s.run.maxDepth);
  const ts = schwaechen(b, k), t = ts[0], m = deckeMult(b, k), fehlt = Math.max(0, deckenLage()[k] - 1 - s.run.maxDepth);
  const pass = passende(b, k), pl = plaetze(b.durch, b), weich = rissMult(b, k);
  const sorten = ts.map(x => `<em class="wbtag" style="--tc:${TAG_COLOR[x]}">${TAG_NAME[x]}</em>`).join(' und ');
  const schw = `${ts.length > 1 ? 'Schwächen' : 'Schwäche'}: ${sorten}`;
  // zwei kurze Zeilen: was passt (= wie schnell es weich wird) und was dahinter wartet
  const vorarbeit = `<p><strong class="${pass ? 'gut' : 'matt'}">${pass} von ${pl} ${pl === 1 ? 'Platz passt' : 'Plätzen passen'}.</strong> ${rissSatz(b, k)}${weich >= 1.1 || m > 1 ? ` <span class="dim">Jetzt: Gestein ${malText(weich)} weicher${m > 1 ? `, Decke noch ${malText(m)}` : ''}</span>` : ''}</p>`;
  if (k >= DECKEN.length) return `<div class="wbdecke" style="--tc:${TAG_COLOR[t]}"><i data-ur></i><b>Die Schale</b> <span class="dim">Nur sie trennt euch noch vom Ur-Krümel</span><p>${schw}</p>${vorarbeit}</div>`;
  return `<div class="wbdecke" style="--tc:${TAG_COLOR[t]}">
    <i data-ur></i><b>${DECKE_NAME[t]}</b> <span class="dim">Steindecke ${k + 1} von ${DECKEN.length} · ${fehlt > 0 ? `noch ${Math.ceil(fehlt)} m` : 'ihr steht darauf'}</span>
    <p>${DECKE_TIPP[t]} ${schw}</p>
    ${vorarbeit}
    <p>Dahinter: <strong>${s.kern.count ? 'weiches Gestein und 2 Gratis-Stufen' : HINTER[k][1]}</strong></p></div>`;
}

function plaetzeHtml(game: Game): string {
  const s = game.s, b = bankOf(s), d = deckenDurch(s.run.maxDepth), n = plaetze(d, b), mehr = plaetze(0, b);
  let out = '';
  for (let i = 0; i < mehr + PLAETZE_NACH.length; i++) {
    const w = WERKZEUG_BY_ID[b.eq[i]];
    if (i >= n) out += `<div class="wbslot zu"><span class="wbleer">${zeichen('schloss', 1, 2)}</span><span>nach Steindecke ${PLAETZE_NACH[i - mehr]}</span></div>`;
    else if (w) out += `<button class="wbslot${raus === w.id ? ' raus' : ''}" data-slot="${w.id}" style="--tc:${TAG_COLOR[w.tag]}" title="Anklicken: dieses Werkzeug wird als Nächstes ersetzt"><span class="bpic" data-ico="${w.id}"></span><span>${w.name}</span></button>`;
    else out += '<div class="wbslot frei"><span class="wbleer">+</span><span>freier Platz</span></div>';
  }
  return out;
}

function karteHtml(game: Game, w: WerkzeugDef): string {
  const s = game.s, b = bankOf(s);
  if (!werkzeugDa(s, w)) return `<div class="wbkarte zu">${zeichen('schloss', 1, 2)}<span>nach Steindecke ${w.ab}</span></div>`;
  const on = b.eq.includes(w.id), e = staerke(b, w.id, on ? b.eq : [w.id]);
  const voll = b.eq.length >= plaetze(deckenDurch(s.run.maxDepth), b);
  const alt = WERKZEUG_BY_ID[b.eq.includes(raus) ? raus : b.eq[b.eq.length - 1]];
  const jetzt = wirkung(w, e), dann = wirkung(w, e + 1), preis = stufenPreis(b);
  return `<div class="wbkarte${on ? ' an' : ''}" style="--tc:${TAG_COLOR[w.tag]}">
    <div class="wbkopf"><span class="bpic" data-ico="${w.id}"></span><div><b>${w.name}</b><span><em class="wbtag">${TAG_NAME[w.tag]}</em> ${w.art} · Stufe&nbsp;${(b.lv[w.id] || 0) + 1}</span></div></div>
    <p>${w.text}${schwaechen(b, deckenDurch(s.run.maxDepth)).includes(w.tag) ? ' <strong class="wbpasst">Passt!</strong>' : ''}</p>
    <ul>${jetzt.map(([n, v]) => { const z = dann.find(x => x[0] === n)?.[1]; return `<li>${n} <strong>${v}</strong>${z && z !== v ? ` <i>→ ${z}</i>` : ''}</li>`; }).join('')}</ul>
    <div class="wbbtn"><button data-eq="${w.id}">${on ? 'Ablegen' : voll && alt ? `Gegen ${alt.name} tauschen` : 'Einspannen'}</button>
    <button data-up="${w.id}"${on ? ' class="primary"' : ' title="Wirkt erst, wenn das Werkzeug eingespannt ist"'}${b.frei > 0 || s.ore >= preis ? '' : ' disabled'}>${b.frei > 0 ? '+1 Stufe gratis' : `+1 Stufe für ${oreTxt(preis)}`}</button></div></div>`;
}

export function openWerkbank(game: Game, neu = -1) {
  const s = game.s, b = bankOf(s);
  if (urOffen(s)) { openUr(game, () => openWerkbank(game)); return; }
  if (!bankOffen(s)) return;
  const p = openModal(`
    <h2>Werkbank</h2>
    ${neu >= 0 ? `<p class="wbneu"><b>Durchbrochen!</b> ${SCHLAF[neu]} ${s.kern.count ? '' : `Neu: ${HINTER[neu][1]}. `}Dazu 2 Gratis-Stufen.</p>` : ''}
    ${deckeHtml(game)}
    <div class="wbplaetze" data-bg="werkholz/wand" style="--n:${plaetze(9, b)}">${plaetzeHtml(game)}</div>
    <p class="bsub">${b.frei > 0 ? `<b>${b.frei} Gratis-Stufen frei.</b> ` : ''}Jede gekaufte Stufe macht alle nächsten teurer. Werkzeuge derselben Sorte stärken sich gegenseitig.</p>
    <div class="wbkarten">${WERKZEUGE.map(w => karteHtml(game, w)).join('')}</div>
    <div class="row"><button id="wb-schmelz"${kannSchmelzen(s) ? '' : ' disabled'}>Einschmelzen: alle Stufen neu verteilen</button><span class="dim">${b.schmelz > 0 ? (b.schmelz > 1 ? `noch ${b.schmelz}-mal möglich` : 'einmal möglich') : 'wieder nach der nächsten Steindecke'}</span></div>
    ${b.ur?.length ? `<p class="bsub">Geschenke des Ur-Krümels: ${b.ur.map(id => `<b title="${UR_BY_ID[id].text}">${UR_BY_ID[id].name}</b>`).join(', ')}</p>` : ''}`);
  urBild(p, urPose(s, kernDepth(s)), 2);
  p.classList.add('bankpanel');
  bilderSetzen(p); hintergrund(p);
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

/** Das Bild des Ur-Krümels in alle Plätze [data-ur] setzen. */
function urBild(p: HTMLElement, pose: string, gross: number) {
  if (hasAnim('urkruemel', pose)) for (const el of p.querySelectorAll<HTMLElement>('[data-ur]')) el.replaceChildren(loopCanvas('urkruemel', pose, gross));
}
/** Nach dem Kernbruch: er ist kurz wach und verschenkt etwas (eins aus drei), beim letzten Mal bleibt er wach. */
export function openUr(game: Game, danach: () => void) {
  const s = game.s, n = s.kern.count;
  if (!urOffen(s)) {
    if (n !== WECKEN) { danach(); return; }
    const p = openModal(`
      <h2>Er bleibt wach!</h2>
      <div class="urszene" data-bg="urstube/stube"><i data-ur></i></div>
      <p class="urtext" data-keep>Diesmal schläft er nicht wieder ein. Im ganzen Dorf riecht es nach frischen Keksen.</p>
      <p class="urtext"><b>Damit habt ihr die schlanke Fassung geschafft.</b> Weiterspielen könnt ihr, so lange ihr wollt.</p>
      <div class="row"><button class="primary" id="ur-ok">Weiter</button></div>`);
    p.classList.add('bankpanel');
    urBild(p, 'wach', 3); hintergrund(p);
    sfx('relic', 0.8);
    p.querySelector('#ur-ok')!.addEventListener('click', () => danach());
    return;
  }
  const p = openModal(`
    <h2>Der Ur-Krümel ist wach</h2>
    <div class="urszene" data-bg="urstube/stube"><i data-ur></i></div>
    <div class="urtext" data-keep><p><b>„Schon Zeit für Kuchen?“</b></p><p>Er gähnt, kramt unter der Decke und schenkt euch etwas. Dann rollt er sich tiefer im Berg wieder ein.</p>
      <p>${n} von ${WECKEN} Mal geweckt. ${WECKEN - n === 1 ? 'Beim nächsten Mal' : `Nach ${WECKEN - n} weiteren Malen`} bleibt er wach.</p></div>
    <h3>Sucht euch eins aus, es gilt für immer</h3>
    <div class="wbkarten">${urWahl(s).map(g => `<div class="wbkarte" style="--tc:var(--ore)"><div class="wbkopf"><span class="bpic" data-ico="ur_${g.id}"></span><div><b>${g.name}</b></div></div><p>${g.text}</p><div class="wbbtn"><button class="primary" data-urg="${g.id}">Nehmen</button></div></div>`).join('')}</div>`);
  p.classList.add('bankpanel');
  urBild(p, 'wach', 3);
  bilderSetzen(p); hintergrund(p);
  p.querySelectorAll<HTMLButtonElement>('[data-urg]').forEach(el => el.addEventListener('click', () => {
    if (!urNehmen(s, el.dataset.urg!)) return;
    game.refreshStats(); sfx('milestone');
    if (urOffen(s)) openUr(game, danach); else danach();
  }));
}

let warte = 0;
/** Knopf im HUD: Zahl = Gratis-Stufen und freie Plätze. Nach einer Steindecke geht das Fenster von selbst auf, wenn jemand da ist. */
export function updateBankHud(game: Game, dt: number) {
  const btn = $('btn-boon'), s = game.s, on = bankOffen(s) || urOffen(s) > 0;
  if (btn.hidden === on) btn.hidden = !on;
  if (!on) return;
  if (urOffen(s)) { btn.classList.add('waiting'); return; }
  const b = bankOf(s), da = WERKZEUGE.filter(w => werkzeugDa(s, w)).length;
  const n = b.frei + Math.max(0, Math.min(da, plaetze(deckenDurch(s.run.maxDepth), b)) - b.eq.length);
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
  const von = k ? deckenLage()[k - 1] : 0, bis = k < DECKEN.length ? deckenLage()[k] : kern;
  $('goaltxt').textContent = k < DECKEN.length ? `Durch Steindecke ${k + 1} von ${DECKEN.length}` : s.kern.count >= WECKEN ? 'Besucht den Ur-Krümel' : `Weckt den Ur-Krümel${s.kern.count ? ` (${s.kern.count + 1}. Mal)` : ''}`;
  $('goalrew').textContent = `noch ${Math.max(0, Math.ceil(bis - d))} m · ${k < DECKEN.length ? `dahinter: ${s.kern.count ? 'weiches Gestein' : HINTER[k][1]}` : s.kern.count >= WECKEN ? 'er wartet mit Kuchen' : 'er schläft im Kern'}`;
  // sein Bild steht immer in der Ziel-Leiste: er schläft, blinzelt, ist wach
  const pose = urPose(s, kern);
  if (el.dataset.ur !== pose && hasAnim('urkruemel', pose)) {
    el.dataset.ur = pose;
    let bild = el.querySelector<HTMLElement>('.gur');
    if (!bild) { bild = document.createElement('i'); bild.className = 'gur'; el.appendChild(bild); }
    bild.replaceChildren(loopCanvas('urkruemel', pose, 1));
  }
  $('goalbar').style.width = Math.round(Math.min(1, Math.max(0, (d - von) / (bis - von))) * 100) + '%';
}
