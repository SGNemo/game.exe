// Schlanke Fassung: Fenster „Werkbank“, der Knopf im HUD (nutzt den Bonus-Knopf des großen Spiels) und die Ziel-Leiste.
// Regeln und Zahlen in data/schlank.ts. Karten-Bilder aus ui/boons.ts, damit alles gleich aussieht.
import { neuInLauf, gratisDarf, gratisFrei, TRAUM_BY_ID, UR_GESCHENKE, urGeschenke, fixTraeume, geschenkVon, plaetzeNach, TRAEUME, fixMischungen, MISCH_JE, MISCHUNGEN, traeumeVon, traeumt, traumName, traumNehmen, traumOffen, traumWahl, type Traum, type BankState, passende, rissMult, rissSatz, deckenLage, urNehmen, urOffen, urPose, urWahl, UR_BY_ID, WECKEN, schwaechen, ablegen, bankOf, bankOffen, DECKE_NAME, DECKE_TIPP, DECKEN, deckeMult, deckenDurch, einschmelzen, einspannen, HINTER, kannSchmelzen, malText, plaetze, SCHLAF, staerke, stufeKaufen, stufenPreis, TAG_COLOR, TAG_NAME, WERKZEUG_BY_ID, werkzeugDa, WERKZEUGE, wirkung, ZIEL_SATZ, type WerkzeugDef } from '../data/schlank';
import type { Game } from '../world/game';
import type { GameState } from '../state';
import { boonIcon } from './boons';
import { openEnde } from './urende';
import { hasAnim, spriteCanvas } from '../assets';
import { zeichen } from './zeichen';
import { traumBild } from './bergschnitt';
import { loopCanvas } from './packs';
import { closeModal, isModalOpen, openModal } from './modal';
import { sfx } from '../sfx';
import { oreTxt } from '../coins';
import { kernDepth } from '../data/progress';
import './boons.css';
import './werkbank.css';

const $ = (id: string) => document.getElementById(id)!;
/** Großes Werkzeug-Bild (Sheet `werkzeug`, 28×28 in 2×), Rückfall kleines Bonus-Icon. Geschenke heißen dort `ur_<id>`, Träume `traum_<id>`. */
export const bilderSetzen = (p: HTMLElement) => p.querySelectorAll<HTMLElement>('[data-ico]').forEach(el => {
  const id = el.dataset.ico!, g = id.startsWith('ur_') ? UR_BY_ID[id.slice(3)] : id.startsWith('traum_') ? TRAUM_BY_ID[id.slice(6)] : WERKZEUG_BY_ID[id];
  el.appendChild(hasAnim('werkzeug', id) ? spriteCanvas('werkzeug', id, 2) : boonIcon(g.icon));
});
/** Gemalter Hintergrund (ein Bild je Sheet, einmal als Adresse gemerkt) für [data-bg]. */
const bg = new Map<string, string>();
export const hintergrund = (p: HTMLElement) => p.querySelectorAll<HTMLElement>('[data-bg]').forEach(el => {
  const [sheet, anim] = el.dataset.bg!.split('/');
  if (!hasAnim(sheet, anim)) return;
  if (!bg.has(sheet)) bg.set(sheet, `url(${spriteCanvas(sheet, anim, 1).toDataURL()})`);
  el.style.backgroundImage = bg.get(sheet)!;
});
let raus = ''; // angeklickter Platz: wird beim Einspannen ersetzt
/** Stand, den das offene Fenster zeigt: ändert er sich (neue Decke, Stufe jetzt bezahlbar, neues Werkzeug), zeichnet es sich neu. */
let gezeigt = '', gezeigtNeu = -1;
function bankStand(game: Game): string {
  const s = game.s, b = bankOf(s);
  return `${deckenDurch(s.run.maxDepth)}|${gratisFrei(s)}|${s.ore >= stufenPreis(b)}|${WERKZEUGE.filter(w => werkzeugDa(s, w)).length}|${s.run.maxDepth >= kernDepth(s)}`;
}

function deckeHtml(game: Game): string {
  const s = game.s, b = bankOf(s), k = deckenDurch(s.run.maxDepth);
  const ts = schwaechen(b, k), t = ts[0], m = deckeMult(b, k), fehlt = Math.max(0, deckenLage()[k] - 1 - s.run.maxDepth);
  const pass = passende(b, k), pl = plaetze(b.durch, b), weich = rissMult(b, k);
  const sorten = ts.map(x => `<em class="wbtag" style="--tc:${TAG_COLOR[x]}">${TAG_NAME[x]}</em>`).join(' und ');
  const schw = `${ts.length > 1 ? 'Schwächen' : 'Schwäche'}: ${sorten}`;
  // zwei kurze Zeilen: was passt (= wie schnell es weich wird) und was dahinter wartet
  const vorarbeit = `<p><strong class="${pass ? 'gut' : 'matt'}">${pass} von ${pl} ${pl === 1 ? 'Platz passt' : 'Plätzen passen'}.</strong> ${rissSatz(b, k)}${weich >= 1.1 || m > 1 ? ` <span class="dim">Jetzt: Gestein ${malText(weich)} weicher${m > 1 ? `, Decke noch ${malText(m)}` : ''}</span>` : ''}</p>`;
  if (s.run.maxDepth >= kernDepth(s)) return `<div class="wbdecke"><i data-ur></i><b>Ihr seid beim Ur-Krümel</b> <span class="dim">Alle Decken sind durch</span><p>Brecht jetzt den Kern.${s.kern.count ? ' Darunter liegt Urgestein, dort geht es kaum weiter.' : ''}</p></div>`;
  if (k >= DECKEN.length) return `<div class="wbdecke" style="--tc:${TAG_COLOR[t]}"><i data-ur></i><b>Die Schale</b> <span class="dim">Nur sie trennt euch noch vom Ur-Krümel</span><p>${schw}</p>${vorarbeit}</div>`;
  return `<div class="wbdecke" style="--tc:${TAG_COLOR[t]}">
    <i data-ur></i><b>${DECKE_NAME[t]}</b> <span class="dim">Steindecke ${k + 1} von ${DECKEN.length} · ${fehlt > 0 ? `noch ${Math.ceil(fehlt)} m bis dorthin` : 'ihr steht darauf'}</span>
    <p>${DECKE_TIPP[t]} ${schw}</p>
    ${vorarbeit}
    <p>Dahinter: <strong>${s.kern.count ? `weiches Gestein und ${geschenkVon(b)} Gratis-Stufen` : HINTER[k][1]}</strong></p></div>`;
}

/** Ab dem 2. Lauf: alle sieben Decken mit ihrer Schwäche auf einen Blick, damit man vorausplanen kann, dazu der Traum dieses Laufs. */
function laufHtml(game: Game): string {
  const s = game.s, b = bankOf(s), d = deckenDurch(s.run.maxDepth), tr = traeumeVon(s);
  if (!s.kern.count) return '';
  const reihe = DECKEN.map((_, k) => {
    const ts = schwaechen(b, k);
    return `<li class="${k < d ? 'durch' : k === d ? 'dran' : ''}" style="--tc:${TAG_COLOR[ts[0]]}"><b>${k + 1}</b>${ts.map(t => `<span style="color:${TAG_COLOR[t]}">${TAG_NAME[t]}</span>`).join('')}</li>`;
  }).join('');
  return `${tr.length > 1 ? '<div class="wbzwei">' : ''}${tr.map(tr => `<div class="wbtraum"><span class="bpic" data-ico="traum_${tr.id}"></span><div><b>${tr.name}</b><p>${tr.plus} <span class="dim">${tr.haken}</span></p></div></div>`).join('')}${tr.length > 1 ? '</div>' : ''}<ol class="wbreihe">${reihe}</ol>`;
}

function plaetzeHtml(game: Game): string {
  const s = game.s, b = bankOf(s), d = deckenDurch(s.run.maxDepth), n = plaetze(d, b), mehr = plaetze(0, b), nach = plaetzeNach(b);
  let out = '';
  for (let i = 0; i < mehr + nach.length; i++) {
    const w = WERKZEUG_BY_ID[b.eq[i]];
    if (i >= n) out += `<div class="wbslot zu"><span class="wbleer">${zeichen('schloss', 1, 2)}</span><span>nach Decke ${nach[i - mehr]}</span></div>`;
    else if (w) out += `<button class="wbslot${raus === w.id ? ' raus' : ''}" data-slot="${w.id}" style="--tc:${TAG_COLOR[w.tag]}" title="Anklicken: dieses Werkzeug wird als Nächstes ersetzt"><span class="bpic" data-ico="${w.id}"></span><span>${mehr + nach.length > 5 && w.id === 'hammer' ? 'Hammer' : w.name}</span></button>`;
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
    <button data-up="${w.id}"${on ? ' class="primary"' : ' title="Wirkt erst, wenn das Werkzeug eingespannt ist"'}${gratisDarf(b, w.id) || s.ore >= preis ? '' : ' disabled'}>${gratisDarf(b, w.id) ? '+1 Stufe gratis' : isFinite(preis) ? `+1 Stufe für ${oreTxt(preis)}` : 'Nur geschenkt'}</button></div></div>`;
}

let gesetzt = ''; // gerade eingespannt, bekommt beim Neuzeichnen seine Bewegung
const TON_JE_SORTE = { wucht: 0.75, knall: 1, klang: 1.5 };
const passt = (b: BankState, id: string, tiefe: number) => schwaechen(b, deckenDurch(tiefe)).includes(WERKZEUG_BY_ID[id].tag);
export function openWerkbank(game: Game, neu = -1) {
  const s = game.s, b = bankOf(s);
  if (urOffen(s)) { openUr(game, () => openWerkbank(game)); return; }
  if (traumOffen(s)) { openTraum(game, () => openWerkbank(game)); return; }
  if (!bankOffen(s)) { closeModal(); return; }
  const p = openModal(`
    <h2>Werkbank</h2>
    ${neu >= 0 ? `<p class="wbneu"><b>Durchbrochen!</b> ${SCHLAF[neu]} ${s.kern.count ? '' : `Neu: ${HINTER[neu][1]}. `}Dazu ${geschenkVon(b)} Gratis-Stufen.</p>` : ''}
    ${deckeHtml(game)}
    ${laufHtml(game)}
    <div class="wbplaetze${plaetze(9, b) > 5 ? ' eng' : ''}" data-bg="werkholz/wand" style="--n:${plaetze(9, b)}">${plaetzeHtml(game)}</div>
    <p class="bsub">${b.frei > 0 ? `<b>${b.frei} ${b.frei === 1 ? 'Gratis-Stufe' : 'Gratis-Stufen'} frei.</b> ${traeumt(b, 'geschenk') ? '' : `Damit holen schwächere Werkzeuge auf, bis Stufe ${(b.hoch || 0) + 1}. Weiter geht es nur mit Erz. `}` : ''}${traeumt(b, 'geschenk') ? 'Stufen gibt es in diesem Traum nur geschenkt.' : 'Jede gekaufte Stufe macht alle nächsten teurer.'}${traeumt(b, 'gewusel') ? '' : ' Werkzeuge derselben Sorte stärken sich gegenseitig.'}</p>
    <div class="wbkarten">${WERKZEUGE.map(w => karteHtml(game, w)).join('')}</div>
    <div class="row"><button id="wb-schmelz"${kannSchmelzen(s) ? '' : ' disabled'}>Einschmelzen: alle Stufen als Gratis-Stufen zurück</button><span class="dim">${b.schmelz > 0 ? (b.schmelz > 1 ? `noch ${b.schmelz}-mal möglich` : 'einmal möglich') : 'wieder nach der nächsten Steindecke'}</span></div>
    ${b.ur?.length ? `<p class="bsub">Geschenke des Ur-Krümels: ${b.ur.map(id => `<b title="${UR_BY_ID[id].text}">${UR_BY_ID[id].name}</b>`).join(', ')}</p>` : ''}`);
  urBild(p, urPose(s, kernDepth(s)), 2);
  p.classList.add('bankpanel', 'wbfenster'); // wbfenster = nur dieses Fenster, bankpanel haben auch Geschenk und Traumwahl
  gezeigt = bankStand(game); gezeigtNeu = neu;
  bilderSetzen(p); hintergrund(p);
  if (gesetzt) { // eben eingespannt: das Werkzeug fällt auf die Bank und sitzt; passt es, springen Funken in seiner Farbe
    const id = gesetzt, pl = p.querySelector<HTMLElement>(`[data-slot="${id}"]`); gesetzt = '';
    if (pl) { pl.classList.add('neu'); if (passt(b, id, s.run.maxDepth)) { pl.classList.add('passt'); for (let i = 0; i < 8; i++) { const f = document.createElement('i'); f.className = 'wbfunke'; f.style.cssText = `--fx:${[-34, -24, -12, -4, 6, 14, 26, 36][i]}px;--fy:${[-14, -34, -46, -26, -52, -30, -40, -16][i]}px`; pl.append(f); } } }
  }
  const neuZeichnen = (ton: Parameters<typeof sfx>[0]) => { game.refreshStats(); sfx(ton); openWerkbank(game, neu); };
  p.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(el => el.addEventListener('click', () => { raus = raus === el.dataset.slot ? '' : el.dataset.slot!; sfx('click'); openWerkbank(game, neu); }));
  p.querySelectorAll<HTMLButtonElement>('[data-eq]').forEach(el => el.addEventListener('click', () => {
    const id = el.dataset.eq!;
    const war = b.eq.includes(id);
    if (war) ablegen(s, id); else einspannen(s, id, b.eq.includes(raus) ? raus : undefined);
    raus = '';
    const sitzt = !war && b.eq.includes(id);
    if (sitzt) { gesetzt = id; if (passt(b, id, s.run.maxDepth)) sfx('passt', TON_JE_SORTE[WERKZEUG_BY_ID[id].tag]); }
    neuZeichnen(sitzt ? 'einspann' : 'ablegen');
  }));
  p.querySelectorAll<HTMLButtonElement>('[data-up]').forEach(el => el.addEventListener('click', () => { if (stufeKaufen(s, el.dataset.up!)) neuZeichnen('buy'); }));
  p.querySelector('#wb-schmelz')?.addEventListener('click', () => { if (einschmelzen(s)) neuZeichnen('milestone'); });
}

/** Das Bild des Ur-Krümels in alle Plätze [data-ur] setzen. */
export function urBild(p: HTMLElement, pose: string, gross: number) {
  if (hasAnim('urkruemel', pose)) for (const el of p.querySelectorAll<HTMLElement>('[data-ur]')) el.replaceChildren(loopCanvas('urkruemel', pose, gross));
}
/** Kernbruch geschafft: man sieht ihn noch schlafen, ein Auge geht auf, dann ist er wach und es wird hell in seiner Höhle. */
let geweckt = -1;
function aufwachen(p: HTMLElement) {
  const sz = p.querySelector<HTMLElement>('.urszene'), tx = p.querySelector<HTMLElement>('.urtext');
  sz?.classList.add('nacht'); tx?.classList.add('stumm');
  urBild(p, 'schlaf', 3);
  const dann = (ms: number, tu: () => void) => setTimeout(() => { if (sz?.isConnected) tu(); }, ms);
  dann(1100, () => { urBild(p, 'blinzel', 3); sz!.classList.replace('nacht', 'daemmer'); });
  dann(2300, () => { urBild(p, 'wach', 3); sz!.classList.remove('daemmer'); tx?.classList.remove('stumm'); sfx('relic', 0.8); });
}
/** Nach dem Kernbruch: er ist kurz wach und verschenkt etwas (eins aus drei), beim letzten Mal bleibt er wach. */
export function openUr(game: Game, danach: () => void, zwischen?: (weiter: () => void) => void) {
  const s = game.s, n = s.kern.count;
  const ende = danach;
  const traum = () => openTraum(game, ende);
  danach = () => (zwischen ? zwischen(traum) : traum()); // zum Schluss: wovon träumt er im nächsten Lauf?
  if (!urOffen(s)) {
    if (n !== WECKEN) { danach(); return; }
    openEnde(game, danach);
    return;
  }
  const p = openModal(`
    <h2>${n < WECKEN ? 'Der Ur-Krümel ist wach' : 'Noch ein Geschenk'}</h2>
    <div class="urszene" data-bg="urstube/stube"><i data-ur></i></div>
    <div class="urtext" data-keep><p><b>„Schon Zeit für Kuchen?“</b></p>${n < WECKEN ? `<p>Er gähnt, kramt unter der Decke und schenkt euch etwas. Dann rollt er sich tiefer im Berg wieder ein.</p>
      <p>${n} von ${WECKEN} Mal geweckt. ${WECKEN - n === 1 ? 'Beim nächsten Mal' : `Nach ${WECKEN - n} weiteren Malen`} bleibt er wach.</p>` : '<p>Er kramt in seinem alten Bett tief im Berg und findet noch etwas für euch.</p>'}</div>
    <h3>Sucht euch eins aus, es gilt für immer</h3>
    <div class="wbkarten">${urWahl(s).map(g => `<div class="wbkarte" style="--tc:var(--ore)"><div class="wbkopf"><span class="bpic" data-ico="ur_${g.id}"></span><div><b>${g.name}</b></div></div><p>${g.text}</p><div class="wbbtn"><button class="primary" data-urg="${g.id}">Nehmen</button></div></div>`).join('')}</div>`, !game.hold);
  p.classList.add('bankpanel');
  if (n < WECKEN && geweckt !== s.kern.total) { geweckt = s.kern.total; aufwachen(p); } else urBild(p, 'wach', 3);
  bilderSetzen(p); hintergrund(p);
  p.querySelectorAll<HTMLButtonElement>('[data-urg]').forEach(el => el.addEventListener('click', () => {
    if (!urNehmen(s, el.dataset.urg!)) return;
    game.refreshStats(); sfx('milestone');
    if (urOffen(s) || n === WECKEN) openUr(game, ende, zwischen); else danach();
  }));
}

const traumKarte = (l: Traum[]) => `<div class="wbkarte traum" style="--tc:#b89aff">${l.map(t => `<div class="traumbild" data-traumbild="${t.id}"><b>${t.name}</b></div><p><strong class="gut">Gut:</strong> ${t.plus}</p><p><strong class="matt">Haken:</strong> ${t.haken}</p>`).join('')}<div class="wbbtn"><button class="primary" data-traum="${l.map(t => t.id).join('+')}">${l.length > 1 ? 'Diese Mischung' : 'Diesen Traum'}</button></div></div>`;
/** Ab dem 2. Lauf: einen von zwei Träumen wählen, er gilt bis zum nächsten Kernbruch. Nach dem Ende träumt er zwei auf einmal; sind alle acht erfüllt, gibt es einmal ein Fest, danach zählen die Mischungen. */
export function openTraum(game: Game, danach: () => void) {
  const s = game.s, da = fixTraeume(s.kern.traum), misch = fixMischungen(s.kern.misch).length, alle = da.length >= TRAEUME.length, wach = s.kern.count >= WECKEN;
  if (!traumOffen(s)) { danach(); return; }
  if (alle && !s.kern.traumFest) {
    s.kern.traumFest = true;
    const p = openModal(`
      <h2>Alle acht Träume!</h2>
      <div class="urszene" data-bg="urstube/stube"><i data-ur></i></div>
    <div class="urtext" data-keep><p><b>„So gut habe ich noch nie geschlafen.“</b></p><p>Ihr habt jeden seiner Träume nachgegraben. Darauf ein großes Stück Kuchen.</p></div>
      <div class="traumreihe">${TRAEUME.map(t => `<span class="bpic" data-ico="traum_${t.id}" title="${t.name}"></span>`).join('')}</div>
      <p class="urtext" data-keep>Einschlafen kann er trotzdem. Ab jetzt mischt er seine Träume immer neu, und ihr habt jedes Mal drei Mischungen zur Wahl.</p>
      <div class="row"><button class="primary" id="ur-ok">Weiter</button></div>`);
    p.classList.add('bankpanel');
    urBild(p, 'wach', 3);
    bilderSetzen(p); hintergrund(p);
    sfx('relic', 0.8);
    p.querySelector('#ur-ok')!.addEventListener('click', () => openTraum(game, danach));
    return;
  }
  const p = openModal(`
    <h2>${wach ? 'Welche Träume grabt ihr nach?' : 'Wovon träumt er?'}</h2>
    ${wach ? '' : '<div class="urszene" data-bg="urstube/stube"><i data-ur></i></div>'}
    <div class="urtext" data-keep><p>${wach ? 'Er sitzt im Dorf und nickt ständig ein. Jetzt träumt er zwei Träume auf einmal.' : 'Er schnarcht schon wieder, und sein Traum verändert die ganze Mine.'}</p>
      ${wach ? `<p>Beides gilt für diesen Lauf. ${alle ? `Je ${MISCH_JE} neue Mischungen bringen` : 'Jeder neue Traum bringt'} <b>eine Gratis-Stufe mehr zu Beginn jedes Laufs.</b></p>` : '<p>Der Traum gilt für diesen Lauf. Kommt ihr bis zu ihm hinunter, ist er erfüllt: <b>eine Gratis-Stufe mehr zu Beginn jedes Laufs.</b></p>'}
      <p class="dim">${da.length} von ${TRAEUME.length} Träumen erfüllt${misch ? ` · ${misch} von ${MISCHUNGEN.length} Mischungen` : ''}</p></div>
    <div class="wbkarten${alle ? '' : ' zwei'}${wach ? ' misch' : ''}">${traumWahl(s).map(traumKarte).join('')}</div>`, !game.hold); // vor dem neuen Lauf ohne X: es führte sonst ungefragt weiter
  p.classList.add('bankpanel');
  urBild(p, wach ? 'wach' : 'schlaf', 3);
  p.querySelectorAll<HTMLElement>('[data-traumbild]').forEach(el => el.prepend(traumBild(el.dataset.traumbild!, wach ? 156 : 236, wach ? 50 : 62)));
  bilderSetzen(p); hintergrund(p);
  p.querySelectorAll<HTMLButtonElement>('[data-traum]').forEach(el => el.addEventListener('click', () => {
    if (!traumNehmen(s, el.dataset.traum!)) return;
    game.refreshStats(); sfx('milestone');
    danach();
  }));
}

/** Fenster vor dem neuen Lauf: was ihr mitnehmt und was jetzt anders ist. */
export function mitnahmeHtml(s: GameState, auto: string | undefined, wind: number): string {
  const ur = s.kern.ur ?? [], n = s.kern.count, offen = urOffen(s) > 0;
  // nur das Geschenk von diesem Kernbruch: beim 4. Mal gibt es keins, und irgendwann hat man alle
  const g = !offen && urGeschenke(n) > urGeschenke(n - 1) ? UR_GESCHENKE.find(x => x.id === ur[ur.length - 1]) : undefined;
  const neu = neuInLauf(s, n + 1);
  const karte = (ico: string, art: string, name: string, text: string) => `<div><span class="bpic" data-ico="${ico}"></span><p><i>${art}</i><b>${name}</b><small>${text}</small></p></div>`;
  return `<div class="mitnahme"><div>
    ${g ? karte('ur_' + g.id, 'Geschenk, für immer', g.name, g.text) : ''}
    ${offen || traumOffen(s) ? `<p>Der Ur-Krümel wartet noch: ${offen ? 'Sein Geschenk' : 'Sein Traum'} ist nicht gewählt. Das geht auch im Lauf über den Knopf „Werkbank“.</p>` : ''}
    ${traeumeVon(s).map(t => karte('traum_' + t.id, 'Nur in diesem Lauf', t.name, t.plus)).join('')}
    </div><p>Neu in Lauf ${s.kern.count + 1}: Bis ${wind} m schiebt euch Rückenwind, und hinter jeder Decke liegen ${geschenkVon(s.run.bank)} Gratis-Stufen.${auto ? ` Neu von selbst: <b>${auto}</b>.` : ''}</p>${neu.length ? `<p>Das erwartet euch: <b>${neu.join(' · ')}</b>.</p>` : ''}</div>`;
}
/** Der neue Lauf geht los: Kamera zum Schacht, dazu ein Schriftzug mit dem Traum. */
export function laufBeginnt(game: Game) {
  const s = game.s, t = traeumeVon(s);
  game.onPlace?.('statue'); // Leiste auf die Krümel, dort gibt es zuerst etwas zu kaufen
  game.focusRect([-170, -70, 170, 80]);
  game.splash = { label: `Lauf ${s.kern.count + 1} beginnt`, text: t.length ? traumName(t) : 'Auf zum Ur-Krümel!', sub: `Diesmal schläft er in ${kernDepth(s)} m Tiefe`, color: '#b89aff', life: 4.2, max: 4.2 };
}

let warte = 0;
/** Knopf im HUD: Zahl = Gratis-Stufen und freie Plätze. Nach einer Steindecke geht das Fenster von selbst auf, wenn jemand da ist. */
export function updateBankHud(game: Game, dt: number) {
  const btn = $('btn-boon'), s = game.s, on = bankOffen(s) || urOffen(s) > 0 || traumOffen(s);
  if (btn.hidden === on) btn.hidden = !on;
  if (!on) return;
  if (urOffen(s) || traumOffen(s)) { btn.classList.add('waiting'); return; }
  const b = bankOf(s), da = WERKZEUGE.filter(w => werkzeugDa(s, w)).length;
  const n = gratisFrei(s) + Math.max(0, Math.min(da, plaetze(deckenDurch(s.run.maxDepth), b)) - b.eq.length);
  const em = $('booncount');
  if (em.textContent !== String(n)) em.textContent = String(n);
  em.hidden = n <= 0;
  btn.classList.toggle('waiting', n > 0 || s.ore >= stufenPreis(b));
  // offenes Fenster aktuell halten (sonst blieben Knöpfe grau, obwohl das Erz längst reicht, und die Decke veraltet)
  if (document.querySelector('.wbfenster') && isModalOpen() && bankStand(game) !== gezeigt) {
    const neu = game.deckenFest.length ? game.deckenFest[game.deckenFest.length - 1] : gezeigtNeu;
    if (game.deckenFest.length) { game.deckenFest = []; warte = 0; }
    openWerkbank(game, neu);
  }
  if (game.deckenFest.length) {
    warte += dt;
    if (warte > 5.5) { // erst der Schriftzug, dann das Fenster
      warte = 0;
      const k = game.deckenFest[game.deckenFest.length - 1];
      game.deckenFest = [];
      if (game.afkT < 45 && !game.deepVista.breaking && !isModalOpen() && !game.cinema.active) openWerkbank(game, k);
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
  $('goalrew').textContent = d >= kern ? 'ihr seid da: Kern brechen' : `noch ${Math.max(0, Math.ceil(bis - d))} m · ${k < DECKEN.length ? `${s.kern.count ? (traeumeVon(s).length ? traumName(traeumeVon(s)) : null) ?? 'dahinter: weiches Gestein' : `dahinter: ${HINTER[k][1]}`}` : s.kern.count >= WECKEN ? 'er wartet mit Kuchen' : 'er schläft im Kern'}`;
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
