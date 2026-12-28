import { TESTSTAND } from './data/teststand'; // ganz oben lassen: wechselt den Speicherplatz, bevor andere Teile lesen
import { direktRein, teststandZeile } from './ui/teststand';
import './ui/teststand.css';
import { langRow, wireLang } from './ui/langpick';
import { openUpdateWindow } from './ui/updatebox';
import { updateCalmCalls } from './ui/calmcalls';
import { kernDepth } from './data/progress';
import { DEMO } from './data/demo';
import { initDemoEnde } from './ui/demoende';
import './ui/demoende.css';
import { potTime } from './data/jackpot';
import { initHudTips } from './ui/hudtip';
import { initHudMore, updateHudMore } from './ui/hudmore';
import { AMB_DEF, getAmbVolume, setAmbVolume } from './ambsound';
import { installDesktopUpdate, isSteam, onDesktopUpdate, toggleFullscreen } from './desktop';
import { getVolumes, isCrackleOn, isMuted, isMusicOn, setMuted, setCrackle, setMusic, setVolumes, unlockAudio, VOL_DEF } from './sfx';
import { currentTrack, fitsMood, isFollowing, onNewRecord, onNewTrack, setMusicProgress, skipTrack, TRACKS } from './music';
import { jukeboxCount, onWish, openJukebox } from './ui/jukebox';
import { openWheel } from './ui/wheel';
import './fonts.css'; // Runde 37: Schriften im Spiel statt aus dem Netz
if (typeof document !== 'undefined') void Promise.all(['16px Silkscreen', '16px "Pixelify Sans"', '600 16px "Pixelify Sans"', '16px Tiny5'].map(f => document.fonts?.load(f, 'Aä0')));
import './style.css';
import './ui/recap.css'; // Runde 8: Rückblick, Ruhmeshalle, Automatik-Stufen (hier, damit der Bot ohne CSS läuft)
import './ui/endgame.css'; // Runde 9: Meister-Siegel, Tiefer Kern
import './ui/cards.css'; // Runde 13: Pack-Öffnen, Kartenbilder, Album
import './ui/polish.css'; // Runde 12: ruhige UI-Animationen (Hover, Fenster, Kauf, Reiter)
import './ui/milestones.css';
import './ui/intro.css'; // Runde 20: Intro beim ersten Start // Runde 15: Upgrade-Meilensteine, Kauf-Zahl, Freischalt-Leuchten
import './ui/savegoal.css'; // Runde 33: Spar-Ziel, wichtige Upgrades
import './ui/helden.css'; // Runde 38: Helden-Krümel
import './ui/clean.css'; // Runde 25: aufgeräumte Oberfläche (zuletzt laden)
import { hasAnim, loadAssets, spriteCanvas } from './assets';
import { bulkCost, upgradeCost, UPGRADES } from './data/upgrades';
import { fmt, fmtTime } from './format';
import { COIN_TIERS, coinsEnabled, coinSplit, oreTxt, setCoinsEnabled } from './coins';
const COIN_COLOR = COIN_TIERS.map(t => t.color), COIN_NAME = COIN_TIERS.map(t => t.name);
import { installCoinCss, numHtml } from './ui/coinart';
import { isUnlocked } from './data/unlocks';
import { computeOffline, andereFassung, loadLocal, migratedOldBalance, newState, saveLocal, wipeAll, type GameState } from './state';
import { computeStats } from './stats';
import { closeModal, initModal, isModalOpen, openModal, tidySections } from './ui/modal';
import { openOnePack, openPackMenu, unseenCards } from './ui/packs';
import { openTreasureMenu, openUltraMenu } from './ui/treasure';
import { stepReise } from './data/reisen';
import { rankOf } from './data/expquest';
import { ausstellungBonus } from './data/ausstellung';
import { openForscher, updateForscherHud } from './ui/forscher';
import { FX, FX_LEVELS, setFxLevel, type FxLevel } from './world/fx';
import { FpsMeter } from './ui/fpsmeter';
import { AutoRes, CINEMA_DELAYS, getCinema, getFx, setFx, getGfx, getSideW, getSideLeft, setSideLeft, setCinema, getUiSize, GFX_MODES, setGfx, setSideW, setUiSize, SIDE_DEF, SIDE_MAX, SIDE_MIN, uiScaleFor, uiSizeLabel, UI_SIZE_MAX, UI_SIZE_MIN, UI_SIZE_STEP, type Gfx, AWAY_FPS, FPS_CAPS, FrameGate, getAwaySave, getFpsCap, setAwaySave, setFpsCap, getShowFps, setShowFps, getLite, setLite, getGpuLight, setGpuLight } from './ui/display';
import { glowSink } from './world/glow';

/** Runde 44: Teilchen über die Grafikkarte; Vergleich mit dem alten Weg `?gputeile=0`. */
const GPU_PARTS = typeof location === 'undefined' || new URLSearchParams(location.search).get('gputeile') !== '0';
/** Runde 44: Teilchen-Rechtecke (Leinwand-Pixel, Farbe vormultipliziert) doch per Canvas malen. */
function drawRects(ctx: CanvasRenderingContext2D, r: number[]) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i + 7 < r.length; i += 8) {
    const a = r[i + 7];
    if (a <= 0) continue;
    ctx.fillStyle = `rgba(${Math.round(r[i + 4] / a * 255)},${Math.round(r[i + 5] / a * 255)},${Math.round(r[i + 6] / a * 255)},${a})`;
    ctx.fillRect(r[i], r[i + 1], r[i + 2], r[i + 3]);
  }
  ctx.restore();
}
import { GpuLight } from './world/gpulight';
import { openKernMenu, startHeldRun, wartendWeiter, updateGoals } from './ui/progress';
import { openBuildingInfo } from './ui/buildinginfo';
import { tabForProp } from './data/places';
import { UpgradePanel } from './ui/upgrades';
import { RewardHud } from './ui/rewards';
import { PeekBox } from './ui/preview';
import { Juice, roll } from './ui/juice';
import { HintBox } from './ui/hint';
import { openLexicon, TutorialGuide } from './ui/tutorial';
import { startIntro, wantsIntro } from './ui/intro';
import { completion, completionParts } from './data/completion';
import { initAchievements } from './ui/achievements';
import { initErfolge } from './ui/erfolge';
import { initCollect, updateCollectHud } from './ui/collect';
import { initCosmos, updateCosmosHud } from './ui/cosmos';
import { initDaily, updateDaily } from './ui/daily';
import { initEventLog, updateEventLog } from './ui/eventlog';
import './ui/eventlog.css';
import './ui/neucard.css';
import './ui/weltraum.css'; // Weltenbruch: Kristall-Raum // Neu-Fenster je Freischaltung (Vorbild It's Fine)
import { initAwaySummary, noteBack, showAwaySummary, updateAwaySummary } from './ui/awaysum';
import './ui/awaysum.css';
import { updateUnlockHud } from './ui/unlocks';
import { openScratch, updateLuckHud } from './ui/luck';
import { initBoonHud, updateBoonHud } from './ui/boons';
import { initBankHud, updateBankHud } from './ui/werkbank';
import { fundEbene, schlafBroeckeln, schlafRisse, SLIM } from './data/schlank';
import { openReise } from './ui/urende';
import { initWurm, updateWurmHud } from './ui/wurm';
import { updateBossHud } from './ui/bossbox';
import { initKlang, updateKlangHud } from './ui/klang';
import { initDorfrunde, updateDorfrunde } from './ui/dorfrunde';
import { initGeode, updateGeodeHud } from './ui/geode';
import { initKarte, updateKarteHud } from './ui/stollenkarte';
import { initWeltKraft, updateWeltKraft } from './ui/weltkraft';
import { CrewHud } from './ui/status';
import { LayerBar } from './ui/layerbar';
import { initNahsicht } from './ui/nahsicht';
import { openChangelog, showChangelogIfNew } from './ui/changelog';
import { Game } from './world/game';
import { autoPlay, DebugPanel, debugAllowed, testFassung } from './ui/debug';
import { TestTempo } from './ui/tempo';
import { showMainMenu } from './ui/menu';
import { openHausBlick } from './ui/hausblick';
import './ui/hausblick.css';
import { openZooPark } from './ui/zoopark';
import './ui/zoopark.css';
import { openSaveTransfer } from './ui/savexfer';
import { openFameHall } from './ui/fame';
import { showHeroFind } from './ui/helden';
import { diceOffline } from './data/wuerfel';
import { raceOffline } from './data/rennen';
import { BUILD, reloadFresh, versionText, watchForUpdates } from './version';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const OFFLINE_MIN_SEC = 60;

let game: Game;
let panel: UpgradePanel;
let rewardHud: RewardHud;
let peekBox: PeekBox;
let juice: Juice;
let hintBox: HintBox;
let guide: TutorialGuide;
let crewHud: CrewHud;
let resetting = false;

function applyOffline(s: GameState, now: number) {
  const st = computeStats(s);
  const r = computeOffline(s, now, st.offlineCapH, st.offlineEff);
  if (r.away < OFFLINE_MIN_SEC) return;
  if (!isUnlocked(s, 'packs')) { r.giftPacks = 0; r.shards = 0; } // Runde 5: Packs und Splitter erst nach der Freischaltung
  s.ore += r.ore;
  s.totals.ore += r.ore;
  s.shards += r.shards;
  s.packs += r.giftPacks;
  if (r.stein) s.mats.stein = (s.mats.stein || 0) + r.stein; // Runde 34: Steinbruch/Sägewerk liefen weiter
  if (r.holz) s.mats.holz = (s.mats.holz || 0) + r.holz;
  // Runde 40: der Würfelbecher lädt sich auch beim Weggehen auf (höchstens bis der Speicher voll ist)
  if (isUnlocked(s, 'rubbel')) { Object.assign(s.gamble, diceOffline(s.gamble.diceT || 0, s.gamble.diceN || 0, r.seconds)); potTime(s, r.seconds); Object.assign(s.gamble, raceOffline(s.gamble.raceT || 0, s.gamble.raceN || 0, r.seconds)); }
  // Runde 49: Forscher-Trupps ziehen weiter, ihre Kisten warten danach im Forscherhaus
  if (!SLIM && isUnlocked(s, 'expedition')) {
    const heim = stepReise(s.reise, r.seconds, rankOf(s.expRank.ruf), 1 + ausstellungBonus(s.curio).reise, true).heim.length;
    s.expRank.done += heim;
  }
  // Schlanke Fassung (nach der ersten Stunde): das Gestein ist weiter gebröckelt, und goldene Risse warten
  const weich = schlafBroeckeln(s, r.seconds), risse = schlafRisse(s, r.seconds);
  if (weich > 1) { s.totals.pausen = (s.totals.pausen || 0) + 1; game?.forgetHard(); game?.klopf.warten(risse); }
  s.lastSave = now;
  // Runde 6: Weggehen lohnt sich: Willkommens-Kugelregen aufs Nagelbrett, Krümel kommen ausgeruht zurück
  if (r.rainBalls > 0) game?.rainBalls(r.rainBalls, r.rainValue);
  const capped = r.away > r.seconds;
  // Runde 34: schöne Zusammenfassung „Während du weg warst“ (Kacheln zählen hoch, Höhepunkte aus dem Verlauf)
  showAwaySummary(r.away, { eff: st.offlineEff * 100, capH: capped ? st.offlineCapH : undefined, shards: r.shards, giftPacks: r.giftPacks, rainBalls: r.rainBalls, stein: r.stein, holz: r.holz, kisten: !SLIM && isUnlocked(s, 'expedition') ? s.reise.kisten.length : 0, weich, risse });
}

/** Runde 43: FPS-Anzeige (Schalter in den Einstellungen). */
let fpsMeter: FpsMeter;
let gpu: GpuLight | null = null;
/** Hinweis unter dem Licht-Schalter: was gerade wirklich läuft */
function gpuHint(): string {
  if (!getGpuLight() || getLite()) return 'Einfach: das alte Licht (spart Leistung).';
  if (!gpu?.usable) return 'Die Grafikkarte ist im Browser gerade nicht verfügbar, darum läuft das einfache Licht. Tipp: im Browser „Hardwarebeschleunigung“ einschalten oder die Desktop-Version nutzen.';
  return 'Schön: weiches, farbiges Licht über die Grafikkarte.';
}
function settings(refit: () => void, res: AutoRes, perf: { fps: { v: number }; away: { on: boolean } }) {
  const t = game.s.totals;
  const p = openModal(`
    <h2>Einstellungen</h2>
    <div class="row"><span>Krümelbruch ${versionText()}</span><button id="news">Was ist neu?</button>${isSteam() || DEMO ? '' : '<button id="updcheck">Nach Updates suchen</button>'}<button id="tomenu">Hauptmenü</button></div>${langRow()}
    <h3>Anzeige</h3>
    <p>UI-Größe (Schrift, Knöpfe, Leisten)</p>
    <div class="slider"><input type="range" id="uisize" min="${UI_SIZE_MIN}" max="${UI_SIZE_MAX}" step="${UI_SIZE_STEP}" value="${getUiSize()}" aria-label="UI-Größe"><b id="uisizev">${uiSizeLabel(innerWidth, innerHeight, getUiSize())}</b><button id="uisize0">Automatisch</button></div>
    <p>Breite der Upgrade-Leiste</p>
    <div class="slider"><input type="range" id="sidew" min="${SIDE_MIN}" max="${SIDE_MAX}" step="20" value="${getSideW()}" aria-label="Breite der Upgrade-Leiste"><b id="sidewv">${Math.round(getSideW() / SIDE_DEF * 100)} %</b><button id="sidew0">Standard</button></div>
    <p>Upgrade-Leiste</p>
    <div class="row seg" id="sideleft"><button data-v="1" class="${getSideLeft() ? 'on' : ''}">Links</button><button data-v="0" class="${getSideLeft() ? '' : 'on'}">Rechts</button></div>
    <p>Grafik</p>
    <div class="row seg" id="gfx">${GFX_MODES.map(o => `<button data-v="${o.v}" title="${o.hint}" class="${o.v === res.mode ? 'on' : ''}">${o.label}</button>`).join('')}</div>
    <p id="gfxhint">${GFX_MODES.find(o => o.v === res.mode)!.hint}${res.mode === 'auto' && res.scale < 1 ? ` · gerade ${Math.round(res.scale * 100)} %` : ''}</p>
    <p>Bildrate (Bilder je Sekunde)</p>
    <div class="row seg" id="fpscap">${FPS_CAPS.map(o => `<button data-v="${o.v}" title="${o.hint}" class="${o.v === perf.fps.v ? 'on' : ''}">${o.label}</button>`).join('')}</div>
    <p id="fpshint">${FPS_CAPS.find(o => o.v === perf.fps.v)!.hint}</p>
    <p>Leistungs-Modus: halbe Auflösung, wenig Effekte, kleine Deko weg (für langsame Rechner)</p>
    <div class="row seg" id="litemode"><button data-v="1" class="${getLite() ? 'on' : ''}">An</button><button data-v="0" class="${getLite() ? '' : 'on'}">Aus</button></div>
    <p>Licht: weiches, farbiges Licht über die Grafikkarte oder der alte, einfache Weg</p>
    <div class="row seg" id="gpulicht"><button data-v="1" class="${getGpuLight() ? 'on' : ''}">Schön</button><button data-v="0" class="${getGpuLight() ? '' : 'on'}">Einfach</button></div>
    <p id="gpuhint">${gpuHint()}</p>
    <p>Anzeige Bilder je Sekunde (unten am Spielfeld)</p>
    <div class="row seg" id="showfps"><button data-v="1" class="${getShowFps() ? 'on' : ''}">An</button><button data-v="0" class="${getShowFps() ? '' : 'on'}">Aus</button></div>
    <p>Spiel im Hintergrund: keine Schwebe-Zahlen, höchstens ${AWAY_FPS} Bilder je Sekunde</p>
    <div class="row seg" id="awaysave"><button data-v="1" class="${perf.away.on ? 'on' : ''}">Sparen</button><button data-v="0" class="${perf.away.on ? '' : 'on'}">Normal weiter</button></div>
    <p>Effekte: Leuchten, Partikel und Bildwackeln</p>
    <div class="row seg" id="fxlvl">${FX_LEVELS.map(o => `<button data-v="${o.v}" title="${o.hint}" class="${o.v === FX.level ? 'on' : ''}">${o.label}</button>`).join('')}</div>
    <p id="fxhint">${FX_LEVELS.find(o => o.v === FX.level)!.hint}</p>
    <p>Große Zahlen: Münzstufen fangen alle 1 Mio wieder bei 1 an, mit eigenem Icon (1 Bronze = 1 Mio Erz, 1 Silber = 1 Mio Bronze …)</p>
    <div class="row seg" id="coins"><button data-v="1" class="${coinsEnabled() ? 'on' : ''}">Münzstufen</button><button data-v="0" class="${coinsEnabled() ? '' : 'on'}">Normal (Mio, Mrd …)</button></div>
    <div class="cointable">${COIN_TIERS.map((c, i) => `<div class="${i <= (game.s.coinTop || 0) ? 'got' : ''}"><i class="coin c${i}"></i><span style="color:${c.color}">${i <= (game.s.coinTop || 0) || i === 1 ? c.name : '???'}</span></div>`).join('')}</div>
    <h3>Ton</h3>
    <div class="row"><button id="mute">${isMuted() ? 'Ton ist aus: einschalten' : 'Ton ist an: ausschalten'}</button><button id="music">${isMusicOn() ? 'Musik ist an: ausschalten' : 'Musik ist aus: einschalten'}</button></div>
    <p>Lautstärke Musik</p>
    <div class="slider"><input type="range" id="volm" min="0" max="100" step="5" value="${Math.round(getVolumes().music * 100)}" aria-label="Lautstärke Musik"><b id="volmv">${Math.round(getVolumes().music * 100)} %</b></div>
    <p>Lautstärke Effekte (Krümel, Kugeln, Packs)</p>
    <div class="slider"><input type="range" id="vols" min="0" max="100" step="5" value="${Math.round(getVolumes().sfx * 100)}" aria-label="Lautstärke Effekte"><b id="volsv">${Math.round(getVolumes().sfx * 100)} %</b><button id="vol0">Standard</button></div>
    <p>Lautstärke Umgebung (Wind, Grillen, Höhle)</p>
    <div class="slider"><input type="range" id="vola" min="0" max="100" step="5" value="${Math.round(getAmbVolume() * 100)}" aria-label="Lautstärke Umgebung"><b id="volav">${Math.round(getAmbVolume() * 100)} %</b></div>
    <div class="row"><span id="track">${currentTrack() ? 'Läuft gerade: ' + currentTrack() + (isFollowing() && fitsMood() ? ' (passt zum Ort)' : '') : 'Musik startet nach dem ersten Klick'}</span><button id="skip">Nächstes Stück</button></div>
    <div class="row"><button id="jukebox">Musik-Box öffnen ♪</button><button id="crackle">${isCrackleOn() ? 'Plattenknistern: an' : 'Plattenknistern: aus'}</button><span>Gesammelt: ${jukeboxCount().have} von ${TRACKS.length} Stücken</span></div>
    <p>${TRACKS.length} Lo-Fi-Stücke, nahtlos. In der Musik-Box wählst du: passend zum Ort, Zufall oder ein Stück. Dort kannst du Stücke auch sperren.</p>
    <h3>Tipps</h3>
    <p>Kurze Erklärungen mit Pfeil, sobald etwas Neues dazukommt. Nachschlagen jederzeit über „?“ oben.</p>
    <div class="row"><button id="tipslex">Tipps und Erklärungen</button></div>
    <h3>Kino-Modus</h3>
    <p>Ohne Eingabe folgt die Kamera nach einer Weile den Krümeln. Jede Eingabe beendet das.</p>
    <div class="row seg" id="cinema">${CINEMA_DELAYS.map(o => `<button data-v="${o.v}" class="${o.v === game.idleDelay ? 'on' : ''}">${o.label}</button>`).join('')}</div>
    <p>Kauf, der die Welt verändert (Schacht, Stollen, Feld, Gebäude): Kamera fährt kurz hin und wieder zurück.</p>
    <div class="row seg" id="camtour"><button data-v="1" class="${game.tourOn ? 'on' : ''}">Hinfahren</button><button data-v="0" class="${game.tourOn ? '' : 'on'}">Aus</button></div>
    <p>Winterfest im Dorf mit Baum, Geschenken und Mützen (automatisch vom 15. Dezember bis 6. Januar).</p>
    <div class="row seg" id="winter">${([['auto', 'Automatisch'], ['an', 'Immer'], ['aus', 'Aus']] as const).map(([v, n]) => `<button data-v="${v}" class="${game.winter.mode === v ? 'on' : ''}">${n}</button>`).join('')}</div>
    <p>Upgrade-Leiste zeigt den Ort, an dem die Kamera gerade ist (Dorf oben, Mine in der Mitte, Plinko unten).</p>
    <div class="row seg" id="upfollow"><button data-v="1" class="${panel.follow ? 'on' : ''}">Mitgehen</button><button data-v="0" class="${panel.follow ? '' : 'on'}">Aus</button></div>
    <h3>Auto-Kauf</h3>
    <p>So viel vom Erz dürfen Automatiken ausgeben. Der Rest bleibt für deine eigenen Käufe.</p>
    <div class="row seg" id="autoshare">${[1, 0.75, 0.5, 0.25].map(v => `<button data-v="${v}" class="${v === game.autoShare ? 'on' : ''}">${v * 100} %</button>`).join('')}</div>
    <h3>Spielstand</h3>
    <p>Speichert alle 10 s auf diesem Gerät. Umziehen (Website ↔ Desktop, anderer PC): als Datei oder Code.</p>
    ${TESTSTAND ? '' : '<div class="row"><button id="xfer">Spielstand übertragen</button></div>'}
    <h3>Statistik</h3>
    <p>Spielzeit ${fmtTime(t.playSec)} · ${oreTxt(t.ore)} · ${fmt(t.blocks)} Blöcke · ${t.layers} Ebenen · tiefste Stelle ${t.maxDepth} m · ${fmt(t.clicks)} Klicks · ${game.s.packsOpened} Packs · ${t.shinies} Shinys</p>
    <p><b>Spielfortschritt ${Math.floor(completion(game.s) * 100)} %</b> · ${completionParts(game.s).map(p => `${p.name} ${Math.floor(p.prog * 100)} %`).join(' · ')}</p>
    <h3>Vollständiger Reset</h3>
    <p>Löscht alles: Spielstand, Karten, Einstellungen. Danach wie beim ersten Start. Tipp: vorher den Code sichern.</p>
    <div class="row"><button id="reset" class="danger">Alles zurücksetzen</button></div>`);
  tidySections(p);
  wireLang(p, () => { save(); resetting = true; });
  const seg = (id: string, on: (v: string) => void) => $(id).addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-v]');
    if (!b) return;
    for (const x of $(id).querySelectorAll('button')) x.classList.toggle('on', x === b);
    on(b.dataset.v!);
  });
  seg('cinema', v => { game.idleDelay = Number(v); setCinema(game.idleDelay); });
  seg('upfollow', v => { panel.follow = v === '1'; try { localStorage.setItem('kb-up-follow', v); } catch { /* egal */ } });
  seg('winter', v => game.winter.setMode(v as 'auto' | 'an' | 'aus'));
  seg('camtour', v => { game.tourOn = v === '1'; try { localStorage.setItem('kb-cam-tour', v); } catch { /* egal */ } });
  seg('autoshare', v => { game.autoShare = Number(v); try { localStorage.setItem('kb-auto-share', v); } catch { /* egal */ } });
  seg('coins', v => setCoinsEnabled(v === '1'));
  seg('sideleft', v => { setSideLeft(v === '1'); refit(); window.dispatchEvent(new Event('resize')); });
  // Regler wirken sofort (beim Ziehen), gespeichert wird bei jeder Änderung
  const uis = p.querySelector<HTMLInputElement>('#uisize')!, sw = p.querySelector<HTMLInputElement>('#sidew')!;
  const setUi = (v: number) => { uis.value = String(v); setUiSize(v); $('uisizev').textContent = uiSizeLabel(innerWidth, innerHeight, v); refit(); };
  const setSw = (v: number) => { sw.value = String(v); setSideW(v); $('sidewv').textContent = Math.round(v / SIDE_DEF * 100) + ' %'; refit(); };
  // UI-Größe erst beim Loslassen anwenden (sonst wächst der Regler unter der Maus weg), Anzeige schon beim Ziehen
  uis.addEventListener('input', () => { $('uisizev').textContent = uiSizeLabel(innerWidth, innerHeight, Number(uis.value)); });
  uis.addEventListener('change', () => setUi(Number(uis.value)));
  sw.addEventListener('input', () => setSw(Number(sw.value)));
  $('uisize0').addEventListener('click', () => setUi(0));
  $('sidew0').addEventListener('click', () => setSw(SIDE_DEF));
  seg('fxlvl', v => { setFxLevel(v as FxLevel); setFx(FX.level); $('fxhint').textContent = FX_LEVELS.find(o => o.v === FX.level)!.hint; });
  seg('fpscap', v => { perf.fps.v = Number(v); setFpsCap(perf.fps.v); $('fpshint').textContent = FPS_CAPS.find(o => o.v === perf.fps.v)!.hint; });
  seg('awaysave', v => { perf.away.on = v === '1'; setAwaySave(perf.away.on); });
  seg('gpulicht', v => { setGpuLight(v === '1'); $('gpuhint').textContent = gpuHint(); });
  seg('showfps', v => { setShowFps(v === '1'); fpsMeter.show(v === '1'); });
  seg('litemode', v => {
    const on = v === '1';
    setLite(on); game.lite = on;
    // Voreinstellung: an = Flüssig + wenig Effekte, aus = wieder Automatisch + normal
    res.mode = on ? 'fast' : 'auto'; res.level = 0; setGfx(res.mode); refit();
    setFxLevel(on ? 'low' as FxLevel : 'normal' as FxLevel); setFx(FX.level);
    $('gfxhint').textContent = GFX_MODES.find(o => o.v === res.mode)!.hint; $('fxhint').textContent = FX_LEVELS.find(o => o.v === FX.level)!.hint;
    setGpuLight(!on); $('gpuhint').textContent = gpuHint();
    for (const [id, val] of [['gfx', res.mode], ['fxlvl', FX.level], ['gpulicht', on ? '0' : '1']] as const) p.querySelectorAll<HTMLButtonElement>(`#${id} button`).forEach(b => b.classList.toggle('on', b.dataset.v === val));
  });
  seg('gfx', v => {
    res.mode = v as Gfx;
    res.level = 0;
    setGfx(res.mode);
    $('gfxhint').textContent = GFX_MODES.find(o => o.v === res.mode)!.hint;
    refit();
  });
  $('music').addEventListener('click', () => {
    setMusic(!isMusicOn());
    $('music').textContent = isMusicOn() ? 'Musik ist an: ausschalten' : 'Musik ist aus: einschalten';
  });
  const vm = p.querySelector<HTMLInputElement>('#volm')!, vs = p.querySelector<HTMLInputElement>('#vols')!;
  const vol = () => {
    setVolumes({ music: Number(vm.value) / 100, sfx: Number(vs.value) / 100 });
    $('volmv').textContent = vm.value + ' %'; $('volsv').textContent = vs.value + ' %';
  };
  vm.addEventListener('input', vol); vs.addEventListener('input', vol);
  $('vol0').addEventListener('click', () => { vm.value = String(VOL_DEF.music * 100); vs.value = String(VOL_DEF.sfx * 100); vol(); });
  const va = p.querySelector<HTMLInputElement>('#vola')!;
  const amb = () => { setAmbVolume(Number(va.value) / 100); $('volav').textContent = va.value + ' %'; };
  va.addEventListener('input', amb);
  $('vol0').addEventListener('click', () => { va.value = String(AMB_DEF * 100); amb(); });
  $('skip').addEventListener('click', () => { skipTrack(); $('track').textContent = 'Wechselt gleich …'; });
  $('crackle').addEventListener('click', () => {
    setCrackle(!isCrackleOn());
    $('crackle').textContent = isCrackleOn() ? 'Plattenknistern: an' : 'Plattenknistern: aus';
  });
  $('jukebox').addEventListener('click', () => openJukebox());
  $('mute').addEventListener('click', () => {
    setMuted(!isMuted());
    $('mute').textContent = isMuted() ? 'Ton ist aus: einschalten' : 'Ton ist an: ausschalten';
  });
  $('xfer')?.addEventListener('click', () => {
    save();
    openSaveTransfer({ current: () => { game.saveField(); return game.s; }, lock: () => { save(); resetting = true; } });
  });
  $('reset').addEventListener('click', () => confirmReset());
  $('news').addEventListener('click', () => openChangelog());
  if (!isSteam() && !DEMO) $('updcheck').addEventListener('click', () => openUpdateWindow({ save }));
  $('tipslex').addEventListener('click', () => openLexicon(game, guide));
  $('tomenu').addEventListener('click', toMainMenu);
}

/** Vollständiger Reset mit eigener Bestätigung: man muss RESET eintippen. */
function confirmReset() {
  const p = openModal(`
    <h2>Wirklich alles löschen?</h2>
    ${andereFassung() ? `<p>${SLIM ? 'Dein ganzer Fortschritt wird gelöscht. Dein großes Spiel (alte Fassung) und die Einstellungen bleiben.' : 'Dein ganzer Fortschritt im großen Spiel wird gelöscht. Dein neues Krümelbruch und die Einstellungen bleiben.'} <b>Das lässt sich nicht rückgängig machen.</b></p>` : SLIM ? '<p>Dein ganzer Fortschritt und die Einstellungen werden gelöscht. <b>Das lässt sich nicht rückgängig machen.</b></p>' : '<p>Spielstand, Karten, Fundstücke, Ultra-Punkte, Packs, Statistik und Einstellungen werden gelöscht. <b>Das lässt sich nicht rückgängig machen.</b></p>'}
    <p>Zum Bestätigen <b>RESET</b> eintippen:</p>
    <input id="resetword" autocomplete="off" spellcheck="false" style="font:inherit;font-size:20px;padding:6px 10px;width:12em">
    <div class="row" style="margin-top:14px"><button id="resetno" class="primary">Abbrechen</button><button id="resetyes" class="danger" disabled>Endgültig löschen</button></div>`);
  const word = p.querySelector<HTMLInputElement>('#resetword')!;
  const yes = p.querySelector<HTMLButtonElement>('#resetyes')!;
  word.focus();
  word.addEventListener('input', () => { yes.disabled = word.value.trim().toUpperCase() !== 'RESET'; });
  p.querySelector('#resetno')!.addEventListener('click', closeModal);
  yes.addEventListener('click', () => {
    if (yes.disabled) return;
    resetting = true;
    wipeAll();
    location.reload();
  });
}

/** Seit wann der Tab versteckt ist (0 = sichtbar). Solange zählt die Abwesenheit ab diesem Moment. */
let awaySince = 0;
/** Abwesenheiten, deren Lohn noch wartet, weil gerade ein Fenster offen ist: wer jetzt schließt oder neu lädt, bekommt sie beim nächsten Start. */
const wartetSeit: number[] = [];
/**
 * Runde 45 (Wunsch der Person: Upgrades je Ort): fährt die Kamera in einen anderen Bereich (Dorf/Mine/Plinko) und
 * bleibt dort kurz, zeigt die Leiste dessen Upgrades. Nur beim Wechsel, damit ein selbst gewählter Reiter bleibt.
 */
let camArea: ReturnType<Game['viewArea']> = null, camAreaT = 0, camAreaDone: ReturnType<Game['viewArea']> = null;
function followArea() {
  const a = game.viewArea();
  // Runde 45b (Fehler-Durchgang): Kino-Modus und Kamera-Fahrten ohne Eingabe wechseln die Leiste nicht;
  // was die Kamera dabei zeigt, gilt als schon gesehen (sonst springt die Leiste danach nach)
  if (!game.playerCam()) { camArea = camAreaDone = a; camAreaT = 0; return; }
  if (a !== camArea) { camArea = a; camAreaT = 0; return; }
  if (!a || a === camAreaDone) return;
  camAreaT += 0.1;
  if (camAreaT < 0.8) return;
  camAreaDone = a;
  panel.followArea(a);
}

/** Runde 45: zurück ins Hauptmenü (Knopf oben und in den Einstellungen). */
function toMainMenu() { save(); resetting = true; location.reload(); }

function save() {
  if (resetting) return;
  game.saveField();
  // Runde 14: im versteckten Tab läuft das Spiel nicht weiter, das Speichern alle 10 s aber schon (gedrosselt).
  // Vorher rückte jedes dieser Speichern „zuletzt da“ auf jetzt vor: nach Stunden in einem anderen Tab gab es fast kein Offline-Erz.
  saveLocal(game.s, wartetSeit[0] || awaySince || Date.now());
}

function center(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

async function start() {
  initModal();
  await loadAssets();
  // Runde 9: Hauptmenü vor dem Spiel (Weiterspielen, Neues Spiel, Einstellungen, Was ist neu, Ruhmeshalle)
  const choice = direktRein() ? (loadLocal() ? 'continue' : 'new') : await showMainMenu(loadLocal());
  const now = Date.now();
  const loaded = choice === 'new' ? null : loadLocal();
  const s = loaded ?? newState();
  game = new Game(s);
  // Runde 10: neues Musikstück zum ersten Mal gehört -> kleine Meldung
  onNewTrack(name => isUnlocked(game.s, 'dorf') && game.rewards?.toast({ text: `Neues Stück: ${name}`, sub: `♪ ${jukeboxCount().have} von ${TRACKS.length} in der Musik-Box`, color: '#9fe0ff', life: 4 }));
  // Runde 14: Wunsch an der Musik-Box kann selten eine Kuriosität bringen
  onWish(have => game.curios?.onWish(have));
  // Runde 13: Sonder-Platten über den Fortschritt (Rekordtiefe, Kernbrüche)
  onNewRecord(name => game.rewards?.toast({ text: `Neue Schallplatte: ${name}`, sub: '♪ jetzt in der Musik-Box', color: '#ff9ad0', life: 5 }));
  const musicProgress = () => setMusicProgress({ depth: Math.max(game.s.totals.maxDepth || 0, game.s.run.maxDepth || 0), kern: game.s.kern.count || 0 });
  musicProgress();
  window.setInterval(musicProgress, 3000);
  game.onJukebox = () => openJukebox();
  game.onForscher = () => openForscher(game);
  game.onReise = () => openReise(game);
  game.onScratch = () => openScratch(game);
  // Runde 15: Glücksrad im Dorf
  game.onWheel = () => openWheel(game);
  game.onHero = h => showHeroFind(game, h); // Runde 38: Helden-Krümel
  initWurm(game); initKlang(game); initGeode(game); initDorfrunde(game); initKarte(game); // Runde 48
  if (SLIM) initBankHud(game); else initBoonHud(game); // Runde 34: Boni-Wahl
  initWeltKraft(game); // Runde 47: Weltenkraft
  // Runde 25: Klick in den Tiergarten = Kamera zoomt hinein, dann das eigene Tiergarten-Gebiet
  game.onZooPark = () => openZooPark(game);
  game.onHouseView = n => openHausBlick(game, n);
  // Runde 14: Denkmal-Platz im Dorf -> Kern-Menü bei den Denkmälern
  game.onDenkmal = () => { const p = openKernMenu(game, 'denkmal'); p.querySelector('#kb-denkmal')?.scrollIntoView({ block: 'start' }); };
  if (import.meta.env.DEV) (window as unknown as { game: Game }).game = game; // zum Testen im Browser
  game.idleDelay = getCinema();
  try { game.tourOn = localStorage.getItem('kb-cam-tour') !== '0'; } catch { /* egal */ }
  try { const v = Number(localStorage.getItem('kb-auto-share')); if (v > 0 && v <= 1) game.autoShare = v; } catch { /* egal */ }
  setFxLevel(getFx());
  panel = new UpgradePanel(game);
  rewardHud = new RewardHud(game);
  hintBox = new HintBox(game, { show: id => { if (document.body.classList.contains('collapsed')) document.getElementById('sidebtn')?.click(); panel.showUpgrade(id); }, packs: () => openPackMenu(game) }); // Runde 55: Klick führt hin
  guide = new TutorialGuide(game); // Start-Tutorial und Erklär-Tipps bei Freischaltungen
  if (SLIM) initErfolge(game); else initAchievements(game); // schlank: kleine Liste ohne Laden; sonst Erfolge, Gems, Gem-Laden
  initCollect(game); // Runde 7: Erz-Album, Fusion-Hinweis, Vitrine
  if (DEMO) initDemoEnde(game); // Demo-Fassung: Schluss bei 45 m
  initCosmos(game); // Runde 12: Sternenhimmel (Knopf ✦, Sternenkarte)
  initDaily(game); // Dorfbrett und HUD-Zeile des schweren Themas
  initEventLog(game); // Runde 25: Verlauf zum Nachlesen aller Meldungen (Knopf oben, Taste V)
  initAwaySummary(game); // Runde 34: Vergleichsstand für „Während du weg warst“ (vor dem Offline-Erz)
  crewHud = new CrewHud(game);
  initHudMore(game); // Runde 44: seltene Knöpfe ins Menü „Mehr“, Hinweis wartende Münzen/Würfe
  initHudTips(); // Knopf-Reihe und Rohstoffe: Name + Erklärung (woher/wofür) beim Drüberfahren
  peekBox = new PeekBox(game); // Vorfreude: nächstes Level, nächste Freischaltung
  juice = new Juice(game); // kleine Belohnungs-Momente (Feuerwerk, Zähler-Pop)
  if (loaded && migratedOldBalance) {
    s.lastSave = now;
    openModal(`
      <h2>Neue Balance!</h2>
      <p>Das Spiel hat jetzt Phasen (Frühe Stollen, Tiefe Schächte, Kernzeit), eine Ziel-Leiste und den Kernbruch. Die Zahlen sind neu ausgelegt, damit es viel länger trägt.</p>
      <p>Dein Lauf startet deshalb neu. <b>Karten, Fundstücke, Ultra-Punkte, Splitter und Packs bleiben.</b></p>
      <div class="row" style="margin-top:14px"><button class="primary" id="ok">Los geht's</button></div>`);
    $('ok').addEventListener('click', closeModal);
  } else if (loaded) applyOffline(s, now);
  else s.lastSave = now;
  // nach einem Update einmal „Was ist neu“ zeigen (wartet, bis ein anderes Fenster zu ist)
  const showNews = () => { if (isModalOpen()) setTimeout(showNews, 500); else showChangelogIfNew(!loaded); };
  showNews();

  installCoinCss();
  $('ico-ore').appendChild(spriteCanvas('ore', 'stone', 3));
  // Münzstufen: ab 1 Mio Erz zeigt das HUD Bronze/Silber/Gold … mit eigenem Icon statt des Erz-Brockens
  $('ico-ore').insertAdjacentHTML('beforeend', '<i class="coin big" id="ore-coin" hidden></i>');
  $('ico-shard').appendChild(spriteCanvas('ore', 'shard', 2));
  $('ico-pack').appendChild(spriteCanvas('pack', 'closed', 1));
  $('ico-rubbel').appendChild(hasAnim('scratch_icon', 'icon') ? spriteCanvas('scratch_icon', 'icon', 2) : hasAnim('ui_icons', 'scratch') ? spriteCanvas('ui_icons', 'scratch', 2) : spriteCanvas('slot_symbols', 'clover', 2));
  $('ico-stube').appendChild(spriteCanvas('slot_symbols', 'seven', 2));
  $('ico-ultra').appendChild(spriteCanvas('ore', 'ultra', 2));
  $('ico-relic').appendChild(spriteCanvas('ore', 'relic', 2));

  // Vollbild-Canvas. Drei Ebenen: Spielwelt, Dunkelheit (halbe Auflösung) und Zahlen/Banner.
  const canvas = $<HTMLCanvasElement>('game');
  const ctx = canvas.getContext('2d')!;
  const fxCanvas = $<HTMLCanvasElement>('fx');
  const fx = fxCanvas.getContext('2d')!;
  game.layers.dark = $<HTMLCanvasElement>('dark');
  game.layers.light = document.getElementById('glowlayer') as HTMLCanvasElement | null;
  game.layers.fx = fx;
  const res = new AutoRes(getGfx());
  const fpsCap = { v: getFpsCap() }, awaySave = { on: getAwaySave() };
  game.lite = getLite();
  fpsMeter = new FpsMeter(getShowFps());
  gpu = new GpuLight($('stage'), fxCanvas, new URLSearchParams(location.search).get('gpulicht') === '1');
  function fit() {
    const w = window.innerWidth, h = window.innerHeight;
    // UI-Größe folgt der Auflösung (2560x1440 = doppelt so groß wie 1280x720)
    const ui = uiScaleFor(w, h, getUiSize());
    document.documentElement.style.setProperty('--ui', String(ui));
    // Upgrade-Leiste nie breiter als 42 % des Bildschirms, sonst überdeckt sie das Spiel und die Knöpfe oben
    document.documentElement.style.setProperty('--side-w', Math.round(Math.min(getSideW(), (w * 0.42) / ui)) + 'px');
    game.uiScale = ui;
    const dpr = (window.devicePixelRatio || 1) * res.scale;
    // Runde 11: Leiste links (Standard) oder rechts; links = Spielfläche beginnt rechts neben der Leiste
    const flip = getSideLeft() && w > 820;
    document.body.classList.toggle('flip', flip);
    // Das Upgrade-Panel deckt eine Seite ab: Spielfläche ist der freie Teil (Breite aus CSS, nicht aus der Animation)
    const sideW = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--side-w')) * ui;
    const side = document.body.classList.contains('collapsed') || document.body.classList.contains('cine') || w <= 820 ? 0 : sideW;
    const vx = flip ? Math.round(side) : 0;
    game.viewX = vx;
    for (const [c, x] of [[canvas, ctx], [fxCanvas, fx]] as const) {
      c.width = Math.floor((w - vx) * dpr);
      c.height = Math.floor(h * dpr);
      c.style.left = vx + 'px';
      c.style.width = (w - vx) + 'px';
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.imageSmoothingEnabled = false;
    }
    game.setView(w - side, h);
    gpu?.place(canvas);
    // Dunkel- und Licht-Ebene haben die Breite der Spielfläche, sonst sitzen die Lichtinseln verschoben (Runde 9)
    for (const id of ['dark', 'glowlayer']) { const el = document.getElementById(id); if (el) { el.style.width = (w - side) + 'px'; el.style.left = vx + 'px'; } }
    // Ziele für fliegende Erz-/XP-Funken in Spielflächen-Koordinaten
    const local = (p: { x: number; y: number }) => ({ x: p.x - vx, y: p.y });
    game.hudTargets.ore = local(center($('ore')));
    game.hudTargets.shard = local(center($('shardtxt')));
    game.hudTargets.store = local(center($('drop')));
    game.rewards.hudXp = local(rewardHud.target());
  }
  window.addEventListener('resize', fit);
  fit();
  if (window.innerWidth <= 820) document.body.classList.add('collapsed');
  // Pfeil zeigt, wohin die Leiste fährt (Leiste links = Pfeile gespiegelt)
  const sideArrow = () => { const c = document.body.classList.contains('collapsed'), l = document.body.classList.contains('flip'); $('sidebtn').textContent = c !== l ? '⇤' : '⇥'; };
  const toggleSide = () => { document.body.classList.toggle('collapsed'); sideArrow(); setTimeout(fit, 260); fit(); };
  sideArrow();
  window.addEventListener('resize', sideArrow);
  $('sidetoggle').addEventListener('click', toggleSide);
  $('sidebtn').addEventListener('click', toggleSide);
  // Runde 12: Klick auf Gebäude, Statue, Haus oder Nagelbrett öffnet dessen Upgrades in der Leiste
  game.placeHints = panel.hints;
  game.placeGlanz = panel.glanz;
  game.onBrowse = p => { setTimeout(() => { openBuildingInfo(game, p); game.onPlace?.(p.kind); }, 0); };
  game.onPlace = kind => {
    if (kind === 'jukebox') { openJukebox(); return; }
    if (kind === 'forscher') { openForscher(game); return; }
    // Runde 45: Automat/Würfel/Glas angeklickt -> Glücksspiel-Upgrades zeigen (Leiste klappt dafür nicht auf)
    if (kind === 'gamble') { panel.openPlace('board', undefined, panel.tab !== 'board', 'Glücksspiel'); return; }
    const t = kind === 'board' ? { tab: 'board' as const } : tabForProp(kind);
    if (!t) return;
    if (document.body.classList.contains('collapsed')) toggleSide();
    panel.openPlace(t.tab, 'bld' in t ? t.bld : undefined, true, 'cat' in t ? t.cat : undefined);
  };

  // Kino-Modus nur bei echter Abwesenheit: jede Maus-/Tastatur-/Touch-Eingabe irgendwo (auch Upgrade-Leiste, Menüs) setzt den Timer zurück
  const anyInput = () => { noteBack(); game.noteInput(); game.markActive(); };
  for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const) window.addEventListener(ev, anyInput, { capture: true, passive: true });

  // Ton geht erst nach der ersten Berührung/Taste (Browser-Regel)
  const unlock = () => { unlockAudio(); window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  // Eingabe: Tippen = Schlag, Ziehen = Kamera verschieben, Mausrad = Zoom
  let down: { x: number; y: number; moved: boolean; id: number } | null = null;
  canvas.addEventListener('pointerdown', e => {
    down = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
    game.userActed();
  });
  canvas.addEventListener('pointermove', e => {
    // Runde 15: Hover-Umriss an anklickbaren Orten (nur Maus, nicht beim Ziehen)
    if (!down && e.pointerType === 'mouse') { const on = game.hoverAt(e.clientX - game.viewX, e.clientY); if (canvas.classList.contains('hot') !== on) canvas.classList.toggle('hot', on); }
    if (!down || down.id !== e.pointerId) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.moved && Math.hypot(dx, dy) > 6) { down.moved = true; canvas.classList.add('drag'); }
    if (down.moved) { game.pan(dx, dy); down.x = e.clientX; down.y = e.clientY; game.userActed(); }
  });
  canvas.addEventListener('pointerup', e => {
    // Kino per Knopf: ein Klick ins Bild (Feld, Gebäude) beendet ihn, der Klick zählt trotzdem
    if (game.cinema.forced) setCine(false);
    if (down && !down.moved) {
      if (e.button === 2 || game.markMode) game.mark(e.clientX - game.viewX, e.clientY);
      else game.click(e.clientX - game.viewX, e.clientY);
    }
    down = null;
    canvas.classList.remove('drag');
  });
  canvas.addEventListener('pointerleave', () => { game.hover = null; game.pets.hover = null; canvas.classList.remove('hot'); });
  canvas.addEventListener('contextmenu', e => e.preventDefault()); // Rechtsklick = Block markieren
  // Runde 11: Kino-Modus per Knopf (unten am Spielfeld): blendet die UI aus, nur die Kamera-Knöpfe bleiben
  function setCine(on: boolean) {
    game.setCinema(on);
    document.body.classList.toggle('cine', on);
    $('cinebtn').classList.toggle('on', on);
    fit();
  }
  $('cinebtn').addEventListener('click', () => setCine(!game.cinema.forced));
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && game.cinema.forced) setCine(false); });
  $('markbtn').addEventListener('click', () => { game.markMode = !game.markMode; $('markbtn').classList.toggle('on', game.markMode); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); game.userActed(); game.zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - game.viewX, e.clientY); }, { passive: false });
  $('zin').addEventListener('click', () => { game.userActed(); game.zoomAt(1.4); });
  $('zout').addEventListener('click', () => { game.userActed(); game.zoomAt(1 / 1.4); });
  $('expmap').addEventListener('click', () => { game.userActed(); openForscher(game, game.s.reise.kisten.length ? 'reisen' : 'karte'); });
  $('zall').addEventListener('click', () => { game.userActed(); game.showAll(); });
  $('full').addEventListener('click', () => toggleFullscreen());
  $('btn-home').addEventListener('click', () => { game.userActed(); toMainMenu(); });
  $('btn-packs').addEventListener('click', () => openPackMenu(game));
  $('btn-rubbel').addEventListener('click', () => openScratch(game));
  $('btn-stube').addEventListener('click', () => { game.userActed(); if (!game.nah.openBest()) game.focusHall(); });
  initNahsicht(game); // Runde 51: Spielstube aus der Nähe
  // Runde 46: Kamera-Ziele (Stube, Kamerafahrten) in den Teil des Bilds legen, den keine Leiste verdeckt
  game.freeArea = () => {
    const W = game.viewW, H = game.viewH;
    let x0 = 0, x1 = W, y0 = 0;
    for (const id of ['hud', 'drop', 'layerbar', 'camctl', 'topright']) {
      const el = document.getElementById(id);
      if (!el || el.hidden) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      const a = r.left - game.viewX, b = r.right - game.viewX;
      if (b <= 0 || a >= W) continue;
      if (id === 'topright') { if (r.bottom < H * 0.2) y0 = Math.max(y0, r.bottom); continue; }
      if ((a + b) / 2 > W / 2) x1 = Math.min(x1, a - 8); else x0 = Math.max(x0, b + 8);
    }
    return { x0, y0, x1, y1: H };
  };
  $('btn-treasure').addEventListener('click', () => openTreasureMenu(game));
  $('btn-ultra').addEventListener('click', () => openUltraMenu(game));
  $('btn-settings').addEventListener('click', () => settings(fit, res, { fps: fpsCap, away: awaySave }));
  $('btn-kern').addEventListener('click', () => openKernMenu(game));
  $('drop').addEventListener('click', () => { game.playerDrop(); });
  window.addEventListener('keydown', e => {
    if (isModalOpen() || (e.target as HTMLElement).closest('textarea, input')) return;
    if (e.key === ' ') { e.preventDefault(); game.playerDrop(); }
    else if (e.key === 'u' || e.key === 'U') toggleSide();
    else if (e.key === '1' || e.key === '2' || e.key === '3') { game.userActed(); const v = (['village', 'field', 'board'] as const)[Number(e.key) - 1]; game.focus(v); panel.setArea(v); }
  });

  // Speichern
  // Runde 50: verdeckt steht das Spiel still und ist schon gespeichert, also nicht alle 10 s denselben Stand neu schreiben
  setInterval(() => { if (!awaySince) save(); }, 10000);
  window.addEventListener('beforeunload', () => { try { game.race.settle(); } catch { /* egal */ } save(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (!awaySince) { save(); awaySince = Date.now(); } }
    else if (awaySince) {
      const since = awaySince, back = Date.now();
      awaySince = 0;
      wartetSeit.push(since);
      // Runde 14: ist gerade ein Fenster offen, kommt „Willkommen zurück“ danach (vorher ging die Offline-Zeit dann verloren)
      const later = () => {
        if (isModalOpen() || document.querySelector('.packstage')) { setTimeout(later, 500); return; }
        wartetSeit.splice(wartetSeit.indexOf(since), 1);
        game.s.lastSave = since;
        applyOffline(game.s, back);
      };
      later();
    }
  });

  const oreEl = $('ore');
  // Runde 12: Erz-Zähler rollt weich (nach einem Kauf zählt er sichtbar herunter statt zu springen)
  let shownOre = game.s.ore;
  // DOM nur anfassen, wenn sich etwas ändert (spart Layout-Arbeit)
  const last = new Map<string, string>();
  const txt = (id: string, v: string) => { if (last.get(id) !== v) { last.set(id, v); $(id).textContent = v; } };
  const css = (id: string, k: 'width', v: string) => { const key = id + k; if (last.get(key) !== v) { last.set(key, v); $(id).style[k] = v; } };
  const layerBar = new LayerBar(); // Runde 30: „Ebene noch X %“ über dem Kugel-Knopf
  function hud() {
    const s = game.s;
    // Menü oder Pack-Szene offen = der Spieler schaut gerade hin: kein Kino-Modus
    if (isModalOpen() || document.querySelector('.packstage')) game.noteInput();
    const oc = coinSplit(shownOre);
    txt('ore', fmt(oc.v));
    if (last.get('oreTier') !== String(oc.t)) {
      last.set('oreTier', String(oc.t));
      const coin = $('ore-coin');
      coin.hidden = oc.t === 0;
      coin.className = `coin big c${oc.t}`;
      const stone = $('ico-ore').querySelector('canvas');
      if (stone) stone.style.display = oc.t ? 'none' : '';
      oreEl.style.color = oc.t ? COIN_COLOR[oc.t] : '';
      $('ico-ore').title = oc.t ? `${COIN_NAME[oc.t]}: 1 ${COIN_NAME[oc.t]} = 1 Mio ${COIN_NAME[oc.t - 1]}` : 'Erz';
    }
    oreEl.classList.toggle('pulse', game.hudPulse.ore > 0.5);
    const rc = coinSplit(s.oreRate);
    const rateKey = fmt(rc.v) + '|' + rc.t;
    if (last.get('rate') !== rateKey) {
      last.set('rate', rateKey);
      $('rate').innerHTML = rc.t ? `${fmt(rc.v)}<i class="coin sm c${rc.t}"></i>/s` : `${fmt(rc.v)}/s`;
    }
    const { have, cost } = game.packProgress();
    const shKey = `${numHtml(have)} / ${numHtml(cost)}`;
    if (last.get('shardtxt') !== shKey) { last.set('shardtxt', shKey); $('shardtxt').innerHTML = shKey; }
    css('shardbar', 'width', Math.min(100, Math.round((have / cost) * 100)) + '%');
    const pc = $('packcount');
    pc.hidden = s.packs <= 0;
    txt('packcount', String(s.packs));
    { const nc = unseenCards(s.cards) > 0; if (last.get('cardnew') !== String(nc)) { last.set('cardnew', String(nc)); $('btn-packs').classList.toggle('cardnew', nc); } }
    const uc = $('ultracount');
    uc.hidden = s.ultra <= 0;
    txt('ultracount', String(s.ultra));
    const f = game.field;
    txt('fieldname', `Ebene ${f.layer + 1} · ${f.depth0} m${s.kern.count > 0 ? ` · Kern ${kernDepth(s)} m` : ''}`);
    layerBar.update(f, true, fundEbene(s, f.depth0, kernDepth(s)), s.run.etappe?.l === f.layer ? s.run.etappe.n : 0);
    txt('fieldleft', f.appear < 1 ? 'wächst nach …' : `${fmt(f.alive)} ${f.alive === 1 ? 'Block' : 'Blöcke'}${f.ultraLeft > 0 ? ` · ${f.ultraLeft} Ultra` : ''}`);
    const cap = game.st.storeCap;
    const bonusN = s.store.bn || 0;
    txt('dropn', fmt(s.store.n + bonusN));
    txt('dropw', s.store.n + bonusN === 1 ? 'Kugel' : 'Kugeln');
    const auto = (game.st.plinko.autoDrop > 0 && s.store.n > 0 ? ` · Auto ${fmt(game.st.plinko.autoDrop)}/s` : '') + (bonusN ? ` · ${fmt(bonusN)} Willkommens-Kugeln` : '');
    txt('dropval', (s.store.n ? `${oreTxt(s.store.value)}${game.st.plinko.autoDrop > 0 ? '' : ` · Platz ${fmt(cap)}`}` : game.dropping ? `${fmt(game.dropping)} rollen …` : `Platz für ${fmt(cap)}`) + auto);
    { const dv = $('dropval').textContent ?? ''; if (last.get('droptitle') !== dv) { last.set('droptitle', dv); $('drop').title = s.store.n ? `Alle Kugeln zusammen sind ${oreTxt(s.store.value)} wert. Im Trichter ist Platz für ${fmt(cap)}.${auto}` : dv; } }
    css('dropfill', 'width', Math.min(100, Math.round((s.store.n / cap) * 100)) + '%');
    $('drop').classList.toggle('full', s.store.n >= cap);
    $('camhint').classList.toggle('on', game.cinema.active);
    // Materialien (Holz aus Bäumen, Glibber von Monstern)
    const holz = s.mats.holz || 0, gl = s.mats.glibber || 0;
    const zr = s.mats.zahnrad || 0, kr = s.mats.kristall || 0, st = s.mats.stein || 0;
    $('mats').hidden = !holz && !gl && !zr && !kr && !st && !game.st.build.ladder;
    $('mat-stein').hidden = !st;
    txt('stein', fmt(st));
    $('mat-kristall').hidden = !kr;
    txt('kristall', fmt(kr));
    $('expmap').hidden = SLIM || !isUnlocked(s, 'expedition');
    updateForscherHud(s);
    $('mat-holz').hidden = !holz && !game.st.build.ladder;
    $('mat-glibber').hidden = !gl;
    $('mat-zahnrad').hidden = !zr;
    txt('holz', fmt(holz));
    txt('glibber', fmt(gl));
    txt('zahnrad', fmt(zr));
    // Runde 5: Linksklick markiert immer, der Markier-Knopf wird nicht mehr gebraucht
    if (!$('markbtn').hidden) $('markbtn').hidden = true;
    updateGoals(game);
    updateUnlockHud(game, 0.1);
    updateLuckHud(game);
    if (SLIM) updateBankHud(game, 0.1); else updateBoonHud(game, 0.1);
    updateBossHud(game); updateWurmHud(game); updateKlangHud(game); updateGeodeHud(game); updateDorfrunde(game); updateKarteHud(game, 0.1);
    updateWeltKraft(game);
    updateCollectHud(game);
    updateCosmosHud(game);
    updateDaily(game);
    updateHudMore();
    updateCalmCalls();
    followArea();
    updateEventLog();
    rewardHud.update();
    if (!game.intro) guide.update(0.1);
    peekBox.update();
    juice.update();
    crewHud.update();
    panel.update();
  }

  // Simulation in Schritten von höchstens 1/60 s, aber genau so viel Zeit wie seit dem letzten Bild vergangen ist.
  // So läuft alles auch auf 120/144-Hz-Bildschirmen gleichmäßig (vorher: mal 0, mal 1 Schritt pro Bild = Ruckeln).
  // Leistung: Schritte bis 1/40 s (vorher 1/60). Bei 60 Bildern/s bleibt es 1 Schritt je Bild; ruckelt es, rechnet das
  // Spiel weniger Schritte je Bild (sonst macht ein langsames Bild das nächste noch langsamer).
  const STEP = 1 / 40;
  // Test-Menü (Zeitraffer, Sprung zu einer Phase): nur lokal oder mit ?debug, Taste F9
  const debug = debugAllowed() ? new DebugPanel(game, () => { save(); resetting = true; }) : null;
  const tempo = debug || testFassung() ? new TestTempo(game) : null;
  if (tempo) teststandZeile(() => { save(); resetting = true; });
  const tempoLauf = (dt: number) => { if (tempo) guide.mal = tempo.mal; try { return !!tempo?.run(dt); } catch (e) { noteCrash('logik', e); return true; } };
  let lastT = performance.now();
  let hudT = 0;
  let holdSeen = false;
  let wartend = SLIM && !!game.s.run.wartet; // vor „Lauf starten“ geschlossen: der neue Lauf wartet weiter
  if (wartend) game.hold = true;
  // Leistung: Bildrate begrenzen (Standard 60, auch auf 144-Hz-Bildschirmen) und sparen, wenn das Fenster nicht aktiv ist
  const gate = new FrameGate();
  const crashes = new Map<string, number>();
  function noteCrash(where: string, e: unknown) {
    const key = where + ': ' + (e instanceof Error ? e.message : String(e)), n = (crashes.get(key) ?? 0) + 1;
    crashes.set(key, n);
    if (n <= 3) console.error(`[Krümelbruch] Fehler (${where})`, e);
  }
  function frame(t: number) {
    requestAnimationFrame(frame);
    const away = awaySave.on && !document.hasFocus();
    if (!gate.pass(t, away ? Math.min(fpsCap.v || AWAY_FPS, AWAY_FPS) : fpsCap.v)) return;
    if (away !== game.quiet) { game.quiet = away; if (away) game.floaters.length = 0; }
    const w0 = performance.now();
    let dt = (t - lastT) / 1000;
    lastT = t;
    if (res.sample(dt)) fit();
    if (dt > 0.25) dt = 0.25;
    if (game.intro?.active) game.intro.tick(dt); // Runde 20: Intro beim ersten Start, das Spiel steht so lange still
    else if (game.hold) { // Runde 43: nach dem Kernbruch wartet der neue Lauf aufs Skillen
      if (isModalOpen()) holdSeen = true;
      else if (wartend) { wartend = false; wartendWeiter(game); }
      else if (holdSeen) { holdSeen = false; startHeldRun(game); }
    } else if (dt > 0 && !debug?.run(dt) && !tempoLauf(dt)) {
      const sdt = dt * game.timeScale; // Erster Eindruck: Zeitlupe bei wichtigen ersten Momenten
      const steps = Math.max(1, Math.min(8, Math.ceil(sdt / STEP - 0.01)));
      // Runde 47: ein Fehler in der Logik darf das Bild nicht anhalten (und umgekehrt)
      try { for (let i = 0; i < steps; i++) game.update(sdt / steps); } catch (e) { noteCrash('logik', e); }
    }
    if (!game.parkOpen) { // Runde 25: im Tiergarten-Gebiet ist die Welt verdeckt
      // Runde 43c: Licht über die Grafikkarte (weicher, farbig); sonst und im Leistungs-Modus der alte Weg
      const useGpu = !!gpu?.usable && getGpuLight() && !game.lite;
      game.gpuLights = useGpu ? [] : null;
      game.gpuRects = useGpu && GPU_PARTS ? [] : null;
      // Runde 44: farbige Lichtflecken der Licht-Ebene malt dann auch die Grafikkarte
      const lc = useGpu && game.layers.light ? game.layers.light.getContext('2d') : null;
      glowSink.ctx = lc; glowSink.list = lc ? [] : null;
      try { game.render(ctx); } catch (e) {
        // Runde 47: Abbruch mitten im Zeichnen lässt Verschiebung/Ausschnitt offen, sonst malt jedes weitere Bild versetzt darüber.
        // fit() setzt alle Leinwände frisch auf, Teilchen und Schwebe-Texte (häufigste Ursache) fallen weg.
        noteCrash('bild', e);
        game.dropEffects(); fit();
      } finally { glowSink.ctx = null; }
      const glows = glowSink.list; glowSink.list = null;
      const rects = game.gpuRects; game.gpuRects = null;
      const ok = useGpu && gpu!.render(canvas, parseFloat(canvas.style.width) || canvas.clientWidth, game.layers.dark!, game.layers.light ?? null, game.gpuLights!, game.viewW, game.viewH, 1, glows, rects, game.reliefLage());
      game.gpuLights = null;
      if (!ok && rects?.length) drawRects(ctx, rects); // Grafikkarte ging doch nicht: Teilchen in die Leinwand
      if (!ok) game.flattenLayers(ctx); // Dunkel/Licht in die Leinwand statt CSS-Überblendung (Leistung)
      if (gpu && gpu.active !== ok) gpu.show(ok);
    } else { game.unseen(); if (gpu?.active) gpu.show(false); }
    fpsMeter.frame(performance.now() - w0);
    guide.follow();
    const so = roll(shownOre, game.s.ore, dt);
    if (so !== shownOre) { shownOre = so; txt('ore', fmt(coinSplit(so).v)); }
    hudT += dt;
    if (hudT > 0.1) { hintBox.update(hudT); hudT = 0; hud(); updateAwaySummary(); }
  }
  // Runde 20 (Wunsch der Person): ganz neues Spiel = kleines Intro, der ankommende Krümel wird dein erster Arbeiter
  if (wantsIntro(s, !loaded)) startIntro(game, fit);
  hud();
  requestAnimationFrame(frame);

  // Versionsnummer steht in den Einstellungen (Runde 5: nicht mehr über dem Himmel); Hinweis, sobald auf dem Server eine neuere liegt
  // Wunsch der Person: neben der neuen Version steht immer auch die, die man gerade hat
  const updateBar = () => {
    let b = document.getElementById('updatebar') as HTMLButtonElement | null;
    if (!b) { b = document.createElement('button'); b.id = 'updatebar'; $('stage').appendChild(b); }
    return b;
  };
  const desktopUpd = onDesktopUpdate(st => {
    const old = document.getElementById('updatebar');
    // suchen/aktuell zeigt nur das Fenster „Nach Updates suchen“; die Leiste kommt erst, wenn es etwas gibt
    if (st.state === 'idle' || st.state === 'checking' || st.state === 'uptodate') { old?.remove(); return; }
    const b = updateBar();
    const have = `<span class="have">(du hast v${st.current})</span>`;
    if (st.state === 'downloading') {
      b.innerHTML = `<b>Update v${st.version}</b> ${have} · wird geladen … ${st.percent} %`;
      b.onclick = () => openUpdateWindow({ save });
    } else if (st.state === 'ready') {
      b.innerHTML = `<b>Update v${st.version} bereit!</b> ${have} · Klicken zum Neustarten (dein Spielstand bleibt)`
        + (st.kind === 'setup' ? ' · sonst beim nächsten Beenden' : '');
      b.onclick = () => { save(); installDesktopUpdate(); };
    } else {
      b.innerHTML = `<b>Update hat nicht geklappt</b> ${have} · Klicken für Grund und Download-Link`;
      b.onclick = () => openUpdateWindow({ save });
    }
  });
  if (!desktopUpd && !isSteam() && !DEMO) watchForUpdates(r => {
    const b = updateBar();
    b.innerHTML = `<b>Neue Version da!</b> v${r.version}${r.time ? ' · ' + r.time : ''} <span class="have">(du hast v${BUILD.version})</span> · Klicken zum Neuladen (dein Spielstand bleibt)`;
    b.addEventListener('click', () => { save(); resetting = true; reloadFresh(); });
  });
  // Ruhmeshalle aus dem Hauptmenü: öffnet, sobald Willkommens-/Update-Fenster zu sind
  const showFame = () => { if (isModalOpen()) setTimeout(showFame, 500); else openFameHall(game); };
  if (choice === 'fame') setTimeout(showFame, 900);
  // zum Testen in der Konsole und für automatische Tests
  if (!DEMO || import.meta.env.DEV) Object.assign(window, { game, dev: { UPGRADES, bulkCost, upgradeCost, openOnePack, panel, debug, gpu, autoPlay } });
}

start();
