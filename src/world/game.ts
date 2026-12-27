// Die laufende Spielwelt: Feld, Krümel, Nagelbrett, Kugeln, Effekte. Simuliert und zeichnet.
import { drawCrack } from './blockcrack';
import { aderAt, ROCK_SEED } from './orecalm';
import { earthCanvas } from './earthart';
import { beginSliceFrame, runAll, sliceValue, type Job } from './slicejob';
import { pace, startDelay } from '../data/stagger';
import { boosted } from '../data/specialcap';
import { WaterFlow } from './waterflow';
import { BoardHall } from './boardhall';
import { GLOW_BY_ID, skinTint, trailTint } from '../data/cosmetics';
import { drawSprite, ensureSheet, fallbackSheets, hasAnim, hasSheet, sheets } from '../assets';
import { RARITY, WORKERS, workerSheet } from '../data/cards';
import { mergeSize, splitWeights, mergeColor } from '../data/merge';
import { RELICS, relicLevel, rollRelic } from '../data/treasure';

const RELIC_BY_ID = new Map(RELICS.map(r => [r.id, r]));
import { Heroes } from './heroes';
import { fmt } from '../format';
import { matOf, setCloseness, sfx, wsfx } from '../sfx';
import type { GameState } from '../state';
import { computeStats, currentPackCost, type Stats } from '../stats';
import { buyCheapestKern, canKernbruch, kernDepth, kernStats } from '../data/progress';
import { DEMO, DEMO_DEPTH, demoHard, demoDone, demoNext, demoRepeat, setDemoHard } from '../data/demo';
import { rhythmBest } from '../data/rhythm';
import { PACK_METERS, sleepMats, UPGRADE_BY_ID } from '../data/upgrades';
import { AUTO_STAR_STALL, autoBuyIn } from '../data/autobuy';
const NO_STARS: ReadonlySet<string> = new Set();
import { keyMarks } from '../data/savegoal';
import { chalNoAuto, giveUpChallenge, startRule } from '../data/challenges';
import { autoEvery, automationOn, automationsActive, AUTOMATION_EVERY, checkUnlocks, isUnlocked, tailwind, type UnlockDef } from '../data/unlocks';
import { pegKind, pegLevel, pegLvMult, PEG_LV_MAX } from '../data/plinkofun';
import { BlockFx } from './blocks';
import { isBlockKind } from '../data/blocks';
import { BREAK_COLOR, BREAK_FX_BURST, BREAK_FX_PER_SEC, EXTRA_COLOR, breakStyle, bodyOf, nuggetCount, rimOf, shineOf, takeBreakFx, twinkleArm } from './breakfx';
import { CAMP_HOUSE } from './expedition2';
import { OreBodies } from './orebody';
import { Relics } from './relicdraw';
import { BLOCK, BRIDGE, DENSITY_ANIM, Field, GROUND_Y, LADDER, ORE_VALUE, oreAt, zoneIndex, ZONE_NOISE_SEED, EDGE_MIN_COLS, EDGE_PAD, SHAFT_COLS, SHAFT_ROWS, TRAMPOLINE, type SpecialChances } from './field';
import { bandTint, geoFor, softNoise } from './geology';
import { BoardArt } from './boardart';
import { Sky } from './sky';
import { villageNightVeil, VEIL_H, VEIL_MAX } from './dorfabend';
import { COSMOS_H, Cosmos, SPACE_Y } from './cosmos';
import { Stories } from './stories';
import { Weather } from './weather';
import { VillageFx } from './villagefx';
import { HAT_KINDS, Winterfest } from './winterfest';
import { STONE_CHANCE } from '../data/buildmats';
import { sprengMult } from '../data/werkhof';
import { openBuildingInfo, openVillagerCard } from '../ui/buildinginfo';
import { openFameHall } from '../ui/fame';
import { BIN_H, binBase, FIELD_GAP, PEG_DX, PEG_DY, PEG_R, RAIL_PERIOD, RAIL_SPAN, SKY } from './layout';
import { FC } from './fc';
import { coinSplit } from '../coins';
import { coinCanvas } from '../ui/coinart';
import { FX, fxN } from './fx';
import { CaveLife } from './cavelife';
import { MineDeco } from './minedeco';
import { Cozy } from './cozy';
import { Playground } from './playtime';
import { playOn, PLAY_MULT, PLAY_SEC, PLAY_WORK } from '../data/playtime';
import { RelicRun } from './relicrun';
import { OreChute } from './orechute';
import { Snug } from './snug';
import { DeepDetail } from './deepdetail';
import { Rockscape } from './rockscape';
import { DeepVista } from './deepvista';
import { Portals } from './portals';
import { PORTAL_HOP } from '../data/portals';
import type { Intro } from './intro';
import { cssRgba, glowMany, glowPx } from './glow';
import { DEPTH_SHADE, RockShade, SEAM_SAME, Seams, seamless } from './rockart';
import { ShadeLayer, isItemAnim, itemSheet, openEdgeCut, SIDE_L, SIDE_R, SIDE_U, SIDE_D, type ShadeCell } from './blockblend';
import { RockVariety } from './rockvariety';
import { FieldCache } from './fieldcache';
import { Fog } from './fog';
import { RectBatch } from './batch';
import { glow, glow as softGlow } from './glow';
import { LuckSystem } from './luck';
import { RaceGame } from './rennen';
import { Nahsicht } from './nahsicht';
import { DiceGame } from './wuerfel';
import { JackpotPot } from './jackpot';
import { PlinkoExtras, type Ball, type Peg } from './plinko';
import { DeepBoard } from './deepboard';
import { checkStrata, claimSeals, noteKernReached } from '../data/endgame';
import { claimMonuments, MON_TIERS } from '../data/denkmal';
import { BALL_BUNDLE, ballLoad, ballRate, computePlinkoStats, wroll, SPRING_STALL_BOOST, SPRING_STALL_SEC } from '../data/plinko';
import { curiosDa } from '../data/curios';
import { stubeBonus, stubeDue } from '../data/stubenkruemel';
import { AFK_AFTER, afkMult } from '../data/afk';
import type { StallInfo } from '../data/hints';
import { BOON_BY_ID, BOON_QUEUE, CHAIN_DMG, CHAIN_PENDING, STORM_DMG, THEME_BY_ID, VEIN_SIZE, bestBoon, bestTheme, boonDue, boonStats, hardId, newBoons, rollBoons, rollThemes, setDone, setsOf, themeDue, type BoonState } from '../data/boons';
import { oreTxt } from '../coins';
import { ETAPPEN, ETAPPE_FEIER, etappenLohn, hatEtappen, stepEtappen } from '../data/etappen';
import { adaptFrom, adaptMult, newBreaker, stepBreaker, breakerMult, BREAKER_ORE_SECS, BREAKER_WAIT, type Breaker } from '../data/breaker';
import { bruchStart, renderDecken } from './decken';
import { renderMuerb } from './muerb';
import { FARBE_FELS, FARBE_WAND, renderTraum, traumFarbe, traumLicht } from './traumwelt';
import { Klopfstelle } from './klopf';
import { Urfest } from './urfest';
import { DECKEN, etappeBroeckelt, etappeFund, FUND_MARKEN, fundEbene, regung, type Fund, geschenkVon, traumWeich, deckeMult, deckenDurch, rissMult, rissStep, urgestein, deckenLage, deckenLegen, deckenPruefen, HINTER, SCHLAF, SLIM } from '../data/schlank';
import { breakerState, clock, KERN_WALL_SEC } from '../data/wall';
import { Meister } from './meister';
import { KLEIN_LICHT, KLEIN_RING, KRIT_WORT_BIS, Wucht } from './wucht';
import { Wurm } from './wurm';
import { Klang } from './klang';
import { Geode } from './geode';
import { OrtDing } from './ortding';
import { Gaeste } from './gaeste';
import { KNACK } from '../data/gaeste';
import { DING } from '../data/ortding';
import { Dorfrunde } from './dorfrunde';
import { betrete, ETAPPE, etappeVon, karteOpen, newKarte, ORT_BY_ID, ortChances, type OrtDef, type OrtId } from '../data/stollenkarte';
import { Aoe } from './aoe';
import { LifeKinds } from './lifekinds';
import { TOOL_KINDS, TOOL_TIERS, swingFrame, toolTier } from '../data/tooltiers';
import { CRUST_VALUE, RUBBLE_VALUE, ZONE_GLOW, ZoneFx } from './zones';
import { ZONE_BY_ORE } from '../data/zones';
import { blockHelp, blockLabel } from '../data/blockinfo';
import { DigPlans, type DigPlan } from './digplans';
import { Builder } from './build';
import { handLate } from '../data/hand';
import { EXP_START_WOOD, MARK_DMG } from '../data/build';
import { Expedition } from './expedition';
import { Scenery, deepRock } from './scenery';
import { ReliefKarte, artVon } from './relief';
import type { ReliefLage } from './gpulight';
import { Blitze, funkt } from './blitz';
import { Village, type EnvProp } from './village';
import { goldArrow, hoverFrame, pixelDisc, shadeHex } from './marks';
import { WildPets } from './wildpets';
import { Surface } from './surface';
import { Ambience, h3 } from './ambience';
import { Monsters } from './monsters';
import { Cinema } from './cinema';
import { Zoo } from './zoo';
import { Curios } from './curios';
import { Drusen } from './drusen';
import { WeltLook } from './weltlook';
import { WeltOben } from './weltoben';
import { WeltRegelWelt } from './weltregel';
import { Rewards, STALL_XP_AFTER } from './rewards';
import { drawPixelLine, drawPixelRing, pulseSpan } from './pixelfx';
import { WORD_CREW, WORD_MAX_SEC, WORD_REST, nameFits, thinCrowd } from './crowd';
/** Sicherheitsnetz (Runde 10): nach so vielen Sekunden ohne neue Tiefe stürzen die letzten paar Blöcke einer Ebene ein. */
export const COLLAPSE_AFTER = 2700, COLLAPSE_MAX = 8;
/** Runde 41: ab so vielen Sekunden Stillstand werden unerreichbare Blöcke versiegelt (Field.sealStuck). */
export const STUCK_SEAL_AFTER = 300;
/** Ruhiger Anfang: so viele Spiel-Sekunden lang nur Wichtiges in der Meldungs-Spur (Runde 39). */
export const CALM_START_SEC = 600;
/** Sekunden nach dem Ende des Kino-Modus, in denen eine Kamera-Fahrt nicht an die alte Kino-Stelle zurückfährt (Klick beendet das Kino kurz vor dem Kauf). */
export const CINE_RETURN_GAP = 1.5;
import { noteMoment } from '../data/recap';
import { addFame, displayName } from '../data/fame';
import { HELD_BY_ID, HELD_IDS, heldDue, chainCells, type Held } from '../data/helden';
import { outlined } from './label';
/** Runde 38: Helden-Krümel (data/helden.ts) – je Held genau ein Krümel. */
const HERO_KINDS = new Set<string>(HELD_IDS);

export type KKind = 'normal' | 'bohr' | 'saeger' | 'spreng' | 'magier' | 'hammer' | 'maulwurf' | 'fackler' | 'sammler'
  | 'geist' | 'frost' | 'trommler' | 'glueck' | 'wirbel' | 'sucher'
  | 'riese' | 'flitzer' | 'knirps' | 'dicker' | 'glieder' | 'jaeger'
  | 'kristall' | 'glut' | 'lanze' | 'stern' | 'schatten'
  | 'pilz' | 'imker' | 'spiegel' | 'flausch'
  | 'mond' | 'phoenix' | 'uhrwerk'
  | 'igel' | 'wolke' | 'laterne' | 'golem'
  | 'oma' | 'bruno' | 'pip' | 'mo';
const KIND_MULT: Record<KKind, number> = {
  normal: 1, bohr: 1.5, saeger: 1.5, spreng: 1.5, magier: 3, hammer: 2, maulwurf: 2, fackler: 1.2, sammler: 2,
  geist: 2.5, frost: 1.2, trommler: 0.8, glueck: 1, wirbel: 1.2, sucher: 1.5,
  riese: 4, flitzer: 0.8, knirps: 0.6, dicker: 2.5, glieder: 2, jaeger: 1,
  kristall: 2, glut: 2, lanze: 2.5, stern: 3, schatten: 4,
  pilz: 2, imker: 1.5, spiegel: 3, flausch: 1.8,
  mond: 3, phoenix: 3, uhrwerk: 2,
  igel: 1.3, wolke: 1.5, laterne: 2, golem: 4,
  oma: HELD_BY_ID.oma.mult, bruno: HELD_BY_ID.bruno.mult, pip: HELD_BY_ID.pip.mult, mo: HELD_BY_ID.mo.mult,
};
/** Lauf-Tempo und Biss-Takt je Art (1 = normal). Flitzer-Tempo kommt aus den Stats (Turbo-Sohlen). */
const KIND_SPEED: Partial<Record<KKind, number>> = { riese: 0.6, dicker: 0.65, knirps: 1.1, glieder: 1.4, lanze: 1.1, schatten: 1.2, golem: 0.7, igel: 1.1, oma: 0.85, mo: 0.75, pip: 1.15 };
const KIND_BITE: Partial<Record<KKind, number>> = { riese: 1.5, dicker: 1.2, flitzer: 0.75, knirps: 0.9 };
/** Klettern: Knirpse sind die besten Kletterer, Dicke und Riesen die schlechtesten. */
const KIND_CLIMB: Partial<Record<KKind, number>> = { knirps: 1.7, flitzer: 1.3, glieder: 1.4, riese: 0.8, dicker: 0.7 };
// Platzhalter für die neuen Arbeiter-Sheets, bis der Grafik-Thread sie liefert (auch für Karten-Bilder)
for (const w of Object.values(WORKERS)) if (w.fallback) {
  fallbackSheets[w.sheet] = { sheet: w.fallback, tint: w.tint, scale: w.scale };
  fallbackSheets[w.sheet + '_shiny'] = { sheet: w.fallback + '_shiny', tint: w.tint, scale: w.scale };
}
/** Was ein Krümel oben im Dorf macht, wenn er gerade nichts zu graben hat oder Pause macht. */
/** Runde 13 (nur Optik): kleine Ruhe-Animationen statt `idle`, fest per Hash je Krümel und 3-s-Fenster (keine Zufallszahlen). */
const FIDGETS = ['yawn', 'scratch', 'shake', 'hum', 'peek', 'nod', 'sneeze']; // Runde 42: umschauen, einnicken, niesen
/** Fortbewegungs-Animationen: Wechsel zwischen ihnen erst nach ANIM_HOLD s (kein Flackern an Wegpunkten). */
const LOCO_ANIMS = new Set(['walk', 'walk_tired', 'flee', 'run', 'hop', 'idle', 'look', 'climb', 'hover', 'phase', 'mwalk']);
/** Schritt-Animationen: laufen im Takt der Schritte statt fest, aber gedeckelt (schnelle Krümel trippeln nicht hektisch). */
const STRIDE_ANIMS = new Set(['walk', 'walk_tired', 'flee', 'run', 'hop', 'climb', 'mwalk']);
/** Runde 33: Mythische Krümel – Aura (Farbe, Radius) und Funken in Artfarbe, nur Optik. */
const MYTHIC_AURA: Partial<Record<KKind, { rgb: string; r: number; sparks: string[]; rise: number }>> = {
  mond: { rgb: '170,190,255', r: 13, sparks: ['#dfe6ff', '#a8b8f0', '#c8b8ff'], rise: -6 },
  phoenix: { rgb: '255,130,60', r: 13, sparks: ['#ffd07a', '#ff8a3a', '#ff5a3a'], rise: -22 },
  uhrwerk: { rgb: '240,196,110', r: 12, sparks: ['#ffe2a0', '#d8a84a', '#b8c0c8'], rise: -10 },
};
export const ANIM_HOLD = 0.22, WALK_REF = 55, STRIDE_MIN = 0.6, STRIDE_MAX = 1.25, STEPS_PER_SEC = 4;
/** Tempo-Faktor der Schritt-Animation (rein, getestet). */
export function strideRate(speed: number): number { return clamp(speed / WALK_REF, STRIDE_MIN, STRIDE_MAX); }
/** Runde 27 (nur Optik): Umdrehen erst nach FACE_HOLD s, Anlauf-Stauchen, Tragen mit schwereren Schritten. */
export const FACE_MIN_VX = 8, FACE_HOLD = 0.1, START_SQUASH = 0.08, CARRY_STRIDE = 0.85;
/** Graben: Ausschlag 0..1 über die Biss-Zeit p (1 = gerade getroffen, 0 = vorbei), weich hin und zurück (rein, getestet). */
export function lungeCurve(p: number): number { const q = clamp(p, 0, 1); return Math.sin((1 - q) * Math.PI) * (q > 0 ? 1 : 0); }
/** Beim Ausruhen/Sitzen/Schlafen langsam atmen: kleiner Auf-und-ab in Welt-Pixeln (rein, getestet). */
export function restBreath(anim: string, t: number, phase: number): number {
  if (!/^(rest|sleep|sit|tired)/.test(anim)) return 0;
  return -(0.5 + 0.5 * Math.sin(t * BREATH_RATE + phase * 2.3)) * BREATH_AMP;
}
export const BREATH_RATE = 2.1, BREATH_AMP = 0.6;

export function fidget(phase: number, t: number, has: (n: string) => boolean): string {
  const win = Math.floor(t / 3 + phase * 7.1);
  if (h3(phase * 3.7, win) > 0.22) return 'idle';
  const a = FIDGETS[Math.floor(h3(phase * 1.9, win + 11) * FIDGETS.length) % FIDGETS.length];
  return has(a) ? a : 'idle';
}

type IdleAct = '' | 'stroll' | 'sit' | 'nap' | 'stand' | 'stretch' | 'look' | 'wave' | 'juggle' | 'snack' | 'dance' | 'kick';
// nur Optik: was ein Krümel ohne Arbeit im Dorf macht (Gewichte)
const IDLE_ACTS: [IdleAct, number][] = [['stroll', 30], ['sit', 18], ['stand', 10], ['look', 8], ['stretch', 8], ['nap', 10], ['wave', 5], ['juggle', 5], ['snack', 6], ['dance', 4], ['kick', 4]];
export const KIND_NAME: Record<KKind, string> = {
  normal: 'Krümel', bohr: 'Bohrer', saeger: 'Säger', spreng: 'Sprenger', magier: 'Blitzer', hammer: 'Hammer', maulwurf: 'Maulwurf',
  fackler: 'Fackler', sammler: 'Sammler', geist: 'Geist', frost: 'Frost', trommler: 'Trommler', glueck: 'Glückspilz', wirbel: 'Wirbel', sucher: 'Schatzsucher',
  riese: 'Riese', flitzer: 'Flitzer', knirps: 'Knirps', dicker: 'Dicker', glieder: 'Gliedermann', jaeger: 'Jäger',
  kristall: 'Kristall', glut: 'Glut', lanze: 'Lanze', stern: 'Sternkind', schatten: 'Schatten',
  pilz: 'Pilz', imker: 'Imker', spiegel: 'Spiegel', flausch: 'Flausch',
  mond: 'Mond', phoenix: 'Phönix', uhrwerk: 'Uhrwerk',
  igel: 'Igel', wolke: 'Wolke', laterne: 'Laterne', golem: 'Golem',
  oma: 'Heldin', bruno: 'Held', pip: 'Heldin', mo: 'Held',
};
const VOICE: Record<KKind, number> = {
  normal: 1, bohr: 0.8, saeger: 1.1, spreng: 0.9, magier: 1.3, hammer: 0.7, maulwurf: 0.75, fackler: 1.05, sammler: 1.2,
  geist: 1.5, frost: 1.15, trommler: 0.85, glueck: 1.25, wirbel: 1.4, sucher: 0.95,
  riese: 0.55, flitzer: 1.35, knirps: 1.8, dicker: 0.6, glieder: 0.5, jaeger: 0.9,
  kristall: 1.6, glut: 0.85, lanze: 0.95, stern: 1.45, schatten: 0.65,
  pilz: 1.1, imker: 1.0, spiegel: 1.35, flausch: 1.55,
  mond: 1.7, phoenix: 1.2, uhrwerk: 0.9,
  igel: 1.3, wolke: 1.45, laterne: 1.05, golem: 0.5,
  oma: 1.15, bruno: 0.7, pip: 1.5, mo: 0.45,
};
/** Charakterzüge: jeder Krümel bekommt beim Schlüpfen zufällig einen (oder keinen). */
type Trait = '' | 'fleissig' | 'flink' | 'stark' | 'traeumer' | 'mutig' | 'gierig';
const TRAITS: Trait[] = ['', '', '', '', 'fleissig', 'flink', 'stark', 'traeumer', 'mutig', 'gierig'];
export const TRAIT_NAME: Record<Trait, string> = { '': '', fleissig: 'fleißig', flink: 'flink', stark: 'stark', traeumer: 'verträumt', mutig: 'mutig', gierig: 'gierig' };
const MAX_BALLS = 260;

const ENV_W = 150;
/** Extra Himmel über dem Dorf (Runde 5: „oben mehr sehen“). */
const CAM_SKY = 100;
/** Wie weit (Anteil der Bildbreite/-höhe) man frei über den Rand schauen darf, ohne Zurückfedern. */
const CAM_FREE = 0.3;
/** Im All wird der Nacht-Schleier über SPACE_CLEAR_H Welt-Pixel zu diesem Anteil weggenommen (Runde 36). */
const SPACE_CLEAR = 0.75, SPACE_CLEAR_H = 320;
/** Kleinster Zoom: etwas weiter raus als „ganze Szene“. */
const ZOOM_MIN = 0.7;
const SHINY_MULT = 3;
const PLINKO_SOFT = 20;

export interface Krumel {
  /** Runde 38 (nur Optik): Zeit bis zum nächsten Satz eines Helden */
  sayT?: number;
  /** Runde 38 (nur Optik): Kopf-Lage des zuletzt gemalten Bildes, für Fähnchen und Namen der Helden */
  headX?: number; headY?: number;
  kind: KKind; weight: number; shiny: boolean;
  x: number; y: number; vx: number; vy: number;
  target: number; tx: number; ty: number; sx: number; sy: number;
  mining: boolean; t: number; zapT: number; phase: number; bite: number; hop: number;
  hits: number;
  path: number[]; pi: number;   // Wegpunkte (x, y, x, y, ...) durch offene Gänge
  rest: number; restMax: number; energy: number; // Pause/Schlaf und Arbeitszeit bis zur nächsten Müdigkeit
  placing?: boolean;
  /** Runde 12 (nur Optik): Sitzplatz am Lagerfeuer/Rastplatz in einer Pause (NaN = keiner) und wo die Wärme ist */
  seat?: number; seatFire?: number;
  /** Runde 36 (nur Optik): Tätigkeit an einer Fels-Szene (sitzen, hämmern, graben, staunen …), Höhe dort, Takt */
  seatAct?: import('./rocktops').SceneAct; seatLift?: number; seatSwing?: number;
  /** break = Pause oben im Dorf (kein Bett frei) */
  /** dead = liegt auf dem Friedhof, flee = rennt vor einem Monster weg (Runde 3, world/monsters.ts) */
  mode: 'work' | 'tobed' | 'sleep' | 'break' | 'dead' | 'flee' | 'carry'; house: number; rested: number; warm: number; biteN: number; vari: number;
  plan?: DigPlan; // Runde 17: Grab-Vorhaben (Tunnel, Schacht, Treppe, Höhle)
  lastCell: number; dirX: number; dirY: number; // zuletzt abgebauter Block und Grabrichtung
  lastOre?: string; // Material des zuletzt abgebauten Blocks (Runde 6: Krümel bleiben gern beim Gleichen)
  /** Portal-Sprung (Runde 13): Wegpunkt, an dem gesprungen wird, zu welchem Weg das gehört, Restzeit, schon gewechselt */
  tpAt?: number; tpPath?: number[]; tpT?: number; tpJ?: boolean;
  /** Runde 16 (nur Optik): Werkzeug-Schwung – letzter gesehener Biss-Wert und Zeit des letzten Aufschlags */
  toolB?: number; toolHit?: number;
  hardLimit: number; retryT: number; // ab dieser Härte ist ein Block zu hart für ihn; Wartezeit bis zur nächsten Wegsuche
  stuckN?: number; stubborn?: boolean; // findet nichts mehr: beißt sich dann stur auch durch zu harte Blöcke (langsam)
  trait: Trait;
  drum: number; frenzy: number; rage: number; // Anfeuern (Trommler), Eifer-Fieber, Wut: Restzeit in s
  spin: number; spinT: number;                // Wirbel: Restdauer der Drehung, Takt der Treffer
  passCell: number;                           // Geist: zuletzt durchschwebter Block
  party: number;                              // kurz jubeln (Jackpot, Giga, Schatz)
  toss?: number;                              // Runde 21: wirft gerade Erz in die Rutsche (nur Optik)
  cast?: number;                              // Runde 11: Tiefen-Krümel zeigen kurz ihre Fähigkeit (Animation 'cast')
  idle: IdleAct; idleT: number; idleX: number; // Dorf-Leben: sitzen, schlafen, herumstehen, bummeln
  breakT: number;                             // Restzeit der Dorf-Pause
  stare: number;                              // Gliedermann: bleibt stehen und starrt (s)
  scare?: number; fleeSeen?: boolean;         // Runde 12 (nur Optik): kurzer Schreck mit großen Augen (Animation 'scared')
  climbing: boolean;                          // gerade an Seil oder Wand am Klettern
  deadT?: number;                             // Restzeit im Grab (s)
  hunt?: number;                              // Jäger: Takt für Wegsuche und Schwerthiebe
  huntOn?: boolean;                           // Jäger: gerade auf Monsterjagd
  boing?: number;                             // Trampolin-Schwung nach oben (Restzeit s)
  // nur Darstellung (render): Füße auf dem Boden, Lande-Stauchen, Schritt-Staub
  gv?: number; sq?: number; wasG?: boolean; stepN?: number;
  /** nur Optik: gezeigte Animation, wie lange schon, eigene Animations-Uhr */
  aKey?: string; aAge?: number; aT?: number;
  /** nur Optik (Runde 27): Blickrichtung mit kurzer Verzögerung, Stärke des Stauchens, war in Bewegung */
  face?: number; faceT?: number; sqA?: number; wasMoving?: boolean;
  wing?: number; tilt?: number;              // nur Optik: Flatter-Flügel (0 = eingeklappt, 1 = offen), Schräglage im Flug
  /** Runde 34 Spielecke: spielt gerade (Pause über `rest`), Arbeitszeit bis zur nächsten Spielpause (s) */
  playing?: boolean; playIn?: number;
  /** nur Optik: Mitte der Spielecke (NaN = spielt an Ort und Stelle), Platz in der Reihe, Ziel-x */
  playX?: number; playN?: number; playGo?: number;
}
type PartKind = 'dot' | 'ring' | 'flash' | 'smoke' | 'home' | 'sprite' | 'frag' | 'chunk' | 'twinkle';
type HudTarget = 'ore' | 'shard' | 'store';
interface RockPat { key: string; pat: CanvasPattern | null; rows: number; job: Job<HTMLCanvasElement> | null; jobKey: string }
interface Part {
  k: PartKind; x: number; y: number; vx: number; vy: number; life: number; max: number;
  color: string; size: number; grav: number; sprite?: string; target?: HudTarget;
  /** 'frag': Ausschnitt aus einem Sprite-Sheet [Sheet, Quell-x, Quell-y] (Bruchstück eines Blocks) */
  src?: [string, number, number];
  /** Runde 40 (nur Optik): Boden, auf dem Brocken aufprallen (Welt-y), Rückprall 0–1; liegt danach still */
  floor?: number; bounce?: number;
  /** 'chunk': Höhe (sonst = size), dunkler Rand, Glanz-Pixel; tw = beim ersten Aufprall kurz funkeln (Erz-Nugget) */
  h?: number; rim?: string; shine?: string; tw?: boolean;
}
interface Floater {
  x: number; y: number; text: string; color: string; life: number; size: number;
  /** gebündelt: so viele gleiche Texte/Zahlen stecken drin; val = Summe der Zahlen; pre/suf = Text davor/danach */
  n: number; val?: number; pre?: string; suf?: string;
  /** Runde 31: so weit (Bildschirm-Pixel) ist der Text schon nach oben ausgewichen */
  lift?: number;
  /** Münzstufe der Zahl (0 = normales Erz): Icon hinter dem Text */
  coin?: number;
  /** kurzer „Plopp“ beim Dazukommen (1 → 0) */
  pop: number;
  /** Wort-Text auf dem Nagelbrett (Runde 27: höchstens BOARD_WORDS gleichzeitig) */
  board?: boolean;
}

interface Bolt { x1: number; y1: number; x2: number; y2: number; life: number; color: string; straight?: boolean; w?: number; max?: number; pts?: number[] }

const ORE_COLOR: Record<string, string> = {
  stone: '#a9a6b8', copper: '#d99a6c', crystal: '#9ad7e0', stardust: '#b6a2e0',
  hardstone: '#8a7fa8', obsidian: '#6a4fa0', coin: '#ffd166',
  gold: '#f0d070', bomb: '#e8925a', shard: '#e7a6c8', laser: '#ff5ad8', treasure: '#f0d070', ultra: '#ffffff',
  bernstein: '#ffb347', jade: '#5fd38a', saphir: '#5aa0ff', rubin: '#ff4f6d', leerkristall: '#b98cff', sonnenstein: '#ffd23f', rubble: '#b89a7a', crust: '#5a3a32',
};
/** Sonderblöcke, deren Bröckchen die Farbe des Gesteins haben */
const NO_OWN_COLOR = new Set<string>(['treasure', 'ultra', 'cage', 'amber', 'burrow', 'curio', 'urdruse']);
const rnd = Math.random;
// Grafik-Runde 1: Funkeln auf Erz, Pflanzen an der Oberfläche, Höhlen-Deko je Tiefe
/** Runde 14: Zwischenspeicher für ruhende Blöcke (zum Vergleichen im Browser abschaltbar: ?feldcache=0) */
/**
 * Runde 25 (Gesamtbild ruhiger): Treffer-Blitz hellt den Block auf, statt ihn flach weiß zu übermalen
 * (viele graben gleichzeitig → vorher lauter flache helle Kacheln). Textur bleibt sichtbar, Kante 1 px weicher.
 */
const hitTiles = new Map<number, HTMLCanvasElement>();
/** Runde 53: Stärke des Treffer-Lichts je Pixel-Abstand zum Blockrand (Rand 0, Mitte am hellsten, kein Weiß). */
const HIT_EDGE = [0, 0.04, 0.08, 0.12, 0.15, 0.17, 0.18];
/** Leistung: Rand (0,16) und Mitte (0,16 + 0,14) einmal je Größe als Bild, je Treffer 1 Aufruf statt 2. */
function hitTile(size: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  let c = hitTiles.get(size);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d')!;
    // Runde 53 (Paket Mine: helle Kachelrahmen um grabende Krümel): früher ein volles helles Quadrat mit harter Kante.
    // Da Krümel ständig zuschlagen, blieb der Block dauerhaft als helle Kachel stehen. Jetzt warmes Licht, das zur Mitte
    // in Pixel-Stufen zunimmt; Rand und Ecken bleiben unberührt, also kein Rahmen.
    const id = x.createImageData(size, size), px = id.data, edge = HIT_EDGE.length - 1;
    for (let yy = 0; yy < size; yy++) for (let xx = 0; xx < size; xx++) {
      const ex = Math.min(xx, size - 1 - xx), ey = Math.min(yy, size - 1 - yy);
      const d = Math.min(ex, ey, Math.max(0, ex + ey - 2)) * (16 / size);
      const a = HIT_EDGE[Math.min(edge, Math.floor(d))];
      const k = (yy * size + xx) * 4;
      px[k] = 255; px[k + 1] = 222; px[k + 2] = 170; px[k + 3] = Math.round(a * 255);
    }
    x.putImageData(id, 0, 0);
    hitTiles.set(size, c);
  }
  return c;
}
function hitGlow(ctx: CanvasRenderingContext2D, fl: number, L: number, T: number, size: number) {
  const op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  const tile = hitTile(size);
  if (tile) {
    ctx.globalAlpha = Math.min(1, fl);
    ctx.drawImage(tile, L, T);
  } else {
    ctx.fillStyle = '#ffdeaa';
    ctx.globalAlpha = fl * 0.12;
    ctx.fillRect(L + 3, T + 3, size - 6, size - 6);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = op;
}
/**
 * Runde 53 (nur Optik): Die Tiefen-Dunkelheit des Felds läuft daneben in `DIM_STEPS` Streifen aus. Vorher endete sie genau
 * am Feldrand, das gab weit unten eine schnurgerade senkrechte Kante zur Fels-Kulisse. Nutzt den gesetzten `fillStyle`.
 */
const DIM_STEPS = 20, DIM_W = 6;
function dimBeside(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, h: number, w: number) {
  const a0 = ctx.globalAlpha;
  for (let n = 0; n < DIM_STEPS; n++) {
    const k = 1 - (n + 0.5) / DIM_STEPS;
    ctx.globalAlpha = a0 * k * k * (3 - 2 * k);
    ctx.fillRect(x0 - (n + 1) * w, y, w, h);
    ctx.fillRect(x1 + n * w, y, w, h);
  }
  ctx.globalAlpha = a0;
}
/** Runde 25: Erd-Zungen nehmen ihr Muster so viele Pixel weiter oben (dort ist sicher Erde, nicht schon Feld-Gestein). */
const LIP_SAMPLE = 0; // Runde 47: das Erdreich reicht jetzt selbst unter die Feld-Oberkante (EARTH_MIN), Zungen schließen nahtlos an
/** Wörter, die bei jedem Treffer kommen können (Runde 53: mit großer Mannschaft mit Pausen). */
const BATTLE_WORDS = new Set(['KRIT!', 'COMBO!', 'GRRR!']);
/** Runde 25: höchstens so viele kleine Wort-Schwebetexte im Umkreis (Bildschirm-Pixel). */
const FLOAT_CROWD_R = 240, FLOAT_SAME_R = 220, FLOAT_WORD_GROW = 1.5;
/** Runde 35 (Bewertung: Schwebe-Texte überladen das Feld): kleine Wörter höchstens 1 im Umkreis, mittlere (GIGA, LASER …)
 *  höchstens FLOAT_MID_CROWD im Umkreis FLOAT_MID_R, im ganzen Bild höchstens FLOAT_SCREEN_WORDS frische Wörter.
 *  Große Momente (ab FLOAT_BIG) zeigen sich immer. Zahlen erst ab Zoom FLOAT_NUM_ZOOM (nah dran), große Summen ab FLOAT_BIG immer. */
export const FLOAT_SMALL_CROWD = 1, FLOAT_MID_CROWD = 1, FLOAT_MID_R = 360, FLOAT_SCREEN_WORDS = 3, FLOAT_BIG = 11, FLOAT_NUM_ZOOM = 3, FLOAT_NUM_R = 110;
/** Runde 27 (Wunsch der Person: „gemütlich und dunkel, keine Flashbangs“): Deckkraft kurzer Lichtblitze, Linien-Blitze und Explosions-Bild. */
/** Runde 29: Frost-Schleier über Blöcken ruhiger. */
export const FROST_ALPHA = 0.7;
/** So breit (px) ist der Reif an jeder Kante im Bild fx_frost höchstens (tools/sprites_welten54.py). */
const FROST_RIM = 5;
/** Runde 29: Deckkraft des Laser-Kreuzes. */
export const LASER_ALPHA = 0.55;
export const FLASH_ALPHA = 0.5, BOLT_ALPHA = 0.8, BOOM_ALPHA = 0.8, SPLASH_TINT = 0.12;
/** Runde 31: Blitze bis BOLT_SHORT px als ganze Pixel-Linie, längere nur als wandernder Funke von BOLT_DASH px. Laser-Strahl LASER_REACH Blöcke weit sichtbar. */
export const BOLT_SHORT = 40, BOLT_DASH = 14, LASER_REACH = 4, RING_ALPHA = 0.55;
/** Runde 28: „zu hart“-Aufleuchten ruhiger: Schein und Bild gedämpft, Schein nicht mehr additiv. */
export const DENY_GLOW = 0.22, DENY_SPRITE = 0.6;
/** Helle Blitz-Farbe gemütlich machen: Weiß wird warm-lila, sehr helle Töne etwas gedämpft (rein, als „r,g,b“). */
export function cozyRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
  const hi = Math.min(r, g, b) / 255;            // 1 = reines Weiß, 0 = gesättigt
  const k = 0.12 + 0.18 * hi;                    // so viel zum warmen Lila ziehen
  const mix = (v: number, t: number) => Math.round(v + (t - v) * k);
  return `${mix(r, 214)},${mix(g, 176)},${mix(b, 206)}`;
}
/** Runde 27 (ruhiges Brett): Wörter wie „WÜRFEL ×4!“ höchstens so viele gleichzeitig auf dem Brett und höchstens so groß */
export const FACH_ZAHLEN = 2;
export const BOARD_WORDS = 2, BOARD_WORD_SIZE = 7;
const FIELD_CACHE = typeof location === 'undefined' || !/[?&]feldcache=0/.test(location.search);
/** Runde 22: Blöcke ohne Kachel-Raster (`?bloecke=0` = altes Aussehen zum Vergleich) */
const BLOCK_BLEND = typeof location === 'undefined' || !/[?&]bloecke=0/.test(location.search);
const fieldIds = new WeakMap<object, number>();
let fieldIdNext = 1;
function fieldId(f: object): number { let n = fieldIds.get(f); if (!n) { n = fieldIdNext++; fieldIds.set(f, n); } return n; }
/** Sonderblöcke, die nur ein Bild haben (keine eigene Zeichnung mit Schloss/Balken/Schutt): dürfen in den Zwischenspeicher */
function cachedSpecial(sp: string): boolean { return sp !== 'tree' && sp !== 'rubble' && sp !== 'crust' && !isBlockKind(sp); }
const veinIds = new Map<string, number>();
function veinId(v: string): number { if (!v) return 0; let n = veinIds.get(v); if (n === undefined) { n = veinIds.size + 1; veinIds.set(v, n); } return n; }
const SPARKLY_ORE = new Set(['coal', 'copper', 'iron', 'crystal', 'gold', 'emerald', 'stardust', 'shard']);
/** Eigenleuchten von Erz und Gestein: Farbe (rgb), Stärke, nur jeder n-te Block (Gestein). Kohle bleibt matt. */
const ORE_GLOW: Record<string, [string, number, number]> = {
  copper: ['255,150,90', 0.7, 1], iron: ['200,208,240', 0.45, 1], crystal: ['110,240,255', 1, 1], gold: ['255,208,90', 1, 1],
  emerald: ['90,255,150', 1, 1], stardust: ['190,140,255', 1, 1],
  magma: ['255,110,50', 0.8, 3], obsidian: ['170,90,255', 0.45, 5],
  shard: ['255,110,200', 1, 1], coin: ['255,214,102', 0.9, 1], gold_special: ['255,224,130', 1, 1],
};
/** Kantenlicht: Fels, der an einen Gang grenzt (oben = begehbare Kante, Seiten, Unterseite). */
const RIM_TOP2 = 'rgba(255,236,208,0.08)';
/** Runde 42: Volumen frei stehender Blöcke, untere 8 px in 2-px-Stufen dunkler (von oben nach unten). */
const VOLUME_STEPS = ['rgba(8,3,18,0.05)', 'rgba(8,3,18,0.09)', 'rgba(8,3,18,0.13)', 'rgba(8,3,18,0.18)'];
const RIM_TOP = 'rgba(255,236,208,0.30)', RIM_SIDE = 'rgba(214,196,255,0.15)',
  // Runde 22 (Bewertung: Tiefe wirkt unruhig): ab CALM_DEPTH zartere Kanten, damit nicht jede Block-Stufe hell umrandet ist
  RIM_TOP_CALM = 'rgba(255,236,208,0.17)', RIM_TOP2_CALM = 'rgba(255,236,208,0.04)', RIM_SIDE_CALM = 'rgba(214,196,255,0.07)', RIM_UNDER = 'rgba(5,2,12,0.5)', RIM_AO = 'rgba(5,2,12,0.26)';
/** Ab dieser Tiefe (m) ist der Untergrund ruhiger: Erz im Fels leuchtet nur noch an offenen Kanten, Gestein seltener, Lichthöfe kleiner. */
export const CALM_DEPTH = 120;
/** Leuchtet ein Block? Rein für den Test. In der ruhigen Tiefe leuchtet im Fels nur noch jeder 4. (reich: jeder 2.) Block; exposed = am Gang, rich = Sonderblock/dicke Ader, step = nur jeder n-te Block (Gestein). */
export function glowsAt(calm: boolean, exposed: boolean, rich: boolean, hh: number, step: number): boolean {
  if (calm && !exposed && (hh >>> 6) % (rich ? 2 : 4) !== 0) return false;
  return hh % (step * (calm && step > 1 ? 2 : 1)) === 0;
}
const FLORA = ['tuft', 'tuft', 'tuft_tall', 'flower_pink', 'flower_gold', 'flower_blue', 'rock', 'bush', 'shroom_red', 'reeds', 'clover_patch'];
const DIRS: [number, number][] = [[0, 1], [-1, 0], [1, 0], [0, -1]];
/** Werte gleichmäßig auf 0 abklingen lassen (Runde 45: eigene Funktion, viel schneller als in `update`). */
function fadeAll(a: number[], d: number) { for (let i = 0; i < a.length; i++) if (a[i] > 0) a[i] = Math.max(0, a[i] - d); }
/** Abgelaufene Einträge an Ort und Stelle entfernen (kein neues Feld je Bild). */
function dropDead(a: { life: number }[]) {
  let n = 0;
  for (let i = 0; i < a.length; i++) { const e = a[i]; if (e.life > 0) { if (n !== i) a[n] = e; n++; } }
  a.length = n;
}
const DIR_X = [0, -1, 1, 0], DIR_Y = [1, 0, 0, -1]; // gleiche Reihenfolge wie DIRS
/** Krümel-Fokus (Runde 6): Bonus für gleiches Erz und angefangene Blöcke, Strafe für Gedränge. */
const FOCUS_SAME = 2.5, FOCUS_STARTED = 1.5;
// Runde 11 (Wunsch „Krümel klumpen zu sehr“): schon der zweite Krümel am selben Block kostet, Nachbarn zählen in alle 8 Richtungen,
// und die Wegsuche schaut sich mehr Blöcke an (CROWD_WANT), damit es überhaupt freie Alternativen gibt.
const CROWD_FREE = 1, CROWD_CELL = 4, CROWD_NEAR_FREE = 2, CROWD_NEAR = 1.2, CROWD_WANT = 8, CROWD_SIDE = 7;
/** Seite eines Blocks, an der ein Krümel steht: 0 oben, 1 unten, 2 links, 3 rechts. */
const sideOf = (sx: number, sy: number) => (sy < 0 ? 0 : sy > 0 ? 1 : sx < 0 ? 2 : 3);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export type GameEvent = 'pack' | 'field' | 'stats' | 'relic' | 'ultra' | 'unlock' | 'event';

/** Runder Pixel-Ring dicht um einen Nagel (Rand ab Nagel-Level 3). */
const PEG_RING: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
    const e = Math.hypot(dx + 0.5, dy + 0.5);
    if (e >= 3.05 && e < 4.05) out.push([dx, dy]);
  }
  return out;
})();
/** Pixel-Scheibe eines Nagels (Durchmesser 6): [dx, dy, Licht 1 / Schatten -1 / 0]. */
/** Runde 27 (ruhiges Brett): Deckkraft normaler/Level-Nägel ohne Treffer, Stärke des Treffer-Glimmens, Fächer je Erz-Zahl */
export const PEG_CALM = 0.72;
export const PEG_HIT_ALPHA = 0.55;
export const BIN_FLOAT_GROUP = 3;
/** gesammelte Fach-Zahlen wachsen höchstens so viel (sonst riesige Zahlen über dem Brett) */
export const BIN_FLOAT_GROW = 1;
const PEG_DISC: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  for (let dy = -3; dy <= 2; dy++) for (let dx = -3; dx <= 2; dx++) {
    const cx = dx + 0.5, cy = dy + 0.5;
    if (cx * cx + cy * cy > 9.2) continue;
    const d = cx + cy;
    out.push([dx, dy, d < -1.5 ? 1 : d > 1.5 ? -1 : 0]);
  }
  return out;
})();
/** Runde 53: Helligkeit der Schweif-Tupfen je Abstand zur Kugel (Index 1 = direkt dahinter), voll deckend; gekaufte Schweife bleiben heller */
const TRAIL_SHADE = [1, 0.8, 0.62, 0.46];
const PEG_RAINBOW = ['#ff6b6b', '#ffb36a', '#ffe66a', '#7dff9a', '#6fc8ff', '#c08aff'];

export class Game {
  st: Stats;
  field: Field;
  time = 0;
  krumel: Krumel[] = [];
  balls: Ball[] = [];
  art = new BoardArt(this);
  sky = new Sky(this);
  /** Runde 12: Sternenhimmel über dem Himmel (Sternenbilder, Planeten) */
  cosmos = new Cosmos(this);
  /** Gemütliche Atmosphäre: Licht-Ebene, Farbstimmung, Umgebungs-Geräusche, Rastplätze (Runde 9) */
  ambience = new Ambience(this);
  /** Runde 10: Oberwelt-Stufen und -Biome (world/surface.ts) */
  surface = new Surface(this);
  pegs: Peg[] = [];
  pegRows: Peg[][] = [];
  parts: Part[] = [];
  /** Runde 53: Zähler je Kachel und Ruhezeit je Kampf-Wort gegen Gedränge (`crowd.ts`, nur Optik; Vergleich ?gedraenge=0). */
  crowdOn = typeof location === 'undefined' || !/[?&]gedraenge=0/.test(location.search);
  /** Teilchen davor gab es schon im letzten Schritt. */
  private partsOld = 0;
  private crowdSeen = new Map<number, number>();
  private wordAt = new Map<string, number>();
  floaters: Floater[] = [];
  /**
   * Ohne Bildschirm (Bot/Turbo-Simulation, tools/turbo.ts): Schwebe-Texte, Kamera, Stimmen und reine Optik-Partikel
   * werden übersprungen. Spiel-Logik bleibt gleich. Im Browser immer false.
   */
  headless = false;
  /** Leistung: Fenster nicht aktiv (man schaut woanders hin) = keine Schwebe-Zahlen/-Texte (nur Optik, aus main.ts) */
  quiet = false;
  /** Runde 43: Leistungs-Modus (Einstellungen): kleine Deko weglassen. */
  lite = false;
  /** Bildschirm-Pixel links, die verdeckt sind (Hauptmenü): Sonne und Mond ziehen ihren Bogen nur im freien Teil. */
  skyInset = 0;
  bolts: Bolt[] = [];
  lasers: { x: number; y: number; life: number; w0: number; w1: number; h1: number }[] = [];
  shake = 0;
  /** Lichtpunkte leuchtender Blöcke für den Dunkel-Pass: x, y, Radius, Stärke (flach, jedes Bild neu). */
  private oreLights: number[] = [];
  /** Ab CALM_DEPTH: ruhigerer Untergrund (weniger Leuchten, zartere Kanten). */
  calm = false;
  /** Runde 51b (nur Optik): bunte Gesteins-Varianten (orange Glut-Striche) in der ruhigen Tiefe nur in Bändern, ?gesteinsband=0 = aus */
  rockBands = typeof location === 'undefined' || !/[?&]gesteinsband=0/.test(location.search);
  private loudFr = new Map<string, Uint8Array | null>();
  /** Welche Bilder einer Gesteins-Art haben grelle Merkmale (viele helle, satte Pixel)? Einmal je Art aus dem Sheet gemessen. */
  private loudOf(rock: string): Uint8Array | null {
    let m = this.loudFr.get(rock);
    if (m !== undefined) return m;
    m = null;
    const sh = sheets.block, a = sh?.animations[rock];
    if (sh && a && a.frames.length > 1 && typeof document !== 'undefined') {
      try {
        const c = document.createElement('canvas'); c.width = sh.frameW; c.height = sh.frameH;
        const x = c.getContext('2d', { willReadFrequently: true })!;
        const out = new Uint8Array(a.frames.length);
        let any = 0;
        a.frames.forEach((fr, k) => {
          x.clearRect(0, 0, c.width, c.height);
          x.drawImage(sh.img, (fr % sh.cols) * sh.frameW, Math.floor(fr / sh.cols) * sh.frameH, sh.frameW, sh.frameH, 0, 0, sh.frameW, sh.frameH);
          const d = x.getImageData(0, 0, c.width, c.height).data;
          let n = 0;
          for (let o = 0; o < d.length; o += 4) {
            const hi = Math.max(d[o], d[o + 1], d[o + 2]), lo = Math.min(d[o], d[o + 1], d[o + 2]);
            if (hi > 170 && hi - lo > 110) n++;
          }
          if (n >= 5) { out[k] = 1; any++; }
        });
        if (any && any < a.frames.length) m = out;
      } catch { m = null; }
    }
    this.loudFr.set(rock, m);
    return m;
  }
  /** Bild-Nummer einer Gesteins-Variante: in der ruhigen Tiefe grelle Varianten nur in Bändern (sonst die nächste ruhige). */
  rockFrame(rock: string, i: number, hh: number, n: number): number {
    const fr = hh % n;
    if (!this.calm || !this.rockBands) return fr;
    const loud = this.loudOf(rock);
    if (!loud || !loud[fr]) return fr;
    const f = this.field;
    if (aderAt(f.xc(f.x(i)), this.globalRow(f.y(i)), ROCK_SEED)) return fr;
    for (let k = 1; k < n; k++) if (!loud[(fr + k) % n]) return (fr + k) % n;
    return fr;
  }
  /** Vergleich mit altem Aussehen: ?ruhig=0 oder game.calmOn = false. */
  calmOn = typeof location === 'undefined' || !/[?&]ruhig=0/.test(location.search);
  private lastRenderT = 0;
  /** Geglättete echte Bildzeit (ms) und daraus: Leucht-Effekte ausdünnen, wenn der Rechner nicht hinterherkommt. */
  private frameMs = 16;
  private lastFrameAt = 0;
  fxLean = false;
  hudPulse = { ore: 0, shard: 0, store: 0 };
  /**
   * Meldung. Landet in der Meldungs-Spur rechts oben (src/ui/rewards.ts), stapelt sich dort sauber
   * und überdeckt weder HUD noch Feld-Mitte. `game.banner = {...}` bleibt als Schreibweise gültig.
   */
  set banner(b: { text: string; sub: string; life: number; color: string; quiet?: boolean; keep?: boolean; art?: string } | null) {
    if (b) this.rewards?.toast({ text: b.text, sub: b.sub, color: b.color, life: b.life + 1.2, quiet: b.quiet, keep: b.keep, art: b.art });
  }
  get banner(): { text: string; sub: string; life: number; color: string; quiet?: boolean; keep?: boolean; art?: string } | null { return null; }
  /**
   * Ruhiger Anfang (Runde 39): in den ersten Minuten eines neuen Spiels landen Stimmungs-Meldungen
   * (neue Höhle, Seitenhöhle, Oberwelt) nur im Verlauf, damit Tipps und Ziele nicht untergehen.
   */
  calmStart(): boolean { return this.s.totals.playSec < CALM_START_SEC && !this.s.kern.count; }
  /** Großer Schriftzug mit kurzem Farbwechsel des ganzen Bildes: nur für den Zonen-Wechsel. */
  splash: { label: string; text: string; sub: string; color: string; life: number; max: number; area?: { x0: number; y0: number; x1: number; y1: number } | null } | null = null;
  /** Spezial-Nägel/-Kugeln, heiße Fächer, Jackpot-Fach, Fieber und Glücksautomat */
  px: PlinkoExtras = new PlinkoExtras(this);
  /** Runde 7: Rubbellose und Doppelt oder nichts */
  luck: LuckSystem = new LuckSystem(this);
  /** Runde 40: Würfelbecher am Spieltisch der Spielstube (src/world/wuerfel.ts). */
  dice: DiceGame = new DiceGame(this);
  /** Runde 50: Krümel-Rennen an der Wand der Spielstube (nur mit Grafik). */
  race: RaceGame = new RaceGame(this);
  /** Runde 51: Spielstube aus der Nähe (Geräte groß ins Bild, nur Kamera/Anzeige). */
  nah: Nahsicht = new Nahsicht(this);
  /** Runde 43b: Jackpot-Topf in der Spielstube (src/world/jackpot.ts). */
  pot: JackpotPot = new JackpotPot(this);
  /** Runde 9: Tiefbrett (zweites Plinko-Brett unter dem ersten, Endgame) */
  deep: DeepBoard = new DeepBoard(this);
  /** Untergrund-Szenerie je Tiefe: Biome, Deko, Hintergrund, Partikel */
  scenery: Scenery = new Scenery(this);
  /** Flächen-Schaden: Beben-Biss, Bröckel-Kette, Sternschnuppen */
  aoe: Aoe = new Aoe(this);
  /** Runde 39: Zündschnur, Wünschelrute, Kugel-Glocke */
  meister: Meister = new Meister(this);
  /** Runde 54: große Treffer und Käufe herausheben, Kleinkram leiser (nur Optik) */
  wucht = new Wucht(this);
  /** Runde 48: neue Stollenkarte am Laufanfang (ui/stollenkarte.ts öffnet sie einmal) */
  karteFresh = false;
  /** Runde 48: Grabwurm (ab dem 2. Kernbruch) */
  wurm: Wurm = new Wurm(this);
  /** Runde 49: Herzschlag und Klangsteine kurz vor dem Kern */
  klang: Klang = new Klang(this);
  geode: Geode = new Geode(this);
  /** Runde 51: das eigene Ding der Gegend (Goldkäfer, Runen-Truhe, Riesenwurzel …) */
  ding: OrtDing = new OrtDing(this);
  /** Runde 54: Schatzkreuz, Knackkugel, Echo-Krümel (Lauf 6 bis 8) */
  gaeste: Gaeste = new Gaeste(this);
  /** Runde 51: ein Krümel holt im Dorf alles Wartende ab */
  runde: Dorfrunde = new Dorfrunde(this);
  /** Runde 48: Gegend der Stollenkarte, in der die laufende Ebene liegt (null = keine) */
  get ort(): OrtDef | null { return this.field?.ort ? ORT_BY_ID[this.field.ort.id as OrtId] ?? null : null; }
  /** Runde 15: Pilz-, Imker- und Spiegel-Krümel (Pilze, Bienen, Spiegeln) */
  life: LifeKinds = new LifeKinds(this);
  /** Stärke, solange ein Spiegel-Krümel eine fremde Fähigkeit nachmacht (sonst 1) */
  mirrorBoost = 1;
  /** Zonen-Erz und Zonen-Ereignisse (Runde 3) */
  zones: ZoneFx = new ZoneFx(this);
  /** Ereignis-Ketten mit Truhe am Ende (Runde 8, world/stories.ts) */
  stories: Stories = new Stories(this);
  /** Wetter im Dorf (Runde 8, world/weather.ts) */
  weather: Weather = new Weather(this);
  /** Bewegung im Dorf: Rauch, Funken, Blätter, Vögel, Fähnchen, Schnee auf Dächern (world/villagefx.ts) */
  villageFx: VillageFx = new VillageFx(this);
  /** Runde 45: Winterfest rund um den Jahreswechsel (nur mit Grafik). */
  winter: Winterfest = new Winterfest(this);
  /** Monster im Untergrund, Jäger-Krümel und der Friedhof */
  monsters: Monsters = new Monsters(this);
  /** Tiergarten: Käfige im Untergrund und Tiere im Dorf (Runde 4, world/zoo.ts) */
  zoo: Zoo = new Zoo(this);
  /** Runde 19: Tiere in der Welt anklicken und streicheln (Ziele melden die Zeichen-Stellen). */
  pets = new WildPets(this);
  /** Kuriositäten (Easter Eggs, world/curios.ts) */
  curios: Curios = new Curios(this);
  /** Runde 45: Urkristall-Drusen und Welt-Ziele, nur nach einem Weltenbruch (world/drusen.ts) */
  drusen: Drusen = new Drusen(this);
  /** Runde 45: eigenes Aussehen je Welt nach einem Weltenbruch (nur Optik, world/weltlook.ts) */
  weltLook: WeltLook = new WeltLook(this);
  /** Runde 49: dieselbe Welt auch oben: Himmel, Horizont, Dorf (nur Optik, world/weltoben.ts) */
  weltOben: WeltOben = new WeltOben(this);
  /** Runde 47: eigene Regel je Welt und die Weltenkraft (world/weltregel.ts) */
  regel: WeltRegelWelt = new WeltRegelWelt(this);
  /** Holz und Bauen: Bäume, Leitern, Brücken, Trampoline, Fels, Markierungen */
  build: Builder = new Builder(this);
  digPlans = new DigPlans(this);
  /** Expedition: Seitenstollen hinter Schluchten, Hängebrücken, Schatz-Scanner, Förderkorb */
  expedition: Expedition = new Expedition(this);
  /** Block-Arten: zähe und gesperrte Blöcke, Werkzeug-Fieber, Glücksader (world/blocks.ts) */
  blocks: BlockFx = new BlockFx(this);
  /** XP, Level-Ups, Krümel-Erfahrung, Teamwork, Powerups, Meilensteine, Loot-Anzeige */
  rewards: Rewards = new Rewards(this);

  // Brett-Maße (Welt-Koordinaten), hängen von Feldgröße und Upgrades ab
  boardTop = 0; boardLeft = 0; boardRight = 0; binTop = 0; binCount = 9; binW = 0;
  bins: number[] = [];
  binFlash: number[] = [];

  // Kamera
  viewW = 800; viewH = 600;
  /** Abstand der Spielfläche vom linken Fensterrand (Leiste links), für HTML-Elemente über der Welt. */
  viewX = 0;
  zoom = 1; userZoom = 1; camX = 0; camY = 0;
  /** Runde 20: kleines Intro beim allerersten Start (world/intro.ts), sonst null. */
  intro: Intro | null = null;
  hudTargets = { ore: { x: 30, y: 24 }, shard: { x: 30, y: 60 }, store: { x: 400, y: 560 } };
  /** Auto-Kamera: folgt nach ein paar Sekunden ohne Eingabe einem zufälligen Krümel */
  follow: Krumel | null = null;
  /** Runde 11: ruhiger Kino-Modus (Einstellungen mit Überfahrt, auch Ereignisse/Tiere/Bürger), src/world/cinema.ts */
  cinema = new Cinema(this);
  private idleT = 0;
  /** Runde 43: Sekunden ohne Eingabe (für Gäste, die im Glücksspiel-Raum für dich spielen). */
  get awaySec() { return Math.max(0, this.idleT); }
  private dropQueue = 0;
  private dropEach = 0;
  /** Davon Willkommens-Regen (Offline-Belohnung): zählt nicht in die Erz-Rate, sonst würde die nächste Offline-Zeit mit aufgeblähter Rate gerechnet. */
  private dropBonusN = 0;
  private dropT = 0;
  /** Kugel-Trichter: Zeit seit dem letzten automatischen Einwurf */
  autoDropT = 0;
  /** Kugel-Quelle: Zeit bis zur nächsten Gratis-Kugel */
  springT = 0;
  /** Sekunden ohne neuen Tiefenrekord in diesem Lauf (für Kugel-Quelle und „Warum geht's nicht weiter?“) */
  stallT = 0;
  /** Wand-Brecher (Runde 22), nicht gespeichert */
  breaker: Breaker = newBreaker();
  private stallCheckT = 0;
  private stuckCheckT = 0;
  /** ein Krümel fand gar kein Ziel (auch keinen harten Block): nachsehen, ob eine Erz-Form den Weg versperrt */
  private noWay = false;
  private noWayT = 0;
  /** wie oft das Sicherheitsnetz die letzten Blöcke einstürzen ließ (für den Bot) */
  collapses = 0;
  /** Sekunden seit dem letzten abgebauten Block */
  sinceBreak = 0;
  private stallDepth = -1;

  clearT = -1;
  private bombs: { i: number; t: number; m: number; soft?: boolean }[] = [];
  /** Runde 46: Gewitter-Wendepunkt (Rest bis zum nächsten Blitz) und fällige Goldadern der neuen Ebene */
  private stormT = 0;
  private veinsDue = 0;
  private rateAcc = { ore: 0, shards: 0, t: 0 };
  private exposedCache: number[] | null = null;
  private aliveCache: number[] | null = null;
  private stars: { x: number; y: number; p: number }[] = [];
  private listeners: ((e: GameEvent, info?: string) => void)[] = [];
  /** Runde 12: Klick auf einen Ort in der Welt (Gebäude, Statue, Haus, 'board') -> Upgrade-Leiste öffnet ihn. */
  onPlace?: (kind: string) => void;
  /** Runde 25: eigenes Tiergarten-Gebiet öffnen (ui/zoopark.ts); solange offen, malt main.ts die Welt nicht. */
  onZooPark?: () => void;
  /** Runde 50: in ein Wohnhaus hineinschauen (Hausnummer) */
  onHouseView?: (n: number) => void;
  parkOpen = false;
  /** Runde 43 (Wunsch der Person): nach dem Kernbruch steht das Spiel still, bis man im Kern-Baum fertig ist. Nur UI, nie im Bot. */
  hold = false;
  /** Runde 13: Musik-Box im Dorf öffnen */
  onJukebox?: () => void;
  onForscher?: () => void;
  /** Runde 25: Klick auf die Los-Bude in der Spielstube öffnet die Rubbellose. */
  onScratch?: () => void;
  /** Runde 15: Glücksrad-Fenster öffnen */
  onWheel?: () => void;
  /** Dorfbrett (Bitten und Dorfkiste) öffnen */
  onBoard?: () => void;
  /** Runde 34: neues Boni-Angebot (HUD-Knopf, Fenster öffnet sich, wenn jemand zuschaut) */
  boonFresh = false;
  /** Runde 36: Schalter „Boni automatisch wählen“ (aus kb-boon-auto, nicht im Spielstand) */
  boonAuto = false;
  /** Runde 14: Denkmal-Platz angeklickt -> Ziele zeigen (main.ts) */
  onDenkmal?: () => void;
  /** Runde 12b: Pfeile in der Info-Blase: nächstes Gebäude öffnen. */
  onBrowse?: (p: EnvProp) => void;
  /** Runde 12: kaufbare Upgrades je Ort (von der Upgrade-Leiste), für den goldenen Pfeil über Gebäuden. */
  placeHints?: Map<string, number>;
  /** Runde 15: Glanz-Sterne je Ort (0..5) aus den Upgrade-Meilensteinen (ui/upgrades.ts). Nur Optik. */
  placeGlanz?: Map<string, number>;

  constructor(public s: GameState) {
    this.st = computeStats(s);
    demoHard.m = 0;
    if (s.field && demoRepeat(s, s.field.layer)) setDemoHard(s);
    // kaputte Spielstände (Seitenstollen waren endlos gewachsen): Ebene neu anlegen
    const broken = s.field && (s.field.cols > 200 || s.field.rows > 200) ? s.field : null;
    const f = broken ? null : s.field;
    if (SLIM) deckenLegen(s.kern.count, kernDepth(s));
    this.field = f ? new Field(f.cols, f.rows, f.layer, f.depth0, undefined, f) : new Field(this.fieldCols(), this.st.fieldRows, broken?.layer ?? 0, broken?.depth0 ?? 0, this.chances(), undefined, this.st.layerSpan);
    if (!f) this.field.appear = 0.6;
    if (this.field.alive === 0) this.nextField();
    this.field.resize(this.fieldCols(this.field), this.st.fieldRows, this.chances(this.ort));
    for (let i = 0; i < 70; i++) this.stars.push({ x: rnd(), y: rnd(), p: rnd() * 6 });
    this.village = new Village(this);
    this.village.layout();
    this.layout();
    this.syncKrumel();
    this.zoom = this.fitZoom();
  }

  /** Neuer Lauf nach dem Kernbruch: frisches Feld, Dorf und Krümel. Der Spielstand wurde schon zurückgesetzt. */
  /** Runde 8: der tiefste Krümel gerade (für den Kernbrecher in der Ruhmeshalle). */
  deepestKrumel(): { kind: string; slot: number } | undefined {
    let best: Krumel | undefined;
    for (const k of this.krumel) if (k.mode !== 'dead' && (!best || k.y > best.y)) best = k;
    return best ? { kind: best.kind, slot: this.rewards.data(best).slot } : undefined;
  }
  /** Runde 8: Name eines Krümels (fest je Art und Platz im Schwarm). */
  nameOf(k: Krumel): string { return HERO_KINDS.has(k.kind) ? HELD_BY_ID[k.kind].name : displayName(this.s, k.kind, this.rewards.data(k).slot); }

  restartRun() {
    this.relicRun.flushAll(); // Runde 20: getragene Fundstücke gehen nie verloren
    this.st = computeStats(this.s);
    if (SLIM) { deckenLegen(this.s.kern.count, kernDepth(this.s)); this.deckenFest = []; } // Decken des alten Laufs nicht mehr feiern
    this.field = new Field(this.fieldCols(), this.st.fieldRows, 0, 0, this.chances(), undefined, this.st.layerSpan);
    this.field.appear = 0.3;
    this.balls = [];
    this.dropQueue = 0;
    this.dropBonusN = 0;
    this.clearT = -1;
    this.stallT = 0; this.stallDepth = -1; this.sinceBreak = 0; this.breaker = newBreaker();
    // Erz-Rate des alten Laufs vergessen (sonst zahlen Ziele, Automat und Zinsen im neuen Lauf mit alter Rate)
    this.rateAcc.ore = 0; this.rateAcc.shards = 0; this.rateAcc.t = 0;
    this.px.resetRun();
    this.deep.balls = []; this.deep.charge = 0;
    this.life.clear();
    this.luck.resetRun();
    this.bombs = [];
    this.meister.reset();
    this.wurm.reset();
    this.klang.reset();
    this.monsters.reset();
    this.zones.reset();
    this.stories.reset();
    this.denyFx.clear();
    this.dirty();
    this.village = new Village(this);
    this.village.layout();
    this.layout();
    this.krumel = [];
    this.syncKrumel();
    this.shake = 12;
    this.confetti(0, 0, 160);
    this.emit('stats');
    this.emit('field');
  }

  on(fn: (e: GameEvent, info?: string) => void) { this.listeners.push(fn); }
  emit(e: GameEvent, info?: string) { for (const fn of this.listeners) fn(e, info); }

  private chances(ort: OrtDef | null = null): SpecialChances {
    return ortChances({ gold: this.st.goldChance, bomb: this.st.bombChance, shard: this.st.shardChance, laser: this.st.laserChance, coin: this.st.coinChance, treasure: this.st.treasureChance, giga: this.st.gigaChance, veins: this.st.veins, oreTiers: this.st.oreTiers, zoneShare: this.st.zoneShare, blocks: SLIM ? 0 : 1, structure: { rock: this.st.build.rock, caves: this.st.build.caves, trees: SLIM ? 0 : this.st.build.trees }, ultra: isUnlocked(this.s, 'ultra'), best: rhythmBest(this.s), ...this.expedition.chances() }, ort);
  }

  refreshStats() {
    this.st = computeStats(this.s);
    // Mit Seitenstollen wächst nur die Tiefe (Reihen); breiter wird erst die nächste Ebene (sonst wuchsen die Stollen endlos)
    if (this.field.appear >= 1 && ((!this.field.wing.wl && this.field.mainCols < this.st.fieldCols) || this.field.rows < this.st.fieldRows)) {
      this.field.resize(this.fieldCols(this.field), this.st.fieldRows, this.chances(this.ort));
      this.dirty();
      this.ring(0, this.field.height / 2, '#ffffff', this.field.width / 2);
    }
    this.layout();
    this.syncKrumel();
    for (const k of this.krumel) { k.hardLimit = Infinity; k.retryT = 0; k.stubborn = false; k.stuckN = 0; } // nach Upgrades nochmal probieren
    this.blocks.sync();
    this.emit('stats');
  }

  dirty() { this.exposedCache = null; this.aliveCache = null; this.shadeVer++; }
  private shadeVer = 0;
  private rockShade = new RockShade();
  /** Runde 18: Fog of War im Untergrund (nur Optik, siehe fog.ts) */
  fog = new Fog();
  /** Liegt der Welt-Punkt (x, y) im dichten Nebel? (Feld und Gestein daneben, nur mit Grafik) */
  fogAt(x: number, y: number): boolean {
    const f = this.field;
    const top = this.fog.topRows;
    if (!this.fog.on || y < -top * BLOCK || y >= f.height) return false;
    const r = Math.floor(y / BLOCK) + top, c = Math.floor((x - f.left) / BLOCK);
    if (c < 0 || c >= f.cols) return r >= 3; // neben dem Feld: nur oben am Dorf bekannt
    return this.fog.hiddenAt(c, r);
  }
  /** Nebel-Deckkraft (0..1) am Welt-Punkt, nur im Feld-Gitter (daneben 0). */
  fogAlpha(x: number, y: number): number {
    const f = this.field, top = this.fog.topRows;
    if (!this.fog.on || y < -top * BLOCK || y >= f.height) return 0;
    return this.fog.alphaAt(Math.floor((x - f.left) / BLOCK), Math.floor(y / BLOCK) + top);
  }
  private fogT = -1;
  /** Spalten eines Feldes: Hauptfeld plus Seitenstollen (bei einem bestehenden Feld dessen Stollen, sonst aus den Upgrades). */
  private fieldCols(f?: Field) {
    const w = f ? f.wing.wl + f.wing.wr : 2 * this.expedition.wingFor(this.st.fieldCols);
    // Runde 11d: unregelmäßige Feldform: etwas breiter, der Rand nimmt die Spalten im Schnitt wieder weg
    const pad = this.st.build.rock && this.st.fieldCols + w >= EDGE_MIN_COLS - EDGE_PAD ? EDGE_PAD : 0;
    return this.st.fieldCols + w + pad;
  }

  // ---------------- Aufbau von Brett und Kamera ----------------
  private layout() {
    const f = this.field;
    // Kletterseile nur im Hauptfeld (die Seitenstollen erreicht man nur über die Schlucht-Brücken)
    if (f.setRopes(Field.ropeColsFor(f.mainCols, this.st.ropes).map(c => c + f.wing.wl))) this.dirty();
    const bw = Math.max(300, Math.round(f.mainWidth * 0.7));
    this.boardLeft = -bw / 2;
    this.boardRight = bw / 2;
    this.boardTop = f.height + FIELD_GAP;
    const rows = this.st.boardRows;
    const oldLit = this.pegs;
    this.pegs = [];
    this.pegRows = [];
    const inner = bw - 18;
    for (let r = 0; r < rows; r++) {
      const count = Math.floor(inner / PEG_DX) + 1 - (r % 2);
      const x0 = -((count - 1) * PEG_DX) / 2;
      const row: Peg[] = [];
      for (let c = 0; c < count; c++) {
        const jit = (((r * 31 + c * 17) % 7) - 3) * 0.8;
        const key = `${r}:${c}`, xp = this.s.run.pegXp?.[key] || 0;
        const p: Peg = { x: x0 + c * PEG_DX + jit, y: this.boardTop + 12 + r * PEG_DY, type: 0, lit: oldLit[this.pegs.length]?.lit ?? 0, key, xp, lv: pegLevel(xp) };
        row.push(p);
        this.pegs.push(p);
      }
      this.pegRows.push(row);
    }
    const order = this.pegs.map((_, i) => i).sort((a, b) => ((a * 7919) % 101) - ((b * 7919) % 101));
    let k = 0;
    for (let g = 0; g < this.st.goldPegs && k < order.length; g++) this.pegs[order[k++]].type = 1;
    for (let g = 0; g < this.st.splitPegs && k < order.length; g++) this.pegs[order[k++]].type = 2;
    const pp = this.st.plinko;
    for (const [n, type] of [[pp.bumperPegs, 3], [pp.luckyPegs, 4], [pp.portalPegs, 5], [pp.multiPegs, 6], [pp.starPegs, 7], [pp.blitzPegs, 8]] as const) {
      for (let g = 0; g < n && k < order.length; g++) {
        const p = this.pegs[order[k++]];
        if (type === 5 && p.y > this.boardTop + 12 + (rows - 2) * PEG_DY) { g--; continue; } // Portale nicht ganz unten
        p.type = type;
      }
    }
    // Runde 16: Drehkreuze, Glocken und Ketten (world/spezialnaegel.ts)
    k = this.px.spec.layout(this.pegs, this.pegRows, order, k);
    this.binTop = this.boardTop + 12 + rows * PEG_DY + 4;
    let count = Math.floor(bw / 26);
    if (count % 2 === 0) count--;
    this.binCount = Math.max(9, count);
    this.binW = bw / this.binCount;
    this.bins = Array.from({ length: this.binCount }, (_, i) => binBase(i, this.binCount));
    if (this.binFlash.length !== this.binCount) this.binFlash = new Array(this.binCount).fill(0);
    this.deep.layout();
  }
  /** Unterkante der Plinko-Bretter (mit Tiefbrett tiefer). */
  boardBottom() { return this.deep.on ? this.deep.bottom + 12 : this.binTop + BIN_H; }

  bounds() {
    const f = this.field;
    // links und rechts Platz fürs Dorf, oben für Häuser und Himmel, unten für den Einwerfen-Knopf
    const vw = Math.max(ENV_W, this.villageHalf - f.width / 2 + 20);
    return { x0: Math.min(this.boardLeft, f.left) - vw, x1: Math.max(this.boardRight, f.left + f.width) + vw, y0: GROUND_Y - SKY - 70 - CAM_SKY, y1: this.boardBottom() + 110 };
  }
  /** Freier Kamera-Bereich: so weit darf man über die Spielwelt hinaus schauen, ohne dass die Kamera zurückfedert. */
  private looseBounds() {
    const b = this.bounds();
    const mx = (this.viewW / this.zoom) * CAM_FREE, my = (this.viewH / this.zoom) * CAM_FREE;
    // Runde 12: mit offenem Sternenhimmel darf man weit nach oben ins All schauen
    const space = this.cosmos.open ? COSMOS_H + 140 : 0;
    return { x0: b.x0 - mx, x1: b.x1 + mx, y0: b.y0 - my * 1.5 - space, y1: b.y1 + my };
  }
  fitZoom() {
    const b = this.bounds();
    return Math.min(this.viewW / (b.x1 - b.x0), this.viewH / (b.y1 - b.y0));
  }
  private camInit = false;
  /** Kamera-Mitte für „ganze Szene“: bleibt oben/unten Platz übrig, kommt der größere Teil oben hin (mehr Himmel). */
  private homeCam(): [number, number] {
    const b = this.bounds(), z = this.fitZoom();
    const slack = Math.max(0, this.viewH / z - (b.y1 - b.y0));
    return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2 + slack * 0.3];
  }
  setView(w: number, h: number) {
    this.viewW = w; this.viewH = h;
    // erster Start: Kamera mittig auf die ganze Szene
    if (!this.camInit) {
      this.camInit = true;
      [this.camX, this.camY] = this.homeCam();
    }
  }
  /** Zusätzliche Ebenen über dem Spielfeld: Dunkelheit (halbe Auflösung, vom Browser hochskaliert) und Zahlen/Banner. */
  layers: { dark: HTMLCanvasElement | null; fx: CanvasRenderingContext2D | null; light?: HTMLCanvasElement | null } = { dark: null, fx: null, light: null };
  /** Schriftgröße der Bildschirm-Texte (folgt der UI-Größe). */
  uiScale = 1;
  /** Sichtbarer Weltausschnitt dieses Bildes (für das Weglassen von Unsichtbarem). */
  view = { x0: 0, y0: 0, x1: 0, y1: 0 };
  inView(x: number, y: number, m = 0) {
    const v = this.view;
    return x + m >= v.x0 && x - m <= v.x1 && y + m >= v.y0 && y - m <= v.y1;
  }
  private fxDirty = false;
  /**
   * Wo die Kamera „hingehört“: Solange man nicht weiter als den freien Rand (looseBounds) über die Spielwelt
   * hinausschaut, bleibt sie, wo man sie hingeschoben hat. Passt die Welt ganz ins Bild, darf man sie im Bild verschieben.
   */
  private softCam(): [number, number] {
    const t = this.bounds(), l = this.looseBounds();
    const hw = this.viewW / 2 / this.zoom, hh = this.viewH / 2 / this.zoom;
    const axis = (c: number, t0: number, t1: number, l0: number, l1: number, h: number) => {
      const a = t0 + h, b = t1 - h;
      return clamp(c, Math.min(a, b) - (t0 - l0), Math.max(a, b) + (l1 - t1));
    };
    return [axis(this.camX, t.x0, t.x1, l.x0, l.x1, hw), axis(this.camY, t.y0, t.y1, l.y0, l.y1, hh)];
  }
  /** Man darf ein Stück über den Rand wischen (federt danach zurück), aber nicht beliebig weit. */
  private clampCam() {
    const [sx, sy] = this.softCam();
    const mx = (this.viewW / this.zoom) * 0.4, my = (this.viewH / this.zoom) * 0.4;
    this.camX = clamp(this.camX, sx - mx, sx + mx);
    this.camY = clamp(this.camY, sy - my, sy + my);
  }
  toWorld(sx: number, sy: number): [number, number] {
    return [(sx - this.viewW / 2) / this.zoom + this.camX, (sy - this.viewH / 2) / this.zoom + this.camY];
  }
  toScreen(wx: number, wy: number): [number, number] {
    return [(wx - this.camX) * this.zoom + this.viewW / 2, (wy - this.camY) * this.zoom + this.viewH / 2];
  }
  /** Zoomt um einen Bildschirmpunkt (z. B. Mauszeiger). */
  zoomAt(f: number, sx = this.viewW / 2, sy = this.viewH / 2) {
    const [wx, wy] = this.toWorld(sx, sy);
    this.userZoom = clamp(this.userZoom * f, ZOOM_MIN, Math.max(8, this.userZoom));
    this.zoom = this.fitZoom() * this.userZoom;
    this.touchT = this.time;
    const [ax, ay] = this.toWorld(sx, sy);
    this.camX += wx - ax;
    this.camY += wy - ay;
    this.clampCam();
  }
  /** Sekunden ohne jede Eingabe, bis der Kino-Modus (Kamera folgt Krümeln) startet; 0 = nie. */
  idleDelay = 20;
  /** Runde 9: Sekunden seit der letzten echten Eingabe (für „AFK ist weniger wert“, data/afk.ts). */
  afkT = 0;
  /** Krümel-Kraft gerade (1 = jemand schaut zu, AFK_MULT = alle weg). */
  get afkFactor() { return afkMult(this.afkT); }
  /** Echte Eingabe (Maus, Taste, Klick): Krümel legen wieder los. */
  markActive() {
    if (this.afkT >= AFK_AFTER && this.krumel.length) {
      const k = this.krumel[Math.floor(rnd() * this.krumel.length)];
      this.float(k.x, k.y - 16, 'Du bist zurück! Alle wieder fleißig!', '#ffe08a', 8);
      for (const q of this.krumel) if (q.mode !== 'sleep' && rnd() < 0.3) { this.float(q.x, q.y - 12, '!', '#ffe08a', 6); q.scare = 0.6; }
    }
    this.afkT = 0;
  }
  /** Irgendeine Eingabe irgendwo (Maus, Taste, Upgrade-Kauf): Kino-Modus aus, Timer von vorn. Kamera-Fahrten laufen weiter. */
  noteInput() {
    this.idleT = Math.min(this.idleT, 0);
    if (this.cinema.forced) return; // per Knopf an: nur ein Klick ins Bild beendet ihn
    this.follow = null;
    this.cinema.stop();
  }
  /** Sekunden, die nach einem eigenen Einwurf noch als „aktiv“ zählen (Kugeln rollen noch). */
  private watchBallsT = 0;
  /** Spieler wirft selbst ein: solange die Kugeln rollen (und kurz danach), startet kein Kino-Modus. */
  playerDrop() {
    if (this.s.store.n > 0 || (this.s.store.bn || 0) > 0) this.s.totals.drops = (this.s.totals.drops || 0) + 1; // Runde 14: Tutorial-Schritt „Kugeln einwerfen“
    this.dropAll();
    if (this.dropQueue > 0) this.watchBallsT = 8;
    this.noteInput();
  }
  /** Zählt gerade etwas als Spieler-Aktivität, auch ohne Eingabe? (eigene Kugeln rollen noch) */
  get watching() { return this.watchBallsT > 0; }
  /** Spieler hat etwas gemacht: Auto-Kamera aus. */
  userActed() {
    this.idleT = 0;
    this.markActive();
    this.camGoal = null;
    this.tour = null;
    this.runde.letGo();
    if (this.follow) { this.follow = null; }
    if (!this.cinema.forced) this.cinema.stop();
  }
  /** Kino per Knopf: UI weg, Kamera fährt herum, bis man ins Bild klickt. */
  setCinema(on: boolean) {
    this.cinema.forced = on;
    if (!on) { this.cinema.stop(); this.idleT = 0; }
  }
  private camGoal: { x: number; y: number; z: number } | null = null;
  /**
   * Erster Eindruck (Wunsch der Person): wichtige erste Momente (erster Ultra-Punkt, neue Block-Art) laufen kurz in
   * Zeitlupe. `timeScale` setzt nur das Tutorial (ui/tutorial.ts), main.ts rechnet damit. Bot/Headless: immer 1.
   */
  timeScale = 1;
  /** Wo der letzte wichtige erste Moment passiert ist (Welt-Koordinaten), für die Kamera. */
  momentAt: { x: number; y: number; t: number } | null = null;
  /**
   * Leistung (Wunsch der Person: Menü/Spiel ruckelten auf 2560x1440): Dunkel- und Licht-Ebene nicht mehr per
   * CSS `mix-blend-mode: screen` vom Browser übereinanderlegen lassen (sehr teuer, vor allem ohne Grafikkarte),
   * sondern hier in die Spiel-Leinwand malen. Die Ebenen-Elemente selbst sind dafür per CSS ausgeblendet.
   * `ctx` hat die Transform auf CSS-Pixel (dpr) schon gesetzt.
   */
  flattenLayers(ctx: CanvasRenderingContext2D, darkAlpha = 1) {
    const dark = this.layers.dark, light = this.layers.light;
    if (!dark && !light) return;
    const W = this.viewW, H = this.viewH;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    if (dark && dark.width) { ctx.globalAlpha = darkAlpha; ctx.drawImage(dark, 0, 0, W, H); ctx.globalAlpha = 1; }
    if (light && light.width) { ctx.globalCompositeOperation = 'screen'; ctx.drawImage(light, 0, 0, W, H); }
    ctx.restore();
  }
  /** Kamera fährt nah an eine Stelle der Welt (z = Zoom relativ zur ganzen Szene). */
  zoomTo(x: number, y: number, z = 4) {
    this.camGoal = { x, y, z: clamp(z, 1, 8) };
    this.idleT = -6;
  }
  /** Runde 43b: Kamera fährt in die Spielstube (Brett-Halle unter dem Feld). */
  focusHall() {
    const b = this.boardHall.box();
    this.tour = null;
    this.follow = null;
    this.camGoal = this.freeGoal([b.L - 20, b.top - 10, b.R + 20, b.floor + 30], 0, 1, 8);
    this.idleT = -6;
  }
  /**
   * Runde 46 (Wunsch der Person: der Knopf „Stube“ zeigte den Würfeltisch hinter der rechten Leiste):
   * freier Teil des Spielbilds in Bild-Koordinaten (ohne HUD, Kugel-Knopf, Zoom-Leiste). main.ts misst ihn.
   */
  freeArea: (() => { x0: number; y0: number; x1: number; y1: number } | null) | null = null;
  /** Ziel-Ansicht, die das Welt-Rechteck in den freien Teil des Bilds legt (nicht unter die Leisten). */
  private freeGoal(r: [number, number, number, number], pad: number, zMin: number, zMax: number) {
    const [x0, y0, x1, y1] = r;
    const W = this.viewW, H = this.viewH;
    let f = this.headless ? null : this.freeArea?.() ?? null;
    // nur nutzen, wenn genug Platz bleibt (sonst lieber ganz ins Bild)
    if (f && (f.x1 - f.x0 < W * 0.45 || f.y1 - f.y0 < H * 0.45)) f = null;
    const a = f ?? { x0: 0, y0: 0, x1: W, y1: H };
    const fw = a.x1 - a.x0, fh = a.y1 - a.y0;
    const fit = this.fitZoom();
    const z = clamp(Math.min(fw / (x1 - x0 + 2 * pad), fh / (y1 - y0 + 2 * pad)) / fit, zMin, zMax);
    const zoom = fit * z;
    // Mitte des Rechtecks auf die Mitte der freien Fläche legen
    const cx = (x0 + x1) / 2 - ((a.x0 + a.x1) / 2 - W / 2) / zoom;
    const cy = (y0 + y1) / 2 - ((a.y0 + a.y1) / 2 - H / 2) / zoom;
    return { x: cx, y: cy, z };
  }
  /** Kamera fährt zum Dorf, zum Feld oder zum Plinko-Brett. */
  focus(which: 'village' | 'field' | 'board') {
    const f = this.field;
    let x0: number, x1: number, y0: number, y1: number;
    if (which === 'village') { x0 = -Math.max(180, Math.min(this.villageHalf, f.width * 0.45)); x1 = -x0; y0 = GROUND_Y - SKY - 60; y1 = 2 * BLOCK; }
    else if (which === 'field') { x0 = f.left - 8; x1 = f.left + f.width + 8; y0 = GROUND_Y - 16; y1 = f.height + 8; }
    else { x0 = this.boardLeft - 8; x1 = this.boardRight + 8; y0 = this.boardTop - 44; y1 = this.boardBottom() + 60; }
    const z = Math.min(this.viewW / (x1 - x0), this.viewH / (y1 - y0));
    this.camGoal = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: clamp(z / this.fitZoom(), 1, 8) };
    this.idleT = -6; // nach dem Hinfahren etwas länger stehen bleiben
  }
  /**
   * Runde 45 (Wunsch der Person: Upgrades je Ort): welcher Bereich gerade im Bild ist, aus der Kamera-Mitte.
   * Dorf = über der Erdkante, Plinko = ab dem Spalt über dem Brett, sonst Mine. Kino-Modus = null (fährt nur herum).
   */
  viewArea(): 'village' | 'field' | 'board' | null {
    if (this.camY < GROUND_Y / 2) return 'village';
    if (this.camY > this.boardTop - FIELD_GAP / 2) return 'board';
    return 'field';
  }
  /**
   * Runde 45b: Steuert gerade der Spieler die Kamera? Nein bei Kino-Modus (auch per Knopf), Krümel folgen,
   * Kamera-Fahrten (Tipps, Kauf-Tour, Spannungsmoment) und ohne Eingabe seit ein paar Sekunden.
   */
  playerCam(): boolean {
    return !this.cinema.active && !this.cinema.forced && !this.tour && !this.camGoal && !this.follow && this.idleT < 4;
  }
  /** Runde 44: Kamera zu einem Welt-Rechteck [x0, y0, x1, y1] fahren und dort bleiben (z. B. Hinweis „Spielstube“). */
  focusRect(r: [number, number, number, number]) {
    this.tour = null;
    this.cinema.stop();
    this.follow = null;
    this.camGoal = this.rectGoal(r);
    this.idleT = -6;
  }
  /**
   * Runde 17 (Wunsch der Person): Kauf, der die Welt verändert (Schacht, Stollen, Feld, Gebäude …): Kamera fährt
   * sanft hin, bleibt `hold` Sekunden und fährt dann zurück, wo man vorher war. `rect` wird jedes Bild neu gefragt
   * (Dorf/Feld bauen sich evtl. erst im nächsten Bild um). Eigene Eingabe (Ziehen, Klick ins Bild) bricht ab; dann
   * bleibt die Kamera, wo sie ist. Nur Optik.
   */
  showOff(rect: () => [number, number, number, number] | null, hold = 3.2) {
    if (this.headless || this.cinema.forced || !this.tourOn) return;
    // Wunsch der Person: kam die Kamera gerade aus dem Kino-Modus, bleibt sie danach am Ziel (kein Zurückspringen
    // an die alte Kino-Stelle); der Kino-Modus wartet dann wieder die volle Zeit.
    const back = this.tour ? this.tour.back : this.camSpot();
    this.tour = { rect, back, hold, t: 0 };
    this.tourKey = '';
    this.cinema.stop();
    this.follow = null;
    this.idleT = Math.min(this.idleT, -8);
  }
  /**
   * Runde 52 (Wunsch der Person): Klick auf ein Gebäude-Upgrade (Kauf oder Gebäude-Chip) zeigt das Gebäude.
   * Nervt beim schnellen Kaufen nicht: steht das Gebäude schon gut sichtbar im Bild, bewegt sich nichts; läuft
   * gerade die Fahrt zu genau diesem Gebäude, bleibt sie dort einfach länger stehen (kein Hin und Her).
   * `stay` = dort bleiben statt zurückfahren (Chip angeklickt: man will hinschauen). Nur Optik.
   */
  showPlace(key: string, stay = false): boolean {
    if (this.headless || this.cinema.forced || !this.tourOn) return false;
    const rect = () => this.village.placeRect(key);
    const r = rect();
    if (!r) return false;
    if (this.tour && this.tourKey === key) {
      // schon unterwegs oder dort: Haltezeit verlängern, nicht neu anfahren
      this.tour.t = Math.min(this.tour.t, 1.4);
      return true;
    }
    if (this.placeInView(r)) return false;
    if (stay) { this.focusRect(r); this.tourKey = ''; return true; }
    this.showOff(rect, 3.2);
    this.tourKey = key;
    return true;
  }
  private tourKey = '';
  /** Steht das Welt-Rechteck ganz im freien Teil des Bilds und ist groß genug zu erkennen? */
  private placeInView(r: [number, number, number, number]): boolean {
    const f = this.freeArea?.() ?? { x0: 0, y0: 0, x1: this.viewW, y1: this.viewH };
    const [ax, ay] = this.toScreen(r[0], r[1]), [bx, by] = this.toScreen(r[2], r[3]);
    const inside = ax >= f.x0 - 8 && bx <= f.x1 + 8 && ay >= f.y0 - 40 && by <= f.y1 + 8;
    return inside && bx - ax >= Math.min(260, (f.x1 - f.x0) * 0.22);
  }
  /**
   * Runde 43c: Spannungsmoment am Glücksspiel – schaut man gerade in die Spielstube, fährt die Kamera sanft
   * näher an Automat oder Spieltisch und danach zurück. Nur Optik, nur bei eigenem Spiel.
   */
  tenseLook(x: number, y: number, hold = 2.4) {
    if (this.headless || this.tour || this.nah.cur || !this.boardHall.stube.inHall(this.camX, this.camY)) return;
    this.showOff(() => [x - 70, y - 70, x + 70, y + 20], hold);
  }
  /** Runde 51 (Nahansicht): Kamera-Ziel direkt setzen (z relativ zur ganzen Szene, ohne Obergrenze). */
  lookGoal(v: { x: number; y: number; z: number }) {
    this.tour = null;
    this.follow = null;
    this.camGoal = { ...v };
    this.idleT = Math.min(this.idleT, 0);
  }
  camAt() { return { x: this.camX, y: this.camY, z: this.userZoom }; }
  hasCamGoal() { return !!this.camGoal; }
  /** Kino-Modus noch nicht starten (Nahansicht offen, dort läuft gerade etwas). */
  /** Test-Tempo (ui/tempo.ts): zu viel gezählte Sekunden ohne Eingabe wieder abziehen. */
  idleBack(sec: number) { if (this.idleT > 0) this.idleT = Math.max(0, this.idleT - Math.max(0, sec)); }
  holdIdle() { this.idleT = Math.min(this.idleT, 0); }
  /** Zuletzt selbst gezogen oder per Mausrad/Knopf gezoomt (Spielzeit). */
  private touchT = -99;
  /** Hat der Spieler die Kamera gerade eben selbst bewegt? (einmal abfragen, dann vergessen) */
  camTouched(): boolean { const r = this.touchT > -99; this.touchT = -99; return r; }
  /** Schalter in den Einstellungen (kb-cam-tour). */
  tourOn = true;
  /** Anteil des Erzes, den Auto-Käufe nutzen dürfen (Einstellung kb-auto-share, 1 = alles) */
  autoShare = 1;
  private tour: { rect: () => [number, number, number, number] | null; back: { x: number; y: number; z: number } | null; hold: number; t: number } | null = null;
  /** Ziel-Ansicht für ein Welt-Rechteck (mit Rand, Zoom so, dass alles reinpasst, höchstens nah ×4). */
  private rectGoal(r: [number, number, number, number]) {
    return this.freeGoal(r, 24, ZOOM_MIN, 4);
  }
  private updateTour(dt: number) {
    const tr = this.tour;
    if (!tr) return;
    if (this.cinema.active) { this.tour = null; return; }
    tr.t += dt;
    if (tr.t < 1.4) {
      // hinfahren: Ziel jedes Bild neu (falls sich Feld/Dorf gerade umbauen)
      const r = tr.rect();
      if (!r) { this.tour = null; return; }
      this.camGoal = this.rectGoal(r);
    } else if (tr.t >= 1.4 + tr.hold) {
      if (tr.back) this.camGoal = { ...tr.back };
      this.tour = null;
      this.idleT = Math.min(this.idleT, 0);
      return;
    }
    this.idleT = Math.min(this.idleT, -2);
  }
  /** Runde 12b: Kamera gleitet zu einem Punkt (Zoom bleibt, mindestens etwas nah). */
  lookAt(x: number, y: number) {
    this.camGoal = { x, y, z: Math.max(this.userZoom, 2) };
    this.idleT = -6;
  }
  /** Runde 51 (Dorfrunde): Kamera bleibt bei einem wandernden Rechteck, camSpot/camBack = vorher merken und zurück. */
  lookBox(r: [number, number, number, number]) {
    this.tour = null; this.follow = null;
    this.camGoal = this.freeGoal(r, 0, ZOOM_MIN, 8);
    this.idleT = -6;
  }
  /** Wohin eine Kamera-Fahrt danach zurückfährt; null, wenn die Kamera gerade dem Kino-Modus gehörte (dorthin zurück wäre ein Sprung). */
  camSpot(): { x: number; y: number; z: number } | null {
    if (this.cinema.active || this.follow || this.time - this.cinema.endedAt < CINE_RETURN_GAP) return null;
    return { x: this.camX, y: this.camY, z: this.userZoom };
  }
  camBack(to: { x: number; y: number; z: number } | null) { if (to) this.camGoal = { ...to }; this.idleT = -6; }
  /** Runde 12: Kamera gleitet hoch zum Sternenhimmel. */
  lookSky() {
    const [x, y] = this.cosmos.viewPoint();
    this.camGoal = { x, y, z: Math.max(1.1, Math.min(this.userZoom, 1.6)) };
    this.idleT = -6;
  }
  /** „Ganze Szene“: fährt zur Mitte der Spielwelt und zeigt alles. */
  showAll() {
    const [x, y] = this.homeCam();
    this.camGoal = { x, y, z: 1 };
    this.idleT = -6;
  }
  private panT = -1;
  pan(dx: number, dy: number) {
    // Gummiband: je weiter über den Rand, desto zäher
    const [sx, sy] = this.softCam();
    const mx = (this.viewW / this.zoom) * 0.4, my = (this.viewH / this.zoom) * 0.4;
    const fx = 1 - Math.min(0.85, Math.abs(this.camX - sx) / mx), fy = 1 - Math.min(0.85, Math.abs(this.camY - sy) / my);
    const wx = dx / this.zoom, wy = dy / this.zoom;
    this.camX -= Math.sign(wx) === Math.sign(this.camX - sx) || this.camX === sx ? wx * fx : wx;
    this.camY -= Math.sign(wy) === Math.sign(this.camY - sy) || this.camY === sy ? wy * fy : wy;
    this.panT = this.time;
    this.touchT = this.time;
    this.clampCam();
  }

  // ---------------- Krümel ----------------
  private syncKrumel() {
    const want: [KKind, number][] = [
      ['normal', this.st.krumel], ['bohr', this.st.bohr], ['saeger', this.st.saeger],
      ['spreng', this.st.spreng], ['magier', this.st.magier], ['hammer', this.st.hammer],
      ['maulwurf', this.st.maulwurf], ['fackler', this.st.fackler], ['sammler', this.st.sammler],
      ['geist', this.st.geist], ['frost', this.st.frost], ['trommler', this.st.trommler],
      ['glueck', this.st.glueck], ['wirbel', this.st.wirbel], ['sucher', this.st.sucher],
      ['riese', this.st.riese], ['flitzer', this.st.flitzer], ['knirps', this.st.knirps], ['dicker', this.st.dicker], ['glieder', this.st.glieder],
      ['jaeger', this.st.jaeger],
      ['kristall', this.st.kristall], ['glut', this.st.glut], ['lanze', this.st.lanze], ['stern', this.st.stern], ['schatten', this.st.schatten],
      ['pilz', this.st.pilz], ['imker', this.st.imker], ['spiegel', this.st.spiegel], ['flausch', this.st.flausch],
      ['mond', this.st.mond], ['phoenix', this.st.phoenix], ['uhrwerk', this.st.uhrwerk],
      ['igel', this.st.igel], ['wolke', this.st.wolke], ['laterne', this.st.laterne], ['golem', this.st.golem],
      ...HELD_IDS.map(id => [id, (this.s.helden ?? []).includes(id) ? 1 : 0] as [KKind, number]),
    ];
    const total = want.reduce((a, [, n]) => a + n, 0);
    // Krümel-Bündel: ab MERGE_GOAL Krümeln schließen sich je `size` zu einem zusammen (gleiche Stärke, weniger Gewusel)
    const before = this.mergeN;
    const size = this.mergeN = mergeSize(total, this.mergeN);
    for (const [kind, n] of want) {
      const weights = splitWeights(n, size), visual = weights.length;
      const mine = this.krumel.filter(k => k.kind === kind);
      while (mine.length > visual) {
        const k = mine.pop()!;
        if (size > before && this.time > 1) this.mergeFx(k, mine);
        if (k.house >= 0 && this.houses[k.house]) this.houses[k.house].used--;
        this.krumel.splice(this.krumel.indexOf(k), 1);
      }
      while (mine.length < visual) {
        const shiny = rnd() < this.st.shinyChance;
        const k: Krumel = {
          kind, weight: 1, shiny, x: (rnd() - 0.5) * 120, y: GROUND_Y - 8, vx: 0, vy: 0,
          target: -1, tx: 0, ty: 0, sx: 0, sy: -1, mining: false, t: 0, zapT: 1 + rnd() * 3,
          phase: rnd() * 10, bite: 0, hop: 0, hits: 0,
          path: [], pi: 0, rest: 0, restMax: 0, energy: 30 + rnd() * 40, mode: 'work', house: -1, rested: 0, warm: 0, biteN: 0, vari: Math.floor(rnd() * 3), lastCell: -1, dirX: rnd() < 0.5 ? -1 : 1, dirY: 1, hardLimit: Infinity, retryT: 0,
          trait: TRAITS[Math.floor(rnd() * TRAITS.length)], drum: 0, frenzy: 0, rage: 0, spin: 0, spinT: 0, passCell: -1, party: 0,
          idle: '', idleT: rnd() * 2, idleX: 0, breakT: 0, stare: 0, climbing: false,
          // Runde 45 (Leistung): alle späteren Felder gleich anlegen, damit alle Krümel dieselbe innere Form haben (schnelle Zugriffe).
          // Neues optionales Feld in `Krumel` = auch hier eintragen.
          sayT: undefined, headX: undefined, headY: undefined, placing: undefined, seat: undefined, seatFire: undefined, seatAct: undefined,
          seatLift: undefined, seatSwing: undefined, plan: undefined, lastOre: undefined, tpAt: undefined, tpPath: undefined, tpT: undefined,
          tpJ: undefined, toolB: undefined, toolHit: undefined, stuckN: undefined, stubborn: undefined, toss: undefined, cast: undefined,
          scare: undefined, fleeSeen: undefined, deadT: undefined, hunt: undefined, huntOn: undefined, boing: undefined, gv: undefined,
          sq: undefined, wasG: undefined, stepN: undefined, aKey: undefined, aAge: undefined, aT: undefined, face: undefined, faceT: undefined,
          sqA: undefined, wasMoving: undefined, wing: undefined, tilt: undefined, playing: undefined, playIn: undefined, playX: undefined,
          playN: undefined, playGo: undefined,
        };
        if (k.trait === 'fleissig') k.energy *= 1.4;
        if (shiny) {
          this.s.totals.shinies++;
          this.float(k.x, k.y, 'SHINY!', '#ffe9a0', 10);
          this.sparkle(k.x, k.y, 14);
        }
        this.krumel.push(k);
        if (shiny && this.time > 5) noteMoment(this.s, 'shiny', `Shiny-${KIND_NAME[kind]} ${this.nameOf(k)} kam dazu`, 25, '#ffe9a0');
        mine.push(k);
      }
      mine.forEach((k, i) => { k.weight = weights[i]; });
    }
    if (size > before && before > 0 && this.time > 1 && !this.headless) {
      this.rewards.toast({ text: `Krümel-Bündel: je ${size} in 1`, sub: 'Gleiche Stärke, weniger Gewusel', color: mergeColor(size), icon: 'feat' });
    }
  }
  /** Bündel-Größe gerade (1 = jeder Krümel einzeln). */
  mergeN = 0;
  /** Wie viele Krümel es wirklich sind (Bündel zählen alle ihre Krümel). Für Anzeigen statt krumel.length. */
  crewSize(): number { let n = 0; for (const k of this.krumel) n += k.weight; return n; }
  /** Ein Krümel geht in einem anderen seiner Art auf: kleiner Funkenstrich zum Partner. */
  private mergeFx(k: Krumel, rest: Krumel[]) {
    if (this.headless || !rest.length) return;
    const o = rest[Math.floor(rnd() * rest.length)];
    this.bolts.push({ x1: k.x, y1: k.y - 4, x2: o.x, y2: o.y - 4, life: 0.35, color: '255,233,160', straight: true, w: 1 });
    this.sparkle(k.x, k.y - 4, 4);
    o.party = Math.max(o.party, 0.8);
  }

  exposed(): number[] {
    if (!this.exposedCache) {
      const f = this.field;
      this.exposedCache = [];
      if (f.appear >= 1) for (let i = 0; i < f.exposed.length; i++) if (f.exposed[i]) this.exposedCache.push(i);
    }
    return this.exposedCache;
  }
  aliveList(): number[] {
    if (!this.aliveCache) {
      this.aliveCache = [];
      for (let i = 0; i < this.field.hp.length; i++) if (this.field.hp[i] > 0 && !this.field.solid[i]) this.aliveCache.push(i);
    }
    return this.aliveCache;
  }

  // Wegsuche: Breitensuche durch offene Zellen (Himmel-Reihe oben + abgebaute Blöcke).
  private bfsPrev = new Int32Array(0);
  private bfsDist = new Int32Array(0);
  private bfsQueue = new Int32Array(0);
  /** Runde 17: wie gut der Weg bis hierher am Boden/an Wänden/über Bauten führt (nur Wahl unter gleich langen Wegen) */
  private bfsSup = new Int32Array(0);
  /** Runde 45 (Leistung): je Wegsuche gemerkt, ob eine Zelle offen ist (0 = noch nicht gefragt, 1 = offen, 2 = zu). */
  private bfsOpen = new Uint8Array(0);
  private retargetBudget = 0;
  /** Wie viele Krümel gerade an jedem Block arbeiten (für "nicht alle auf einem Haufen"). */
  claims = new Uint8Array(0);

  /** Wie viele Krümel an jeder Seite eines Blocks stehen (4 je Block: oben, unten, links, rechts) – gegen Stapel auf einem Fleck. */
  private sideClaims = new Uint8Array(0);
  private countClaims() {
    const n = this.field.hp.length;
    if (this.claims.length !== n) { this.claims = new Uint8Array(n); this.sideClaims = new Uint8Array(n * 4); } else { this.claims.fill(0); this.sideClaims.fill(0); }
    for (const k of this.krumel) if (k.target >= 0 && k.target < n && this.claims[k.target] < 255) {
      this.claims[k.target]++;
      const si = k.target * 4 + sideOf(k.sx, k.sy);
      if (this.sideClaims[si] < 255) this.sideClaims[si]++;
    }
  }
  /**
   * Runde 6 (Wunsch der Person): Krümel fokussieren eher Gleiches (gleiches Erz wie zuletzt, angefangene Blöcke),
   * aber nicht alle auf einem Haufen: Blöcke, an denen schon viele arbeiten, sind weniger beliebt.
   */
  private focusScore(k: Krumel, i: number, ssx = 0, ssy = -1): number {
    const f = this.field, a = f.anchor(i), c = this.claims;
    let sc = 0;
    sc += (this.sideClaims[i * 4 + sideOf(ssx, ssy)] || 0) * CROWD_SIDE; // genau auf demselben Fleck steht schon einer
    if (k.lastOre && f.ore(i) === k.lastOre) sc -= FOCUS_SAME;
    if (f.hp[a] < f.maxHp[a]) sc -= FOCUS_STARTED;
    const on = c[i] || 0;
    if (on >= CROWD_FREE) sc += (on - CROWD_FREE + 1) * CROWD_CELL;
    let near = 0;
    const W = f.cols, x = i % W;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dy) || x + dx < 0 || x + dx >= W) continue;
      near += c[i + dy * W + dx] || 0;
    }
    if (near > CROWD_NEAR_FREE) sc += (near - CROWD_NEAR_FREE) * CROWD_NEAR;
    return sc;
  }

  retarget(k: Krumel) {
    const f = this.field;
    k.mining = false;
    k.hits = 0;
    k.target = -1;
    k.path = []; k.pi = 0;
    if (f.appear < 1 || this.clearT >= 0) return;
    if (this.retargetBudget <= 0) return; // nächstes Bild weiter versuchen
    this.retargetBudget--;
    if (k.kind === 'geist') { this.ghostTarget(k); return; }
    this.digPlans.check(k);
    const W = f.cols, H = f.rows + 1, N = W * H;
    if (this.bfsPrev.length < N) { this.bfsPrev = new Int32Array(N); this.bfsDist = new Int32Array(N); this.bfsQueue = new Int32Array(N); this.bfsSup = new Int32Array(N); }
    const prev = this.bfsPrev, dist = this.bfsDist, q = this.bfsQueue, sup = this.bfsSup;
    dist.fill(-1, 0, N);
    if (this.bfsOpen.length < N) this.bfsOpen = new Uint8Array(N);
    const og = this.bfsOpen;
    og.fill(0, 0, N);
    // Reihe 0 = Schachtboden direkt über dem Feld (nur im Schacht offen), darunter die Feldzellen
    // (hier ist das Feld immer fertig aufgebaut, siehe f.appear oben)
    const solid = f.solid, hp = f.hp, build = f.build;
    // og: 1 = offen, 2 = zu, 0 = noch nicht nachgesehen. Runde 47: Reihe 0 gleich ganz, der Rest unten in der Suche
    // direkt an Ort und Stelle statt über kleine Funktionen (die Wegsuche ist der größte Posten im Bot).
    for (let e = 0; e < W; e++) og[e] = f.isEntry(e) ? 1 : 2;
    const open = (ex: number, ey: number) => {
      const e = ey * W + ex;
      return (og[e] || (og[e] = !solid[e - W] && hp[e - W] <= 0 ? 1 : 2)) === 1;
    };
    const lastRow = N - W; // erste Zelle der untersten Reihe
    const sx = clamp(Math.floor((k.x - f.left) / BLOCK), 0, W - 1);
    const sy = k.y < 0 ? 0 : clamp(Math.floor(k.y / BLOCK) + 1, 0, H - 1);
    const fromTop = k.y < -BLOCK / 2;
    let qh = 0, qt = 0;
    let s0 = sy * W + sx;
    // Von oben (oder festgesteckt): alle Eingänge gleichzeitig, also Hauptschacht und Kletterseile.
    // Der Weg oben über die Wiese zum Eingang kostet etwas (surfCost), Graben im Feld mehr.
    const multi = fromTop || !open(sx, sy);
    // Runde 13: Portale. Wurzel in Reihe > 0 = Ring, in den man vom Bogen im Schacht springt (nur von oben).
    const surfCost = (e: number) => (multi ? Math.abs((e >= W ? this.portals.gateX : f.left + e * BLOCK + BLOCK / 2) - k.x) / BLOCK * 0.3 : 0);
    const pc = this.portals.usable(), pmark = this.portals.mark, pOn = pc.length > 0 && pmark.length === N;
    let hopD = -1, hopFrom = -1; // Sprung: ab dieser Weglänge kommen alle Ringe dazu (-2 = schon passiert)
    if (multi) {
      s0 = -2;
      for (let ex = 0; ex < W; ex++) if (f.isEntry(ex)) { q[qt++] = ex; dist[ex] = 0; prev[ex] = -1; sup[ex] = 1; }
      if (pOn && fromTop) hopD = PORTAL_HOP;
    } else { q[qt++] = s0; dist[s0] = 0; prev[s0] = -1; sup[s0] = 0; }
    const rootOf = (e: number) => { while (prev[e] >= 0) e = prev[e]; return e; };
    const kind = k.kind;
    const want = (kind === 'spreng' ? 28 : kind === 'sucher' ? 60 : k.trait === 'traeumer' ? 24 : 14) + CROWD_WANT + (this.build.follows(k) ? 30 : 0);
    let best = -1, bestStand = -1, bestScore = Infinity, found = 0, bsx = 0, bsy = -1;
    for (;;) {
      if (hopD >= 0 && (qh >= qt || dist[q[qh]] >= hopD)) {
        // alle Ringe erreichbar, sobald die Breitensuche so weit ist (Reihenfolge bleibt richtig)
        for (const pi of pc) { const pe = pi + W; if (dist[pe] < 0) { dist[pe] = hopD; prev[pe] = hopFrom; sup[pe] = sup[hopFrom] + 1; q[qt++] = pe; } }
        hopD = -2;
      }
      if (!(qh < qt && found < want && qh < 4000)) break;
      const e = q[qh++];
      const ex = e % W, d = dist[e], supE = sup[e];
      if (hopD === -1 && pOn && pmark[e]) { hopD = d + PORTAL_HOP; hopFrom = e; }
      for (let di = 0; di < 4; di++) {
        const dx = DIR_X[di], dy = DIR_Y[di], nx = ex + dx, ne = e + dy * W + dx;
        if (nx < 0 || nx >= W || ne < 0 || ne >= N) continue;
        const dn = dist[ne];
        if (dn >= 0) {
          // Runde 17: gleich lange Wege gibt es viele, lieber den am Boden, an der Wand oder über Leitern/Brücken
          if (dn === d + 1) { const pn = prev[ne]; if (pn >= 0 && supE > sup[pn]) { sup[ne] += supE - sup[pn]; prev[ne] = e; } }
          continue;
        }
        if ((og[ne] || (og[ne] = !solid[ne - W] && hp[ne - W] <= 0 ? 1 : 2)) === 1) {
          // Halt der Zelle wie supportAt, nur über die gemerkten Zellen: Leiter/Brücke 3, Boden 2, Wand 1, Luft 0
          let su = 1;
          if (ne >= W) {
            const b = build[ne - W];
            if (b === LADDER || b === BRIDGE) su = 3;
            else if (ne >= lastRow || (og[ne + W] || (og[ne + W] = !solid[ne] && hp[ne] <= 0 ? 1 : 2)) === 2) su = 2;
            else if (nx > 0 && nx < W - 1
              && (og[ne - 1] || (og[ne - 1] = !solid[ne - 1 - W] && hp[ne - 1 - W] <= 0 ? 1 : 2)) === 1
              && (og[ne + 1] || (og[ne + 1] = !solid[ne + 1 - W] && hp[ne + 1 - W] <= 0 ? 1 : 2)) === 1) su = 0;
          }
          dist[ne] = d + 1; prev[ne] = e; sup[ne] = supE + su; q[qt++] = ne;
          continue;
        }
        // geschlossener Nachbar = Block, an dem man von e aus graben kann
        if (e < W && !f.inShaft(nx)) continue; // von oben nur durch den Schacht
        if (ne < W) continue; // Reihe 0 ist Erdreich über dem Feld, kein Block (sonst Ziel -W.., Krümel stehen still)
        const ny = (ne - nx) / W;
        const i = (ny - 1) * W + nx;
        if (f.solid[i] || f.isLocked(i) || f.effHp(i) >= k.hardLimit) continue; // Fels, gesperrt oder schon gemerkt: zu hart
        found++;
        const ssx = -dx, ssy = -dy; // Seite des Blocks, an der der Krümel steht
        let sc = d + rnd() * 3 + (multi ? surfCost(rootOf(e)) : 0) + this.monsters.danger(nx, ny - 1);
        const near = k.lastCell >= 0 && (Math.abs(f.x(k.lastCell) - nx) + Math.abs(f.y(k.lastCell) - (ny - 1)) <= 1);
        if (near) sc -= 2;
        if (kind === 'normal') sc += ssy === -1 ? -1.5 : ssy === 1 ? 1.5 : 0;
        else if (kind === 'bohr') { sc += ssy === -1 ? -6 : 3; if (k.lastCell >= 0 && f.x(k.lastCell) === nx) sc -= 4; }
        else if (kind === 'saeger') { sc += ssx !== 0 ? -5 : 1; if (dx === k.dirX) sc -= 3; }
        else if (kind === 'spreng') sc = d * 0.3 + rnd() * 20;
        else if (kind === 'magier') sc += (ny - 1) * 0.5;
        else if (kind === 'hammer') sc += ssy === -1 ? -3 : 0;
        else if (kind === 'maulwurf') sc += (f.vein[f.anchor(i)] ? 2 : -2) + (ssy === -1 ? -1 : 0);
        else if (kind === 'sammler') sc += f.vein[f.anchor(i)] ? -6 : 0;
        else if (kind === 'sucher') { const sp0 = f.special[f.anchor(i)], sp = sp0 === 'tree' ? '' : sp0; sc = d * 0.4 + rnd() * 3 + (sp ? (sp === 'treasure' || sp === 'ultra' ? -40 : -20) : 0); }
        else if (kind === 'wirbel') sc += ssx !== 0 ? -2 : 0;
        else if (kind === 'frost') sc += ssy === -1 ? -1 : 0;
        else if (kind === 'flitzer') sc -= Math.abs(nx - W / 2) * 0.35;            // rennt gern bis in die fernen Ecken
        else if (kind === 'knirps') sc += (ny - 1) * 1.2 - (ssy === 1 ? 1 : 0);     // klettert, knabbert am liebsten ganz oben
        else if (kind === 'dicker') sc += ssy === -1 ? -3 : 2;                     // steht gern oben drauf (Bauchplatscher)
        else if (kind === 'riese') sc += ssy === -1 ? -2 : 0;
        else if (kind === 'glieder') sc += rnd() * 6 - (f.vein[f.anchor(i)] ? 2 : 0);
        else if (kind === 'lanze') sc += ssx !== 0 ? -4 : 1;                       // steht gern seitlich: Speer fliegt quer durch die Reihe
        else if (kind === 'kristall') sc += f.vein[f.anchor(i)] ? -2 : 0;          // klingt am schönsten in Erzadern
        if (k.trait === 'traeumer') sc += rnd() * 10;
        else if (k.trait === 'mutig') sc -= (ny - 1) * 0.4;
        else if (k.trait === 'gierig') sc += f.vein[f.anchor(i)] || f.special[f.anchor(i)] ? -4 : 0;
        sc += this.build.scoreBias(k, i) + this.expedition.scoreBias(i) + this.focusScore(k, i, ssx, ssy) + this.digPlans.bias(k, i);
        if (sc < bestScore) { bestScore = sc; best = i; bestStand = e; bsx = ssx; bsy = ssy; }
      }
    }
    if (best < 0) { this.stuck(k); return; }
    k.stuckN = 0;
    k.target = best;
    this.digPlans.chosen(k, best, bsx, bsy, rnd);
    if (best < this.claims.length && this.claims[best] < 255) this.claims[best]++;
    const bsi = best * 4 + sideOf(bsx, bsy);
    if (bsi < this.sideClaims.length && this.sideClaims[bsi] < 255) this.sideClaims[bsi]++;
    k.idle = '';
    if (kind === 'sucher' && f.special[f.anchor(best)]) { const [bx, by] = f.center(best); this.float(bx, by - 10, '?!', '#e0b060', 7); }
    k.sx = bsx; k.sy = bsy;
    const jit = (rnd() - 0.5) * 6;
    k.tx = bsx * (BLOCK / 2 + 5) + (bsy !== 0 ? jit : 0);
    k.ty = bsy * (BLOCK / 2 + 5) + (bsx !== 0 ? jit : 0);
    // Weg vom Ziel-Standplatz zurück zum Start
    const cells: number[] = [];
    for (let e = bestStand; e >= 0 && e !== s0; e = prev[e]) cells.push(e);
    const path: number[] = [];
    let tpAt = -1;
    const jx = (rnd() - 0.5) * 4; // ein Versatz je Weg statt Zittern an jedem Wegpunkt
    if (multi && cells.length && cells[cells.length - 1] >= W) {
      // Runde 13: von oben in den Schacht zum Portal-Bogen, dann in den Ring springen
      if (fromTop && k.y < GROUND_Y + 4) path.push((f.shaftX0 + f.shaftX1) / 2 + (rnd() - 0.5) * 6, GROUND_Y - 8);
      path.push(this.portals.gateX + (rnd() - 0.5) * 4, this.portals.gateY);
      tpAt = path.length / 2 - 1;
    } else if (multi && cells.length) {
      // vom Dorf aus erst zum Eingang (Schacht oder Kletterseil) und hinunter
      const r0 = cells[cells.length - 1];
      const rope = !f.inShaft(r0);
      const cx0 = f.left + r0 * BLOCK + BLOCK / 2 + (rope ? 0 : (rnd() - 0.5) * 6);
      if (fromTop) {
        if (k.y < GROUND_Y + 4) path.push(cx0, GROUND_Y - 8);
        if (rope) path.push(cx0, GROUND_Y + 2); // oben am Seil-Pflock einhaken
      }
    }
    for (let n = cells.length - 1; n >= 0; n--) {
      const e = cells[n], ex = e % W, ey = (e - ex) / W;
      if (n < cells.length - 1 && path.length) {
        // Ring zu Ring: die Zellen liegen nicht nebeneinander = hier wird gesprungen
        const pe = cells[n + 1], px = pe % W, py = (pe - px) / W;
        if (Math.abs(px - ex) + Math.abs(py - ey) > 1) tpAt = path.length / 2 - 1;
      } else if (n === cells.length - 1 && !multi && s0 >= 0) {
        // Krümel steht schon in einem Ring: gleich hier springen
        const qx = s0 % W, qy = (s0 - qx) / W;
        if (Math.abs(qx - ex) + Math.abs(qy - ey) > 1) { path.push(f.left + qx * BLOCK + BLOCK / 2, (qy - 1) * BLOCK + BLOCK / 2); tpAt = 0; }
      }
      // mit Boden darunter: Wegpunkt tiefer, so läuft der Krümel auf dem Boden statt in Zellmitte zu schweben
      const onFloor = ey > 0 && (ey === H - 1 || !open(ex, ey + 1)) && f.build[(ey - 1) * W + ex] !== LADDER;
      path.push(f.left + ex * BLOCK + BLOCK / 2 + jx, (ey - 1) * BLOCK + BLOCK / 2 + (ey === 0 ? -2 : onFloor ? 3 : 0));
    }
    const [cx, cy] = f.center(best);
    path.push(cx + k.tx, cy + k.ty);
    k.path = path;
    k.pi = 0;
    k.tpAt = tpAt; k.tpPath = tpAt >= 0 ? path : undefined;
  }

  private updateKrumel(dt: number) {
    const st = this.st, f = this.field;
    const sp = st.speed * (1 + f.cols / 48) * this.village.speedMult * this.zones.speedMult * this.regel.speedMult * (this.ort?.speed ?? 1) * this.ding.speedMult;
    this.retargetBudget = Math.max(40, Math.ceil(2400 * dt)); // 40 je 1/60-s-Schritt; grobe Schritte (Turbo-Sim) bekommen gleich viel pro Sekunde
    this.countClaims();
    let sleeping = 0;
    this.playOn = playOn(this.crewSize()); // Runde 34: Spielpausen erst ab ein paar Krümeln
    this.playBoost = this.playOn ? PLAY_MULT : 1;
    if (!this.headless) this.play.update();
    for (const k of this.krumel) if ((k.mode === 'tobed' || k.mode === 'sleep') && k.house !== CAMP_HOUSE) sleeping += k.weight;
    this.updateEvents(dt);
    this.life.update(dt);
    this.relicRun.update();
    for (const k of this.krumel) {
      if (k.rested > 0) k.rested -= dt;
      if (k.warm > 0) k.warm -= dt;
      if (k.drum > 0) k.drum -= dt;
      if (k.frenzy > 0) { k.frenzy -= dt; if (rnd() < dt * 12) this.parts.length < FX.cap && this.parts.push({ k: 'dot', x: k.x + (rnd() - 0.5) * 6, y: k.y - 2, vx: (rnd() - 0.5) * 20, vy: -20 - rnd() * 20, life: 0.4, max: 0.4, color: '#ff9a4a', size: 1.5, grav: 0 }); }
      if (k.rage > 0) k.rage -= dt;
      if (k.party > 0) k.party -= dt;
      if (k.cast && k.cast > 0) k.cast -= dt;
      if (k.tpT && k.tpT > 0 && this.portals.tick(k, dt)) continue; // im Portal-Sprung
      if (this.monsters.updateKrumel(k, sp, dt)) continue; // Grab, Flucht, Jagd
      if (k.mode === 'carry') { this.relicRun.step(k, sp, dt); continue; } // Runde 20: Fundstück ins Lager tragen
      if (k.mode === 'sleep') {
        k.rest -= dt;
        if (k.rest <= 0) {
          // ausgeschlafen: fit, aufgewärmt und motiviert zurück an die Arbeit
          const h = this.houses[k.house];
          if (h) { h.used--; k.x = h.x; }
          k.y = GROUND_Y - 8;
          const inCamp = k.house === CAMP_HOUSE;
          k.house = -1; k.mode = 'work';
          k.energy = (110 + rnd() * 70) * st.energyMult * (k.trait === 'fleissig' ? 1.4 : 1);
          k.rested = 60; k.warm = st.warmDur;
          if (inCamp) this.expedition.plus.wakeCamp(k); // Basislager unten im Schacht (Runde 13: Feuer und Essen wirken danach)
          this.sparkle(k.x, k.y - 4, 6);
          k.retryT = 0;
        }
        continue;
      }
      if (k.mode === 'tobed') {
        const gx2 = k.path[k.pi * 2], gy2 = k.path[k.pi * 2 + 1];
        if (gx2 === undefined) { k.mode = 'sleep'; k.rest = 7 * st.sleepMult * (0.8 + rnd() * 0.4); continue; }
        this.walk(k, gx2, gy2, sp * 0.8 * this.kindSpeed(k), dt);
        if (Math.hypot(gx2 - k.x, gy2 - k.y) < 2.5) this.portals.next(k);
        continue;
      }
      if (k.mode === 'break') {
        // Pause oben im Dorf: hinlaufen, dann sitzen, dösen, sich strecken ...
        k.breakT -= dt;
        const gx2 = k.path[k.pi * 2], gy2 = k.path[k.pi * 2 + 1];
        if (gx2 !== undefined) {
          this.walk(k, gx2, gy2, sp * 0.7 * this.kindSpeed(k), dt);
          if (Math.hypot(gx2 - k.x, gy2 - k.y) < 2.5) this.portals.next(k);
        } else if (k.breakT > 0) this.villageLife(k, sp, dt);
        else {
          k.mode = 'work'; k.idle = ''; k.retryT = 0;
          k.energy = (45 + rnd() * 30) * st.energyMult * (k.trait === 'fleissig' ? 1.4 : 1);
          k.warm = Math.max(k.warm, st.warmDur * 0.5);
          if (rnd() < 0.3) this.float(k.x, k.y - 14, ['weiter!', 'auf gehts!', 'so!'][Math.floor(rnd() * 3)], FC.talk, 6);
        }
        continue;
      }
      if (this.playOn && k.target >= 0 && k.rest <= 0 && k.mode === 'work' && k.kind !== 'phoenix') {
        // Runde 34 Spielecke: nach PLAY_WORK s Arbeit (laufen + graben) eine Spielpause, dafür stärker (neutral gerechnet)
        if (k.playIn === undefined) k.playIn = PLAY_WORK * rnd();
        if ((k.playIn -= dt) <= 0) {
          k.mining = false;
          k.rest = k.restMax = PLAY_SEC * (0.85 + rnd() * 0.3);
          k.playIn = PLAY_WORK * (0.8 + rnd() * 0.4);
          k.playing = true; k.seat = undefined; k.playX = undefined;
        }
      }
      if (k.target >= 0 && k.rest <= 0 && k.kind !== 'phoenix' && (k.energy -= dt) <= 0) { // Phönix macht nie Pause
        k.mining = false;
        if (this.expedition.plus.toCamp(k)) continue; // Basislager: gleich unten schlafen
        if (st.beds - sleeping >= k.weight * 0.5 && this.houses.length && f.appear >= 1) {
          // freies Bett: ab nach Hause schlafen
          let hi = 0;
          for (let n = 1; n < this.houses.length; n++) if (this.houses[n].used < this.houses[hi].used) hi = n;
          this.houses[hi].used++;
          sleeping += k.weight;
          k.house = hi; k.mode = 'tobed'; k.target = -1;
          k.path = this.pathHome(k, this.houses[hi].x); k.pi = 0;
          continue;
        }
        // kein Bett frei: manchmal Pause oben im Dorf, sonst kurz bei der Arbeit einnicken
        if (rnd() < 0.3 && f.appear >= 1 && k.kind !== 'geist' && this.houses.length) {
          k.mode = 'break'; k.target = -1; k.idle = ''; k.idleT = 0;
          k.breakT = (8 + rnd() * 7) * st.sleepMult;
          k.path = this.pathHome(k, this.villageSpot()); k.pi = 0;
          this.voice(k, 'yawn');
          continue;
        }
        k.rest = k.restMax = 3.2 * st.sleepMult * (0.8 + rnd() * 0.4);
        k.seat = undefined; // neuen Sitzplatz suchen (nur Optik)
        k.energy = (20 + rnd() * 15) * st.energyMult * (k.trait === 'fleissig' ? 1.4 : 1);
        this.voice(k, 'yawn');
      }
      if (k.target >= 0 && !f.isAlive(k.target)) { k.lastCell = k.target; k.lastOre = f.ore(k.target); this.retarget(k); }
      else if (k.target < 0 && (k.rest <= 0 || this.clearT >= 0) && (k.retryT -= dt) <= 0) this.retarget(k);
      let gx: number, gy: number;
      if (k.target < 0) {
        if (k.y <= GROUND_Y + 4 && k.rest <= 0) {
          // oben im Dorf und nichts zu tun (Feld baut sich auf, Ebene geschafft, alles zu hart): Dorf-Leben
          this.villageLife(k, sp, dt);
          if (k.shiny && rnd() < dt * 3) this.sparkle(k.x + (rnd() - 0.5) * 10, k.y - 6, 1);
          continue;
        }
        gx = k.x; gy = GROUND_Y - 8;                                     // erst hochsteigen
        if (f.appear >= 1 && k.y > GROUND_Y + 4) gy = k.y;               // im Gang: auf den nächsten Weg warten
      } else {
        gx = k.path[k.pi * 2]; gy = k.path[k.pi * 2 + 1];
      }
      if (k.kind === 'glieder') {
        // der Gliedermann bleibt manchmal einfach stehen und starrt
        if (k.stare > 0) { k.stare -= dt; k.mining = false; k.vx *= 0.7; k.vy *= 0.7; continue; }
        if (!k.mining && k.rest <= 0 && rnd() < dt * 0.05) {
          k.stare = 1.2 + rnd() * 1.6;
          if (rnd() < 0.5) this.float(k.x, k.y - 26, '...', FC.talk, 6);
          continue;
        }
      }
      if (k.rest > 0) {
        // kurze Pause: sitzen, schnaufen, Zzz
        k.rest -= dt;
        k.mining = false;
        k.vx *= 0.8; k.vy *= 0.8;
        if (k.playing) {
          if (k.rest <= 0) k.playing = false;
          else if (!this.headless) this.play.step(k, dt); // nur Optik: zur Spielecke laufen, Platz einnehmen
          continue;
        }
        if (!this.headless && this.cozy.seatStep(k, dt)) continue; // Runde 12: erst zum Feuer gehen, dann sitzen
        if (!k.placing && rnd() < dt * 1.2 && !this.cozy.sceneAct(k)) this.float(k.x + 4, k.y - 10, 'z', '#b9a7e8', 5);
        continue;
      }
      if (k.mining) {
        k.x += (gx - k.x) * Math.min(1, dt * 12);
        k.y += (gy - k.y) * Math.min(1, dt * 12);
        k.bite = Math.max(0, k.bite - dt);
        k.t -= dt * this.tempo(k);
        // Grobe Schritte (Turbo-Sim, dt > 1/40 s): mehrere Bisse pro Schritt, Rest wird mitgenommen
        // (+1/120 s je Biss = der mittlere Verlust, den das Spiel bei 60 Bildern/s hat). Im Browser genau wie bisher.
        const coarse = dt > 1 / 40;
        for (let nb = 0; k.t <= 0 && nb < (coarse ? 12 : 1); nb++) {
          const iv = st.biteInterval / this.village.speedMult * (0.8 + rnd() * 0.4) * (KIND_BITE[k.kind] ?? 1);
          k.t = coarse ? k.t + iv + this.tempo(k) / 120 : iv;
          k.bite = 0.14;
          k.hits++;
          this.bite(k);
          if (!coarse || !k.mining || k.target < 0 || !f.isAlive(k.target)) break;
        }
        if (k.t < -1) k.t = 0;
      } else {
        // Laufen: im Browser ein Schritt; bei groben Schritten (Turbo-Sim) in 1/60-s-Teilen, damit Wegpunkte nicht bremsen
        const n = dt > 1 / 40 ? Math.ceil(dt * 60) : 1, sub = dt / n;
        for (let w = 0; w < n; w++) {
          if (w > 0 && k.target >= 0) { gx = k.path[k.pi * 2]; gy = k.path[k.pi * 2 + 1]; if (gx === undefined) break; }
          const dx = gx - k.x, dy = gy - k.y;
          const d = Math.hypot(dx, dy);
          const last = k.target >= 0 && k.pi * 2 >= k.path.length - 2;
          if ((d < 2.5 || (!last && d < 6)) && k.target >= 0) { // Runde 17: Ecken weich nehmen statt Zickzack
            if (last) { k.mining = true; k.t = rnd() * st.biteInterval * 0.5; k.dirX = k.sx !== 0 ? -k.sx : k.dirX; break; }
            else { this.portals.next(k); if (k.tpT && k.tpT > 0) break; }
          } else {
            this.walk(k, gx, gy, sp * (k.target < 0 ? 0.4 : 1) * (k.warm > 0 ? 1.5 : 1) * (k.trait === 'flink' ? 1.25 : 1) * Math.min(1.8, this.tempo(k)) * (k.kind === 'geist' ? 0.7 : 1) * this.kindSpeed(k), sub);
            if (k.kind === 'geist' && st.spuk > 0 && k.target >= 0) this.ghostPass(k);
            else if (k.target >= 0 && k.y > 0 && k.kind !== 'geist') this.build.maybeBuild(k, sub);
          }
          if (k.mining || k.target < 0 && d < 1) break;
        }
      }
      if (k.kind === 'wirbel') this.updateSpin(k, dt);
      if (k.kind === 'trommler' && k.mining) {
        k.zapT -= dt;
        if (k.zapT <= 0) { k.zapT = 4 * (0.8 + rnd() * 0.4); this.drum(k); }
      }
      const every = k.kind === 'spreng' ? 3 : k.kind === 'magier' ? 4 : k.kind === 'hammer' ? st.hammerEvery : k.kind === 'dicker' ? st.plumpEvery
        : k.kind === 'kristall' ? st.resoEvery : k.kind === 'lanze' ? st.lanceEvery : k.kind === 'stern' ? st.starEvery : k.kind === 'schatten' ? st.shadeEvery
        : k.kind === 'pilz' ? st.pilzEvery : k.kind === 'spiegel' ? st.mirrorEvery : k.kind === 'flausch' ? st.snowEvery
        : k.kind === 'mond' ? st.moonEvery : k.kind === 'phoenix' ? st.phoenixEvery : k.kind === 'uhrwerk' ? st.clockEvery
        : k.kind === 'igel' ? st.igelEvery : k.kind === 'wolke' ? st.rainEvery : k.kind === 'laterne' ? st.glowEvery : k.kind === 'golem' ? st.stompEvery
        : HERO_KINDS.has(k.kind) ? HELD_BY_ID[k.kind].every : 0;
      if (every) {
        k.zapT -= dt;
        if (k.zapT <= 0 && k.mining) {
          k.zapT = every * (0.8 + rnd() * 0.4);
          if (k.kind === 'magier') this.zap(k);
          else if (k.kind === 'spreng') this.bomb(k);
          else if (k.kind === 'dicker') this.plump(k);
          else if (k.kind === 'kristall') this.resonate(k);
          else if (k.kind === 'lanze') this.lance(k);
          else if (k.kind === 'stern') this.callStar(k);
          else if (k.kind === 'schatten') this.shadeJump(k);
          else if (k.kind === 'pilz') this.life.plant(k);
          else if (k.kind === 'spiegel') this.life.mirror(k);
          else if (k.kind === 'flausch') this.life.snow(k);
          else if (k.kind === 'mond') this.moonRain(k);
          else if (k.kind === 'igel') this.igelRoll(k);
          else if (k.kind === 'wolke') this.rainCloud(k);
          else if (k.kind === 'laterne') this.lightWave(k);
          else if (k.kind === 'golem') this.stomp(k);
          else if (HERO_KINDS.has(k.kind)) this.heroSkill(k);
          else if (k.kind === 'phoenix') this.fireWing(k);
          else if (k.kind === 'uhrwerk') this.windUp(k);
          else this.smash(k);
        }
      }
      if (k.shiny && rnd() < dt * 3) this.sparkle(k.x + (rnd() - 0.5) * 10, k.y - 6, 1);
    }
  }

  // ---------------- Spezial-Krümel ----------------
  /** Gefrorene Blöcke (Frost-Krümel): Restzeit in s. Darauf machen alle Krümel mehr Schaden. */
  frozen = new Map<number, number>();
  private eiferT = 8;

  /** Tempo-Faktor für Biss und Laufen: Trommel, Eifer-Fieber, Wut. */
  private tempo(k: Krumel) {
    return (k.drum > 0 ? this.st.drumMult : 1) * (k.frenzy > 0 ? 2.5 : 1) * (k.rage > 0 ? 1.2 : 1);
  }

  /** Zufalls-Ereignisse im Schwarm und Ablauf von Effekten. */
  private updateEvents(dt: number) {
    const st = this.st;
    for (const [i, v] of this.frozen) { if (v - dt <= 0 || !this.field.isAlive(i)) this.frozen.delete(i); else this.frozen.set(i, v - dt); }
    if (this.burning.size) this.updateBurning(dt);
    if (this.shooters.length) this.updateStars(dt);
    if (st.eiferEvery > 0 && (this.eiferT -= dt) <= 0) {
      this.eiferT = st.eiferEvery * (0.6 + rnd() * 0.8);
      const cand = this.krumel.filter(k => k.mode === 'work' && k.target >= 0 && k.frenzy <= 0);
      if (cand.length) {
        const k = cand[Math.floor(rnd() * cand.length)];
        k.frenzy = st.eiferDur * (0.8 + rnd() * 0.4);
        this.float(k.x, k.y - 12, 'EIFER!', FC.shout, 9);
        this.ring(k.x, k.y, '#ff9a4a', 16);
        this.sparkle(k.x, k.y - 4, 8);
        if (this.onScreen(k.x, k.y)) wsfx('pip', 1.6);
      }
    }
  }

  /** Geister suchen sich irgendeinen Block, gern tief im Inneren, und schweben direkt hin. */
  private ghostTarget(k: Krumel) {
    const f = this.field, all = this.aliveList();
    let best = -1, bestSc = Infinity;
    for (let n = 0; n < 10 && all.length; n++) {
      const i = all[Math.floor(rnd() * all.length)];
      if (f.effHp(i) >= k.hardLimit || f.isLocked(i)) continue;
      const [cx, cy] = f.center(i);
      const sc = (f.exposed[i] ? 30 : 0) + Math.hypot(cx - k.x, cy - k.y) / BLOCK + rnd() * 12;
      if (sc < bestSc) { bestSc = sc; best = i; }
    }
    if (best < 0) { this.stuck(k); return; }
    k.stuckN = 0;
    k.target = best;
    k.sx = 0; k.sy = -1;
    k.tx = (rnd() - 0.5) * 4; k.ty = -3;
    const [cx, cy] = f.center(best);
    // leicht geschwungener Weg mit einem Zwischenpunkt, damit es nach Schweben aussieht
    const mx = (k.x + cx) / 2 + (rnd() - 0.5) * 40, my = (k.y + cy) / 2 + (rnd() - 0.5) * 20;
    k.path = [mx, my, cx + k.tx, cy + k.ty];
    k.pi = 0;
  }

  /** Spukhaus: Geister beschädigen Blöcke, durch die sie schweben. */
  private ghostPass(k: Krumel) {
    const f = this.field;
    const i = f.at(Math.floor((k.x - f.left) / BLOCK), Math.floor(k.y / BLOCK));
    if (i < 0 || i === k.passCell || i === k.target) return;
    k.passCell = i;
    if (!f.isAlive(i) || this.tooHard(i, k)) return;
    this.hitter = k;
    this.hit(i, this.power(k) * this.st.spuk);
    this.hitter = null;
    const [cx, cy] = f.center(i);
    for (let n = 0; n < 3; n++) this.parts.length < FX.cap && this.parts.push({ k: 'dot', x: cx + (rnd() - 0.5) * 10, y: cy + (rnd() - 0.5) * 10, vx: 0, vy: -15, life: 0.5, max: 0.5, color: '#e8f0ff', size: 1.5, grav: 0 });
  }

  /** Wirbel: dreht sich ab und zu und trifft alles im Umkreis. */
  private updateSpin(k: Krumel, dt: number) {
    const st = this.st, f = this.field;
    if (k.spin > 0) {
      k.spin -= dt;
      k.spinT -= dt;
      if (k.spinT <= 0) {
        k.spinT = 0.2;
        const gx = Math.floor((k.x - f.left) / BLOCK), gy = Math.floor(k.y / BLOCK), r = st.spinR, p = this.power(k) * 0.6;
        this.hitter = k;
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          const j = f.at(gx + dx, gy + dy);
          if (j >= 0 && f.isAlive(j) && !this.tooHard(j, k)) this.hit(j, p);
        }
        this.hitter = null;
        this.ring(k.x, k.y, '#7aa8ff', 8 + r * 10);
      }
      return;
    }
    if (!k.mining) return;
    k.zapT -= dt;
    if (k.zapT <= 0) {
      k.zapT = 5 * (0.7 + rnd() * 0.6);
      k.spin = st.spinDur;
      k.spinT = 0;
      if (rnd() < 0.4) this.float(k.x, k.y - 12, 'WIRBEL!', FC.shout, 7);
    }
  }

  /** Trommler: feuert alle Krümel in der Nähe an. */
  private drum(k: Krumel) {
    const st = this.st, R = st.drumR;
    let n = 0;
    for (const o of this.krumel) {
      if (o.mode !== 'work' || Math.abs(o.x - k.x) > R || Math.abs(o.y - k.y) > R) continue;
      if (Math.hypot(o.x - k.x, o.y - k.y) > R) continue;
      o.drum = 3.5;
      n++;
    }
    this.ring(k.x, k.y, '#ff9ad0', R * 0.6); // Runde 31: ein leiser Pixel-Ring statt zwei großer Kreise
    if (n > 1 && rnd() < 0.5) this.float(k.x, k.y - 12, 'TAM-TAM!', FC.shout, 7);
  }

  /** Glücks-Krümel würfeln bei jedem Biss: Pech, ×3, ×10 oder MEGA-JACKPOT. */
  private rollLuck(k: Krumel, t: number) {
    const st = this.st, f = this.field, lv = st.luckyLvl;
    const [cx, cy] = f.center(t);
    const mega = 0.006 * (1 + 0.4 * lv), jack = 0.04 * (1 + 0.4 * lv), good = 0.18 * (1 + 0.2 * lv), pech = Math.max(0.01, 0.08 - 0.007 * lv);
    let r = rnd();
    if ((r -= mega) < 0) {
      this.float(cx, cy - 16, 'MEGA-JACKPOT ×50', FC.mult, 11);
      this.sparkle(cx, cy, 30);
      if (!this.wucht.schlag(cx, cy, '#ffe066', 2)) this.ring(cx, cy, '#ffe066', 34);
      this.shake = Math.max(this.shake, 5);
      if (this.onScreen(cx, cy)) sfx('relic', 1.2);
      const v = f.value(t) * st.valueMult * st.oreMult * 5;
      for (let n = 0; n < 3; n++) this.storeBall(v, cx + (rnd() - 0.5) * 10, cy + (rnd() - 0.5) * 10);
      k.party = 1.5;
      return 50;
    }
    if ((r -= jack) < 0) {
      this.float(cx, cy - 12, 'JACKPOT ×10', FC.mult, 9);
      this.sparkle(cx, cy, 12);
      this.ring(cx, cy, '#ffd166', 18);
      if (this.onScreen(cx, cy)) sfx('relic', 1.6);
      k.party = 1;
      return 10;
    }
    if ((r -= good) < 0) { this.float(cx, cy - 8, '×3', FC.mult, 7); return 3; }
    if ((r -= pech) < 0) { this.float(cx, cy - 8, 'Pech!', FC.bad, 6); return 0; }
    return 1;
  }

  /** Frost-Krümel: Ziel und Nachbarn einfrieren. */
  private freeze(t: number) {
    const f = this.field, st = this.st, x0 = f.x(t), y0 = f.y(t);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const j = f.at(x0 + dx, y0 + dy);
      if (j < 0 || !f.isAlive(j)) continue;
      if (!this.frozen.has(j) && rnd() < 0.5) {
        const [cx, cy] = f.center(j);
        this.parts.length < FX.cap && this.parts.push({ k: 'dot', x: cx + (rnd() - 0.5) * 12, y: cy + (rnd() - 0.5) * 12, vx: (rnd() - 0.5) * 10, vy: -8, life: 0.6, max: 0.6, color: '#c8f4ff', size: 1.5, grav: 0 });
      }
      this.frozen.set(j, st.frostDur);
    }
  }

  private renderFrozen(ctx: CanvasRenderingContext2D) {
    if (!this.frozen.size) return;
    const f = this.field, t = this.time, own = hasSheet('fx_frost') && hasAnim('fx_frost', 'ice');
    for (const [i, v] of this.frozen) {
      if (!f.isAlive(i)) continue; // Block schon weg: kein Eis in der Luft
      const [cx, cy] = f.center(i);
      if (!this.onScreen(cx, cy)) continue;
      const a = Math.min(1, v * 2);
      if (own) {
        // Reif nur am Rand der ganzen vereisten Stelle, zwischen zwei vereisten Blöcken keiner (sonst Kachel-Muster)
        const cold = (dx: number, dy: number) => { const j = f.at(f.x(i) + dx, f.y(i) + dy); return j >= 0 && this.frozen.has(j) && f.isAlive(j) ? FROST_RIM : 0; };
        const l = cold(-1, 0), r = cold(1, 0), o = cold(0, -1), u = cold(0, 1);
        ctx.save();
        ctx.beginPath(); ctx.rect(cx - BLOCK / 2 + l, cy - BLOCK / 2 + o, BLOCK - l - r, BLOCK - o - u); ctx.clip();
        drawSprite(ctx, 'fx_frost', 'ice', t * 0.25 + i * 0.13, cx, cy, { alpha: FROST_ALPHA * a });
        ctx.restore();
        continue;
      }
      ctx.fillStyle = `rgba(150,225,255,${0.28 * a})`;
      ctx.fillRect(cx - BLOCK / 2, cy - BLOCK / 2, BLOCK, BLOCK);
      ctx.fillStyle = `rgba(230,250,255,${0.7 * a})`;
      ctx.fillRect(cx - BLOCK / 2 + 2, cy - BLOCK / 2 + 2, 3, 1);
      ctx.fillRect(cx + 2, cy + 3, 2, 1);
    }
  }

  kindSpeed(k: Krumel) {
    // Runde 38: jeder Krümel hat sein eigenes Lauf-Tempo (im Mittel gleich), damit nicht alle im Gleichschritt laufen
    return (k.kind === 'flitzer' ? this.st.turbo : KIND_SPEED[k.kind] ?? 1) * pace(k.phase);
  }

  /** Zufälliger Platz im Dorf (zum Bummeln und für Pausen). */
  private villageSpot() {
    const f = this.field, c = (f.shaftX0 + f.shaftX1) / 2;
    const half = clamp(this.villageHalf - 24, 110, 420);
    let x = c + (rnd() * 2 - 1) * half;
    if (Math.abs(x - c) < SHAFT_COLS * BLOCK / 2 + 4) x += (x < c ? -1 : 1) * SHAFT_COLS * BLOCK; // nicht in den Schacht stellen
    return x;
  }

  /** Dorf-Leben: bummeln, im Gras sitzen, dösen, herumstehen, sich strecken, in die Gegend schauen. */
  private villageLife(k: Krumel, sp: number, dt: number) {
    k.idleT -= dt;
    if (k.idleT <= 0 || !k.idle) {
      let r = rnd() * IDLE_ACTS.reduce((a, [, w]) => a + w, 0);
      let act: IdleAct = 'stand';
      for (const [a, w] of IDLE_ACTS) if ((r -= w) < 0) { act = a; break; }
      if (act === k.idle && act !== 'stroll') act = 'stroll';
      k.idle = act;
      k.idleT = act === 'nap' ? 5 + rnd() * 6 : act === 'stroll' ? 10 : act === 'sit' ? 3 + rnd() * 5 : act === 'juggle' || act === 'snack' || act === 'dance' ? 2.5 + rnd() * 3 : 1.5 + rnd() * 3;
      if (act === 'stroll') k.idleX = this.villageSpot();
      // Runde 12 (nur Optik, nie im Bot): zum Sitzen gern ans Lagerfeuer im Dorf
      k.seat = NaN; k.seatAct = undefined;
      if (act === 'sit' && !this.headless) {
        const fire = this.envProps.find(p => p.kind === 'campfire');
        if (fire && h3(k.phase * 13.7, this.time | 0) < 0.65) {
          const side = h3(k.phase, 3) < 0.5 ? -1 : 1;
          k.seat = fire.x + side * (12 + Math.floor(h3(k.phase, 5) * 20)); k.seatFire = fire.x;
          k.idleT += 4; // Weg zum Feuer nicht von der Sitzzeit abziehen
        }
      }
      if (act === 'stretch') this.voice(k, 'yawn');
      if (act === 'look' && k.kind === 'glieder') { k.stare = k.idleT; if (rnd() < 0.4) this.float(k.x, k.y - 26, '...', FC.talk, 6); }
    }
    const gy = GROUND_Y - 8;
    const toSeat = k.idle === 'sit' && k.seat !== undefined && k.seat === k.seat && Math.abs(k.seat - k.x) > 2;
    if (k.idle === 'stroll' || toSeat || Math.abs(k.y - gy) > 3) {
      const gx = k.idle === 'stroll' ? k.idleX : toSeat ? k.seat! : k.x;
      if (toSeat && Math.abs(gx - k.x) < 3 && Math.abs(k.y - gy) < 3) { k.x = gx; return; }
      if (Math.abs(gx - k.x) < 3 && Math.abs(k.y - gy) < 3) { k.idleT = 0; return; }
      this.walk(k, gx, gy, sp * 0.35 * this.kindSpeed(k), dt);
      return;
    }
    k.vx *= 0.8; k.vy *= 0.8;
    k.x += k.vx * dt;
    if (k.idle === 'sit' && k.seatFire !== undefined && k.seat === k.seat && k.seat !== undefined) k.vx = k.seatFire < k.x ? -0.1 : 0.1; // Blick ins Feuer
    if (k.idle === 'nap' && rnd() < dt * 0.9) this.float(k.x + 4, k.y - 10, 'z', '#b9a7e8', 5);
    if (k.idle === 'sit' && rnd() < dt * 0.08) this.float(k.x + 3, k.y - 12, '♪', FC.talk, 5);
    if (k.idle === 'dance' && rnd() < dt * 0.5) this.float(k.x + (rnd() - 0.5) * 8, k.y - 12, '♪', FC.talk, 5);
  }

  walk(k: Krumel, gx: number, gy: number, speed: number, dt: number) {
    const dx = gx - k.x, dy = gy - k.y;
    const d = Math.hypot(dx, dy);
    // Klettern: senkrecht im Seil-Schacht, im Hauptschacht oder in Gängen
    k.climbing = k.kind !== 'geist' && k.y > GROUND_Y - 4 && Math.abs(dy) > Math.abs(dx) * 1.2 && d > 1;
    if (k.climbing) speed *= this.st.climbMult * (KIND_CLIMB[k.kind] ?? 1);
    if (k.y > 0) speed *= this.build.moveMult(k, dx, dy);
    speed *= this.expedition.moveMult(k, dx, dy);
    const v = Math.min(speed, d / dt);
    const ease = Math.min(1, dt * 10);
    k.vx += ((dx / (d || 1)) * v - k.vx) * ease;
    k.vy += ((dy / (d || 1)) * v - k.vy) * ease;
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    k.hop += (Math.hypot(k.vx, k.vy) * dt) / 14;
  }

  /** Weg aus dem Bau durch den Schacht hoch und zum Haus. */
  /**
   * Runde 17: Halt einer Weg-Zelle (Reihe 0 = Schacht, darunter das Feld): Leiter/Brücke 3, Boden darunter 2,
   * Wand daneben 1, frei in der Luft 0. Wählt nur unter gleich langen Wegen, ändert also kein Tempo.
   */
  private supportAt(open: (x: number, y: number) => boolean, W: number, H: number, ex: number, ey: number): number {
    if (ey === 0) return 1;
    const b = this.field.build[(ey - 1) * W + ex];
    if (b === LADDER || b === BRIDGE) return 3;
    if (ey === H - 1 || !open(ex, ey + 1)) return 2;
    return ex === 0 || ex === W - 1 || !open(ex - 1, ey) || !open(ex + 1, ey) ? 1 : 0;
  }

  pathHome(k: Krumel, hx: number, usePortal = true): number[] {
    const f = this.field, W = f.cols, H = f.rows + 1;
    const out: number[] = [];
    k.tpAt = -1; k.tpPath = undefined;
    const cx0 = (f.shaftX0 + f.shaftX1) / 2;
    if (k.y >= -4) {
      const N = W * H;
      if (this.bfsPrev.length < N) { this.bfsPrev = new Int32Array(N); this.bfsDist = new Int32Array(N); this.bfsQueue = new Int32Array(N); }
      const prev = this.bfsPrev, dist = this.bfsDist, q = this.bfsQueue;
      dist.fill(-1, 0, N);
      const open = (ex: number, ey: number) => (ey === 0 ? f.isEntry(ex) : f.isOpen((ey - 1) * W + ex));
      const sx = clamp(Math.floor((k.x - f.left) / BLOCK), 0, W - 1), sy = clamp(Math.floor(k.y / BLOCK) + 1, 0, H - 1);
      let qh = 0, qt = 0, goal = -1;
      const s0 = sy * W + sx;
      if (this.bfsSup.length < N) this.bfsSup = new Int32Array(N);
      const sup = this.bfsSup;
      q[qt++] = s0; dist[s0] = 0; prev[s0] = -1; sup[s0] = 0;
      // Runde 13: erster Ring unterwegs (Sprung zum Bogen im Schacht, wenn das kürzer ist)
      const pmark = this.portals.mark, pOn = usePortal && pmark.length === N && this.portals.usable().length > 0;
      let pFirst = -1;
      while (qh < qt) {
        const e = q[qh++];
        if (e < W) { goal = e; break; }
        if (pOn && pFirst < 0 && pmark[e]) pFirst = e;
        const ex = e % W, ey = (e - ex) / W;
        for (const [dx, dy] of DIRS) {
          const nx = ex + dx, ny = ey + dy;
          if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
          const ne = ny * W + nx;
          if (dist[ne] >= 0) {
            if (dist[ne] === dist[e] + 1 && prev[ne] >= 0 && sup[e] > sup[prev[ne]]) { sup[ne] += sup[e] - sup[prev[ne]]; prev[ne] = e; }
            continue;
          }
          if (!open(nx, ny)) continue;
          dist[ne] = dist[e] + 1; prev[ne] = e; sup[ne] = sup[e] + this.supportAt(open, W, H, nx, ny); q[qt++] = ne;
        }
      }
      const viaPortal = pFirst >= 0 && dist[pFirst] + PORTAL_HOP < (goal >= 0 ? dist[goal] : Infinity);
      const cells: number[] = [];
      for (let e = viaPortal ? pFirst : goal; e >= 0 && e !== s0; e = prev[e]) cells.push(e);
      if (viaPortal && !cells.length) cells.push(s0); // steht schon im Ring
      for (let n = cells.length - 1; n >= 0; n--) {
        const e = cells[n], ex = e % W, ey = (e - ex) / W;
        out.push(f.left + ex * BLOCK + BLOCK / 2, (ey - 1) * BLOCK + BLOCK / 2);
      }
      if (viaPortal) {
        // durch den Ring zum Bogen im Schacht, dann hinauf ins Dorf
        k.tpAt = out.length / 2 - 1; k.tpPath = out;
        out.push(this.portals.gateX, this.portals.gateY, cx0 + (rnd() - 0.5) * 10, GROUND_Y - 8, hx, GROUND_Y - 8);
        return out;
      }
      // am Kletterseil wieder hoch, statt quer durchs Erdreich zum Schacht
      if (goal >= 0 && !f.inShaft(goal)) {
        const rx = f.left + goal * BLOCK + BLOCK / 2;
        out.push(rx, GROUND_Y + 2, rx, GROUND_Y - 8, hx, GROUND_Y - 8);
        return out;
      }
    }
    if (k.y > GROUND_Y - 2) out.push(cx0 + (rnd() - 0.5) * 30, -8, cx0 + (rnd() - 0.5) * 30, GROUND_Y - 8);
    out.push(hx, GROUND_Y - 8);
    return out;
  }

  /**
   * Nur fürs Zeichnen: Welt-y der Kante, auf der die Füße eines Krümels stehen (Fels unter ihm, Brücke,
   * Trampolin, Dorfwiese), oder NaN, wenn er gerade in der Luft hängt (Schacht, Leiter, offener Gang).
   */
  private floorUnder(k: Krumel): number {
    if (k.y < 0) return k.y > GROUND_Y - 14 && k.y <= GROUND_Y - 2 ? GROUND_Y : NaN;
    const f = this.field;
    const c = f.indexAt(k.x, k.y);
    if (c < 0 || !f.isOpen(c)) return NaN;
    const bottom = (f.y(c) + 1) * BLOCK;
    const b = f.build[c];
    if (b === BRIDGE) return bottom - 3;
    if (b === TRAMPOLINE) return bottom - 5;
    return f.y(c) === f.rows - 1 || !f.isOpen(c + f.cols) ? bottom : NaN;
  }

  /**
   * Nur fürs Zeichnen: wie hält sich ein Krümel, der nicht auf festem Boden steht?
   * 'rope' = im Seil-Schacht durchs Erdreich (dort hängt ein echtes Seil), 'ladder' = an einer gebauten Leiter,
   * 'wall' = senkrecht an einer Felswand entlang, 'fly' = frei in der Luft (kleine Flatter-Flügel), '' = steht.
   */
  private airState(k: Krumel, floorY: number): '' | 'rope' | 'ladder' | 'wall' | 'fly' {
    if (k.kind === 'geist' || floorY === floorY) return '';
    const f = this.field;
    if (k.y < 0) {
      if (k.y <= GROUND_Y - 2) return '';
      const col = Math.floor((k.x - f.left) / BLOCK);
      return f.ropeCols.includes(col) && Math.abs(k.x - (f.left + col * BLOCK + BLOCK / 2)) < 3 ? 'rope' : '';
    }
    const c = f.indexAt(k.x, k.y);
    if (c < 0 || !f.isOpen(c)) return '';
    if (f.build[c] === LADDER) return 'ladder';
    const steep = Math.abs(k.vy) > Math.abs(k.vx) * 1.2 && Math.abs(k.vy) > 5;
    if (steep && this.wallSide(k)) return 'wall';
    return 'fly';
  }

  /** Nur fürs Zeichnen: Fels direkt links (-1) oder rechts (1) neben dem Krümel, 0 = beidseits frei. */
  private wallSide(k: Krumel): number {
    const f = this.field;
    const c = f.indexAt(k.x, k.y);
    if (c < 0) return 0;
    const x = f.x(c), y = f.y(c), cx = f.left + x * BLOCK + BLOCK / 2;
    const solidAt = (nx: number) => nx < 0 || nx >= f.cols || !f.isOpen(f.at(nx, y));
    const l = solidAt(x - 1), r = solidAt(x + 1);
    if (l && r) return k.x < cx ? -1 : 1;
    return l ? -1 : r ? 1 : 0;
  }

  /** Kleine Flatter-Flügel hinter dem Körper: schlagen schnell beim Steigen und Fliegen, gleiten beim Sinken. */
  private drawWings(ctx: CanvasRenderingContext2D, k: Krumel, dy: number, fh: number, fw: number, t: number) {
    if (!hasAnim('kwings', 'flap')) return;
    const w = k.wing ?? 0;
    const sc = clamp(fw / 16, 0.8, 1.6);
    const glide = k.vy > 10 && !k.mining;
    const sy = dy - fh * 0.12 - 3 * sc;
    ctx.save();
    ctx.translate(k.x, sy + 3 * sc);
    ctx.scale(sc * (0.4 + 0.6 * w), sc * w);   // klappt beim Landen zusammen
    // steigt der Krümel, schlägt er schneller
    const speed = glide ? 1 : 1 + clamp(-k.vy / 60, 0, 0.8);
    drawSprite(ctx, 'kwings', glide ? 'glide' : 'flap', t * speed + k.phase, 0, -3, { smooth: true, alpha: 0.55 + 0.45 * w });
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /** Nur Optik: wie weit das Seil an der Höhe des Krümels gerade ausschlägt (Krümel schwingt mit). */
  private ropeOffset(k: Krumel): number {
    const f = this.field, col = Math.floor((k.x - f.left) / BLOCK), sw = this.ropeSw.get(col);
    return sw ? sw.a * ((k.y - GROUND_Y) / -GROUND_Y) : 0;
  }
  /** Nur Optik: Pendel-Zustand je Kletterseil (Ausschlag a, Geschwindigkeit v). */
  private ropeSw = new Map<number, { a: number; v: number; t: number }>();
  hitter: Krumel | null = null;
  /** Nur ein paar Krümel nahe der Bildmitte machen Geräusche, sonst wird es zu wuselig. */
  private voiced = new Set<Krumel>();
  private voiceT = 0;
  private closeness = 0;
  private voice(k: Krumel, ev: 'bite' | 'step' | 'yawn', cell = -1, riss = 0) {
    if (!this.voiced.has(k)) return;
    const p = VOICE[k.kind];
    if (ev === 'bite') { wsfx('dig', (0.6 + 0.4 * p) * (0.9 + rnd() * 0.2), cell >= 0 ? matOf(this.field.ore(cell), this.field.special[cell]) : undefined, riss); if (rnd() < 0.12) wsfx('pip', p * (0.8 + rnd() * 0.5)); }
    else if (ev === 'step') wsfx('pip', p * (0.9 + rnd() * 0.3));
    else wsfx('yawn', p);
  }
  private updateVoices(dt: number) {
    this.closeness = clamp((this.userZoom - 1.6) / 2.5, 0, 1);
    this.voiceT -= dt;
    if (this.voiceT > 0) return;
    this.voiceT = 0.8;
    setCloseness(this.closeness);
    this.voiced.clear();
    if (this.closeness < 0.15) return;
    const cand = this.krumel.filter(k => k.mode !== 'sleep').map(k => ({ k, d: Math.hypot(k.x - this.camX, k.y - this.camY) }));
    cand.sort((a, b) => a.d - b.d);
    for (const c of cand.slice(0, 3)) if (c.d * this.zoom < Math.min(this.viewW, this.viewH) * 0.6) this.voiced.add(c.k);
  }
  /** Im Dunkeln (tief im Bau) stellt ein Krümel ab und zu eine Fackel auf, wenn in der Nähe keine steht. */
  private maybeTorch(k: Krumel) {
    const f = this.field;
    if (k.y < BLOCK * 6) return;
    if (rnd() > (k.kind === 'fackler' ? 0.3 : 0.02)) return;
    if (f.torches.length > (f.cols * f.rows) / 40) return;
    const t = k.target, c = f.at(f.x(t) + k.sx, f.y(t) + k.sy);
    if (c < 0 || f.isAlive(c)) return;
    const [x, y] = f.center(c);
    for (const tc of f.torches) { const [tx, ty] = f.center(tc); if (Math.abs(tx - x) + Math.abs(ty - y) < BLOCK * 6) return; }
    f.torches.push(c);
    k.rest = k.restMax = 1; k.placing = true; // Fackel aufstellen (eigene Animation, wenn vorhanden)
    this.sparkle(x, y, 6);
    this.float(x, y - 8, 'Fackel!', '#ffb36a', 6);
  }

  power(k: Krumel) {
    return this.st.dmg * KIND_MULT[k.kind] * k.weight * (k.shiny ? SHINY_MULT : 1) * (k.rested > 0 ? this.st.restedMult : 1)
      * (k.trait === 'stark' ? 1.2 : 1) * (k.rage > 0 ? this.st.rageMult : 1) * this.village.dmgMult * this.weather.dmgMult * this.rewards.powerMult(k) * this.afkFactor * this.mirrorBoost * breakerMult(this.breaker) * this.playBoost;
  }
  /** Kraft ohne AFK-Faktor: entscheidet, welche Blöcke ein Krümel überhaupt angeht (trödeln macht langsamer, aber nie „zu hart“).
   *  Je einzelnem Krümel, nicht je Bündel: ein Bündel schafft keine härteren Blöcke als seine Krümel einzeln. */
  private reachPower(k: Krumel) {
    return this.power(k) / this.afkFactor / this.playBoost / Math.max(1, k.weight);
  }

  /** Steht der Krümel im Licht einer Fackel? */
  private nearTorch(x: number, y: number) {
    // Runde 47: Fackeln einmal nach Höhe in Fächer sortiert, nur die nahen Fächer ansehen (spät sind es Hunderte)
    const spots = this.torchSpots(), R = BLOCK * 4;
    if (this.torchRowsOf !== spots) {
      this.torchRowsOf = spots; this.torchRows = new Map();
      for (const t of spots) { const r = Math.floor(t[1] / R), l = this.torchRows.get(r); if (l) l.push(t[0], t[1]); else this.torchRows.set(r, [t[0], t[1]]); }
    }
    const r0 = Math.floor(y / R);
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      const l = this.torchRows.get(r);
      if (l) for (let n = 0; n < l.length; n += 2) if (Math.abs(l[n] - x) + Math.abs(l[n + 1] - y) < R) return true;
    }
    return false;
  }
  private torchRowsOf: unknown = null;
  private torchRows = new Map<number, number[]>();

  private bite(k: Krumel) {
    const st = this.st, f = this.field;
    let dmg = this.power(k);
    const crit = rnd() < st.critChance;
    if (crit) dmg *= st.critMult;
    const t = k.target;
    const [cx, cy] = f.center(t);
    if (!k.stubborn && this.tooHard(t, k)) {
      // zu hart: einmal draufhauen, rot aufleuchten, merken und etwas anderes suchen
      this.deny(t);
      if (!f.isLocked(t)) k.hardLimit = Math.min(k.hardLimit, f.effHp(t));
      k.lastCell = -1;
      if (this.st.rageMult > 1 && k.rage <= 0) { k.rage = 6; this.float(k.x, k.y - 12, 'GRRR!', FC.shout, 7); }
      this.retarget(k);
      return;
    }
    k.biteN++;
    if (st.comboMult > 1 && k.biteN % 5 === 0) { dmg *= st.comboMult; this.float(cx, cy - 10, 'COMBO!', FC.combo, 7); this.ring(cx, cy, '#7af0ff', 10); }
    const a = f.anchor(t);
    if (k.kind === 'maulwurf' && !f.vein[a] && !f.special[a]) dmg *= st.moleMult;
    if (k.kind === 'glueck') dmg *= this.rollLuck(k, t);
    if (k.kind === 'frost') this.freeze(t);
    if (k.kind === 'glut') this.ignite(t, this.power(k), k);
    if (k.y > BLOCK * 3 && this.nearTorch(k.x, k.y)) dmg *= 1 + st.torchBonus;
    this.chips(cx + k.tx * 0.5, cy + k.ty * 0.5, this.colorOf(t), crit ? 6 : 2);
    this.wucht.biss(cx, cy, this.colorOf(t));
    if (!this.headless) {
      const bx = cx + (k.x < cx - 4 ? -7 : k.x > cx + 4 ? 7 : 0), by = cy + (k.y < cy - 6 ? -7 : k.y > cy + 6 ? 7 : 0);
      this.blitze.neu(crit && st.critChance <= KRIT_WORT_BIS ? 'gross' : 'treffer', bx, by);
      if (funkt(matOf(f.ore(t), f.special[t]), f.ore(t))) this.blitze.spruehen(bx, by, 1);
    }
    if (crit) { if (st.critChance <= KRIT_WORT_BIS) this.float(cx, cy - 8, 'KRIT!', FC.crit, 7); if (this.onScreen(cx, cy)) this.flash(cx, cy, '#ffd8a0', 6); }
    this.hitter = k;
    // Runde 12: Abbau-Klang je Gestein (vor dem Treffer merken, danach kann der Block weg sein)
    const anc = f.anchor(t);
    this.hit(t, dmg);
    this.hitter = null;
    this.aoe.onBite(t, dmg);
    this.voice(k, 'bite', anc, f.isAlive(anc) ? 1 - f.hp[anc] / f.maxHp[anc] : 1);
    this.maybeTorch(k);
    const x0 = f.x(t), y0 = f.y(t);
    if (k.kind === 'saeger') {
      const px = k.sy !== 0 ? 1 : 0, py = k.sx !== 0 ? 1 : 0;
      for (let d = 1; d <= st.saegWidth; d++)
        for (const s of [-1, 1]) { const j = f.at(x0 + px * d * s, y0 + py * d * s); if (j >= 0 && !this.tooHard(j, k)) this.hit(j, dmg * 0.8); }
      const w = st.saegWidth + 0.4;
      this.bolts.push({ x1: cx - px * BLOCK * w, y1: cy - py * BLOCK * w, x2: cx + px * BLOCK * w, y2: cy + py * BLOCK * w, life: 0.1, color: '170,220,160', straight: true, w: 2 });
    }
    if (k.kind === 'riese' && rnd() < st.rieseRubble) {
      // Riese: der Block dahinter zerbröselt mit
      const j = f.at(x0 - k.sx, y0 - k.sy);
      if (j >= 0 && f.isAlive(j) && !this.tooHard(j, k)) {
        const [jx, jy] = f.center(j);
        this.chips(jx, jy, this.colorOf(j), 4);
        this.hit(j, dmg * 0.6);
      }
      if (this.onScreen(cx, cy)) this.shake = Math.max(this.shake, 1.5);
    }
    if (k.kind === 'glieder') {
      // Gliedermann: lange Arme greifen nach weiteren Blöcken in der Nähe
      let n = 0;
      for (let tries = 0; tries < 12 && n < st.reach; tries++) {
        const j = f.at(x0 + Math.floor(rnd() * 5) - 2, y0 + Math.floor(rnd() * 5) - 2);
        if (j < 0 || j === t || !f.isAlive(j) || this.tooHard(j, k)) continue;
        const [jx, jy] = f.center(j);
        this.bolts.push({ x1: k.x, y1: k.y - 10, x2: jx, y2: jy, life: 0.12, color: '232,216,200', straight: true, w: 1 });
        this.hit(j, dmg * 0.6);
        n++;
      }
    }
    if (k.kind === 'bohr') {
      let ex = cx, ey = cy;
      for (let d = 1; d <= st.bohrDepth; d++) {
        const j = f.at(x0 - k.sx * d, y0 - k.sy * d);
        if (j < 0 || (f.isAlive(j) && this.tooHard(j, k))) break;
        this.hit(j, dmg * 0.7);
        ex = cx - k.sx * d * BLOCK; ey = cy - k.sy * d * BLOCK;
      }
      this.bolts.push({ x1: cx + k.sx * 6, y1: cy + k.sy * 6, x2: ex, y2: ey, life: 0.12, color: '150,200,240', straight: true, w: 2 });
    }
  }

  /** Nichts Machbares mehr gefunden: nach ein paar Versuchen beißt er sich stur durch zu harte Blöcke. So bleibt nie alles stehen. */
  private stuck(k: Krumel) {
    k.retryT = 1 + rnd();
    k.stuckN = (k.stuckN || 0) + 1;
    if (k.hardLimit === Infinity) this.noWay = true;
    if (k.stuckN >= 3 && !k.stubborn) {
      k.stubborn = true;
      k.hardLimit = Infinity;
      k.retryT = 0.2;
      if (rnd() < 0.3) this.float(k.x, k.y - 12, 'stur!', FC.talk, 6);
    }
  }

  /** Schlanke Fassung: Decke durchbrochen? Geschenk, Feier und Hinweis (Fenster: ui/werkbank.ts). */
  deckenFest: number[] = [];
  klopf = new Klopfstelle(this);
  urfest = new Urfest(this);
  /** Schlanke Fassung: „Unsere Reise“ am Andenken */
  onReise?: () => void;
  private deckenTick() {
    const neu = deckenPruefen(this.s);
    if (!neu.length) return;
    this.deckenFest.push(...neu);
    this.wurm.happen(neu.length);
    this.refreshStats();
    if (this.headless) return;
    const k = neu[neu.length - 1], f = this.field;
    this.shake = Math.max(this.shake, 5);
    const y = Math.min(f.height, Math.max(0, (deckenLage()[k] - f.depth0) / f.span * f.height));
    bruchStart(this, k, y, { label: `Steindecke ${k + 1} von ${DECKEN.length} durchbrochen`, text: SCHLAF[k], sub: this.s.kern.count ? `${geschenkVon(this.s.run.bank)} Gratis-Stufen · das Gestein darunter ist weich` : `Neu: ${HINTER[k][1]} · das Gestein darunter ist weich`, color: '#ffd98a', life: 5, max: 5 });
  }
  /** Schlanke Fassung: so viel stärker wirken die eingespannten Werkzeuge auf diese Zelle (Steindecken), dazu die Vorarbeit im ganzen Abschnitt. */
  deckeHilft(i: number): number {
    if (!SLIM) return 1;
    const b = this.s.run.bank, k = this.field.decke(i), d = this.field.depth(i);
    return (k < 0 ? traumWeich(b) : deckeMult(b, k)) * rissMult(b, deckenDurch(d)) * (this.s.kern.count ? urgestein(this.s.kern.count, d - kernDepth(this.s)) : 1);
  }
  /** Braucht dieser Krümel für den Block mehr als HARD_BITES Bisse? Dann sind erst Upgrades nötig. */
  tooHard(i: number, k: Krumel) {
    const f = this.field;
    return f.isAlive(i) && (f.isLocked(i) || f.effHp(i) > this.reachPower(k) * this.st.critMult * this.st.hardReach * this.deckeHilft(i));
  }
  denyFx = new Map<number, number>();
  private denyMsgT = 0;
  private deny(i: number) {
    const f = this.field;
    for (const c of f.cellsOf(i)) this.denyFx.set(c, 0.6);
    const [x, y] = f.center(i);
    this.chips(x, y, '#ff5a7a', 3);
    sfx('click', 0.5);
    if (this.time - this.denyMsgT > 2.5) { this.denyMsgT = this.time; this.float(x, y - 10, 'zu hart!', FC.bad, 7); }
  }

  private zap(k: Krumel) {
    // Blitze auf zufällige Blöcke irgendwo im Feld (auch tief drinnen)
    const all = this.aliveList();
    for (let n = 0; n < this.st.blitzCount && all.length; n++) {
      const i = all[Math.floor(rnd() * all.length)];
      const [cx, cy] = this.field.center(i);
      this.bolts.push({ x1: k.x, y1: k.y - 4, x2: cx, y2: cy, life: 0.28, color: '196,176,236' });
      this.flash(cx, cy, '#e8d8ff', 10);
      this.hit(i, this.power(k) * 3);
    }
  }

  private bomb(k: Krumel) {
    const f = this.field, t = k.target, r = this.st.sprengRadius;
    const x0 = f.x(t), y0 = f.y(t);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) this.hit(f.at(x0 + dx, y0 + dy), this.power(k) * 5);
    const [cx, cy] = f.center(t);
    this.boom(cx, cy, 10 + r * 8, 1);
  }

  /** Platzhalter-Gliedermann: Krümel-Körper auf zu langen, dünnen Menschenbeinen, mit langen Armen. Bewusst unheimlich. */
  private drawGlieder(ctx: CanvasRenderingContext2D, k: Krumel, name: string, anim: string, t: number, flip: boolean, tint: string | undefined, moving: boolean) {
    const dir = flip ? -1 : 1, x = k.x, y = k.y;
    const bob = moving ? Math.abs(Math.sin(k.hop * Math.PI)) * 1.2 : Math.sin(t * 1.3 + k.phase) * 0.3;
    const hipY = y - 6 - bob, shY = y - 13 - bob;
    const limb = (ax: number, ay: number, bx: number, by: number, bend: number) => {
      const mx = (ax + bx) / 2 + bend, my = (ay + by) / 2;
      ctx.strokeStyle = '#2a1626'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(mx, my); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = '#e8d8c8'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(mx, my); ctx.lineTo(bx, by); ctx.stroke();
    };
    // Beine: Knie knicken nach vorn, Schritte lang und staksig
    for (const s of [-1, 1]) {
      const ph = k.hop * Math.PI + (s > 0 ? Math.PI : 0);
      const fx = x + s * 1.5 + (moving ? Math.sin(ph) * 4.5 * dir : 0);
      const fy = y + 4 - (moving ? Math.max(0, -Math.cos(ph)) * 2.5 : 0);
      limb(x + s * 1.5, hipY, fx, fy, 2.5 * dir);
      ctx.fillStyle = '#2a1626';
      ctx.fillRect(fx - 1 + dir, fy, 3, 1);
    }
    drawSprite(ctx, name, anim, t + k.phase, x, hipY - 6, { flip, smooth: true, scale: 0.8, tint });
    // Arme: einer greift beim Arbeiten nach dem Block, sonst hängen beide bis zum Boden
    const [cx, cy] = k.mining && k.target >= 0 ? this.field.center(k.target) : [0, 0];
    for (const s of [-1, 1]) {
      const sx = x + s * 3;
      let hx = sx + s * 1 + Math.sin(t * 2 + k.phase + s) * (k.stare > 0 ? 0 : 1.2), hy = y + 3;
      if (k.mining && k.target >= 0 && s === dir) { hx = cx + k.tx * 0.35 + (rnd() - 0.5) * k.bite * 8; hy = cy + k.ty * 0.35; }
      limb(sx, shY, hx, hy, -s * 2);
      ctx.fillStyle = '#f0e0d0';
      ctx.fillRect(hx - 1, hy - 1, 2, 2);
      ctx.fillRect(hx - 1 + s, hy + 1, 1, 1);
    }
    if (k.stare > 0) {
      // starrt direkt in die Kamera
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, hipY - 8, 2, 2);
      ctx.fillRect(x + 1, hipY - 8, 2, 2);
      ctx.fillStyle = '#000000';
      ctx.fillRect(x - 2, hipY - 7, 1, 1);
      ctx.fillRect(x + 1, hipY - 7, 1, 1);
    }
  }

  /** Dicker: springt hoch und landet mit dem Bauch auf 3 Blöcken. */

  // ---------------- Runde 11: Tiefen-Krümel ----------------
  /** Glühende Blöcke (Glut-Krümel): Restzeit, Brand-Schaden je Sekunde, Generation (Sprünge) */
  burning = new Map<number, { t: number; dps: number; gen: number }>();
  private burnTick = 0;
  /** Fallende Sternschnuppen (Sternen-Krümel): fliegen kurz, schlagen dann in 3×3 ein. */
  private shooters: { x: number; y: number; tx: number; ty: number; t: number; max: number; i: number; p: number }[] = [];

  /** Glut-Krümel: Block brennt eine Weile; höchstens 60 Glutnester gleichzeitig. */
  ignite(i: number, power: number, k: Krumel | null, gen = 0) {
    const f = this.field, st = this.st;
    if (!f.isAlive(i) || f.isLocked(i) || (k && this.tooHard(i, k))) return;
    const cur = this.burning.get(i);
    const dps = power * st.burnDps;
    if (cur) { cur.t = Math.max(cur.t, st.burnDur); cur.dps = Math.max(cur.dps, dps); return; }
    if (this.burning.size >= 60) return;
    this.burning.set(i, { t: st.burnDur, dps, gen });
  }
  private updateBurning(dt: number) {
    const f = this.field, st = this.st;
    this.burnTick += dt;
    // Takt 0,25 s, Rest wird mitgenommen (stimmt auch bei groben Turbo-Schritten)
    while (this.burnTick >= 0.25) {
      this.burnTick -= 0.25;
      for (const [i, b] of this.burning) {
        if (!f.isAlive(i)) {
          this.burning.delete(i);
          // Feuer springt beim Zerbrechen auf einen Nachbarn (jede Generation etwas schwächer, höchstens 4 Sprünge)
          if (b.gen < 4 && rnd() < st.burnJump) {
            const nb = f.neighbors(i).filter(j => f.isAlive(j) && !f.isLocked(j) && !this.burning.has(j));
            if (nb.length) {
              const j = nb[Math.floor(rnd() * nb.length)];
              this.ignite(j, b.dps / st.burnDps * 0.8, null, b.gen + 1);
              if (!this.headless) {
                const [ax, ay] = f.center(i), [bx, by] = f.center(j);
                this.bolts.push({ x1: ax, y1: ay, x2: bx, y2: by, life: 0.15, color: '255,150,70', straight: true, w: 2 });
                if (rnd() < 0.25) this.float(bx, by - 8, 'fauch!', '#ffb06a', 6);
              }
            }
          }
          continue;
        }
        b.t -= 0.25;
        this.hit(i, b.dps * 0.25);
        if (b.t <= 0) this.burning.delete(i);
      }
      if (!this.burning.size) { this.burnTick = 0; break; }
    }
  }

  /** Kristall-Krümel: Resonanz – gleiche Blöcke (gleiches Erz/Gestein) in der Nähe klingen mit. */
  private resonate(k: Krumel) {
    const f = this.field, st = this.st, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const ore = f.ore(t), x0 = f.x(t), y0 = f.y(t), R = 4;
    const cand: number[] = [];
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const j = f.at(x0 + dx, y0 + dy);
      if (j < 0 || j === t || !f.isAlive(j) || f.ore(j) !== ore || this.tooHard(j, k)) continue;
      cand.push(j);
    }
    for (let n = cand.length - 1; n > 0; n--) { const m = Math.floor(rnd() * (n + 1)); [cand[n], cand[m]] = [cand[m], cand[n]]; }
    const p = this.power(k) * st.resoMult;
    const [cx, cy] = f.center(t);
    this.hitter = k;
    this.hit(t, p);
    for (const j of cand.slice(0, st.resoN)) {
      const [jx, jy] = f.center(j);
      this.bolts.push({ x1: cx, y1: cy, x2: jx, y2: jy, life: 0.22, color: '150,240,255', straight: true, w: 1 });
      this.hit(j, p);
      if (!this.headless) this.ring(jx, jy, '#9cf0ff', 8);
    }
    this.hitter = null;
    k.cast = 0.5;
    this.ring(cx, cy, '#9cf0ff', 14);
    this.ring(cx, cy, '#c77dff', 26);
    if (rnd() < 0.4) this.float(cx, cy - 12, 'KLING!', '#bff6ff', 7);
    if (this.onScreen(cx, cy)) wsfx('pip', 2.2);
  }

  /** Lanzen-Krümel: Speer fliegt geradeaus durch mehrere Blöcke (wie ein Bohrer, aber weiter und stärker). */
  private lance(k: Krumel) {
    const f = this.field, st = this.st, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const x0 = f.x(t), y0 = f.y(t), p = this.power(k) * st.lanceMult;
    const [cx, cy] = f.center(t);
    let ex = cx, ey = cy, n = 0;
    this.hitter = k;
    for (let d = 0; d < st.lanceLen; d++) {
      const j = f.at(x0 - k.sx * d, y0 - k.sy * d);
      if (j < 0) break;
      if (f.isAlive(j)) {
        if (this.tooHard(j, k)) break; // bleibt in zu hartem Stein stecken
        this.hit(j, p * (1 - d * 0.06));
        n++;
        if (!this.headless) { const [jx, jy] = f.center(j); this.chips(jx, jy, this.colorOf(j), 2); }
      }
      ex = cx - k.sx * d * BLOCK; ey = cy - k.sy * d * BLOCK;
    }
    this.hitter = null;
    k.cast = 0.5;
    this.bolts.push({ x1: k.x, y1: k.y - 6, x2: ex, y2: ey, life: 0.18, color: '200,210,230', straight: true, w: 2 });
    this.bolts.push({ x1: ex - k.sx * 6, y1: ey - k.sy * 6 - 1, x2: ex, y2: ey - 1, life: 0.3, color: '255,255,255', straight: true, w: 2 });
    if (n >= 4 && rnd() < 0.5) this.float(cx, cy - 12, 'ZACK!', '#dfe6f2', 8);
    if (this.onScreen(cx, cy)) wsfx('dig', 1.3);
  }

  /** Sternen-Krümel: ruft eine Sternschnuppe auf einen Block in der Nähe (gern tiefer drin). */
  private callStar(k: Krumel) {
    const f = this.field, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const x0 = f.x(t), y0 = f.y(t);
    let best = t;
    for (let n = 0; n < 8; n++) {
      const j = f.at(x0 + Math.floor(rnd() * 9) - 4, y0 + Math.floor(rnd() * 7) - 1);
      if (j >= 0 && f.isAlive(j) && !f.isLocked(j) && !this.tooHard(j, k)) { best = j; break; }
    }
    const [tx, ty] = f.center(best);
    const max = 0.7;
    this.shooters.push({ x: tx - 60 + rnd() * 30, y: ty - 160, tx, ty, t: max, max, i: best, p: this.power(k) * this.st.starMult });
    k.cast = 0.9;
    if (rnd() < 0.3) this.float(k.x, k.y - 14, 'Sternchen!', '#ffe27a', 7);
  }
  private updateStars(dt: number) {
    const f = this.field;
    for (const s of this.shooters) {
      s.t -= dt;
      if (!this.headless && s.t > 0 && rnd() < dt * 40) {
        const q = 1 - s.t / s.max, x = s.x + (s.tx - s.x) * q, y = s.y + (s.ty - s.y) * q;
        this.parts.length < FX.cap && this.parts.push({ k: 'dot', x, y, vx: (rnd() - 0.5) * 8, vy: -6, life: 0.5, max: 0.5, color: rnd() < 0.5 ? '#ffe27a' : '#d4ccff', size: 1.5, grav: 0 });
      }
      if (s.t > 0) continue;
      const x0 = f.x(s.i), y0 = f.y(s.i);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) this.hit(f.at(x0 + dx, y0 + dy), s.p * (dx || dy ? 0.6 : 1));
      if (!this.headless) {
        this.flash(s.tx, s.ty, '#fff4c8', 16);
        this.ring(s.tx, s.ty, '#ffe27a', 22);
        this.sparkle(s.tx, s.ty, 10);
        if (this.onScreen(s.tx, s.ty)) { this.shake = Math.max(this.shake, 2); sfx('relic', 2.2); }
      }
    }
    this.shooters = this.shooters.filter(s => s.t > 0);
  }

  /** Schatten-Krümel: springt durch die Dunkelheit an einen fernen freien Block und reißt beim Aufprall ein Loch. */
  private shadeJump(k: Krumel) {
    const f = this.field, all = this.aliveList();
    const openAt = (j: number) => j >= 0 && !f.solid[j] && (f.hp[j] <= 0 || !f.built(j));
    for (let n = 0; n < 16 && all.length; n++) {
      const i = all[Math.floor(rnd() * all.length)];
      if (!f.exposed[i] || f.isLocked(i) || this.tooHard(i, k) || i === k.target) continue;
      const x0 = f.x(i), y0 = f.y(i);
      const sides = ([[0, -1], [-1, 0], [1, 0], [0, 1]] as const).filter(([dx, dy]) => openAt(f.at(x0 + dx, y0 + dy)));
      if (!sides.length) continue;
      const [sx, sy] = sides[Math.floor(rnd() * sides.length)];
      const [cx, cy] = f.center(i);
      const ox = k.x, oy = k.y;
      if (!this.headless) { this.puff(ox, oy); }
      k.target = i; k.sx = sx; k.sy = sy;
      k.tx = sx * (BLOCK / 2 + 5); k.ty = sy * (BLOCK / 2 + 5);
      k.x = cx + k.tx; k.y = cy + k.ty; k.vx = 0; k.vy = 0;
      k.path = [k.x, k.y]; k.pi = 0;
      k.mining = true; k.climbing = false; k.lastCell = -1;
      k.cast = 0.45;
      const p = this.power(k) * this.st.shadeMult;
      this.hitter = k;
      this.hit(i, p);
      for (const j of f.neighbors(i)) if (!this.tooHard(j, k)) this.hit(j, p * 0.5);
      this.hitter = null;
      if (!this.headless) {
        this.puff(k.x, k.y);
        this.ring(cx, cy, '#bd6bff', 18);
        if (rnd() < 0.35) this.float(cx, cy - 12, 'WUSCH!', '#d8b8ff', 7);
        if (this.onScreen(cx, cy)) wsfx('pip', 0.6);
      }
      return;
    }
  }
  /** Violette Rauchwolke (Schatten-Sprung). */
  puff(x: number, y: number) {
    for (let n = 0; n < 8; n++) this.parts.length < FX.cap && this.parts.push({ k: 'dot', x: x + (rnd() - 0.5) * 8, y: y - 4 + (rnd() - 0.5) * 8, vx: (rnd() - 0.5) * 30, vy: -10 - rnd() * 20, life: 0.6, max: 0.6, color: rnd() < 0.5 ? '#463a66' : '#bd6bff', size: 2, grav: 0 });
  }

  /** Glut und fallende Sterne zeichnen. */
  private renderDeep(ctx: CanvasRenderingContext2D) {
    const f = this.field, t = this.time;
    for (const [i, b] of this.burning) {
      const [cx, cy] = f.center(i);
      if (!this.onScreen(cx, cy)) continue;
      const a = Math.min(1, b.t) * (0.55 + 0.25 * Math.sin(t * 14 + i));
      ctx.fillStyle = `rgba(255,110,40,${0.25 * a})`;
      ctx.fillRect(cx - BLOCK / 2, cy - BLOCK / 2, BLOCK, BLOCK);
      ctx.fillStyle = `rgba(255,200,90,${0.8 * a})`;
      const fl = Math.floor(t * 8 + i) % 3;
      ctx.fillRect(cx - 4 + fl * 3, cy - BLOCK / 2 + 1 + fl, 2, 2);
      ctx.fillRect(cx + 3 - fl, cy + 2, 1, 2);
      if (rnd() < 0.04) this.parts.length < FX.cap && this.parts.push({ k: 'dot', x: cx + (rnd() - 0.5) * 10, y: cy - 4, vx: (rnd() - 0.5) * 6, vy: -18, life: 0.7, max: 0.7, color: rnd() < 0.5 ? '#ffb14a' : '#ff6a3a', size: 1, grav: 0 });
      this.ambience.lights.push([cx, cy, 14 * a]);
    }
    for (const s of this.shooters) {
      const q = 1 - s.t / s.max, x = s.x + (s.tx - s.x) * q, y = s.y + (s.ty - s.y) * q;
      const dx = (s.tx - s.x) / 160 * 18, dy = (s.ty - s.y) / 160 * 18;
      ctx.strokeStyle = 'rgba(255,226,122,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = '#fff4c8';
      ctx.fillRect(Math.round(x) - 2, Math.round(y) - 1, 4, 2);
      ctx.fillRect(Math.round(x) - 1, Math.round(y) - 2, 2, 4);
    }
  }

  // ---------------- Runde 37: mehr Krümel ----------------
  /** Igel-Krümel: rollt sich ein und kugelt geradeaus durch ein paar Blöcke (bleibt in zu hartem Stein stecken). */
  private igelRoll(k: Krumel) {
    const f = this.field, st = this.st, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const x0 = f.x(t), y0 = f.y(t), p = this.power(k) * st.igelMult;
    let n = 0;
    this.hitter = k;
    for (let d = 0; d < st.igelLen; d++) {
      const j = f.at(x0 - k.sx * d, y0 - k.sy * d);
      if (j < 0 || !f.isAlive(j) || f.isLocked(j) || this.tooHard(j, k)) break;
      this.hit(j, p);
      n++;
      if (!this.headless) { const [jx, jy] = f.center(j); this.chips(jx, jy, this.colorOf(j), 2); }
    }
    this.hitter = null;
    k.cast = 0.6;
    if (!this.headless) {
      const [cx, cy] = f.center(t);
      if (n >= 3 && rnd() < 0.35) this.float(cx, cy - 12, 'KULLER!', '#e8c898', 7);
      if (this.onScreen(cx, cy)) wsfx('dig', 0.9);
    }
  }
  /** Wolken-Krümel: Regenschauer auf eine Reihe Blöcke um das Ziel. */
  private rainCloud(k: Krumel) {
    const f = this.field, st = this.st, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const x0 = f.x(t), y0 = f.y(t), p = this.power(k) * st.rainMult, half = (st.rainW - 1) / 2;
    this.hitter = k;
    for (let dx = -half; dx <= half; dx++) {
      const j = f.at(x0 + dx, y0);
      if (j < 0 || !f.isAlive(j) || f.isLocked(j) || this.tooHard(j, k)) continue;
      this.hit(j, p);
    }
    this.hitter = null;
    k.cast = 0.8;
    if (!this.headless) {
      const [cx, cy] = f.center(t);
      for (let n = 0; n < 12; n++) this.parts.length < FX.cap && this.parts.push({ k: 'dot', x: cx + (rnd() - 0.5) * BLOCK * st.rainW, y: cy - 22 - rnd() * 8, vx: 0, vy: 60 + rnd() * 30, life: 0.4, max: 0.4, color: rnd() < 0.5 ? '#9cc8f0' : '#c8e0f8', size: 1, grav: 0 });
      if (rnd() < 0.3) this.float(cx, cy - 14, 'Platsch!', '#b8d8f4', 7);
      if (this.onScreen(cx, cy)) wsfx('pip', 1.4);
    }
  }
  /** Laternen-Krümel: warme Lichtwelle auf alle Blöcke im Umkreis 2 um das Ziel. */
  private lightWave(k: Krumel) {
    const f = this.field, st = this.st, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const x0 = f.x(t), y0 = f.y(t), p = this.power(k) * st.glowMult;
    this.hitter = k;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (dx * dx + dy * dy > 5) continue;
      const j = f.at(x0 + dx, y0 + dy);
      if (j < 0 || !f.isAlive(j) || f.isLocked(j) || this.tooHard(j, k)) continue;
      this.hit(j, p);
    }
    this.hitter = null;
    k.cast = 0.8;
    if (!this.headless) {
      const [cx, cy] = f.center(t);
      this.ring(cx, cy, '#f0b048', BLOCK * 1.6);
      this.ambience.lights.push([cx, cy, 26]);
      if (rnd() < 0.3) this.float(cx, cy - 14, 'Lichtlein', '#ffd88a', 7);
      if (this.onScreen(cx, cy)) wsfx('pip', 1.9);
    }
  }
  /** Golem-Krümel: Stampfer – 5 Blöcke in der Ziel-Reihe, die Reihe darunter halb so stark. */
  private stomp(k: Krumel) {
    const f = this.field, st = this.st, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const x0 = f.x(t), y0 = f.y(t), p = this.power(k) * st.stompMult;
    this.hitter = k;
    for (let dy = 0; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) {
      const j = f.at(x0 + dx, y0 + dy);
      if (j < 0 || !f.isAlive(j) || f.isLocked(j) || this.tooHard(j, k)) continue;
      this.hit(j, p * (dy ? 0.5 : 1));
    }
    this.hitter = null;
    k.cast = 0.7;
    if (!this.headless) {
      const [cx, cy] = f.center(t);
      for (let dx = -2; dx <= 2; dx++) this.chips(cx + dx * BLOCK, cy + BLOCK / 2, '#8a8a78', 2);
      if (rnd() < 0.35) this.float(cx, cy - 14, 'BUMM!', '#c8c8a8', 8);
      if (this.onScreen(cx, cy)) { this.shake = Math.max(this.shake, 1.5); wsfx('dig', 0.6); }
    }
  }

  // ---------------- Runde 38: Helden-Krümel ----------------
  /** Fund-Moment (UI: ui/helden.ts), gesetzt von main.ts. */
  onHero?: (h: Held) => void;
  /** Ein Held schließt sich an, wenn der Lauf zum ersten Mal in seine Tiefe gräbt. Kein `rnd()`. */
  private findHeld(x: number, y: number) {
    const s = this.s;
    const h = heldDue(s.helden ??= [], s.run.maxDepth, s.kern.count);
    if (!h) return;
    s.helden.push(h.id);
    this.syncKrumel();
    noteMoment(s, 'hero', `${h.name} hat sich dem Schwarm angeschlossen`, 90, h.color);
    if (this.headless) return;
    const k = this.krumel.find(q => q.kind === h.id);
    if (k) { k.x = x; k.y = y; k.party = 3; }
    this.float(x, y - 14, h.name + '!', h.color, 10);
    this.sparkle(x, y, 16);
    this.ring(x, y, h.color, 16);
    this.rewards.toast({ text: `${h.name} schließt sich an!`, sub: `${h.title} · ${h.skill}`, color: h.color, icon: 'feat' });
    this.onHero?.(h);
  }

  /** Helden-Fähigkeit je Held (eigene Wirkung, die keine andere Art hat). */
  private heroSkill(k: Krumel) {
    const h = HELD_BY_ID[k.kind];
    if (k.kind === 'oma') this.kennerblick(k);
    else if (k.kind === 'bruno') this.grosserRums(k);
    else if (k.kind === 'pip') this.kettenschlag(k);
    else if (k.kind === 'mo') this.tiefenruf(k);
    k.cast = 0.8;
    if (!this.headless && h && rnd() < 0.3 && this.onScreen(k.x, k.y)) this.float(k.x, k.y - 16, h.skill + '!', h.color, 7);
  }
  /** Oma Krume: der wertvollste Erz-Block im Umkreis 4 bekommt einen sehr kräftigen Schlag. */
  private kennerblick(k: Krumel) {
    const f = this.field, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const x0 = f.x(t), y0 = f.y(t), R = 4;
    let best = -1, bv = -1;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy > R * R) continue;
      const j = f.at(x0 + dx, y0 + dy);
      if (j < 0 || !f.isAlive(j) || f.isLocked(j) || this.tooHard(j, k)) continue;
      const v = f.value(j);
      if (v > bv) { bv = v; best = j; }
    }
    if (best < 0) return;
    this.hitter = k;
    this.hit(best, this.power(k) * 12);
    this.hitter = null;
    if (!this.headless) {
      const [cx, cy] = f.center(best);
      this.bolts.push({ x1: k.x, y1: k.y - 6, x2: cx, y2: cy, life: 0.4, color: '232,200,240', straight: true, w: 1 });
      this.sparkle(cx, cy, 6);
      if (this.onScreen(cx, cy)) wsfx('pip', 1.4);
    }
  }
  /** Bruno Bumms: eine Ladung trifft alle Blöcke im Kreis mit Radius 2,5 (innen stärker). */
  private grosserRums(k: Krumel) {
    const f = this.field, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const x0 = f.x(t), y0 = f.y(t), p = this.power(k) * 5;
    this.hitter = k;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 > 6) continue;
      const j = f.at(x0 + dx, y0 + dy);
      if (j < 0 || !f.isAlive(j) || f.isLocked(j) || this.tooHard(j, k)) continue;
      this.hit(j, p * (d2 <= 2 ? 1 : 0.6));
    }
    this.hitter = null;
    if (!this.headless) {
      const [cx, cy] = f.center(t);
      this.ring(cx, cy, '#ff9a5a', 22);
      for (let n = 0; n < 6; n++) this.chips(cx + (rnd() - 0.5) * 30, cy + (rnd() - 0.5) * 30, '#c87a4a', 2);
      if (rnd() < 0.4) this.float(cx, cy - 14, 'RUMMS!', '#ff9a5a', 9);
      if (this.onScreen(cx, cy)) { this.shake = Math.max(this.shake, 2); wsfx('break', 0.55); }
    }
  }
  /** Pip Sternschnuppe: Kette durch bis zu 8 verbundene Blöcke (gleicher Weg wie ein Riss im Stein). */
  private kettenschlag(k: Krumel) {
    const f = this.field, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const chain = chainCells(t, 8, i => f.neighbors(i), j => f.isAlive(j) && !f.isLocked(j) && !this.tooHard(j, k));
    const p = this.power(k) * 3;
    this.hitter = k;
    for (const j of chain) this.hit(j, p);
    this.hitter = null;
    if (!this.headless) {
      for (let n = 1; n < chain.length; n++) {
        const [ax, ay] = f.center(chain[n - 1]), [bx, by] = f.center(chain[n]);
        this.bolts.push({ x1: ax, y1: ay, x2: bx, y2: by, life: 0.35 + n * 0.03, color: '138,216,255', straight: true, w: 1 });
      }
      const [cx, cy] = f.center(t);
      this.sparkle(cx, cy, 5);
      if (this.onScreen(cx, cy)) wsfx('pip', 1.6);
    }
  }
  /** Mo Moosbart: eine Säule aus bis zu 7 Blöcken unter dem Ziel bricht auf (oben am stärksten). */
  private tiefenruf(k: Krumel) {
    const f = this.field, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const x0 = f.x(t), y0 = f.y(t), p = this.power(k) * 6;
    this.hitter = k;
    for (let dy = 0; dy < 7; dy++) {
      const j = f.at(x0, y0 + dy);
      if (j < 0) break;
      if (!f.isAlive(j) || f.isLocked(j) || this.tooHard(j, k)) continue;
      this.hit(j, p * (1 - dy * 0.08));
    }
    this.hitter = null;
    if (!this.headless) {
      const [cx, cy] = f.center(t);
      for (let dy = 0; dy < 7; dy++) this.chips(cx, cy + dy * BLOCK, '#7aa060', 1);
      if (rnd() < 0.35) this.float(cx, cy - 14, 'HMMM…', '#9ae07a', 8);
      if (this.onScreen(cx, cy)) { this.shake = Math.max(this.shake, 1.2); wsfx('dig', 0.45); }
    }
  }
  /** Namensschild und kleines Banner über jedem Helden; ab und zu ein Satz (nur Optik, Math.random). */
  private renderHeroes(ctx: CanvasRenderingContext2D, dt: number) {
    const labels: [number, number][] = [];
    for (const k of this.krumel) {
      if (!HERO_KINDS.has(k.kind) || k.headY === undefined) continue; // nur wenn der Held in diesem Bild gemalt wurde
      const h = HELD_BY_ID[k.kind];
      // Fähnchen sitzt am gemalten Kopf (Sitzen, Hüpfen, Seil, Boden-Ausgleich), nicht an k.y
      const x = Math.round(k.headX!), top = Math.round(k.headY) - 1;
      k.headX = k.headY = undefined;
      // kleines Banner: Stange + Fähnchen in Heldenfarbe (fest, kein Blinken)
      ctx.fillStyle = '#1a1020';
      ctx.fillRect(x - 1, top - 1, 3, 7);
      ctx.fillRect(x + 1, top - 2, 6, 5);
      ctx.fillStyle = '#d8c8a8';
      ctx.fillRect(x, top, 1, 5);
      ctx.fillStyle = h.color;
      ctx.fillRect(x + 1, top - 1, 5, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x + 1, top - 1, 5, 1);
      this.ambience.lights.push([x, top, 6]);
      k.sayT = (k.sayT ?? 20 + Math.random() * 40) - dt;
      if (k.sayT <= 0 && k.mining && !this.quiet) {
        k.sayT = 45 + Math.random() * 60;
        this.float(x, top - 8, h.says[Math.floor(Math.random() * h.says.length)], h.color, 7);
      }
      if (this.zoom < 1.2) continue;
      // Namen nicht übereinander (z. B. mehrere Helden am Lagerfeuer): wer zu nah an einem schon gezeigten steht, bleibt ohne Namen
      if (labels.some(([lx, ly]) => Math.abs(lx - x) < 34 && Math.abs(ly - top) < 8)) continue;
      if (this.crowdOn && !nameFits(k.x, k.y, this.krumel)) continue; // Runde 53: im Gedränge zeigt nur das Fähnchen, wer es ist
      labels.push([x, top]);
      ctx.save();
      ctx.font = '5px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = h.color;
      outlined(ctx, h.name, x, top - 6);
      ctx.restore();
    }
  }

  // ---------------- Runde 33: Mythische Krümel ----------------
  /** Mondstrahlen (nur Optik): fallen sanft von oben auf den Block. */
  private moonBeams: { x: number; y: number; t: number }[] = [];
  /** Mond-Krümel: Mondregen – mehrere Blöcke im Umkreis bekommen je einen Mondstrahl. */
  private moonRain(k: Krumel) {
    const f = this.field, st = this.st, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const x0 = f.x(t), y0 = f.y(t), R = 5;
    const cand: number[] = [];
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy > R * R) continue;
      const j = f.at(x0 + dx, y0 + dy);
      if (j < 0 || !f.isAlive(j) || f.isLocked(j) || this.tooHard(j, k)) continue;
      cand.push(j);
    }
    for (let n = cand.length - 1; n > 0; n--) { const m = Math.floor(rnd() * (n + 1)); [cand[n], cand[m]] = [cand[m], cand[n]]; }
    const p = this.power(k) * st.moonMult;
    this.hitter = k;
    for (const j of cand.slice(0, st.moonN)) {
      this.hit(j, p);
      if (!this.headless) { const [jx, jy] = f.center(j); if (!this.fogAt(jx, jy)) this.moonBeams.push({ x: jx, y: jy, t: 0.7 }); } // im Dunkeln wären es nur lose Linien
    }
    this.hitter = null;
    k.cast = 0.8;
    if (!this.headless) {
      const [cx, cy] = f.center(t);
      this.ring(k.x, k.y - 6, '#a8b8f0', 10);
      if (rnd() < 0.35) this.float(cx, cy - 12, 'Mondregen', '#c8d4ff', 7);
      if (this.onScreen(cx, cy)) wsfx('pip', 1.7);
    }
  }
  /** Phönix-Krümel: Feuerschwinge – setzt 3×3 Blöcke um das Ziel in Brand. */
  private fireWing(k: Krumel) {
    const f = this.field, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const x0 = f.x(t), y0 = f.y(t), p = this.power(k);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const j = f.at(x0 + dx, y0 + dy);
      if (j >= 0) this.ignite(j, p * (dx || dy ? 0.7 : 1), k);
    }
    k.cast = 0.7;
    if (!this.headless) {
      const [cx, cy] = f.center(t);
      for (let n = 0; n < 10; n++) this.parts.length < FX.cap && this.parts.push({ k: 'dot', x: cx + (rnd() - 0.5) * 30, y: cy + (rnd() - 0.5) * 20, vx: (rnd() - 0.5) * 14, vy: -14 - rnd() * 14, life: 0.8, max: 0.8, color: rnd() < 0.5 ? '#ffb14a' : '#ff6a3a', size: 1, grav: 0 });
      this.ring(cx, cy, '#ff8a3a', 16);
      if (rnd() < 0.35) this.float(cx, cy - 12, 'FLAMMENFLÜGEL!', '#ffc070', 7);
      if (this.onScreen(cx, cy)) wsfx('pip', 0.9);
    }
  }
  /** Uhrwerk-Krümel: Aufziehen – alle arbeitenden Krümel im Umkreis werden eine Weile schneller (wie Trommeln, länger, weiter). */
  private windUp(k: Krumel) {
    const R = this.st.clockR * BLOCK;
    let n = 0;
    for (const o of this.krumel) {
      if (o.mode !== 'work' || Math.abs(o.x - k.x) > R || Math.abs(o.y - k.y) > R) continue;
      if (Math.hypot(o.x - k.x, o.y - k.y) > R) continue;
      o.drum = Math.max(o.drum, 5);
      n++;
    }
    k.cast = 0.9;
    if (!this.headless) {
      this.ring(k.x, k.y - 4, '#e8c070', R * 0.5);
      if (n > 1 && rnd() < 0.45) this.float(k.x, k.y - 14, 'TICK-TACK!', '#ffe2a0', 7);
      if (this.onScreen(k.x, k.y)) wsfx('pip', 1.2);
    }
  }
  /** Mondstrahlen zeichnen: blasse Pixel-Säule von oben, verblasst in Stufen (kein Blitz). */
  private renderMythic(ctx: CanvasRenderingContext2D, dt: number) {
    if (!this.moonBeams.length) return;
    for (const b of this.moonBeams) {
      b.t -= dt;
      if (b.t <= 0 || !this.onScreen(b.x, b.y)) continue;
      const q = b.t / 0.7, a = Math.ceil(Math.min(1, q * 1.6) * 4) / 4;
      const x = Math.round(b.x), y = Math.round(b.y), h = 46;
      for (let d = 0; d < h; d += 2) {
        const fa = a * (0.15 + 0.35 * (d / h));
        ctx.fillStyle = `rgba(190,205,255,${fa.toFixed(2)})`;
        ctx.fillRect(x - 1, y - h + d, 3, 2);
      }
      ctx.fillStyle = `rgba(230,236,255,${(0.6 * a).toFixed(2)})`;
      ctx.fillRect(x, y - h, 1, h);
      ctx.fillStyle = `rgba(200,212,255,${(0.5 * a).toFixed(2)})`;
      ctx.fillRect(x - 3, y - 1, 7, 2);
      this.ambience.lights.push([x, y, 10 * a]);
    }
    this.moonBeams = this.moonBeams.filter(b => b.t > 0);
  }

  /** Runde 15: Spiegel-Krümel macht eine Fähigkeit nach (wie ein Krümel dieser Art, aber mit eigener Kraft). */
  castAs(k: Krumel, kind: KKind) {
    switch (kind) {
      case 'spreng': this.bomb(k); break;
      case 'magier': this.zap(k); break;
      case 'hammer': this.smash(k); break;
      case 'dicker': this.plump(k); break;
      case 'kristall': this.resonate(k); break;
      case 'lanze': this.lance(k); break;
      case 'stern': this.callStar(k); break;
      case 'schatten': this.shadeJump(k); break;
      case 'glut': this.ignite(k.target, this.power(k), k); break;
      case 'frost': this.freeze(k.target); break;
      case 'pilz': this.life.plant(k); break;
      case 'flausch': this.life.snow(k); break;
      case 'mond': this.moonRain(k); break;
      case 'igel': this.igelRoll(k); break;
      case 'wolke': this.rainCloud(k); break;
      case 'laterne': this.lightWave(k); break;
      case 'golem': this.stomp(k); break;
      default: return false;
    }
    return true;
  }

  private plump(k: Krumel) {
    const f = this.field, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const x0 = f.x(t), y0 = f.y(t), p = this.power(k) * this.st.plumpMult;
    const horiz = k.sy !== 0; // steht oben/unten: Reihe treffen, sonst Spalte
    this.hitter = k;
    for (let d = -1; d <= 1; d++) {
      const j = f.at(x0 + (horiz ? d : 0), y0 + (horiz ? 0 : d));
      if (j >= 0 && f.isAlive(j) && !this.tooHard(j, k)) this.hit(j, p);
    }
    this.hitter = null;
    const [cx, cy] = f.center(t);
    k.bite = 0.45;
    this.chips(cx, cy, this.colorOf(t), 10);
    this.ring(cx, cy, '#f0a070', 20);
    if (rnd() < 0.6) this.float(cx, cy - 12, 'PLATSCH!', '#ffb08a', 8);
    if (this.onScreen(cx, cy)) { this.shake = Math.max(this.shake, 3); wsfx('dig', 0.5); }
  }

  private smash(k: Krumel) {
    const f = this.field, t = k.target;
    const [cx, cy] = f.center(t);
    this.hit(t, this.power(k) * 40);
    for (const j of f.neighbors(t)) this.hit(j, this.power(k) * 10);
    if (!this.wucht.schlag(cx, cy, '#ffd98a')) this.ring(cx, cy, '#ffd98a', 26);
    this.chips(cx, cy, '#ffe8c0', 14);
    this.float(cx, cy - 12, 'BUMM!', '#ffd98a', 10);
    this.shake = Math.max(this.shake, 4);
  }

  // ---------------- Blöcke ----------------
  private colorOf(i: number): string {
    // Runde 47: nie ohne Farbe (Teilchen ohne Farbe ließen den Grafikkarten-Weg in jedem Bild abstürzen)
    const sp = this.field.special[i], ore = this.field.ore(i);
    return (sp && !NO_OWN_COLOR.has(sp) ? ORE_COLOR[sp] : undefined) ?? ORE_COLOR[ore] ?? BREAK_COLOR[ore] ?? '#a9a6b8';
  }

  private chainDepth = 0;
  /** Treffer aus sehr tiefen Kettenreaktionen (Laser → Laser → …) laufen im nächsten Bild weiter statt den Stack zu sprengen. */
  private hitDepth = 0;
  private laterHits: [number, number][] = [];
  hit(i: number, dmg: number) {
    const f = this.field;
    if (i < 0 || !f.isAlive(i) || !f.built(i) || f.solid[i] || f.isLocked(i)) return;
    if (this.hitDepth > 24) { if (this.laterHits.length < 5000) this.laterHits.push([i, dmg]); return; }
    this.hitDepth++;
    try { this.hitNow(i, dmg); } finally { this.hitDepth--; }
  }
  private hitNow(i: number, dmg: number) {
    const f = this.field;
    if (f.special[i] === 'tree') dmg /= this.st.build.treeHpMult;
    if (this.frozen.size && (this.frozen.has(i) || this.frozen.has(f.anchor(i)))) dmg *= this.st.frostMult;
    if (SLIM) dmg *= this.deckeHilft(i);
    if (f.marks.length && f.marks.includes(f.anchor(i))) dmg *= MARK_DMG * handLate(this.s.kern.count);
    if (f.damage(i, dmg)) {
      const fid = f.formOf(i);
      if (fid >= 0) this.breakForm(fid, i);
      else this.breakBlock(f.anchor(i));
    }
  }

  /**
   * Runde 19 (Wunsch der Person): eine freigegrabene Erz-Form zersplittert am Stück. Jeder ihrer Blöcke bricht
   * einzeln (gleiches Erz, gleiche XP wie vorher), dazu ein großer Splitter-Moment in der Mitte der Form.
   */
  private breakForm(fid: number, hitCell: number) {
    const f = this.field;
    const [hx, hy] = f.center(hitCell), knolle = fid === f.knolleForm;
    const cells = f.dissolveForm(fid).sort((a, b) => {
      const [ax, ay] = f.center(a), [bx, by] = f.center(b);
      return Math.hypot(ax - hx, ay - hy) - Math.hypot(bx - hx, by - hy);
    });
    if (!cells.length) return;
    if (!this.headless && !knolle) {
      let cx = 0, cy = 0;
      for (const c of cells) { const [x, y] = f.center(c); cx += x; cy += y; }
      cx /= cells.length; cy /= cells.length;
      const col = this.colorOf(cells[0]);
      // Risse springen von Block zu Block durch die ganze Form (zersplittert am Stück)
      for (let k = 1; k < cells.length; k++) {
        const [ax, ay] = f.center(cells[k - 1]), [bx, by] = f.center(cells[k]);
        this.bolts.push({ x1: ax, y1: ay, x2: bx, y2: by, life: 0.25, color: '255,246,220' });
      }
      if (cells.length < 6 || !this.wucht.schlag(cx, cy, col, cells.length >= 9 ? 2 : 1)) this.ring(cx, cy, col, 14 + cells.length * 3);
      this.sparkle(cx, cy, 6 + cells.length * 2);
      this.float(cx, cy - 14, `ADER ×${cells.length}`, FC.mult, 9);
      this.shake = Math.max(this.shake, Math.min(5, 1.5 + cells.length * 0.35));
      if (this.onScreen(cx, cy)) sfx('giga');
    }
    // einzelne „DICK ×3“-Schriften fallen weg, die Form hat ihre eigene
    this.inForm = true;
    try { for (const c of cells) if (this.field === f && f.isAlive(c)) this.breakBlock(c); } finally { this.inForm = false; }
    if (knolle) this.geode.burst(f);
  }
  private inForm = false;

  private breakBlock(i: number) {
    const f = this.field, st = this.st;
    this.sinceBreak = 0;
    const giga = f.isGiga(i);
    let [x, y] = f.center(i);
    if (giga) { x += BLOCK / 2; y += BLOCK / 2; }
    const special = f.special[i];
    const dens = f.density[i];
    const oreName = f.ore(i);
    let value = f.value(i) * st.valueMult * st.oreMult * this.village.oreBoost * this.weather.oreMult;
    value *= this.rewards.onBreak(i, x, y, special, giga, value, this.hitter);
    const frag = !giga && !this.headless ? this.fragSource(i) : null;
    // Runde 40: Bruch-Effekt je Material, vor dem Abbau festhalten (nur Optik)
    const fancy = !giga && !this.headless && this.onScreen(x, y) && this.takeBreakFx();
    const look = fancy ? { mat: matOf(oreName, special), kind: isBlockKind(special) ? special : null, ore: oreName, vein: !!f.vein[f.anchor(i)], col: this.colorOf(i) } : null;
    f.kill(i);
    this.dirty();
    const floor = fancy || frag ? this.floorBelow(i, y) : undefined;
    if (frag) this.fragments(x, y, frag, floor);
    if (special === 'tree') {
      // Baum: Holz statt Erz
      this.build.onTree(i, x, y);
      this.zoo.onDig(x, y, true);
      this.aoe.onBreak(i);
      if (f.alive === 0) this.fieldCleared();
      return;
    }
    value *= this.build.onBreak(i, x, y);
    // Zonen (Runde 3): Erzriss, Geröll, Basalt-Kruste, Zonen-Erz
    value *= this.zones.valueMult(i);
    this.blocks.onBreak(special, x, y);
    if (special === 'rubble') { value *= RUBBLE_VALUE; if (rnd() < 0.4) this.float(x, y - 8, 'GERÖLL ×' + RUBBLE_VALUE, FC.mult, 7); }
    if (special === 'crust') { value *= CRUST_VALUE; this.float(x, y - 8, 'KRUSTE ×' + CRUST_VALUE, FC.mult, 7); this.sparkle(x, y, 4); }
    const zv = f.vein[f.anchor(i)];
    if (zv && ZONE_BY_ORE[zv]) this.zones.onZoneOre(zv, x, y, giga);
    this.s.totals.blocks++;
    // Runde 12: Bruchstein zum Bauen von Gebäuden (ab der Dorf-Freischaltung)
    if (rnd() < STONE_CHANCE * sprengMult(this.s.upgrades.steinmetz || 0) && isUnlocked(this.s, 'dorf')) this.s.mats.stein = (this.s.mats.stein || 0) + 1;
    const mats0 = sleepMats(this.s);
    const runDeep = Math.min(f.depth(i) + (giga ? 2 : 1), DEMO ? DEMO_DEPTH : Infinity), newDeep = runDeep > this.s.run.maxDepth;
    this.s.totals.maxDepth = Math.max(this.s.totals.maxDepth, runDeep);
    if (sleepMats(this.s) > mats0) this.rewards.toast({ text: 'Schlafmatte gefunden', sub: 'Platz für einen Krümel mehr', color: '#9fe3a0', icon: 'feat' });
    this.s.run.maxDepth = Math.max(this.s.run.maxDepth, runDeep);
    // Runde 26: Stuben-Krümel tauchen auf, wenn man zum ersten Mal in ihre Tiefe gräbt (höchstens einer je neuer Tiefe)
    if (newDeep) this.findStubeKruemel(x, y);
    if (newDeep) this.findHeld(x, y);
    if (look) { this.breakFx(x, y, look, dens, floor); this.blitze.neu('bruch', x, y); if (funkt(look.mat, look.ore)) this.blitze.spruehen(x, y, 3); }
    else this.debris(x, y, this.colorOf(i));
    if (this.onScreen(x, y)) wsfx('break', 0.85 + rnd() * 0.3, matOf(f.ore(i), special));
    if (giga) {
      for (const [dx, dy] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) this.debris(x + dx, y + dy, this.colorOf(i));
      this.boom(x, y, 34, 1.3);
      this.sparkle(x, y, 20);
      this.blitze.neu('gross', x, y);
      if (!this.wucht.schlag(x, y, '#ff7ae0', 2)) this.ring(x, y, '#ff7ae0', 30);
      this.float(x, y - 14, 'GIGA ×8', FC.mult, 10);
      if (this.onScreen(x, y)) sfx('giga');
      this.shake = Math.max(this.shake, 6);
      for (let n = 0; n < 3; n++) this.storeBall(value / 4, x + (rnd() - 0.5) * 12, y + (rnd() - 0.5) * 12);
      value /= 4;
    } else if (dens === 2 && !this.inForm) {
      this.sparkle(x, y, 6);
      this.float(x, y - 8, 'FETT ×3', FC.mult, 7);
    }
    // Runde 36: seltener, dafür stärker (Anteil gedeckelt, f.spBoost gleicht im Schnitt aus)
    const spb = f.spBoost;
    if (special === 'laser') this.laser(i, spb);
    if (special === 'gold') { const gm = boosted(10, spb); value *= gm; this.ring(x, y, '#f0d070', 12); this.float(x, y - 8, 'GOLD ×' + fmt(gm), FC.mult, 8); this.sparkle(x, y, 8); }
    if (special === 'shard') this.addShards(2 * spb, x, y);
    if (special === 'bomb') this.bombs.push({ i, t: 0.12, m: spb });
    if (special === 'treasure') {
      // Runde 20: ein Krümel trägt das Fundstück erst ins Lager hoch (ohne Grafik/Träger: sofort wie früher)
      const r = rollRelic(this.st.luck * 0.5, rnd);
      if (!this.relicRun.pickUp(r.id, x, y, this.hitter)) this.creditRelic(r.id, x, y, true);
    }
    if (special === 'ultra') this.findUltra(x, y);
    if (this.hitter?.kind === 'sammler' && f.vein[i]) { this.storeBall(value * st.sammlerMult, x, y, oreName); this.sparkle(x, y, 3); }
    if (this.hitter && (giga || special)) this.hitter.party = 1.2;
    if (this.hitter?.kind === 'sucher' && special) {
      value *= st.schatzMult;
      this.float(x, y - 18, 'SCHATZ ×' + fmt(st.schatzMult), FC.mult, 8);
      this.ring(x, y, '#e0b060', 18);
      this.sparkle(x, y, 10);
    }
    this.frozen.delete(i);
    this.monsters.onBreak(i);
    this.expedition.onBreak(i, x, y);
    if (special === 'cage' || special === 'amber' || special === 'burrow') this.zoo.onBreak(x, y, f.depth(i), special);
    else this.zoo.onDig(x, y, false);
    if (special === 'curio') this.curios.onBreak(x, y);
    if (special === 'urdruse') this.drusen.onBreak(x, y, f.depth(i));
    value *= this.zoo.valueMult() * this.regel.valueMult(i) * this.wurm.oreMult * (this.ort?.ore ?? 1);
    this.regel.onBreak(i, special);
    if (special === 'coin') {
      // Münz-Block: Erz sofort, mit Münzregen
      const v = value * boosted(12, f.spBoost);
      this.addOre(v, x, y);
      for (let n = 0; n < 7; n++) this.parts.length < FX.cap && this.parts.push({ k: 'home', x: x + (rnd() - 0.5) * 8, y, vx: (rnd() - 0.5) * 120, vy: -80 - rnd() * 60, life: 1.1 + rnd() * 0.5, max: 1.6, color: '', size: 1, grav: 0, sprite: 'copper', target: 'ore' });
      this.floatNum(x, y - 10, v, FC.ore, 9);
      this.ring(x, y, '#ffd166', 16);
      sfx('relic', 1.5);
    } else {
      // Runde 46: Kugelflut = mehr Kugeln, jede entsprechend weniger wert
      const sp = st.boon.split;
      if (sp > 1) { for (let n = 0; n < sp; n++) this.bundleBall(value / sp, x, y, oreName); this.boonCount('split', (sp - 1) / BALL_BUNDLE); }
      else this.bundleBall(value, x, y, oreName);
      if (rnd() < st.extraBall) this.bundleBall(value, x, y, oreName);
    }
    // Runde 46: Kettenreaktion (Wendepunkt): der Block explodiert und kann Nachbarn mitreißen (gedeckelt über CHAIN_PENDING)
    if (st.boon.chain > 0 && this.bombs.length < CHAIN_PENDING && rnd() < st.boon.chain) {
      this.bombs.push({ i, t: 0.16, m: CHAIN_DMG / 20, soft: true });
      this.boonCount('chain', 1);
    }
    if (this.chainDepth < 60 && rnd() < st.chainChance) {
      const nb = f.neighbors(i).filter(j => f.isMinable(j));
      if (nb.length) {
        const j = nb[Math.floor(rnd() * nb.length)];
        const [jx, jy] = f.center(j);
        this.bolts.push({ x1: x, y1: y, x2: jx, y2: jy, life: 0.2, color: '240,210,120' });
        this.chainDepth++; // Kettenreaktion begrenzen (sonst Stack-Überlauf bei großen Feldern)
        this.hit(j, st.dmg * 6);
        this.chainDepth--;
      }
    }
    this.aoe.onBreak(i);
    if (f.alive === 0) this.fieldCleared();
  }

  /** Fundstück gutschreiben (Runde 20: erst, wenn es im Lager angekommen ist). fx = mit Glanz und Ton. */
  creditRelic(id: string, x: number, y: number, fx: boolean) {
    const r = RELIC_BY_ID.get(id);
    if (!r) return;
    const before = relicLevel(this.s.relics, r.id);
    this.s.relics[r.id] = (this.s.relics[r.id] || 0) + 1;
    const lvl = relicLevel(this.s.relics, r.id);
    const col = RARITY[r.rarity].color;
    const big = r.rarity === 'epic' || r.rarity === 'legendary';
    if (fx) {
      this.sparkle(x, y, big ? 60 : 24);
      if (!big || !this.wucht.schlag(x, y, col, 2)) this.ring(x, y, col, big ? 40 : 22);
      sfx(r.rarity === 'legendary' ? 'legendary' : r.rarity === 'epic' ? 'epic' : 'relic');
    }
    const head = before === 0 ? `${RARITY[r.rarity].name}es Fundstück!` : lvl > before ? `Fundstück Level ${lvl}!` : 'Fundstück!';
    // Runde 46: nur neue und große Fundstücke in der Spur, Wiederholungen nur im Verlauf (Schwebe-Text bleibt)
    const news = before === 0 || big;
    this.banner = { text: head, sub: `${r.name}: ${r.effect(Math.max(1, lvl))}`, life: big ? 3.6 : 2.6, color: col, keep: news, quiet: !news };
    this.st = computeStats(this.s);
    this.emit('relic', r.id);
  }

  private findUltra(x: number, y: number) {
    this.s.ultra++;
    this.boom(x, y, 40, 2);
    this.sparkle(x, y, 40);
    if (!this.wucht.schlag(x, y, '#b6f0ff', 2)) this.ring(x, y, '#b6f0ff', 50);
    sfx('ultra');
    const first = this.s.ultra === 1 && !Object.values(this.s.ultraUps || {}).some(v => v > 0);
    if (first) this.momentAt = { x, y, t: this.time };
    this.banner = first
      ? { text: 'ERSTER ULTRA-PUNKT!', sub: 'Selten und wertvoll: im Ultra-Laden (Knopf „Ultra“ oben) gibt es starke Dauer-Upgrades', life: 6, color: '#b6f0ff', keep: true }
      : { text: 'ULTRA-PUNKT!', sub: `noch ${this.field.ultraLeft} in diesem Feld`, life: 3, color: '#b6f0ff', quiet: true };
    if (!first) this.float(x, y - 14, 'Ultra-Punkt!', '#b6f0ff', 9);
    this.shake = Math.max(this.shake, 8);
    this.emit('ultra');
  }

  /** Laser-Block: Strahl durch Reihe und Spalte. */
  private laser(i: number, m = 1) {
    const f = this.field;
    const x0 = f.x(i), y0 = f.y(i);
    const [x, y] = f.center(i);
    const dmg = this.st.dmg * 30 * m; // etwa 30 Bisse, nicht die Kraft des ganzen Schwarms (sonst Kettenreaktion durchs ganze Feld)
    const hitSet = new Set<number>();
    // der Strahl endet an einer Schlucht (Seitenstollen)
    for (let xx = 0; xx < f.cols; xx++) if (xx !== x0 && f.side(xx, y0) === f.side(x0, y0)) hitSet.add(f.anchor(f.at(xx, y0)));
    for (let yy = 0; yy < f.rows; yy++) if (yy !== y0) hitSet.add(f.anchor(f.at(x0, yy)));
    this.lasers.push({ x, y, life: 0.5, w0: f.left, w1: f.left + f.width, h1: f.height });
    this.flash(x, y, '#ff5ad8', 18);
    this.ring(x, y, '#ff5ad8', 40);
    this.float(x, y - 10, 'LASER!', '#ff7ae0', 9);
    sfx('laser');
    this.shake = Math.max(this.shake, 5);
    for (const j of hitSet) if (f.isAlive(j)) {
      const [jx, jy] = f.center(j);
      this.chips(jx, jy, '#ff8ae6', 2);
      this.hit(j, dmg);
    }
  }

  private explode(i: number, m = 1, soft = false) {
    const f = this.field;
    const x0 = f.x(i), y0 = f.y(i);
    const [x, y] = f.center(i);
    this.boom(x, y, soft ? 16 : 26, soft ? 0.7 : 1.5);
    const dmg = this.st.dmg * 20 * m;
    const r = this.st.aoe.bombR;
    if (r > 1) this.ring(x, y, '#ff9a5a', (r + 0.5) * BLOCK);
    const b0 = this.s.totals.blocks;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) this.hit(f.at(x0 + dx, y0 + dy), dmg);
    if (soft) this.boonCount('chainBlocks', this.s.totals.blocks - b0); // Runde 46: was die Kettenreaktion abgebaut hat
  }

  /** Runde 46: Gewitter-Wendepunkt: ein Blitz in den härtesten freien Block (Zickzack aus kurzen Pixel-Linien, kein Weiß). */
  private lightning() {
    const f = this.field;
    if (f.appear < 1) return;
    let best = -1, hp = -1;
    for (let i = 0; i < f.exposed.length; i++) if (f.exposed[i] && f.isMinable(i) && f.hp[i] > hp) { hp = f.hp[i]; best = i; }
    if (best < 0) return;
    const [x, y] = f.center(f.anchor(best));
    this.boonCount('storm', 1);
    if (!this.headless && this.onScreen(x, y)) {
      let px = x, py = y - 60;
      for (let k = 0; k < 4; k++) {
        const nx = k === 3 ? x : x + (rnd() - 0.5) * 14, ny = py + 15;
        this.bolts.push({ x1: px, y1: py, x2: nx, y2: ny, life: 0.35, color: '170,205,255' });
        px = nx; py = ny;
      }
      this.ring(x, y, '#9ad0ff', 14);
      this.chips(x, y, '#bcd8ff', 4);
      wsfx('break', 0.6);
    }
    const b0 = this.s.totals.blocks;
    this.hit(best, this.st.dmg * STORM_DMG);
    this.boonCount('stormBlocks', this.s.totals.blocks - b0);
  }
  /** Runde 46: Zähler für „Was hat der Bonus gebracht?“ */
  boonCount(key: string, n: number) {
    const b = this.s.run.boon;
    if (!b) return;
    const c = (b.cnt ??= {});
    c[key] = (c[key] || 0) + n;
  }

  /** Nach-Ebenen-Prüfung, wenn sich ohne Abbau etwas ändert (z. B. Schlüssel verbraucht, Blöcke gesperrt). */
  checkCleared() { if (this.field.alive === 0 && this.clearT < 0 && this.field.appear >= 1) this.fieldCleared(); }
  /** Krümel vergessen, was ihnen zu hart war (neue Werkzeuge, Fieber). */
  forgetHard() { for (const k of this.krumel) { k.hardLimit = Infinity; k.retryT = 0; k.stuckN = 0; } }

  private fieldCleared() {
    const again = demoRepeat(this.s, this.field.layer), bottom = DEMO && this.field.depth0 + this.field.span >= DEMO_DEPTH;
    this.s.totals.layers++;
    if (!again) this.s.run.layers++;
    // Runde 5: vor der Freischaltung "Packs" gibt es für eine Ebene noch kein Pack (der Start bleibt ruhig)
    const packsOn = !again && isUnlocked(this.s, 'packs');
    const kp = packsOn ? kernStats(this.s).packsPerLayer : 0;
    // Gratis-Pack nur in neuem Gebiet (tiefer als der Rekord früherer Läufe), sonst Pack-Flut nach jedem Kernbruch
    // Runde 9: Gebiets-Pack je PACK_METERS Meter statt je Ebene (die ersten Ebenen sind klein und kurz), Kern-Packs erst ab großen Ebenen
    const f0 = this.field, newLand = f0.depth0 >= this.s.kern.best;
    const meterPacks = newLand ? Math.floor((f0.depth0 + f0.span) / PACK_METERS) - Math.floor(f0.depth0 / PACK_METERS) : 0;
    const gain = packsOn ? meterPacks + (f0.span >= 10 ? kp : 0) : 0;
    this.s.packs += gain;
    this.st = computeStats(this.s);
    if (!SLIM && themeDue(this.s.kern.count, this.s.run.boon)) this.offerTheme(); // Runde 43: Lauf-Thema
    if (!SLIM && !again && boonDue(this.s.run.layers)) this.offerBoon(); // Runde 34: Boni-Wahl
    const f = this.field;
    this.shake = 10;
    for (let n = 0; n < 6; n++) this.boom(f.left + rnd() * f.width, rnd() * f.height, 30, 1);
    this.confetti(0, f.height / 2, 120);
    this.banner = { text: `Ebene ${f.layer + 1} geschafft!`, sub: bottom ? 'Hier unten wächst neues Gestein nach' : gain ? `+${gain} Booster-${gain > 1 ? 'Packs' : 'Pack'} · die nächste Ebene ist tiefer` : 'Die nächste Ebene ist tiefer und härter', life: 3.2, color: '#ffe08a' };
    this.clearT = 1.6;
    this.emit('pack');
    this.emit('field');
  }

  // ---------------- Runde 34: Boni-Wahl (data/boons.ts) ----------------
  boonState(): BoonState { return (this.s.run.boon ??= newBoons()); }
  /** Neues Angebot. Ohne Grafik (Bot) wird sofort der beste genommen; sonst wartet es (höchstens BOON_QUEUE). */
  offerBoon() {
    const b = this.boonState();
    const ids = rollBoons(b.have, isUnlocked(this.s, 'packs'), rnd, boonStats(b.have).choices, this.boonZone(), b.theme ? THEME_BY_ID[b.theme]?.boons : undefined);
    if (!ids.length) return;
    b.n++;
    // Bot wählt sofort; Runde 36: Schalter „Boni automatisch wählen“ (für alle, die lange weg sind) ebenso
    if (this.headless || this.boonAuto) { this.takeBoon(bestBoon(ids), true); return; }
    b.offers.push(ids);
    while (b.offers.length > BOON_QUEUE) {
      if (b.themeOffer) this.takeTheme(bestTheme(b.themeOffer), true);
      const old = b.offers.shift()!;
      b.auto = (b.auto || 0) + 1;
      this.takeBoon(bestBoon(old), true);
    }
    this.boonFresh = true;
  }
  /** Runde 37: Zone, in der gerade gegraben wird (für Zonen-Boni) */
  boonZone(): number { return zoneIndex(this.field.depth0 + this.field.span / 2); }
  /** Runde 43: Lauf-Thema anbieten (ab dem 1. Kernbruch, einmal je Lauf). */
  offerTheme() {
    if (SLIM) return;
    const b = this.boonState();
    // Runde 47: Regel läuft schon (alter Spielstand, vorgemerkt, Bot mit CHAL=…): sie ist das Thema
    if (this.s.chal.cur) { this.takeTheme(hardId(this.s.chal.cur), true); return; }
    const ids = rollThemes(this.s.kern.lastTheme, rnd);
    if (!ids.length) return;
    if (this.headless || this.boonAuto) { this.takeTheme(bestTheme(ids), true); return; }
    b.themeOffer = ids;
    this.boonFresh = true;
  }
  /** Runde 43: Thema für diesen Lauf festlegen. */
  takeTheme(id: string, auto = false): boolean {
    const t = THEME_BY_ID[id];
    if (!t || (t.rule && !startRule(this.s, t.rule))) return false;
    const b = this.boonState();
    b.theme = id;
    delete b.themeOffer;
    (b.mark ??= {})[id] = [this.s.totals.ore, this.s.totals.blocks]; // Runde 46: für „hat gebracht“
    this.s.kern.lastTheme = id;
    this.st = computeStats(this.s);
    this.emit('stats');
    if (!this.headless) this.banner = { text: t.rule ? `Schweres Thema: ${t.name}` : auto ? `Lauf-Thema: ${t.name}` : `Thema gewählt: ${t.name}`, sub: t.text, life: 4, color: t.color };
    return true;
  }
  /** Runde 47: schweres Thema aufgeben. Schon Geholtes bleibt, gleich danach steht ein neues Thema zur Wahl. */
  giveUpRule() {
    const b = this.boonState();
    if (THEME_BY_ID[b.theme ?? '']?.rule) delete b.theme;
    giveUpChallenge(this.s);
    this.st = computeStats(this.s);
    this.emit('stats');
    if (themeDue(this.s.kern.count, b)) this.offerTheme();
  }
  /** Runde 36: Schalter an = wartende Wahlen gleich selbst erledigen. */
  setBoonAuto(on: boolean) {
    this.boonAuto = on;
    if (!on) return;
    const b = this.boonState();
    if (b.themeOffer) this.takeTheme(bestTheme(b.themeOffer), true);
    while (b.offers.length) { const old = b.offers.shift()!; b.auto = (b.auto || 0) + 1; this.takeBoon(bestBoon(old), true); }
  }
  /** Wahl aus dem ältesten Angebot (Fenster). */
  chooseBoon(id: string): { got: string[]; coin?: 'kopf' | 'zahl' } | null {
    const b = this.boonState();
    const o = b.offers[0];
    if (!o || !o.includes(id)) return null;
    b.offers.shift();
    return this.takeBoon(id);
  }
  /** Bonus nehmen: Stufe merken, Sofort-Teil auszahlen, Werte neu rechnen. */
  takeBoon(id: string, auto = false, inner = false): { got: string[]; coin?: 'kopf' | 'zahl' } {
    const d = BOON_BY_ID[id];
    if (!d) return { got: [] };
    const b = this.boonState();
    const got = [d.name];
    let coin: 'kopf' | 'zahl' | undefined;
    const before = setsOf(id).filter(t => !setDone(t, b.have));
    if (d.max > 0) b.have[id] = Math.min(d.max, (b.have[id] || 0) + 1);
    if (d.max > 0) { const m = (b.mark ??= {}); m[id] ??= [this.s.totals.ore, this.s.totals.blocks]; } // Runde 46: für „hat gebracht“
    const newSets = before.filter(t => setDone(t, b.have));
    const now = d.now;
    const nm = boonStats(b.have).nowMult; // Runde 36: Set „Händler“
    if (now?.oreSec) { const ore = Math.max(0, this.s.oreRate) * now.oreSec * nm; if (ore > 0) { this.addOre(ore, this.chuteX(), this.boardTop, true); this.boonCount('now:' + id, ore); } }
    if (now?.packs) { this.s.packs += now.packs * nm; this.emit('pack'); this.boonCount('now:' + id, now.packs * nm); }
    if (now?.balls) { const v = Math.max(1, this.px.avgBall); const n = Math.round(now.balls * nm); this.rainBalls(n, v * n); this.boonCount('now:' + id, n); }
    if (now?.coin && !inner) {
      coin = rnd() < 0.5 ? 'kopf' : 'zahl';
      const more = rollBoons(b.have, isUnlocked(this.s, 'packs'), rnd, 4, this.boonZone()).filter(x => x !== 'muenze' && !BOON_BY_ID[x]?.haken).slice(0, coin === 'kopf' ? 2 : 1);
      for (const x of more) got.push(...this.takeBoon(x, auto, true).got);
    }
    if (inner) return { got };
    this.st = computeStats(this.s);
    this.emit('stats');
    if (!this.headless) {
      const what = coin ? `Münzwurf: ${coin === 'kopf' ? 'Kopf' : 'Zahl'}! ${got.slice(1).join(' + ')}` : d.name;
      const why = this.boonAuto ? '' : ' (du warst weg, die Wahl lag schon länger)';
      this.banner = { text: auto ? 'Bonus von selbst gewählt' : 'Bonus gewählt!', sub: auto ? `${what}${why}` : what, life: 3.5, color: '#ffcf6a' };
      for (const t of newSets) this.rewards.toast({ text: `Set „${t.name}“ komplett!`, sub: t.text, color: '#ff9ad5' });
    }
    return { got, coin };
  }

  /** Runde 48: Gegend der nächsten Ebene laut Stollenkarte. Am Anfang einer Etappe wird sie groß angesagt. */
  private nextOrt(): OrtDef | null {
    if (!karteOpen(this.s)) return null;
    const run = this.s.run, e = etappeVon(run.layers);
    run.karte ??= newKarte(rnd() * 1e6);
    const o = betrete(run.karte, e, this.headless);
    if (o && (run.layers - 1) % ETAPPE === 0) this.splash = { label: `Etappe ${e + 1}`, text: o.name, sub: DING[o.id].kurz, color: o.color, life: 3.6, max: 3.6 };
    return o;
  }

  private nextField() {
    const f = this.field, ort = this.nextOrt();
    let layer = f.layer + 1, depth0 = f.depth0 + f.span, span = this.st.layerSpan;
    if (DEMO) { // Demo: nie tiefer als 45 m, danach wächst das letzte Stück nach (Nummer bleibt)
      if (depth0 >= DEMO_DEPTH) layer = f.layer;
      ({ depth0, span } = demoNext(depth0, span));
      setDemoHard(this.s);
    }
    this.field = new Field(this.fieldCols(), this.st.fieldRows, layer, depth0, this.chances(ort), undefined, span);
    this.denyFx.clear();
    this.laterHits = [];
    this.geode.plant(); // Runde 49: vor allem anderen, was sich im neuen Feld einen Platz sucht
    this.zones.onNewField();
    for (const k of this.krumel) { k.stubborn = false; k.stuckN = 0; k.hardLimit = Infinity; }
    this.frozen.clear();
    this.life.clear();
    this.veinsDue = Math.round(this.st.boon.veins); // Runde 46: Goldadern, sobald die Ebene da ist
    // Krümel aus dem alten Bau kommen per Schacht nach oben
    const cx0 = (this.field.shaftX0 + this.field.shaftX1) / 2;
    for (const k of this.krumel) if (k.mode !== 'sleep' && k.y > GROUND_Y) { k.x = cx0 + (rnd() - 0.5) * 60; k.y = GROUND_Y - 8; k.target = -1; k.path = []; k.mining = false; }
    this.dirty();
    this.layout();
    // Runde 38: nicht alle im selben Bild los, sondern nacheinander (0 bis 1,4 s, fest je Krümel)
    for (const k of this.krumel) { k.target = -1; k.retryT = startDelay(k.phase); }
  }

  // ---------------- Kugeln ----------------
  /** Abgebaute Blöcke werden als Kugeln gesammelt. Ist der Speicher voll, rollen sie von selbst ins Brett. */
  storeBall(value: number, x: number, y: number, ore?: string) {
    const st = this.s.store;
    if (ore) { this.oreRing[this.oreRingI] = ore; this.oreRingI = (this.oreRingI + 1) % 32; }
    if (st.n >= this.st.storeCap) {
      // Trichter voll: mit Auto-Einwurf rollt der Überschuss in die Einwurf-Reihe (wie früher beim Komplett-Einwurf), sonst direkt
      if (this.st.plinko.autoDrop > 0) this.addToDrop(1, value);
      else this.spawnBall(this.chuteX(), this.boardTop + 5, value, ore || this.ballOre());
    } else {
      st.n++;
      st.value += value;
    }
    if (this.tossToChute(x, y, ore)) return;
    if (this.parts.length < FX.cap && rnd() < 0.5) {
      this.homeOrChute(x, y, ore || this.field.ore(0), (rnd() - 0.5) * 50, -60 - rnd() * 40);
    }
  }
  /** Runde 9: BALL_BUNDLE abgebaute Blöcke ergeben zusammen eine Kugel (weniger Kugeln, jede mehr wert). */
  private bundle = { n: 0, value: 0 };
  bundleBall(value: number, x: number, y: number, ore?: string) {
    const b = this.bundle;
    b.n++;
    b.value += value;
    if (b.n >= BALL_BUNDLE) {
      this.storeBall(b.value, x, y, ore);
      b.n = 0; b.value = 0;
    } else if (this.tossToChute(x, y, ore)) {
      // Runde 21: Krümel wirft das Erz in die Rutsche (nur mit Grafik, ohne rnd)
    } else if (this.parts.length < FX.cap && rnd() < 0.5) {
      this.homeOrChute(x, y, ore || this.field.ore(0), (rnd() - 0.5) * 50, -60 - rnd() * 40);
    }
  }
  /** Runde 21: mit Grafik wirft der Krümel, der den Block abgebaut hat, das Erz in die Rutsche (eigener Zufall, kein rnd: Bot unverändert). */
  private tossToChute(x: number, y: number, ore?: string): boolean {
    if (this.headless || !this.chute.on) return false;
    const k = this.hitter;
    const near = k && Math.abs(k.x - x) < 48 && Math.abs(k.y - y) < 48;
    if (!this.chute.throw(near ? k.x : x, near ? k.y - 7 : y, ore || this.field.ore(0))) return true; // voll: nichts fliegt
    if (near) k.toss = 0.4;
    return true;
  }
  /** Ohne Rutsche: Erz fliegt wie früher ins HUD. */
  private homeOrChute(x: number, y: number, ore: string, vx: number, vy: number) {
    this.parts.push({ k: 'home', x, y, vx, vy, life: 1.2, max: 1.2, color: '', size: 1, grav: 0, sprite: ore, target: 'store' });
  }
  /** Erz-Rutsche zum Trichter (Runde 21, nur Optik). */
  readonly chute = new OreChute(this);
  /** Nur fürs Aussehen: die zuletzt abgebauten Erz-Arten (für den Kugel-Haufen im Trichter). */
  recentOres(): readonly string[] { return this.oreRing; }
  /**
   * Einwurf-Schlitten (Wunsch der Person: die äußeren Nägel oben links/rechts wurden nie getroffen):
   * fährt auf einer Schiene über dem Brett hin und her, Kugeln fallen dort ein. Nur `this.time`,
   * gleich viele `rnd()` wie vorher. Weite `RAIL_SPAN` vom halben Brett, damit die teuren Randfächer nicht zu oft fallen.
   */
  railX(): number {
    const half = (this.boardRight - this.boardLeft) / 2 - 14;
    const ph = (this.time / RAIL_PERIOD) % 1;
    const tri = ph < 0.5 ? ph * 4 - 1 : 3 - ph * 4; // -1 … 1 … -1
    return tri * half * RAIL_SPAN;
  }
  private chuteX() { return this.railX() + (rnd() - 0.5) * 16; }
  /** Nur fürs Aussehen: die letzten abgebauten Erz-Arten, damit die Kugeln deren Farbe tragen. */
  private oreRing: string[] = [];
  private oreRingI = 0;
  private ballOre(): string { const r = this.oreRing; return r.length ? r[Math.floor(rnd() * r.length)] : this.field.ore(0); }
  /** Knopf „Einwerfen“: alle gesammelten Kugeln rollen nacheinander ins Nagelbrett. */
  /** Willkommens-Kugelregen (Runde 6): n Kugeln mit zusammen `value` Erz fallen aufs Nagelbrett. */
  rainBalls(n: number, value: number) {
    if (n <= 0 || !(value > 0)) return;
    // Wunsch der Person: die Kugeln sammeln sich im Trichter und werden mit „Einwerfen“ alle auf einmal eingeworfen
    const st = this.s.store;
    st.bn = (st.bn || 0) + n;
    st.bv = (st.bv || 0) + value;
    // die Krümel haben sich ausgeruht: alle wachen auf und legen los
    for (const k of this.krumel) {
      if (k.mode === 'sleep') k.rest = Math.min(k.rest, 0.5 + rnd() * 2);
      else if (k.mode === 'break') k.breakT = Math.min(k.breakT, 0.5 + rnd() * 2);
    }
  }
  dropAll() {
    const st = this.s.store;
    // Willkommens-Kugeln (Abwesenheit) warten im Trichter, bis der Spieler einwirft
    const bn = st.bn || 0;
    if (bn > 0) {
      this.addToDrop(bn, (st.bv || 0) / bn);
      this.dropBonusN += bn;
      st.bn = 0; st.bv = 0;
    }
    if (st.n <= 0) { if (bn > 0) this.ring(0, this.boardTop - 24, '#ffe08a', 30); return; }
    const total = this.dropQueue * this.dropEach + st.value;
    this.dropQueue += st.n;
    this.dropEach = total / this.dropQueue;
    st.n = 0;
    st.value = 0;
    this.ring(0, this.boardTop - 24, '#ffe08a', 20);
  }
  get dropping() { return this.dropQueue; }
  /** Extra-Kugeln (z. B. Gewinn am Glücksautomaten) rollen mit den eingeworfenen ins Brett. */
  addToDrop(n: number, value: number) {
    const total = this.dropQueue * this.dropEach + n * value;
    this.dropQueue += n;
    this.dropEach = total / this.dropQueue;
  }
  emitPack() { this.emit('pack'); }

  /** Runde 52: wie viele Kugeln wirklich neu aufs Brett kamen (Bot `KUGELN=1`). */
  spawnCount = 0;
  private spawnBall(x: number, y: number, value: number, ore: string, forceNew = false, bonus = false, wt = 1) {
    const st = this.st;
    this.s.totals.balls += wt; // Runde 52: eine schwere Kugel zählt wie so viele, wie sie trägt
    if (this.balls.length >= (forceNew ? MAX_BALLS * 4 : MAX_BALLS)) { // auch eingeworfene: nie mehr als 4× (sonst ruckelt es)
      const o = this.balls[Math.floor(rnd() * this.balls.length)];
      o.v0 = (o.v0 ?? o.value) + value;
      o.value += value;
      o.wt = (o.wt ?? 1) + wt;
      return;
    }
    this.spawnCount++;
    let kind: Ball['kind'] = '';
    const v0 = value;
    const r = rnd();
    if (r < st.goldBall) { kind = 'gold'; value *= 5; }
    else if (r < st.goldBall + st.bombBall) kind = 'bomb';
    else if (r < st.goldBall + st.bombBall + st.bounceBall) kind = 'bounce';
    const bx = clamp(x, this.boardLeft + 6, this.boardRight - 6);
    const sp = this.px.special(kind, value, wt);
    const w0 = wt;
    if (sp.rest) { this.s.totals.balls -= w0 - 1; wt = 1; } // Sonderkugel trägt eine, der Rest rollt gleich hinterher
    this.balls.push({ x: bx, y, px: bx, py: y, vx: (rnd() - 0.5) * 60, vy: 20 + rnd() * 30, value: sp.value, ore, kind: sp.kind, r: sp.r, canSplit: sp.kind !== 'laterne' && sp.kind !== 'igel' && sp.kind !== 'knack', goldHits: 0, bounced: false, hits: 0, bumps: 0, luckyHits: 0, portals: 0, rain: 0, v0: sp.rest ? sp.value : v0, wt: wt > 1 ? wt : undefined,
      // Runde 45 (Leistung): alle Felder gleich anlegen, sonst hat jede Kugel eine andere innere Form und jeder Zugriff ist langsam
      star: undefined, zap: undefined, kHits: undefined, chainMask: undefined, chainN: undefined, chainFull: undefined, spun: undefined, lvSum: undefined, bonus: bonus ? true : undefined, hell: undefined, lg: undefined, riss: undefined, rissHand: undefined });
    if (sp.kind === 'laterne' || sp.kind === 'igel') this.px.sonder.announce(this.balls[this.balls.length - 1]);
    if (sp.rest) this.spawnBall(x, y, sp.rest, ore, forceNew, bonus, w0 - 1);
  }

  private updateBalls(dt: number) {
    const out: Ball[] = [];
    const add: Ball[] = [];
    for (const b of this.balls) {
      this.moveBall(b, dt, add);
      if (b.y >= this.binTop && this.land(b)) continue;
      out.push(b);
    }
    for (const b of add) out.push(b);
    this.balls = out;
  }
  /** Runde 45 (Leistung): Bewegung und Nagel-Treffer als eigene kleine Methoden (vorher eine große Schleife). */
  private moveBall(b: Ball, dt: number, add: Ball[]) {
    const st = this.st, pegTop = this.boardTop + 12;
    b.px = b.x; b.py = b.y;
    const sk = b.kind === 'laterne' || b.kind === 'igel', kn = b.kind === 'knack';
    b.vy += (sk ? this.px.sonder.grav(b) : kn && b.vy > 0 ? KNACK.grav : 380) * dt;
    if (sk) this.px.sonder.sway(b, dt);
    if (b.y > this.boardTop && st.magnet) b.vx += Math.sign(b.x) * 22 * st.magnet * dt;
    b.vx = clamp(b.vx, -180, 180);
    b.vy = Math.min(b.vy, sk ? this.px.sonder.vmax(b) : kn ? KNACK.vmax : 420);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < this.boardLeft + b.r) { b.x = this.boardLeft + b.r; b.vx = Math.abs(b.vx) * 0.6; }
    if (b.x > this.boardRight - b.r) { b.x = this.boardRight - b.r; b.vx = -Math.abs(b.vx) * 0.6; }
    if (b.y > pegTop - 10 && b.y < this.binTop && !(kn && (b.kHits ?? 0) > KNACK.frei)) {
      const r0 = Math.round((b.y - pegTop) / PEG_DY);
      for (let r = r0 - 1; r <= r0 + 1; r++) {
        const row = this.pegRows[r];
        if (!row) continue;
        // Runde 47 (Leistung): Nägel einer Reihe stehen nach x geordnet im Abstand PEG_DX (±2,4 verwackelt), also nur die
        // in Reichweite prüfen. Gleiche Reihenfolge und gleiche Treffer wie beim Durchgehen der ganzen Reihe.
        if (!row.length) continue;
        for (let c = Math.max(0, Math.floor((b.x - PEG_R - b.r - row[0].x - 6) / PEG_DX)); c < row.length; c++) {
          const p = row[c];
          const min = PEG_R + b.r;
          if (p.x >= b.x + min) break;
          const dx = b.x - p.x, dy = b.y - p.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < min * min) this.hitPeg(b, p, d2, min, add);
        }
      }
    }
  }
  private hitPeg(b: Ball, p: Peg, d2: number, min: number, add: Ball[]) {
    const st = this.st, dx = b.x - p.x, dy = b.y - p.y;
    const d = Math.sqrt(d2) || 0.01;
    const nx = dx / d, ny = dy / d;
    b.x = p.x + nx * min;
    b.y = p.y + ny * min;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      // nah am klassischen Plinko: halb-elastischer Abprall, kleiner Zufalls-Schubs zur Seite
      const e = 1.35 + rnd() * 0.2;
      b.vx -= e * vn * nx;
      b.vy -= e * vn * ny;
      b.vx += (rnd() - 0.5) * 45 + (Math.abs(nx) < 0.15 ? (rnd() < 0.5 ? -30 : 30) : 0);
      b.hits++;
      p.lit = 1;
      p.hue = this.px.trailColor(b, this.time);
      // Runde 12: leises Glöckchen je Nagel (Ton aus der Lage, Pentatonik)
      if (!this.headless && this.onScreen(p.x, p.y)) sfx('peg', Math.round(p.x / 9) + Math.round(p.y / 9) * 2);
      if (b.kind === 'komet') this.px.fun.kometHit(b, p);
      else if (b.kind === 'laterne' || b.kind === 'igel') this.px.sonder.pegHit(b, p);
      else if (b.kind === 'knack') this.gaeste.pegHit(b);
      this.pegLevelHit(b, p);
      if (p.type === 1 && b.goldHits < 3) {
        b.goldHits++;
        b.value *= 2;
        this.float(p.x, p.y - 6, '×2', FC.mult, 6);
        this.sparkle(p.x, p.y, 3);
      } else if (p.type === 2 && b.canSplit) {
        b.canSplit = false;
        add.push({ ...b, vx: -b.vx, canSplit: false });
        this.chips(p.x, p.y, '#9ad7e0', 4);
      } else if (p.type >= 3) {
        this.px.pegHit(b, p, add);
      } else if (st.pegBonus > 0 && rnd() < 0.15) {
        this.chips(p.x, p.y, '#ffe9b0', 1);
      }
    }
  }
  /** Schwebe-Texte, Blitze, Laser, Nagel- und Fach-Leuchten ausklingen lassen. */
  private fadeFx(dt: number) {
    for (const fl of this.floaters) { fl.life -= dt * 0.9; fl.y -= dt * 20; if (fl.pop > 0) fl.pop = Math.max(0, fl.pop - dt * 6); }
    dropDead(this.floaters);
    for (const b of this.bolts) b.life -= dt;
    dropDead(this.bolts);
    for (const l of this.lasers) l.life -= dt;
    dropDead(this.lasers);
    for (const p of this.pegs) if (p.lit > 0) p.lit = Math.max(0, p.lit - dt * 4);
    for (let i = 0; i < this.binCount; i++) this.binFlash[i] = Math.max(0, this.binFlash[i] - dt * 3);
  }
  /** Ein Teilchen einen Schritt bewegen. Runde 45: eigene kleine Methode, damit der Browser sie gut übersetzen kann (in `update` lief sie langsam und legte viel kurzlebigen Speicher an). */
  private movePart(p: Part, dt: number) {
    p.life -= dt;
    if (p.k === 'home') {
      const t = 1 - p.life / p.max;
      if (p.target === 'ore') {
        // bleibt, wo das Erz entstand: hüpft kurz und blendet aus
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt;
        if (p.life <= 0) this.hudPulse.ore = 1;
      } else if (t > 0.25) {
        const [tx, ty] = this.toWorld(this.hudTargets[p.target!].x, this.hudTargets[p.target!].y);
        const k = Math.min(1, dt * (4 + t * 16));
        p.x += (tx - p.x) * k;
        p.y += (ty - p.y) * k;
        if (Math.abs(tx - p.x) * this.zoom < 4 && Math.abs(ty - p.y) * this.zoom < 4) {
          p.life = 0;
          this.hudPulse[p.target!] = 1;
        }
      } else {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt;
      }
    } else {
      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.k === 'smoke') p.size += dt * 6;
      else if (p.floor !== undefined && p.y > p.floor && p.vy > 0) {
        // Runde 40: Brocken prallen einmal auf, rollen ein Stück und bleiben liegen
        p.y = p.floor;
        if (p.tw) { p.tw = false; this.push({ k: 'twinkle', x: p.x, y: p.y - 3, vx: 0, vy: -6, life: 0.5, max: 0.5, color: p.shine ?? '#f0e4ff', size: 1, grav: 0 }); }
        if (p.vy * (p.bounce ?? 0) > 28) { p.vy *= -(p.bounce ?? 0); p.vx *= 0.6; }
        else { p.vy = 0; p.grav = 0; p.vx *= 0.3; p.floor = undefined; p.y = Math.round(p.y); }
      }
    }
  }

  /** Runde 26: ein verirrter Krümel zieht in die Spielstube (data/stubenkruemel.ts). Kein `rnd()`. */
  /** Runde 26: Nagelputzer lässt Nägel schneller aufsteigen. */
  private get pegXpStep() { return stubeBonus(this.s.stubeKr ?? [], 'nagel'); }

  private findStubeKruemel(x: number, y: number) {
    const s = this.s;
    const k = stubeDue(s.stubeKr ??= [], isUnlocked(s, 'rubbel'), s.run.maxDepth);
    if (!k) return;
    s.stubeKr.push(k.id);
    this.boardHall.stube.fresh = k.id;
    this.st.plinko = computePlinkoStats(s);
    if (this.headless) return;
    this.rewards.toast({ text: `${k.name} zieht in die Spielstube!`, sub: k.text, color: '#ffd36a' });
    this.float(x, y - 12, k.name + '!', FC.mult, 9);
    this.sparkle(x, y, 10);
  }

  /**
   * Nagel-Level: jeder Treffer zählt für den Nagel (Mini-Kugeln nicht), Level steigt mit den Treffern.
   * Die Kugel merkt sich die Summe der Level, beim Landen gibt das ×(1 + 1,5 % × Summe) (data/plinkofun.ts).
   */
  private pegLevelHit(b: Ball, p: Peg) {
    if (!p.key || !isUnlocked(this.s, 'brett')) return;
    if (p.lv) b.lvSum = (b.lvSum || 0) + p.lv;
    if (b.kind === 'mini' || (p.lv || 0) >= PEG_LV_MAX) return;
    p.xp = (p.xp || 0) + this.pegXpStep * (b.wt ?? 1); // Runde 52: schwere Kugel zählt wie mehrere
    (this.s.run.pegXp ??= {})[p.key] = p.xp;
    const lv = pegLevel(p.xp);
    if (lv === p.lv) return;
    p.lv = lv;
    if (this.headless || !this.inView(p.x, p.y, 20)) return;
    const kind = pegKind(p.key, lv);
    const col = !kind || kind.color === 'rainbow' ? '#ffe66a' : kind.color;
    this.float(p.x, p.y - 7, kind ? `${kind.name}-Nagel!` : `Nagel Lv ${lv}`, col, 6);
    this.ring(p.x, p.y, col, 8 + 2 * lv);
    this.sparkle(p.x, p.y, 2 + lv);
  }

  binMult(k: number) {
    const edge = k === 0 || k === this.binCount - 1;
    return this.px.binAdjust(k, this.bins[k] * this.st.binMult * (edge ? this.st.edgeMult : 1));
  }

  /**
   * Deckel für Plinko: viele Kugel- und Fach-Effekte multiplizieren sich pro Kugel (Gold-Nägel, Klee, Fieber,
   * heiße Fächer, Rand ...). Über ×PLINKO_SOFT (ohne „Bessere Fächer“) wächst der Gewinn nur noch langsam,
   * sonst explodiert die Wirtschaft (Simulation: ×500.000 pro Kugel). Große Treffer fühlen sich trotzdem groß an.
   */
  capPlinko(b: Ball, gain: number): number {
    const base = (b.v0 ?? b.value) * this.st.binMult;
    if (base <= 0) return gain;
    const m = gain / base;
    return m <= PLINKO_SOFT ? gain : base * PLINKO_SOFT * Math.pow(m / PLINKO_SOFT, 0.3);
  }

  private land(b: Ball): boolean {
    const st = this.st;
    const bin = clamp(Math.floor((b.x - this.boardLeft) / this.binW), 0, this.binCount - 1);
    // Runde 9: Falltür ins Tiefbrett (statt des mageren Mittel-Fachs)
    if (this.deep.isTrap(bin)) { this.binFlash[bin] = 1; this.deep.take(b); return true; }
    let mult = this.binMult(bin);
    if (b.kind === 'bomb') {
      mult += (bin > 0 ? this.binMult(bin - 1) : 0) + (bin < this.binCount - 1 ? this.binMult(bin + 1) : 0);
      this.boom(b.x, this.binTop, 14, 0.6);
      for (const k of [bin - 1, bin + 1]) if (k >= 0 && k < this.binCount) this.binFlash[k] = 1;
    }
    const gain = this.capPlinko(b, b.value * mult * (1 + st.pegBonus * b.hits) * pegLvMult(b.lvSum || 0) * this.px.onLand(b, bin) * this.px.ziel.mult(bin));
    this.binFlash[bin] = 1;
    sfx('bin', 0.8 + Math.min(1.5, this.binMult(bin) / 6));
    this.addOre(this.luck.feverCut(gain), b.x, this.binTop - 2, !!b.bonus);
    this.px.ziel.onLand(b, bin);
    this.px.sonder.onLand(b, bin);
    if (b.kind === 'knack') this.gaeste.landBall(b);
    const big = this.bins[bin] >= 3 || this.px.isHot(bin);
    // Runde 9: jede Kugel soll spürbar landen (weniger Kugeln, dafür mit Wumms): Ring in Kugel-Farbe und kleine Funken
    // Runde 27 (ruhiges Brett): kleiner Ring, Funken nur bei großen Fächern
    if (b.kind !== 'mini' && this.inView(b.x, this.binTop, 30)) {
      const heavy = (b.wt ?? 1) >= 3; // Runde 52: schwere Kugeln landen spürbarer
      this.ring(b.x, this.binTop - 2, this.px.trailColor(b, this.time), (big ? 11 : 7) + (heavy ? 3 : 0));
      if (big || heavy) this.sparkle(b.x, this.binTop - 4, heavy && big ? 4 : 2);
    }
    // Zahlen je drei Fächer gesammelt (eine Zahl statt vieler), etwas kleiner
    const grp = Math.floor(bin / BIN_FLOAT_GROUP) * BIN_FLOAT_GROUP;
    const fx = this.boardLeft + (Math.min(this.binCount, grp + BIN_FLOAT_GROUP) + grp) / 2 * this.binW;
    this.floatNum(fx, this.binTop - 8, gain, FC.ore, big ? 8 : 7, '+', '', BIN_FLOAT_GROW);
    if (bin === 1 || bin === this.binCount - 2) { const n = wroll(0.2, b.wt ?? 1, rnd()); if (n) this.addShards(st.shardBin * n, b.x, this.binTop); } // Runde 52: schwere Kugel zählt wie mehrere
    if (this.bins[bin] >= 8) this.confetti(b.x, this.binTop, 8);
    if (b.kind === 'bounce' && !b.bounced) {
      b.bounced = true;
      b.value *= 1.5;
      b.y = this.binTop - 4;
      b.vy = -360 - rnd() * 60;
      b.vx = (rnd() - 0.5) * 80;
      this.ring(b.x, this.binTop, '#a0e0a0', 10);
      return false;
    }
    return true;
  }

  // ---------------- Währungen ----------------
  /**
   * bonus = true für Gewinne, die selbst aus der Erz-Rate berechnet werden (Automat, Zinsen):
   * die zählen nicht in die Rate, sonst schaukelt sich die Rate von selbst endlos hoch.
   */
  addOre(v: number, x: number, y: number, bonus = false) {
    this.s.ore += v;
    this.s.totals.ore += v;
    this.s.run.ore += v;
    if (!bonus) this.rateAcc.ore += v;
    if (this.parts.length < FX.cap && rnd() < 0.7) {
      // Runde 22: kurzer Hüpfer an Ort und Stelle statt Flug quer durch die Welt zum Zähler (flog sonst als Reihe dunkler
      // Klumpen über Höhlen und Nebel). Der Zähler pulst trotzdem. Gleiche rnd-Aufrufe wie vorher: Bot unverändert.
      this.parts.push({ k: 'home', x, y, vx: (rnd() - 0.5) * 60, vy: -50 - rnd() * 40, life: 0.7, max: 0.7, color: '', size: 1, grav: 0, sprite: 'stone', target: 'ore' });
    }
  }

  addShards(n: number, x: number, y: number) {
    // Splitter gibt es erst mit der Freischaltung "Packs" (vorher ist die Splitter-Leiste unsichtbar und es kamen
    // heimlich Packs, die man nicht öffnen konnte)
    if (!isUnlocked(this.s, 'packs')) return;
    n *= this.st.shardMult * this.rewards.shardMult();
    if (!(n > 0) || !isFinite(n)) return;
    this.s.shards += n;
    this.rateAcc.shards += n;
    for (let k = 0; k < Math.min(Math.ceil(n), 6); k++) {
      this.parts.push({ k: 'home', x, y, vx: (rnd() - 0.5) * 80, vy: -60 - rnd() * 40, life: 1.4, max: 1.4, color: '', size: 1, grav: 0, sprite: 'shard', target: 'shard' });
    }
  }

  // ---------------- Klicken ----------------
  /**
   * Klick mit Bildschirm-Koordinaten. Runde 5: Klicken schlägt nicht mehr selbst zu, sondern markiert
   * den Block, zu dem die Krümel graben sollen (Powerups, Monster, Tiere kann man weiter anklicken).
   * Gibt true zurück, wenn etwas getroffen wurde.
   */
  click(sx: number, sy: number): boolean {
    const [x, y] = this.toWorld(sx, sy);
    if (this.klang.on && this.klang.takes()) { this.userActed(); return this.klang.click(x, y); }
    if (this.geode.click(x, y) || this.klopf.click(x, y) || this.gaeste.click(x, y) || this.ding.click(x, y)) { this.userActed(); return true; }
    if (this.wurm.on && this.wurm.takes(x, y)) { this.userActed(); return this.wurm.click(x, y); }
    this.curios.poke(x, y); // Runde 38: versteckte Klick-Reaktionen (nimmt den Klick nicht weg)
    if (this.rewards.click(x, y)) return true;
    if (this.weather.click(x, y) || this.cosmos.clickWish(x, y) || this.stories.click(x, y) || this.village.life.click(x, y) || this.winter.click(x, y)) { this.userActed(); return true; }
    // Runde 45 (Wunsch der Person: Upgrades dort, wo man spielt): Automat/Würfel/Glas/Kiosk öffnen die Glücksspiel-Upgrades
    // Runde 51: ein kleines Gerät der Spielstube holt der erste Klick nur groß ins Bild (dann sieht man die Spannung)
    const ng = this.headless || (x >= this.boardLeft - 6 && x <= this.boardRight + 6) ? null : this.nah.at(x, y);
    if (ng && this.nah.small(ng)) { this.userActed(); this.nah.open(ng); return true; }
    if (this.px.click(x, y)) { if (this.px.lastHit === 'slot') this.onPlace?.('gamble'); return true; }
    const sh = this.boardHall.stube.hit(x, y);
    if (this.boardHall.stube.click(x, y)) { if (sh === 'dice' || sh === 'pot' || sh === 'kiosk' || sh === 'race') this.onPlace?.('gamble'); this.userActed(); return true; }
    if (this.monsters.click(x, y)) return true;
    if (this.pets.click(x, y)) { this.userActed(); return true; }
    if (this.zoo.click(x, y)) { this.userActed(); return true; }
    if (this.curios.click(x, y)) { this.userActed(); return true; }
    if (this.cosmos.click(x, y)) { this.userActed(); return true; }
    if (this.village.hallAt(x, y)) { openFameHall(this); this.userActed(); return true; }
    // Runde 12: Bewohner anklicken = Karte mit Name, Job, Lieblingsort und Wunsch
    const vp = this.village.pickVillager(x, y);
    if (vp && this.village.life.errands.click(vp)) { this.userActed(); return true; } // Geschenk vom Dorfbrett
    if (vp) { openVillagerCard(this, vp); this.userActed(); return true; }
    const bp = this.village.pick(x, y);
    if (bp) { openBuildingInfo(this, bp); this.onPlace?.(bp.kind); this.userActed(); return true; }
    // Runde 13: Klick aufs Basislager öffnet den Lager-Ausbau
    if (this.expedition.plus.campHit(x, y)) { this.onPlace?.('camp'); this.userActed(); return true; }
    // Runde 21: Klick auf den Trichter wirft die gesammelten Kugeln ein (leer: Plinko-Upgrades wie am Brett)
    if (this.chute.hit(x, y)) {
      if (this.s.store.n > 0 || (this.s.store.bn || 0) > 0) this.playerDrop();
      else if (isUnlocked(this.s, 'brett')) { this.hideBoardArrow(); this.onPlace?.('board'); }
      this.userActed();
      return true;
    }
    const f = this.field;
    // Runde 12: Klick aufs Nagelbrett öffnet die Plinko-Upgrades
    if (isUnlocked(this.s, 'brett') && x >= this.boardLeft - 6 && x <= this.boardRight + 6 && y >= this.boardTop - 30 && y <= this.boardBottom() + 20) {
      this.hideBoardArrow(); this.onPlace?.('board'); this.userActed(); return true;
    }
    if (x < f.left || x > f.left + f.width || y < 0 || y > f.height) return false;
    return this.mark(sx, sy);
  }

  /** Runde 15: Ort unter der Maus (Gebäude, Haus, Statue oder das Nagelbrett) für den Hover-Umriss. */
  hover: EnvProp | 'board' | null = null;
  /** Maus bewegt (ohne Taste): merkt sich den anklickbaren Ort darunter. Gibt zurück, ob dort etwas anklickbar ist. */
  hoverAt(sx: number, sy: number): boolean {
    const [x, y] = this.toWorld(sx, sy);
    if (this.village.life.giftHit(x, y) || this.winter.giftAt(x, y) >= 0) { this.hover = null; this.pets.hover = null; return true; }
    if (this.klang.hover(x, y)) { this.hover = null; this.pets.hover = null; return true; }
    if (this.geode.hover(x, y) || this.klopf.hover(x, y) || this.gaeste.hover(x, y) || this.ding.hover(x, y)) { this.hover = null; this.pets.hover = null; return true; }
    if (this.wurm.hover(x, y)) { this.hover = null; this.pets.hover = null; return true; }
    // Runde 19: Tier unter der Maus = streichelbar (eigener Umriss um das Tier)
    const pet = this.pets.at(x, y);
    this.pets.hover = pet?.key ?? null;
    if (pet) { this.hover = null; return true; }
    if (this.chute.hit(x, y) && this.s.store.n > 0) { this.hover = null; return true; }
    if (this.boardHall.stube.hit(x, y)) { this.hover = null; return true; }
    let h: EnvProp | 'board' | null = this.village.pickVillager(x, y) ? null : this.village.pick(x, y);
    if (!h && isUnlocked(this.s, 'brett') && x >= this.boardLeft - 6 && x <= this.boardRight + 6 && y >= this.boardTop - 30 && y <= this.boardBottom() + 20) h = 'board';
    this.hover = h;
    return !!h;
  }

  /** Alter Markier-Modus-Knopf (Klick markiert ohnehin immer). */
  markMode = false;
  /** Block unter dem Mauszeiger markieren (Linksklick oder Rechtsklick). */
  mark(sx: number, sy: number): boolean {
    const [x, y] = this.toWorld(sx, sy);
    const f = this.field;
    if (f.appear < 1 || this.clearT >= 0) return false;
    const i = f.indexAt(x, y);
    // Erster Eindruck (Wunsch der Person): kurz sagen, was das für ein Block ist (nicht im Nebel)
    if (f.isAlive(i) && !this.fog.hidden(i)) {
      const a = f.anchor(i), ore = f.ore(i), [bx, by] = f.center(a);
      // Runde 33: und was er macht (gesperrte Arten sagen es gleich selbst über blocks.hint), als ein Text
      const help = f.isLocked(i) && f.kindOf(i) ? '' : blockHelp(f.special[a] || '', f.formClosed(a));
      const label = blockLabel(ore, f.special[a] || '', ORE_VALUE[ore] || 1);
      this.float(bx, by - 22, help ? `${label}: ${help}` : label, '#ffffff', 6);
    }
    if (this.blocks.hint(i) || this.expedition.plus.hint(i)) { this.userActed(); return true; }
    const msg = this.build.toggleMark(i);
    if (msg) this.float(x, y - 10, msg, '#ff9ad0', 6);
    if (i >= 0 && f.marks.includes(f.anchor(i))) this.s.totals.clicks++; // zählt gesetzte Markierungen
    this.userActed();
    return true;
  }

  onScreen(wx: number, wy: number) {
    const [sx, sy] = this.toScreen(wx, wy);
    return sx > -40 && sy > -40 && sx < this.viewW + 40 && sy < this.viewH + 40;
  }

  // ---------------- Effekte ----------------
  /** Runde 47: nach einem Fehler beim Zeichnen: Teilchen weg und Ebenen frisch (offene Verschiebungen gelöscht). */
  dropEffects() {
    this.blitze.leeren();
    this.parts.length = 0; this.floaters.length = 0; this.bolts.length = 0;
    this.partBatch = new RectBatch();
    for (const c of [this.layers.dark, this.layers.light]) if (c) c.width = c.width;
  }
  push(p: Part) { if (this.parts.length < FX.cap) this.parts.push(p); }
  chips(x: number, y: number, color: string, n: number) {
    n = fxN(n);
    if (this.headless) { for (let k = 4 * n; k > 0; k--) rnd(); return; } // ohne Grafik nur die gleichen Zufallszahlen ziehen
    for (let k = 0; k < n; k++) {
      const a = rnd() * Math.PI * 2, sp = 30 + rnd() * 80;
      this.push({ k: 'dot', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.4 + rnd() * 0.4, max: 0.8, color, size: rnd() < 0.3 ? 2 : 1, grav: 260 });
    }
  }
  /** Block zerbricht: Brocken, Staub und ein kurzer Blitz. */
  private debris(x: number, y: number, color: string) {
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI / 2 + (rnd() - 0.5) * 2.6, sp = 50 + rnd() * 110;
      this.push({ k: 'dot', x: x + (rnd() - 0.5) * 10, y: y + (rnd() - 0.5) * 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6 + rnd() * 0.5, max: 1.1, color, size: rnd() < 0.5 ? 3 : 2, grav: 420 });
    }
    this.push({ k: 'smoke', x, y, vx: (rnd() - 0.5) * 10, vy: -12, life: 0.6, max: 0.6, color: 'rgba(200,190,220,', size: 5, grav: 0 });
    this.flash(x, y, '#e8d8f0', 7);
  }
  /** Runde 11: aus welchem Sheet-Bild ein Block gezeichnet wird (für seine Bruchstücke). */
  private fragSource(i: number): [string, number] | null {
    const f = this.field, sp = f.special[i];
    if (sp && !isBlockKind(sp)) return null; // Sonderblöcke haben eigene Effekte
    const anim = this.blockAnim(i);
    const name = isBlockKind(sp) ? 'block_kind' : !sp && hasAnim('zone_ore', anim) ? 'zone_ore' : 'block';
    const a = sheets[name]?.animations[isBlockKind(sp) ? sp : anim];
    if (!a || !a.frames.length) return null;
    const hh = ((i + f.depth0 * 977) * 2654435761) >>> 0;
    return [name, a.fps === 0 ? a.frames[hh % a.frames.length] : a.frames[0]];
  }
  /** Block zerspringt in vier Viertel, die wegfliegen, fallen und verblassen. */
  private fragments(x: number, y: number, [name, fi]: [string, number], floor?: number) {
    const sh = sheets[name];
    if (!sh || (FX.level === 'low' && rnd() < 0.5)) return;
    const q = sh.frameW / 2;
    const fx = (fi % sh.cols) * sh.frameW, fy = Math.floor(fi / sh.cols) * sh.frameH;
    for (let k = 0; k < 4; k++) {
      const ox = k & 1, oy = k >> 1;
      const dx = ox ? 1 : -1, dy = oy ? 0.3 : -1;
      this.push({
        k: 'frag', x: x + (ox - 0.5) * q, y: y + (oy - 0.5) * q, vx: dx * (25 + rnd() * 45), vy: dy * (40 + rnd() * 50) - 30,
        life: 0.55 + rnd() * 0.3, max: 0.85, color: '', size: q, grav: 520, src: [name, fx + ox * q, fy + oy * q],
        floor: floor === undefined ? undefined : floor - q * 0.3, bounce: 0.3,
      });
    }
  }
  /** Runde 40: Bruch-Effekte je Sekunde gedeckelt (im Late brechen sehr viele Blöcke gleichzeitig). */
  private breakPot = BREAK_FX_BURST;
  private takeBreakFx(): boolean {
    if (this.fxLean && Math.random() < 0.5) return false;
    const n = takeBreakFx(this.breakPot);
    if (n < 0) return false;
    this.breakPot = n;
    return true;
  }
  /** Boden unter einer gerade abgebauten Zelle (Welt-y): erste nicht offene Zelle darunter, höchstens 3 Reihen tief. */
  private floorBelow(i: number, y: number): number | undefined {
    const f = this.field, cx = f.x(i), cy = f.y(i);
    for (let d = 1; d <= 3; d++) {
      const j = f.at(cx, cy + d);
      if (j < 0 || !f.isOpen(j)) return y + BLOCK / 2 + (d - 1) * BLOCK - 1;
    }
    return undefined;
  }
  /**
   * Runde 40 (Wunsch der Person: Blockbruch saftiger, ruhig): Pixel-Brocken mit dunklem Rand springen weg,
   * prallen einmal auf und verblassen; je Material eine leise Zutat; Erz-Fund = Nugget hüpft heraus und funkelt.
   * Nur mit Grafik, `Math.random` (nichts davon wirkt aufs Spiel).
   */
  private breakFx(x: number, y: number, look: { mat: string; kind: string | null; ore: string; vein: boolean; col: string | undefined }, dens: number, floor?: number) {
    const R = Math.random, st = breakStyle(look.mat, look.kind);
    const rock = BREAK_COLOR[look.ore] ?? look.col ?? '#a9a6b8';
    const fx = EXTRA_COLOR[st.extra];
    const n = fxN(st.chunks);
    for (let k = 0; k < n; k++) {
      const side = k % 2 ? 1 : -1, sz = st.size[0] + Math.floor(R() * (st.size[1] - st.size[0] + 1));
      const c = bodyOf(look.vein && k === 0 ? (look.col ?? rock) : rock);
      this.push({
        k: 'chunk', x: x + (R() - 0.5) * 8, y: y + (R() - 0.5) * 6, vx: side * (20 + R() * 55), vy: -st.hop * (0.6 + R() * 0.6),
        life: 1.1 + R() * 0.5, max: 1.6, color: c, size: sz, h: look.kind === 'zaeh' || R() < 0.4 ? Math.max(2, sz - 1) : sz,
        rim: rimOf(c), shine: shineOf(c), grav: 460, floor, bounce: st.bounce,
      });
    }
    // Staub: ein, zwei weiche Wölkchen in Gesteinsfarbe statt grauem Fleck
    const dust = st.extra === 'dust' ? EXTRA_COLOR.dust : 'rgba(170,160,190,';
    for (let k = 0; k < st.dust; k++) this.push({ k: 'smoke', x: x + (R() - 0.5) * 10, y: y + 2 + R() * 4, vx: (R() - 0.5) * 14, vy: -6 - R() * 8, life: 0.7, max: 0.7, color: dust, size: 4 + R() * 3, grav: 0 });
    const m = fxN(st.extraN);
    for (let k = 0; k < m; k++) {
      if (st.extra === 'slivers') {
        const a = -Math.PI / 2 + (R() - 0.5) * 2.4, sp = 70 + R() * 70, up = R() < 0.5;
        this.push({ k: 'chunk', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.7 + R() * 0.3, max: 1, color: fx, size: up ? 1 : 2, h: up ? 2 : 1, grav: 380, floor, bounce: 0.5 });
      } else if (st.extra === 'embers') {
        this.push({ k: 'dot', x: x + (R() - 0.5) * 10, y: y + (R() - 0.5) * 6, vx: (R() - 0.5) * 18, vy: -18 - R() * 22, life: 0.9 + R() * 0.6, max: 1.5, color: R() < 0.5 ? '#ffb060' : '#e87a40', size: 1, grav: -12 });
      } else if (st.extra === 'sparks') {
        const a = -Math.PI / 2 + (R() - 0.5) * 2, sp = 90 + R() * 80;
        this.push({ k: 'dot', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.25 + R() * 0.2, max: 0.45, color: R() < 0.5 ? '#ffd890' : '#ffb070', size: 1, grav: 320 });
      } else if (st.extra === 'twinkle') {
        this.push({ k: 'twinkle', x: x + (R() - 0.5) * 12, y: y + (R() - 0.5) * 10, vx: 0, vy: -4, life: 0.45 + R() * 0.25, max: 0.7, color: shineOf(look.col ?? '#b6a2e0'), size: 1, grav: 0 });
      }
    }
    // kleiner Lichtschein in Gesteinsfarbe (warm, leise) statt hellem Fleck
    this.flash(x, y, /^#[0-9a-f]{6}$/i.test(rock) ? rock : '#e8d8f0', 5);
    // Erz-Fund: Nugget(s) hüpfen heraus, funkeln beim Aufprall einmal
    const nug = nuggetCount(look.vein, dens);
    const oc = look.col ?? rock;
    for (let k = 0; k < nug; k++) {
      this.push({
        k: 'chunk', x: x + (k ? 3 : -2), y: y - 2, vx: (k ? 1 : -1) * (14 + R() * 22), vy: -130 - R() * 40,
        life: 1.5 + R() * 0.3, max: 1.8, color: oc, size: 3, h: 3, rim: rimOf(oc), shine: shineOf(oc), grav: 420, floor, bounce: 0.4, tw: true,
      });
    }
    if (nug) this.push({ k: 'twinkle', x, y: y - 4, vx: 0, vy: -10, life: 0.6, max: 0.6, color: shineOf(oc), size: 2, grav: 0 });
  }
  boom(x: number, y: number, r: number, power: number) {
    if (sheets.explosion) this.push({ k: 'sprite', x, y, vx: 0, vy: 0, life: 0.6, max: 0.6, color: '', size: Math.max(0.5, r / 32), grav: 0, sprite: 'boom' });
    this.flash(x, y, '#ffc890', r * 0.8);
    this.ring(x, y, '#ffb070', r);
    if (this.onScreen(x, y)) sfx('boom');
    for (let k = 0; k < 14 * power; k++) {
      const a = rnd() * Math.PI * 2, sp = 80 + rnd() * 160 * power;
      this.push({ k: 'dot', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.3 + rnd() * 0.4, max: 0.7, color: rnd() < 0.5 ? '#ffd27a' : '#ff9a5a', size: 2, grav: 120 });
    }
    for (let k = 0; k < 5 * power; k++) {
      this.push({ k: 'smoke', x: x + (rnd() - 0.5) * r, y: y + (rnd() - 0.5) * r, vx: (rnd() - 0.5) * 20, vy: -15 - rnd() * 15, life: 0.8 + rnd() * 0.6, max: 1.4, color: 'rgba(120,110,140,', size: 4 + rnd() * r * 0.3, grav: 0 });
    }
    this.shake = Math.max(this.shake, 2 + power * 2);
  }
  /** Runde 16 (nur Optik): Werkzeug-Stufe der Krümel; steigt sie, kommt eine Meldung. */
  private toolSeen = -1;
  toolTierNow(): number {
    const t = toolTier(id => this.s.upgrades[id] || 0);
    if (this.toolSeen >= 0 && t > this.toolSeen && this.rewards) {
      const d = TOOL_TIERS[t];
      this.rewards.toast({ text: `Neues Werkzeug: ${d.name}`, sub: 'Die Schmiede hat für alle Krümel neue Hacken gemacht', color: d.sparks[0], icon: 'feat', life: 4 });
    }
    this.toolSeen = t;
    return t;
  }
  /**
   * Runde 16 (nur Optik): Spitzhacke in der Hand. Die Pose folgt dem Biss (Aufschlag schlagartig, dann langsam ausholen),
   * beim Aufschlag sprühen Späne/Funken/Glut/Sterne je Stufe. Bild `ktool` ist nach links gezeichnet, Hand bei (12, 12).
   */
  private drawTool(ctx: CanvasRenderingContext2D, k: Krumel, tier: number, x: number, dy: number, fh: number, flip: boolean, alpha: number | undefined, front: boolean) {
    const def = TOOL_TIERS[tier];
    if (!hasAnim('ktool', def.id)) return;
    const t = this.time;
    let hit = false;
    if (!front) {
      // erster Aufruf je Bild (hinter dem Körper): neuen Biss erkennen
      if (k.bite > (k.toolB ?? 0) + 1e-4 || k.toolHit === undefined) k.toolHit = k.bite > (k.toolB ?? 0) ? t : t - 1;
      hit = k.toolHit === t && k.bite > 0;
      k.toolB = k.bite;
    }
    const frame = swingFrame(t - (k.toolHit ?? t - 1));
    const dir = flip ? 1 : -1;
    const big = fh > 18;
    const hx = x + dir * (big ? 8 : 5), hy = dy + (big ? 5 : 3);
    if ((frame >= 3) === front) drawSprite(ctx, 'ktool', def.id, 0, hx + dir * 2, hy - 2, { flip, smooth: true, alpha, frame });
    if (!hit || this.zoom < 1.2 || this.parts.length > FX.cap * 0.5 || rnd() > 0.75) return;
    // Aufschlag-Effekt an der Spitze
    const px = hx + dir * 8, py = hy + 3, col = () => def.sparks[Math.floor(rnd() * def.sparks.length)];
    const n = fxN(def.fx === 'chips' ? 2 : 3);
    for (let m = 0; m < n; m++) {
      const sp = 20 + rnd() * 40;
      if (def.fx === 'chips') this.push({ k: 'dot', x: px, y: py, vx: -dir * sp * 0.6, vy: -20 - rnd() * 20, life: 0.4, max: 0.4, color: col(), size: 1, grav: 140 });
      else if (def.fx === 'sparks') this.push({ k: 'dot', x: px, y: py, vx: -dir * sp + (rnd() - 0.5) * 20, vy: -30 - rnd() * 30, life: 0.28, max: 0.28, color: col(), size: 1, grav: 160 });
      else if (def.fx === 'shards') this.push({ k: 'dot', x: px, y: py, vx: (rnd() - 0.5) * 50, vy: -25 - rnd() * 25, life: 0.45, max: 0.45, color: col(), size: 1.5, grav: 120 });
      else if (def.fx === 'embers') this.push({ k: 'dot', x: px + (rnd() - 0.5) * 3, y: py, vx: (rnd() - 0.5) * 16, vy: -14 - rnd() * 16, life: 0.8, max: 0.8, color: col(), size: 1, grav: -10 });
      else this.push({ k: 'dot', x: px, y: py, vx: Math.cos(m * 2.1) * sp * 0.7, vy: Math.sin(m * 2.1) * sp * 0.7 - 10, life: 0.6, max: 0.6, color: col(), size: 1, grav: 20 });
    }
  }
  sparkle(x: number, y: number, n: number) {
    n = fxN(n);
    if (this.headless) { for (let k = 4 * n; k > 0; k--) rnd(); return; } // wie bei chips
    for (let k = 0; k < n; k++) {
      const a = rnd() * Math.PI * 2, sp = 10 + rnd() * 60;
      this.push({ k: 'dot', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: 0.5 + rnd() * 0.6, max: 1.1, color: rnd() < 0.5 ? '#f0e4ff' : '#ffe2a0', size: 1, grav: 30 });
    }
  }
  confetti(x: number, y: number, n: number) {
    n = fxN(n);
    const cols = ['#e7a6c8', '#f0d070', '#9ad7e0', '#a0e0a0', '#b6a2e0', '#ffffff'];
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (rnd() - 0.5) * 2.4, sp = 80 + rnd() * 180;
      this.push({ k: 'dot', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1 + rnd(), max: 2, color: cols[k % cols.length], size: 2, grav: 170 });
    }
  }
  /** Kleine Ringe haben ein Budget (Runde 54), damit große auffallen. `immer` = Antwort auf einen Klick. */
  ring(x: number, y: number, color: string, r: number, immer = false) {
    if (this.headless || (!immer && r < KLEIN_RING && !this.wucht.klein('ring', x, y))) return;
    this.push({ k: 'ring', x, y, vx: 0, vy: 0, life: 0.35, max: 0.35, color, size: r, grav: 0 });
  }
  flash(x: number, y: number, color: string, r: number) {
    if (this.headless || (r <= KLEIN_LICHT && !this.wucht.klein('licht', x, y))) return;
    this.push({ k: 'flash', x, y, vx: 0, vy: 0, life: 0.15, max: 0.15, color, size: r, grav: 0 });
  }
  /**
   * Schwebe-Text. Gleiche Texte dicht beieinander werden gebündelt („KRIT! ×4“) statt sich zu stapeln.
   */
  float(x: number, y: number, text: string, color: string, size: number) {
    if (this.headless || this.quiet) return;
    const board = this.onBoardText(x, y);
    if (size <= 8 && !board && this.wucht.ruhe) return; // Runde 54: neben einem großen Treffer schweigt der Kleinkram
    if (board) size = Math.min(size, BOARD_WORD_SIZE);
    // Runde 53: mit großer Mannschaft hielten Dauer-Treffer „KRIT! ×19“ endlos im Bild; jetzt kurz zeigen, dann Pause
    const busy = this.crowdOn && !board && size >= 7 && size <= 8 && BATTLE_WORDS.has(text) && this.krumel.length >= WORD_CREW;
    if (busy) {
      const since = this.time - (this.wordAt.get(text) ?? -1e9);
      if (since >= 0 && since < WORD_MAX_SEC + WORD_REST && since > WORD_MAX_SEC) return;
      if (since < 0 || since > WORD_MAX_SEC) this.wordAt.set(text, this.time);
    }
    const o = this.nearFloater(x, y, color, text);
    if (o) {
      // Gemurmel (z, ♪, …) wird nicht gezählt, nur ausgedünnt
      if (size < 7) return;
      o.n++; o.life = Math.max(o.life, 0.85); o.pop = 1; o.size = Math.min(size + (board ? 1 : FLOAT_WORD_GROW), Math.max(o.size, size) + 0.3); // Runde 31: Wort-Bündel wachsen nur wenig
      return;
    }
    // Runde 25 (Gesamtbild ruhiger): kleine Kampf-Wörter (KRIT!, COMBO! …) höchstens FLOAT_SMALL_CROWD in der Nähe,
    // sonst wird das Feld zur Textwand. Der Effekt (Ring, Blitz) passiert trotzdem.
    if (size <= 8 && this.wordsNear(x, y) >= FLOAT_SMALL_CROWD) return;
    if (!board && size < FLOAT_BIG) {
      // Runde 35: auch mittlere Wörter nicht stapeln, und im ganzen Bild nur wenige gleichzeitig
      if (size > 8 && this.wordsNear(x, y, FLOAT_MID_R) >= FLOAT_MID_CROWD) return;
      if (this.wordsNear(x, y, 1e5) >= FLOAT_SCREEN_WORDS) return;
    }
    if (board && this.floaters.reduce((n, f) => n + (f.board && f.life >= 0.3 ? 1 : 0), 0) >= BOARD_WORDS) return;
    if (this.floaters.length > 80) this.floaters.shift();
    this.floaters.push({ x: x + (rnd() - 0.5) * 6, y, text, color, life: 1, size, n: 1, pop: 0, board });
  }
  /** Liegt der Punkt auf dem großen Nagelbrett (Nägel bis Fächer)? */
  private onBoardText(x: number, y: number): boolean {
    const L = this.boardLeft, R = L + this.binCount * this.binW;
    return x >= L - 6 && x <= R + 6 && y >= this.boardTop - 30 && y <= this.binTop + 6;
  }
  /**
   * Schwebe-Zahl. Viele kleine Zahlen derselben Farbe dicht beieinander werden zu einer großen addiert.
   */
  floatNum(x: number, y: number, val: number, color: string, size: number, pre = '+', suf = '', grow = 5) {
    if (this.headless || this.quiet) return;
    const o = this.nearFloater(x, y, color, undefined, pre + suf) ?? this.fachZahl(x, y, color, pre + suf);
    if (o) {
      o.val! += val; o.n++; o.life = Math.max(o.life, 0.85); o.pop = 1;
      o.size = Math.min(size + grow, Math.max(o.size, size) + 0.5);
      const c = coinSplit(o.val!);
      o.text = pre + fmt(c.v) + suf; o.coin = c.t;
      return;
    }
    if (this.floaters.length > 80) this.floaters.shift();
    // Schwebe-Zahlen sind Erz: ab 1 Mio in Münzstufen (Bronze, Silber, …) mit Icon
    const c = coinSplit(val);
    this.floaters.push({ x: x + (rnd() - 0.5) * 6, y, text: pre + fmt(c.v) + suf, color, life: 1, size, n: 1, val, pre, suf, pop: 0, coin: c.t });
  }
  /** Wie viele frische kleine Wort-Texte (keine Zahlen) im Umkreis von FLOAT_CROWD_R Bildschirm-Pixeln schweben. */
  private wordsNear(x: number, y: number, rScreen = FLOAT_CROWD_R): number {
    const r = rScreen / Math.max(0.2, this.zoom), r2 = r * r;
    let n = 0;
    for (const o of this.floaters) {
      if (o.val !== undefined || o.life < 0.3 || o.size > 12) continue;
      const dx = o.x - x, dy = o.y - y;
      if (dx * dx + dy * dy <= r2) n++;
    }
    return n;
  }
  /** Ein frischer Schwebe-Text derselben Art in der Nähe (Abstand in Bildschirm-Pixeln, also zoom-abhängig). */
  /** Runde 54: über den Fächern stehen höchstens FACH_ZAHLEN Zahlen; weitere Gewinne zählen in die nächste hinein (wenige große statt vieler kleiner). */
  private fachZahl(x: number, y: number, color: string, key: string): Floater | null {
    if (!this.onBoardText(x, y)) return null;
    let n = 0, best: Floater | null = null;
    for (const f of this.floaters) {
      if (f.val === undefined || f.life < 0.3 || !this.onBoardText(f.x, f.y)) continue;
      n++;
      if (f.color === color && (f.pre || '') + (f.suf || '') === key && (!best || Math.abs(f.x - x) < Math.abs(best.x - x))) best = f;
    }
    return n >= FACH_ZAHLEN ? best : null;
  }
  private nearFloater(x: number, y: number, color: string, text?: string, numKey?: string): Floater | null {
    // Runde 31 (Wunsch der Person: kein doppeltes JACKPOT, kein Wortsalat): gleiche Wörter bündeln auch bei anderer Farbe,
    // große Wörter in weiterem Umkreis
    const big = text !== undefined && text.length > 4;
    const r = (big ? FLOAT_SAME_R : text === undefined ? FLOAT_NUM_R : 64) / Math.max(0.2, this.zoom), r2 = r * r; // Runde 35: Zahlen weiter bündeln
    const fl = this.floaters;
    for (let i = fl.length - 1; i >= 0; i--) {
      const o = fl[i];
      if (o.life < 0.45 || (text === undefined && o.color !== color)) continue;
      if (text !== undefined ? (o.val !== undefined || o.text !== text) : (o.val === undefined || (o.pre || '') + (o.suf || '') !== numKey)) continue;
      const dx = o.x - x, dy = o.y - y;
      if (dx * dx + dy * dy <= r2) return o;
    }
    return null;
  }

  // ---------------- Kugel-Quelle und Stillstand ----------------
  /** Steht der Fortschritt? stallT zählt Sekunden ohne neuen Tiefenrekord (Kernbruch setzt zurück). */
  private updateStall(dt: number) {
    // am Demo-Ende gibt es keinen neuen Rekord mehr: dort zählt jede geschaffte Ebene als Fortschritt
    const d = demoDone(this.s) ? -1 - this.s.totals.layers : this.s.run.maxDepth;
    if (d !== this.stallDepth) { this.stallDepth = d; this.stallT = 0; }
    else {
      const was = this.stallT;
      this.stallT += dt;
      // Runde 43 (Wände wie in „It's Fine“ erklären): Zähler für die Erklär-Karten, nur Zählen, keine Wirkung
      const tt = this.s.totals;
      if (was < BREAKER_WAIT && this.stallT >= BREAKER_WAIT) tt.walls = (tt.walls || 0) + 1;
      if (was < KERN_WALL_SEC && this.stallT >= KERN_WALL_SEC && canKernbruch(this.s)) tt.kernWalls = (tt.kernWalls || 0) + 1;
    }
    this.sinceBreak += dt;
    if (this.stallT > STALL_XP_AFTER) this.rewards.stallXp(dt);
    // Runde 22: Wand-Brecher lädt sich bei Stillstand auf und gibt dann einen Abbau-Schub + etwas Erz.
    if (!SLIM && stepBreaker(this.breaker, dt, this.stallT, this.s.kern.count)) {
      const ore = Math.max(0, this.s.oreRate) * BREAKER_ORE_SECS;
      if (ore > 0) this.addOre(ore, this.chuteX(), this.boardTop, true);
      const b = this.breaker;
      b.mult = adaptMult(b.lvl, b.mult, this.wallNeed(), adaptFrom(this.s.kern.count));
      this.s.totals.breaks = (this.s.totals.breaks || 0) + 1;
      const text = b.lvl > 1 ? `Wand-Brecher Stufe ${b.lvl}!` : 'Wand-Brecher geladen!', sub = `Krümel ×${fmt(b.mult)} so stark für ${clock(b.boost)} min.`;
      // Runde 51: nach dem 1. Kernbruch kommt er alle paar Minuten, weitere Stufen stehen dann nur im Verlauf
      if (this.s.kern.count > 0 && b.lvl > 1) this.rewards.toast({ text, sub, color: '#ffb36a', quiet: true });
      else this.banner = { text, sub, life: 4, color: '#ffb36a' };
    }
    // Runde 10: Sicherheitsnetz gegen Hänger (Bot: selten 12 h fest bei 46-58 m). Ab 30 min Stillstand jede Minute
    // unerreichbare Blöcke versiegeln; ab COLLAPSE_AFTER stürzen die letzten wenigen Blöcke einer Ebene ein.
    // Runde 41: ab 5 min Stillstand jede Minute Blöcke versiegeln, an die Krümel gar nicht herankommen (Field.sealStuck)
    this.noWayT += dt;
    if (this.noWayT >= 3) {
      this.noWayT = 0;
      if (this.noWay && this.field.appear >= 1 && this.clearT < 0) this.field.openBlockingForms();
      this.noWay = false;
    }
    if (this.stallT > STUCK_SEAL_AFTER) {
      this.stuckCheckT += dt;
      if (this.stuckCheckT >= 60) {
        this.stuckCheckT -= 60;
        this.field.sealStuck();
        this.field.countAlive(); // Runde 45: falls der laufende Zähler je abweicht, endet die Ebene trotzdem
        this.checkCleared();
      }
    } else this.stuckCheckT = 0;
    if (this.stallT > 1800) {
      this.stallCheckT += dt;
      if (this.stallCheckT >= 60) {
        this.stallCheckT -= 60;
        const f = this.field;
        f.sealUnreachable();
        if (this.stallT > COLLAPSE_AFTER && f.alive > 0 && f.alive <= Math.max(COLLAPSE_MAX, Math.floor(f.cols * f.rows * 0.01)) && f.collapseRest() > 0) {
          this.collapses++;
          this.banner = { text: 'Die letzten Brocken stürzen ein!', sub: 'Weiter geht es in die Tiefe.', life: 3, color: '#ffd27a' };
          this.checkCleared();
        }
      }
    } else this.stallCheckT = 0;
  }
  /** Runde 51: Etappen großer Ebenen (25/50/75 %) mit etwas Bonus-Erz (data/etappen.ts). */
  private updateEtappen(dt: number) {
    const f = this.field;
    if (!hatEtappen(f.depth0) || f.appear < 1 || !(f.peak > 0) || f.alive <= 0) return;
    const e = (this.s.run.etappe ??= { l: -1, n: 0, t: 0 });
    const vor = e.l === f.layer ? e.n : 9, sec = stepEtappen(e, f.layer, 1 - f.leftShare, dt, fundEbene(this.s, f.depth0, kernDepth(this.s)) ? FUND_MARKEN : undefined);
    if (!(sec > 0)) return;
    const ore = Math.max(0, this.s.oreRate) * etappenLohn(sec);
    if (ore > 0) { this.s.ore += ore; this.s.totals.ore += ore; this.s.run.ore += ore; }
    const weich = etappeBroeckelt(this.s);
    let fund: Fund | null = null;
    for (let n = vor + 1; n <= e.n; n++) { // mehrere Marken auf einmal: jeder Fund zählt, gezeigt wird der beste
      const w = etappeFund(this.s, f.depth0, kernDepth(this.s), n);
      if (w === 'riss') this.klopf.schenken();
      if (w && fund !== 'stufe') fund = w;
    }
    if (fund) { if (!this.headless) this.zeigeFund(fund, e.n, f.depth0); return; }
    if (sec < ETAPPE_FEIER || this.headless) return;
    sfx('milestone');
    this.rewards.toast({ text: `Etappe ${e.n} von ${ETAPPEN.length} geschafft!`, sub: `${weich ? 'der Rest wird weicher' : `Ebene ${f.layer + 1}`} · +${oreTxt(ore)}`, color: '#c9a2ff' });
  }
  /** Schlanke Fassung: Fund bei einer Marke der Ebene (data/schlank.ts). Die Gratis-Stufe ist der große Moment, der Riss der kleine. */
  private zeigeFund(was: Fund, n: number, depth0: number) {
    const satz = regung(depth0, n);
    if (was === 'stufe') {
      const z = this.klopf.stelle();
      if (z) this.wucht.schlag(z[0], z[1], '#ffcf6a', 2);
      this.wucht.kauf('mine', true);
      this.splash = { label: `Fund in Ebene ${this.field.layer + 1}`, text: 'Werkzeugstahl gefunden!', sub: satz ?? 'Eine Gratis-Stufe wartet an der Werkbank', color: '#ffcf6a', life: 3.6, max: 3.6 };
      sfx('milestone');
      return;
    }
    const keine = this.klopf.ohne();
    this.rewards.toast({ text: keine ? 'Das Gestein bröckelt!' : 'Ein goldener Riss springt auf!', sub: satz ?? (keine ? 'der Rest der Ebene wird weicher' : 'ein Klick darauf macht das Gestein weicher'), color: '#ffcf6a', go: keine ? undefined : () => this.klopf.hin() });
    sfx('klopf');
  }
  /** Kugel-Quelle: Gratis-Kugeln, die immer ins Brett rollen (schneller, wenn es gerade nicht weitergeht). */
  private updateSpring(dt: number) {
    this.updateStall(dt);
    this.updateEtappen(dt);
    const p = this.st.plinko;
    if (!(p.springEvery > 0)) return;
    const stalled = this.stallT > SPRING_STALL_SEC || this.sinceBreak > SPRING_STALL_SEC / 3;
    this.springT += dt * (stalled ? SPRING_STALL_BOOST : 1);
    if (this.springT < p.springEvery) return;
    this.springT = 0;
    const v = this.blockWorth() * p.springValue * (stalled ? 2 : 1);
    if (!(v > 0)) return;
    this.spawnBall(this.chuteX(), this.boardTop + 5, v, this.field.ore(0), true);
  }
  /** Runde 43: um welchen Faktor der leichteste freie, zählende Block über der Reichweite liegt (≤ 1 = erreichbar). */
  wallNeed(): number {
    const ex = this.exposed(), f = this.field;
    const reach = this.st.dmg * this.st.critMult * this.st.hardReach;
    if (!ex.length || !(reach > 0)) return 0;
    let low = Infinity;
    for (const i of ex) {
      if (f.solid[i] || !f.isAlive(i) || f.isLocked(i)) continue;
      const hp = f.effHp(i) / this.deckeHilft(i);
      if (hp < low) low = hp;
    }
    return isFinite(low) ? low / reach : 0;
  }
  /** Anteil der freiliegenden Blöcke, die für einen normalen Krümel zu hart sind. */
  hardShare(): number {
    const ex = this.exposed(), f = this.field;
    if (!ex.length) return 0;
    const reach = this.st.dmg * this.st.critMult * this.st.hardReach;
    let n = 0, hard = 0;
    for (let j = 0; j < ex.length; j += Math.max(1, Math.floor(ex.length / 40))) {
      const i = ex[j];
      if (f.solid[i]) continue;
      n++;
      if (f.maxHp[f.anchor(i)] > reach * this.deckeHilft(i)) hard++;
    }
    return n ? hard / n : 0;
  }
  /** Was gerade über den Stillstand bekannt ist (für den Tipp „Warum geht's nicht weiter?“). */
  stallInfo(): StallInfo {
    return { stallSec: this.stallT, sinceBreak: this.sinceBreak, hardShare: this.hardShare(), store: this.s.store.n, storeCap: this.st.storeCap, breaker: SLIM ? null : breakerState(this.breaker, this.stallT, this.s.kern.count) };
  }
  /** Erz-Wert eines typischen Blocks hier unten (ohne Plinko-Fächer). */
  blockWorth(): number {
    const ex = this.exposed();
    const f = this.field;
    let v = 0;
    if (ex.length) { for (let n = 0; n < 3; n++) v += f.value(ex[Math.floor(rnd() * ex.length)]); v /= 3; }
    else if (f.hp.length) v = f.value(f.hp.length - 1);
    return v * this.st.valueMult * this.st.oreMult;
  }

  // ---------------- Kern-Automatik (Late Game) ----------------
  private autoBuyT = 0;
  /**
   * Runde 54: Automatik-Käufe schrieben spät alle ein bis zwei Sekunden einen Text über das Dorf. Jetzt steht jede
   * Minute eine Zeile im Verlauf (welche Upgrades, wie viele), im Bild nichts.
   */
  private autoKauf(id: string) {
    const u = UPGRADE_BY_ID[id];
    if (this.headless || !u) return;
    if (!this.autoListe.length) this.autoSeit = this.time;
    this.autoListe.push(u.name);
    if (this.time - this.autoSeit < 60) return;
    const n = this.autoListe.length, namen = [...new Set(this.autoListe)];
    this.autoListe = [];
    this.rewards.toast({ text: 'Automatik hat eingekauft', sub: `${n} Stufen · ${namen.slice(0, 4).join(' · ')}${namen.length > 4 ? ` · +${namen.length - 4}` : ''}`, color: '#9fe3a0', quiet: true });
  }
  private autoListe: string[] = [];
  private autoSeit = 0;
  /** Kern-Upgrade Vorarbeiter: kauft regelmäßig das günstigste Upgrade. */
  private automate(dt: number) {
    const ks = kernStats(this.s);
    if (ks.autoBuyEvery > 0 && !chalNoAuto(this.s)) {
      this.autoBuyT += dt;
      if (this.autoBuyT >= ks.autoBuyEvery) {
        this.autoBuyT = 0;
        const id = autoBuyIn(this.s, undefined, this.autoShare, this.autoStars(dt));
        if (id) { this.refreshStats(); this.autoKauf(id); }
      }
    }
    // Runde 4: Lauf-Automatiken (eine neue je Kernbruch), Freischaltungen, Rückenwind
    // Runde 8: jede Automatik hat ihren eigenen Takt (Automatik-Stufen machen ihn schneller)
    let changed = false;
    for (const a of automationsActive(this.s)) {
      if (!a.groups.length || !automationOn(this.s, a.id)) continue;
      const at = (this.autoT[a.id] || 0) + dt;
      if (at < autoEvery(this.s, a.id)) { this.autoT[a.id] = at; continue; }
      this.autoT[a.id] = 0;
      const id = autoBuyIn(this.s, a.groups, this.autoShare, this.autoStars(0));
      if (!id) continue;
      changed = true;
      rnd(); // hier hing früher ein Schwebe-Text: Zufallsfolge des Bots bleibt gleich
      this.autoKauf(id);
    }
    this.runAutoT += dt;
    if (this.runAutoT >= AUTOMATION_EVERY) {
      this.runAutoT = 0;
      if (automationOn(this.s, 'a_kern') && buyCheapestKern(this.s)) changed = true;
      if (Math.abs(tailwind(this.s) - this.st.tailwind) > 0.05) changed = true;
      for (const u of checkUnlocks(this.s)) {
        // Runde 8: der allererste Krümel bekommt mit der Ruhmeshalle seinen Ehrenplatz
        if (u.id === 'ruhm' && (this.s.crew.normal?.length || 0) > 0) addFame(this.s, 'normal', 0, 'erster');
        // Hängebrücken brauchen Holz: zum Start der Expedition ein Grundstock
        if (u.id === 'expedition') this.s.mats.holz = Math.max(this.s.mats.holz || 0, EXP_START_WOOD);
        this.unlockQueue.push(u);
        this.emit('unlock', u.id);
      }
      // Runde 9: Endgame – Kern-Schichten, schnellster Lauf, Meister-Siegel
      const st = checkStrata(this.s);
      if (st) { this.splash = { label: 'Neue Kern-Schicht', text: st.name, sub: `${st.depth} m · ${st.text}`, color: st.color, life: 3.6, max: 3.6 }; sfx('ultra'); }
      if (canKernbruch(this.s)) noteKernReached(this.s);
      if (!SLIM) for (const d of claimSeals(this.s)) { // schlanke Fassung: keine Siegel und Denkmäler, man sieht sie dort nirgends
        this.banner = { text: 'Meister-Siegel: ' + d.name, sub: `${d.text} · +${d.shards} Kernsplitter`, life: 3.6, color: '#ffd25a' };
        this.confetti(0, -BLOCK * 3, 40);
        sfx('ultra');
      }
      // Runde 14: Denkmäler im Dorf (neue Stufe = Banner, Glanz-Stern = kleine Meldung)
      const gains = SLIM ? [] : claimMonuments(this.s);
      if (gains.length) {
        const top = gains.filter(x => !x.glanz).pop();
        if (top) {
          const tier = MON_TIERS[top.tier - 1];
          const shards = gains.reduce((a, x) => a + x.shards, 0), gems = gains.reduce((a, x) => a + x.gems, 0);
          this.banner = { text: `${top.def.name}: ${tier.name}`, sub: top.title ? `Neuer Rang: ${top.title} · +${shards} Kernsplitter, +${gems} Gems` : `+${shards} Kernsplitter, +${gems} Gems`, life: 3.8, color: tier.color };
          this.confetti(0, -BLOCK * 3, 40);
          this.village.monumentParty(top.def.id);
          sfx('ultra');
        } else {
          const g = gains[gains.length - 1];
          this.rewards?.toast({ text: `${g.def.name}: Glanz-Stern`, sub: `+${gains.reduce((a, x) => a + x.gems, 0)} Gems`, color: '#c8c8ff', life: 3.5 });
          this.village.monumentParty(g.def.id);
        }
        changed = true;
      }
    }
    if (changed) this.refreshStats();
    if (this.unlockQueue.length) {
      const u = this.unlockQueue.shift()!;
      // Erklärt die Tipp-Blase die Freischaltung schon, keine zweite Meldung mit gleichem Text (Runde 39)
      if (!this.tipCovers?.(u.id)) this.banner = { text: 'Neu: ' + u.name + '!', sub: u.text, life: 3.4, color: '#8fd3ff' };
      this.confetti(0, -BLOCK * 3, 60);
      sfx('relic', 1.1);
    }
  }
  private runAutoT = 0;
  private autoT: Record<string, number> = {};
  /** Runde 43: „★ lohnt“ (zwei beste Käufe laut Berater) kauft keine Automatik; alle 10 s neu bestimmt. */
  private starSet: ReadonlySet<string> = new Set();
  private starT = Infinity;
  private autoStars(_dt: number): ReadonlySet<string> {
    // An einer Wand (Stillstand ab AUTO_STAR_STALL) dürfen die Automatiken auch „★ lohnt“ kaufen, sonst steht ein
    // Spieler, der lange weg ist, stundenlang (Turbo „oft“: 164 min bei 138 m).
    if (this.stallT > AUTO_STAR_STALL) return NO_STARS;
    const now = this.s.totals.playSec;
    if (!(Math.abs(now - this.starT) < 10)) {
      this.starT = now;
      try { this.starSet = keyMarks(this.s).top; } catch { this.starSet = new Set(); }
    }
    return this.starSet;
  }
  private unlockQueue: UnlockDef[] = [];
  /** Tutorial meldet: zu dieser Freischaltung kommt gleich eine Tipp-Blase (dann keine eigene Meldung). */
  tipCovers?: (unlockId: string) => boolean;

  // ---------------- Hauptschleife ----------------
  /** Runde 19: frisch freigegrabene Erz-Formen kurz zeigen (nur Optik) */
  private showFreedForms() {
    const f = this.field;
    if (!f.formsFreed.length) return;
    if (!this.headless) for (const id of f.formsFreed) {
      const cells = (f.forms[id]?.cells ?? []).filter(c => f.isAlive(c));
      if (!cells.length || cells.some(c => this.fog.hidden(c))) continue;
      let cx = 0, cy = 0;
      for (const c of cells) { const [x, y] = f.center(c); cx += x; cy += y; f.flash[c] = Math.max(f.flash[c], 0.5); }
      cx /= cells.length; cy /= cells.length;
      this.sparkle(cx, cy, 3 + cells.length);
      this.float(cx, cy - 10, 'frei!', FC.mult, 7);
    }
    f.formsFreed.length = 0;
  }

  update(dt: number) {
    this.showFreedForms();
    if (this.laterHits.length) {
      const todo = this.laterHits.splice(0, 400);
      for (const [i, d] of todo) this.hit(i, d);
    }
    this.time += dt;
    this.s.totals.playSec += dt;
    this.s.run.sec += dt;
    this.automate(dt);
    // Runde 47: das Thema gleich zu Beginn des Laufs wählen (Bot wie bisher nach der ersten Ebene)
    if (!this.headless && themeDue(this.s.kern.count, this.s.run.boon)) this.offerTheme();
    const f = this.field;
    if (f.appear < 1) {
      f.appear = Math.min(1, f.appear + dt / (1.5 + f.rows / 10));
      if (f.appear >= 1) { this.dirty(); f.refreshExposed(); }
    }
    fadeAll(f.flash, dt * 6);
    for (const [i, v] of this.denyFx) { if (v - dt <= 0) this.denyFx.delete(i); else this.denyFx.set(i, v - dt); }
    if (this.clearT >= 0) {
      if (!this.geode.holds) this.clearT -= dt;
      if (this.clearT < 0) this.nextField();
    }

    // Kino-Modus: erst bei echter Abwesenheit (idleDelay s ohne Maus/Taste/Klick) einem zufälligen Krümel folgen, alle 9 s wechseln
    this.idleT += dt;
    const wasAfk = this.afkT >= AFK_AFTER;
    this.afkT += dt;
    if (this.afkT >= AFK_AFTER) {
      // Runde 9: niemand schaut zu, die Krümel trödeln (sichtbar, damit ein stiller Zuschauer weiß: kurz die Maus bewegen)
      if (!wasAfk) this.rewards.toast({ text: 'Deine Krümel trödeln', sub: 'Keiner schaut zu, also machen sie langsam. Beweg kurz die Maus, dann legen sie wieder los.', color: '#b8a8ff' });
      if (this.krumel.length && rnd() < dt / 4) {
        const k = this.krumel[Math.floor(rnd() * this.krumel.length)];
        if (k.mode !== 'sleep') this.float(k.x, k.y - 12, rnd() < 0.5 ? 'gähn …' : 'z z z', '#b8a8ff', 6);
      }
    }
    if (!this.headless) {
    if (this.watchBallsT > 0) {
      // eigene Kugeln fallen noch: aktiv. Erst wenn alle eingeworfen sind, läuft der Nachlauf ab.
      if (this.dropQueue <= 0) this.watchBallsT -= dt;
      this.idleT = Math.min(this.idleT, 0);
    }
    if (this.cinema.forced || (this.idleDelay > 0 && this.idleT > this.idleDelay && (this.krumel.length || this.cinema.active))) {
      this.camGoal = null;
      this.cinema.update(dt);
    } else if (this.cinema.active) this.cinema.stop();
    if (this.follow && !this.cinema.active) {
      // Hauptmenü-Kamera (ui/menuworld.ts) setzt follow selbst
      const b = this.bounds();
      const want = Math.max(1.5, (b.x1 - b.x0) / (BLOCK * 18));
      this.userZoom += (want - this.userZoom) * Math.min(1, dt * 1.2);
      this.camX += (this.follow.x - this.camX) * Math.min(1, dt * 2.5);
      this.camY += (this.follow.y - this.camY) * Math.min(1, dt * 2.5);
    }
    this.updateTour(dt);
    if (this.camGoal) {
      const g = this.camGoal, k = Math.min(1, dt * 4);
      this.camX += (g.x - this.camX) * k;
      this.camY += (g.y - this.camY) * k;
      this.userZoom += (g.z - this.userZoom) * k;
      if (Math.abs(g.z - this.userZoom) < 0.01 && Math.abs(g.x - this.camX) < 1 && Math.abs(g.y - this.camY) < 1) this.camGoal = null;
    }
    const zt = this.fitZoom() * this.userZoom;
    this.zoom += (zt - this.zoom) * Math.min(1, dt * 8);
    if (this.time - this.panT > 0.12 && !this.camGoal) {
      // losgelassen: sanft zurück in die Spielwelt federn
      const [sx, sy] = this.softCam();
      const k = Math.min(1, dt * 7);
      this.camX += (sx - this.camX) * k;
      this.camY += (sy - this.camY) * k;
    }
    this.clampCam();
    }

    // Kugel-Trichter: wirft gesammelte Kugeln von selbst ein (Early Game: nur per Knopf)
    // Wunsch der Person: nicht mehr alles auf einmal, sondern ein Tempo in Kugeln pro Sekunde (Upgrades erhöhen es);
    // was schneller kommt, sammelt sich im Trichter (voll = rollt von selbst ein)
    const rate = this.st.plinko.autoDrop;
    const st0 = this.s.store;
    if (rate > 0 && st0.n > 0) {
      this.autoDropT += dt * rate;
      while (this.autoDropT >= 1 && st0.n > 0) {
        this.autoDropT -= 1;
        const v = st0.value / st0.n;
        st0.n--; st0.value -= v;
        if (st0.n <= 0) st0.value = 0;
        this.addToDrop(1, v);
      }
      if (st0.n <= 0) this.autoDropT = Math.min(this.autoDropT, 1);
    } else this.autoDropT = Math.min(this.autoDropT, 1);
    this.updateSpring(dt);
    // Einwurf. Runde 52 (Wunsch der Person: Brett zu voll): höchstens BALL_RATE_MAX neue Kugeln je Sekunde;
    // kommt mehr, trägt eine Kugel mehrere (gleicher Wert, gleiches Einwurf-Tempo)
    if (this.dropQueue > 0) {
      const rate = this.st.dropRate, load = ballLoad(rate);
      this.dropT += dt * ballRate(rate);
      while (this.dropT >= 1 && this.dropQueue > 0) {
        this.dropT -= 1;
        const n = Math.min(this.dropQueue, load);
        this.dropQueue -= n;
        const bonus = this.dropBonusN > 0;
        if (bonus) this.dropBonusN = Math.max(0, this.dropBonusN - n);
        this.spawnBall(this.chuteX(), this.boardTop + 5, this.dropEach * n, this.ballOre(), true, bonus, n);
      }
    } else this.dropT = 0;

    this.village.update(dt);
    this.heroes.update(dt, this.s, this.villageHalf);
    this.scenery.update(dt);
    this.water.update(dt);
    this.aoe.update(dt);
    this.meister.update(dt);
    this.wucht.update(dt);
    this.blitze.update(dt);
    this.wurm.update(dt);
    this.klang.update(dt);
    this.geode.update(dt);
    this.ding.update(dt);
    this.gaeste.update(dt);
    this.klopf.update(dt);
    this.urfest.update(dt);
    this.runde.update(dt);
    if (!this.s.run.karte && karteOpen(this.s)) { this.s.run.karte = newKarte(rnd() * 1e6); this.karteFresh = true; }
    this.zones.update(dt);
    if (!SLIM) this.stories.update(dt);
    this.weather.update(dt);
    this.villageFx.update(dt);
    this.winter.update(dt);
    this.ambience.update(dt);
    this.surface.update(dt);
    this.monsters.update(dt);
    this.expedition.update(dt);
    this.portals.update(dt);
    this.blocks.update(dt);
    this.zoo.update(dt);
    this.pets.update(dt);
    if (curiosDa(this.s)) this.curios.update(dt);
    this.drusen.update(dt);
    this.regel.update(dt);
    this.cosmos.update(dt);
    this.build.update(dt);
    this.rewards.update(dt);
    this.updateKrumel(dt);
    if (!this.headless) this.updateVoices(dt);

    for (const b of this.bombs) b.t -= dt;
    const ready = this.bombs.filter(b => b.t <= 0);
    this.bombs = this.bombs.filter(b => b.t > 0);
    for (const b of ready) this.explode(b.i, b.m, b.soft);
    if (SLIM) { if (rissStep(this.s, dt)) this.forgetHard(); this.deckenTick(); }
    if (this.st.boon.storm > 0) { // Runde 46: Gewitter (Rest mitnehmen, damit auch dt = 0,2 s stimmt)
      this.stormT += dt * this.st.boon.storm / 60;
      while (this.stormT >= 1) { this.stormT -= 1; this.lightning(); }
    }
    if (this.veinsDue > 0 && this.field.appear >= 1) { // Runde 46: Goldadern in der neuen Ebene
      let n = 0;
      for (let k = 0; k < this.veinsDue; k++) if (this.blocks.luckyVein(VEIN_SIZE) > 0) n++;
      this.veinsDue = 0;
      if (n) { this.boonCount('veins', n); if (!this.headless) this.rewards.toast({ text: n > 1 ? `${n} Goldadern!` : 'Goldader!', sub: 'Dicke Adern des besten Erzes in dieser Ebene', color: '#ffd36a', quiet: true }); }
    }

    // Kugeln: bei groben Schritten (Turbo-Sim) in Teilschritten von höchstens 1/30 s, sonst fliegen sie durch die Nägel
    { const n = Math.max(1, Math.ceil(dt * 30 - 1e-9)); for (let i = 0; i < n; i++) this.updateBalls(dt / n); }
    this.px.update(dt);
    this.deep.update(dt);
    this.luck.update(dt);
    this.dice.update(dt);
    this.race.update(dt);
    if (!this.headless) this.nah.update();
    this.pot.update(dt);

    this.chute.update(dt);
    if (!this.headless) { for (const p of this.parts) this.movePart(p, dt); if (this.crowdOn) thinCrowd(this.parts, this.partsOld, 0, this.field.height, this.crowdSeen); }
    // Ohne Grafik bewegt niemand die Teilchen (Splitter-Flug aus addShards), also laufen sie nie ab: Liste leeren.
    // Vorher wuchs sie um ~17 000 je Spielstunde und bremste lange Bot-Läufe immer mehr aus.
    if (this.headless) this.parts.length = 0; else { dropDead(this.parts); this.partsOld = this.parts.length; }
    this.breakPot = Math.min(BREAK_FX_BURST, this.breakPot + dt * BREAK_FX_PER_SEC);
    this.fadeFx(dt);
    this.shake = Math.max(0, this.shake - dt * 20);
    this.hudPulse.ore = Math.max(0, this.hudPulse.ore - dt * 4);
    this.hudPulse.shard = Math.max(0, this.hudPulse.shard - dt * 4);
    this.hudPulse.store = Math.max(0, this.hudPulse.store - dt * 4);
    if (this.splash) { this.splash.life -= dt; if (this.splash.life <= 0) this.splash = null; }

    this.rateAcc.t += dt;
    if (this.rateAcc.t >= 1) {
      const k = 1 / 20;
      this.s.oreRate += (this.rateAcc.ore / this.rateAcc.t - this.s.oreRate) * k;
      this.s.shardRate += (this.rateAcc.shards / this.rateAcc.t - this.s.shardRate) * k;
      this.rateAcc = { ore: 0, shards: 0, t: 0 };
    }

    let cost = currentPackCost(this.s, this.st);
    while (isUnlocked(this.s, 'packs') && this.s.shards >= cost) {
      this.s.shards -= cost;
      this.s.packs++;
      this.emit('pack');
      cost = currentPackCost(this.s, this.st);
    }
  }

  packProgress(): { have: number; cost: number } {
    return { have: this.s.shards, cost: currentPackCost(this.s, this.st) };
  }

  saveField() {
    this.s.field = this.field.toSave();
  }

  // ---------------- Zeichnen ----------------
  /** ctx ist auf CSS-Pixel skaliert (devicePixelRatio schon eingerechnet). */
  /** Runde 50: die Welt läuft, wird aber nicht gemalt (Tiergarten-Gebiet offen): Listen leeren, die sonst nur das Zeichnen abräumt. */
  unseen() { this.moonBeams.length = 0; this.ambience.lights.length = 0; }
  /** Runde 56: Treffer-Blitze und Funken (world/blitz.ts) */
  blitze = new Blitze(this);
  private wackel: [number, number] = [0, 0];
  private reliefKarte = new ReliefKarte();
  /** Zum Vergleichen im Browser: ?relief=0 (nur Farbverlauf), ?verlauf=0 (Licht wie vor Runde 56) */
  reliefOn = typeof location === 'undefined' || new URLSearchParams(location.search).get('relief') !== '0';
  verlaufOn = typeof location === 'undefined' || new URLSearchParams(location.search).get('verlauf') !== '0';
  /** Runde 56: Relief-Karte nachführen und ihre Lage im gerade gemalten Bild (nur für das Licht der Grafikkarte, nach render()). */
  reliefLage(): ReliefLage | null {
    if (!this.verlaufOn) return null;
    const f = this.field, k = this.reliefKarte, v = this.view, z = this.zoom;
    if (this.reliefOn) {
      const ein = (x: number) => Math.max(0, Math.min(f.cols - 1, x));
      k.sync({
        key: `${fieldId(f)}|${f.depth0}|${f.cols}|${f.seed}`, cols: f.cols, rows: f.rows, ox: f.xc(0), oy: this.globalRow(0),
        zelle: (x, y) => {
          if (x < 0 || x >= f.cols) return 1;
          const i = y * f.cols + x;
          if (f.solid[i]) return f.isChasm(i) || f.edge[i] ? 0 : 2;
          return f.isAlive(i) && f.built(i) && f.special[i] !== 'tree' ? 1 : 0;
        },
        gestein: (x, y) => this.shownRock(y * f.cols + ein(x)),
        lippe: (seite, y) => this.sideLipW(seite, y),
        art: (x, y) => {
          if (x < 0 || x >= f.cols) return 1;
          const i = y * f.cols + x;
          return f.solid[i] ? 1 : artVon(f.special[i] ? '' : f.vein[f.anchor(i)], this.shownRock(i));
        },
      }, {
        x0: Math.floor((v.x0 - f.left) / BLOCK), x1: Math.ceil((v.x1 - f.left) / BLOCK),
        y0: Math.floor(v.y0 / BLOCK), y1: Math.ceil(v.y1 / BLOCK),
      });
    }
    const sx = this.viewW / 2 + this.wackel[0] - this.camX * z, sy = this.viewH / 2 + this.wackel[1] - this.camY * z;
    // Glut-Höhlen sind selbst warm: dort wird das Licht cremefarben statt orange
    const m = f.depth0 + Math.max(0, Math.min(1, this.camY / Math.max(1, f.height))) * f.span;
    return { karte: this.reliefOn && k.w ? k : null, x: sx + (f.left - k.rand) * z, y: sy, zoom: z, boden: sy + GROUND_Y * z, heiss: Math.max(0, Math.min(1, (m - 115) / 25)) * (m > 250 ? 0.6 : 1), stimm: traumLicht(this)?.schatten };
  }
  render(ctx: CanvasRenderingContext2D) {
    beginSliceFrame();
    const t = this.time, W = this.viewW, H = this.viewH;
    const rdt = clamp(t - this.lastRenderT, 0, 0.1);
    this.lastRenderT = t;
    const now = performance.now();
    if (this.lastFrameAt) this.frameMs += (Math.min(100, now - this.lastFrameAt) - this.frameMs) * 0.04;
    this.lastFrameAt = now;
    // Automatik: ruckelt es, werden Effekte sparsamer. Regler „wenig“ ist immer sparsam, „viel“ spart erst spät.
    if (FX.level === 'low') this.fxLean = true;
    else if (this.frameMs > (FX.level === 'high' ? 45 : 30)) this.fxLean = true;
    else if (this.frameMs < 21) this.fxLean = false;
    // Hintergrund-Verlauf und Vignette macht CSS (#stage), hier nur leeren
    ctx.clearRect(0, 0, W, H);
    {
      const hw = W / 2 / this.zoom + 24, hh = H / 2 / this.zoom + 24;
      this.view = { x0: this.camX - hw, y0: this.camY - hh, x1: this.camX + hw, y1: this.camY + hh };
    }
    // schwebender Staub (lila/pink), langsam
    for (const s of this.stars) {
      const yy = ((s.y * H - t * (4 + s.p)) % H + H) % H;
      const xx = ((s.x * W + Math.sin(t * 0.3 + s.p) * 8 - this.camX * 0.05) % W + W) % W;
      ctx.fillStyle = s.p > 3 ? `rgba(255,120,220,${0.12 + 0.12 * Math.sin(t * 1.4 + s.p)})` : `rgba(170,130,255,${0.14 + 0.14 * Math.sin(t * 1.4 + s.p)})`;
      ctx.fillRect(Math.round(xx), Math.round(yy), 2, 2);
    }

    ctx.save();
    const sh = this.shake >= FX.shakeMin ? this.shake * FX.shake : 0;
    this.wackel[0] = sh ? (rnd() - 0.5) * sh : 0; this.wackel[1] = sh ? (rnd() - 0.5) * sh : 0;
    ctx.translate(W / 2 + this.wackel[0], H / 2 + this.wackel[1]);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);

    this.ambience.lights.length = 0;
    this.deepVista.begin();
    this.pets.begin();
    this.renderEnv(ctx);
    this.boardHall.render(ctx);
    this.renderField(ctx);
    if (SLIM) { renderDecken(ctx, this); renderMuerb(ctx, this); traumFarbe(ctx, this, FARBE_FELS); }
    this.renderFrozen(ctx);
    this.renderDeep(ctx);
    this.life.renderShrooms(ctx);
    this.scenery.renderFront(ctx);
    this.water.render(ctx); // Runde 21: fließendes Wasser (nur Optik)
    this.ambience.renderMine(ctx);
    this.caveLife.render(ctx);
    this.deepDetail.renderFront(ctx);
    if (SLIM) renderTraum(ctx, this);
    this.deepVista.renderFront(ctx);
    this.weltLook.render(ctx);
    this.cozy.render(ctx);
    this.play.render(ctx); // Runde 34: Spielecken (Wippe, Ballkiste, Laterne)
    this.snug.renderAreal(ctx);
    this.snug.renderRain(ctx);
    this.renderFog(ctx);
    this.portals.render(ctx);
    this.rewards.renderLoot(ctx);
    this.aoe.render(ctx);
    this.meister.render(ctx);
    this.zones.render(ctx);
    this.stories.render(ctx);
    // Runde 31 (Wunsch der Person): Rinne vor Hintergrund, Deko und Nebel, aber nicht über ungegrabenen Blöcken
    this.chute.renderChute(ctx);
    this.chute.renderChunks(ctx);
    this.chute.renderPuffs(ctx);
    if (this.view.y1 >= this.boardTop - 80) this.renderBoard(ctx);
    else this.boardHall.renderSeam(ctx); // Runde 30: Saum Feld → Halle (sonst in renderBoard nach dem Brett-Hintergrund)
    this.deep.render(ctx, this.time);

    const glowDef = GLOW_BY_ID[this.s.look.glow], glow = glowDef && glowDef.rate > 0 ? glowDef : null, gdt = rdt * FX.count;
    const tool = this.toolTierNow();
    for (const k of this.krumel) {
      if (k.mode === 'sleep' || k.mode === 'dead') continue; // schläft im Haus / liegt im Grab
      if (k.tpT && k.tpT > 0) continue; // gerade im Portal-Wirbel
      if (!this.inView(k.x, k.y, 24)) continue;
      if (this.fogAlpha(k.x, k.y - 4) > 0.8) continue; // z. B. Geist im Fels: im dichten Nebel nicht zu sehen
      const moving = Math.hypot(k.vx, k.vy) >= 5;
      const ws = workerSheet(k.kind, hasSheet);
      const sh = sheets[ws.sheet];
      if (k.rest <= 0) k.placing = false;
      const sp = (n: string) => !!sh?.animations[n];
      // Gesicht je Zustand (Runde 12, nur Optik): Schreck beim Fluchtbeginn, müde auf dem Weg ins Bett, ängstlich auf der Flucht
      if (k.mode === 'flee' && !k.fleeSeen) k.scare = 0.45;
      k.fleeSeen = k.mode === 'flee';
      if (k.scare && k.scare > 0) k.scare -= rdt;
      if (k.toss && k.toss > 0) k.toss -= rdt;
      const walkAnim = k.mode === 'flee' && sp('flee') ? 'flee' : (k.mode === 'tobed' || k.mode === 'break') && sp('walk_tired') ? 'walk_tired' : sp('mwalk') ? 'mwalk' : 'walk';
      const playA = k.playing && k.rest > 0 ? this.play.anim(k, moving, sp) : '';
      // Runde 36 (nur Optik): an einer Fels-Szene sitzen, hämmern, graben, staunen oder naschen
      const sceneA = !moving && !k.playing ? this.cozy.sceneAct(k) : undefined;
      const sceneAnim = !sceneA ? '' : sceneA === 'hammer' || sceneA === 'dig' ? (sp('mine') ? 'mine' : '')
        : sceneA === 'look' ? (sp('look') ? 'look' : 'idle') : sceneA === 'snack' ? (sp('snack') ? 'snack' : '') : sp('sit') ? 'sit' : '';
      const special = playA ? playA : sceneAnim ? sceneAnim : k.scare && k.scare > 0 && !k.mining && sp('scared') ? 'scared'
        : k.huntOn && k.bite > 0 && sp('attack') ? 'attack'
        : k.spin > 0 ? (sp('spin') ? 'spin' : 'hop')
        : k.party > 0 ? (k.kind === 'glueck' && sp('jackpot') ? 'jackpot' : k.vari % 2 === 1 && sp('dance') ? 'dance' : sp('cheer') ? 'cheer' : '')
        : k.mining && k.kind === 'trommler' && sp('drum') ? 'drum'
        : k.mining && k.kind === 'frost' && k.vari === 0 && sp('cast') ? 'cast'
        : k.cast && k.cast > 0 && sp('cast') ? 'cast'
        : k.toss && k.toss > 0 && !moving && sp('place') ? 'place'
        : k.kind === 'kristall' && !k.mining && !moving && k.target < 0 && k.vari === 1 && sp('idle_2') ? 'idle_2'
        : k.kind === 'geist' && !k.mining && moving && sp('phase') ? 'phase'
        : k.kind === 'sucher' && !k.mining && !moving && k.rest <= 0 && sp('sniff') ? 'sniff'
        : k.kind === 'glieder' && k.stare > 0 && sp('stare') ? 'stare'
        : k.kind === 'dicker' && k.mining && k.bite > 0.2 && sp('belly') ? 'belly'
        : k.kind === 'flitzer' && moving && !k.climbing && !k.mining && sp('run') ? 'run'
        : k.kind === 'knirps' && k.target < 0 && k.idle === 'look' && sp('tease') ? 'tease' : '';
      // Dorf-Leben und Klettern (eigene Animationen, wenn der Grafik-Thread sie liefert)
      const pick = (...n: string[]) => n.find(sp) ?? 'idle';
      const idleAnim = k.target < 0 && !moving && k.stare <= 0 && k.idle && k.idle !== 'stroll'
        ? (k.idle === 'sit' ? pick('sit', 'rest') : k.idle === 'nap' ? pick('sleep', 'rest') : k.idle === 'stretch' ? pick('stretch', 'tired', 'cheer') : k.idle === 'look' ? pick('look') : k.idle === 'wave' || k.idle === 'juggle' || k.idle === 'snack' || k.idle === 'dance' || k.idle === 'kick' ? pick(k.idle, 'idle') : pick('idle'))
        : '';
      const floorUnderK = k.kind === 'geist' ? NaN : this.floorUnder(k);
      const air = this.airState(k, floorUnderK);
      // unter Tage ohne Boden: an einer Wand oder Leiter wird geklettert, sonst flattert der Krümel mit kleinen Flügeln.
      // Im Seil-Schacht durchs Erdreich (nur dort hängen echte Seile) Hand über Hand am Seil.
      const climbAnim = k.mining ? ''
        : air === 'rope' && sp('rope') ? (moving ? 'rope' : sp('rope_idle') ? 'rope_idle' : 'rope')
        : (air === 'wall' || air === 'ladder' || (air === '' && k.climbing)) && moving ? (sp('climb') ? 'climb' : 'hop')
        : air === 'fly' ? (sp('hover') ? 'hover' : 'idle') : '';
      const anim0 = special ? special : idleAnim ? idleAnim : climbAnim ? climbAnim : k.stare > 0 ? 'idle' : k.rest > 0 && k.placing && sh?.animations.place ? 'place' : k.rest > 0 && !(moving && (k.playing || (k.seat === k.seat && k.seat !== undefined))) ? (k.restMax - k.rest < 0.6 && sh?.animations.tired ? 'tired' : k.vari % 3 === 1 && k.restMax - k.rest > 1.2 && k.rest > 0.8 && sh?.animations.snack ? 'snack' : sh?.animations.rest ? 'rest' : sh?.animations.sleep ? 'sleep' : 'idle') : k.mining ? 'mine' : this.clearT >= 0 && sh?.animations.cheer ? 'cheer' : !moving ? (sh?.animations.look && k.phase % 3 < 1 ? 'look' : 'idle') : sh?.animations.walk && Math.abs(k.vy) < Math.abs(k.vx) * 1.5 ? walkAnim : 'hop';
      // Runde 13 (nur Optik): beim Herumstehen ab und zu gähnen, am Kopf kratzen, Staub abschütteln oder summen
      let anim = anim0 === 'idle' && !moving && !k.mining ? fidget(k.phase, t, sp) : anim0;
      // Runde 23 (Feedback der Person: Animationen buggy und zu schnell): kurze Wechsel zwischen Laufen/Stehen/Hüpfen
      // werden gehalten, und jede neue Animation beginnt sauber beim ersten Bild.
      if (k.aKey !== undefined && k.aKey !== anim && LOCO_ANIMS.has(k.aKey) && LOCO_ANIMS.has(anim) && (k.aAge ?? 0) < ANIM_HOLD && sp(k.aKey)) anim = k.aKey;
      if (anim !== k.aKey) { k.aKey = anim; k.aAge = 0; k.aT = 0; } else k.aAge = (k.aAge ?? 0) + rdt;
      const stride = STRIDE_ANIMS.has(anim);
      k.aT = (k.aT ?? 0) + rdt * (stride ? strideRate(Math.hypot(k.vx, k.vy)) * (k.mode === 'carry' ? CARRY_STRIDE : 1) : 1);
      const animClock = stride ? k.aT : t + k.phase;
      const stepPh = stride ? k.aT * STEPS_PER_SEC : k.hop;
      // Runde 27 (nur Optik): erst umdrehen, wenn die neue Richtung kurz anhält (kein Hin-und-her-Zappeln an Wegpunkten)
      if (k.face === undefined) k.face = k.vx < 0 ? -1 : 1;
      const wantFace = Math.abs(k.vx) > FACE_MIN_VX ? Math.sign(k.vx) : k.face;
      if (wantFace !== k.face) { k.faceT = (k.faceT ?? 0) + rdt; if (k.faceT >= FACE_HOLD) { k.face = wantFace; k.faceT = 0; } } else k.faceT = 0;
      const flip = k.mining ? k.sx > 0 || (k.sx === 0 && k.phase % 2 > 1) : k.face < 0;
      // Anlauf: wer losgeht, staucht sich ganz kurz und leicht (wie beim Landen, nur schwächer)
      if (moving && k.wasMoving === false && !k.mining && !(k.sq && k.sq > 0)) { k.sq = 0.16; k.sqA = START_SQUASH; }
      k.wasMoving = moving;
      // Füße auf den Boden: steht unter dem Krümel Fels, eine Brücke oder die Dorfwiese, rutscht die Figur weich nach unten
      const floorY = floorUnderK;
      const grounded = floorY === floorY && !(k.climbing && moving && !k.mining);
      const gTarget = grounded ? clamp(floorY - (k.y + 4), -2, 9) : 0;
      const gv = k.gv = k.gv === undefined ? gTarget : k.gv + (gTarget - k.gv) * Math.min(1, rdt * 16);
      if (grounded && k.wasG === false && Math.abs(k.vy) > 12) { k.sq = 0.16; k.sqA = 0.2; } // gelandet: kurz stauchen
      k.wasG = grounded;
      const sq = k.sq && k.sq > 0 ? Math.sin((k.sq / 0.16) * Math.PI) * (k.sqA ?? 0.2) : 0;
      if (k.sq && k.sq > 0) k.sq -= rdt;
      let lungeX = 0;
      let hopY: number;
      if (k.mining) {
        // Biss: zum Block hin stoßen statt in die Luft zu hüpfen
        // Runde 27: weicher Bogen hin und zurück statt Sprung nach vorn (kein Ruckeln beim Graben)
        if (grounded && k.sx !== 0) { const sw = lungeCurve(k.bite / 0.14); lungeX = -k.sx * sw * 2.5; hopY = -sw * 1; }
        else hopY = -k.bite * 12;
      } else hopY = grounded ? (moving ? -Math.abs(Math.sin(stepPh * Math.PI)) * (k.mode === 'carry' ? 1.8 : 1.4) : restBreath(anim, t, k.phase))
        : air === 'fly' ? Math.sin(t * 5 + k.phase * 3) * (moving ? 0.8 : 1.4) // schwebt sanft auf und ab
        : -Math.abs(Math.sin(stepPh * Math.PI)) * 4;
      if (k.playing && k.rest > 0 && grounded) hopY += this.play.lift(k); // Runde 34: auf der Wippe auf und ab
      if (sceneA && grounded) hopY -= k.seatLift ?? 0; // Runde 36: auf dem Baumstamm am Rastplatz
      if (grounded) {
        // kleiner Schatten unter den Füßen, Staubwölkchen bei jedem Schritt
        ctx.fillStyle = 'rgba(4,1,10,0.34)';
        ctx.fillRect(k.x - 4, floorY - 1, 8, 1);
        ctx.fillStyle = 'rgba(4,1,10,0.22)';
        ctx.fillRect(k.x - 5, floorY, 10, 1);
        if (k.weight > 1) {
          // Bündel: farbiger Ring unter den Füßen (Farbe = Größe), so sieht man auch weit draußen, dass er mehrere zählt
          ctx.globalAlpha = 0.75;
          ctx.fillStyle = mergeColor(k.weight);
          ctx.fillRect(k.x - 6, floorY, 2, 1); ctx.fillRect(k.x + 4, floorY, 2, 1); ctx.fillRect(k.x - 4, floorY + 1, 8, 1);
          ctx.globalAlpha = 1;
        }
        const stepN = Math.floor(stepPh);
        if (moving && !k.mining && stepN !== k.stepN && this.zoom > 1.5 && this.parts.length < FX.cap * 0.6)
          this.parts.push({ k: 'smoke', x: k.x - Math.sign(k.vx) * 3, y: floorY - 1, vx: -Math.sign(k.vx) * 7, vy: -5, life: 0.32, max: 0.32, color: 'rgba(214,196,176,', size: 1.5, grav: 0 });
        k.stepN = stepN;
      }
      const sheet = ws.sheet;
      const wantWing = air === 'fly' ? 1 : 0;
      k.wing = k.wing === undefined ? wantWing : k.wing + (wantWing - k.wing) * Math.min(1, rdt * (wantWing ? 10 : 6));
      // Schräglage im Flug: lehnt sich in die Flugrichtung, weich nachgezogen
      const wantTilt = air === 'fly' && moving ? clamp(k.vx / 140, -0.22, 0.22) : 0;
      k.tilt = (k.tilt ?? 0) + (wantTilt - (k.tilt ?? 0)) * Math.min(1, rdt * 6);
      // Varianten (mine_2, walk_3 ...): pro Krümel und Aufgabe verschieden
      let va = anim;
      if (sh) {
        const opts = [anim, anim + '_2', anim + '_3'].filter(n => sh.animations[n]);
        va = opts[(k.vari + (k.lastCell >>> 0)) % opts.length];
      }
      // climb ist an der rechten Wand gezeichnet: je nach Krümel mal links, mal rechts klettern
      const spinFlip = k.spin > 0 && !sp('spin') ? Math.floor(t * 16) % 2 === 0 : climbAnim === 'climb' ? (air === 'wall' ? this.wallSide(k) < 0 : k.phase % 2 > 1) : climbAnim.startsWith('rope') ? false : flip;
      const alpha = k.kind === 'geist' ? 0.55 + 0.2 * Math.sin(t * 3 + k.phase) : undefined;
      // Gem-Skin: jede Art hat echte Skin-Sprites (Farbe + Hut, Sheet <art>_skin_<id>, bei anderen Arten erst bei Bedarf geladen); fehlt eins, wird eingefärbt
      const hero = HERO_KINDS.has(k.kind); // Runde 38: Helden behalten ihr eigenes Aussehen (kein Skin)
      const skinSheet = !hero && !k.shiny && sheet.startsWith('krumel') && this.s.look.skin !== 'none' ? sheet + '_skin_' + this.s.look.skin : '';
      const name = skinSheet && ensureSheet(skinSheet) ? skinSheet : k.shiny && hasSheet(sheet + '_shiny') ? sheet + '_shiny' : sheet;
      const fh = (sh?.frameH ?? 16) * ws.scale;
      const wob = air === 'rope' ? this.ropeOffset(k) : climbAnim && climbAnim !== 'hover' && climbAnim !== 'idle' && !sp('climb') ? Math.sin(stepPh * Math.PI * 2) * 1.2 : 0; // ohne Kletter-Animation: hin und her ruckeln
      const dy = k.y + hopY + gv + 4 - fh / 2;
      const tint = ws.tint ?? (name === skinSheet || hero ? undefined : skinTint(this.s.look, k.kind, t, k.phase)); // Skin aus dem Gem-Laden
      const tilted = Math.abs(k.tilt ?? 0) > 0.01;
      if (tilted) { ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.tilt!); ctx.translate(-k.x, -k.y); }
      const swingT = k.mining || sceneA === 'hammer' || sceneA === 'dig';
      if (swingT && TOOL_KINDS.has(k.kind) && va.startsWith('mine')) this.drawTool(ctx, k, tool, k.x + wob + lungeX, dy, fh, spinFlip, alpha, false);
      if (sceneA === 'hammer' && k.toolHit === t && grounded && floorY === floorY && this.zoom >= 1.2) {
        // Runde 36: kleine Funken am Amboss (Glut-Farben, kein Weiß)
        const ax = k.seatFire!, ay = floorY - 10;
        for (let m = 0; m < 3; m++) this.push({ k: 'dot', x: ax + (m - 1) * 2, y: ay, vx: (m - 1) * 18 + (k.x < ax ? 6 : -6), vy: -26 - m * 8, life: 0.35, max: 0.35, color: m === 1 ? '#ffc861' : '#f08a3c', size: 1, grav: 150 });
      }
      const aura = MYTHIC_AURA[k.kind];
      if (aura) {
        // Runde 33: sanfte Aura hinter dem Körper (langsam atmend, kein Blinken) und ein paar Funken in Artfarbe
        softGlow(ctx, k.x, dy, aura.r, aura.rgb, 0.32 + 0.06 * Math.sin(t * 1.6 + k.phase));
        if (rnd() < 4 * gdt && this.parts.length < FX.cap)
          this.parts.push({ k: 'dot', x: k.x + (rnd() - 0.5) * 12, y: dy + 2 - rnd() * 8, vx: (rnd() - 0.5) * 6, vy: aura.rise - rnd() * 6, life: 0.9, max: 0.9,
            color: aura.sparks[Math.floor(rnd() * aura.sparks.length)], size: 1, grav: 0 });
      }
      if (k.wing && k.wing > 0.05) this.drawWings(ctx, k, dy, fh, (sh?.frameW ?? 16) * ws.scale * ws.sx, t);
      if (hero) { k.headX = k.x + wob + lungeX; k.headY = dy - fh / 2; }
      if (k.kind === 'glieder' && sheet !== WORKERS.glieder.sheet) {
        ctx.save();
        ctx.translate(0, gv);
        this.drawGlieder(ctx, k, name, va, t, flip, tint, moving);
        ctx.restore();
      } else if (ws.sx !== 1 || sq > 0) {
        // an den Füßen verankert: Breite der Art (sx) und Stauchen beim Landen
        ctx.save();
        ctx.translate(k.x + wob + lungeX, dy + fh / 2);
        ctx.scale(ws.sx * (1 + sq * 0.6), 1 - sq);
        drawSprite(ctx, name, va, animClock, 0, -fh / 2, { flip: spinFlip, smooth: true, alpha, scale: ws.scale, tint });
        ctx.restore();
      } else drawSprite(ctx, name, va, animClock, k.x + wob + lungeX, dy, { flip: spinFlip, smooth: true, alpha, scale: ws.scale, tint });
      // Runde 45: Bommelmütze beim Winterfest (nur Arten mit freiem Kopf, nicht über Skins)
      if (HAT_KINDS.has(k.kind) && name !== skinSheet && ws.scale === 1 && ws.sx === 1 && sq <= 0 && this.winter.on) this.winter.hat(ctx, name, va, animClock, k.x + wob + lungeX, dy, spinFlip, Math.floor(k.phase * 100));
      if (tilted) ctx.restore();
      if (k.mode === 'carry') this.relicRun.draw(ctx, k, k.x + wob, dy - fh / 2, t); // Runde 20: Fundstück über dem Kopf
      // Runde 18 (nur Optik): am Feuer Hände wärmen oder eine Tasse halten
      if (!moving && !k.mining && k.seat === k.seat && k.seat !== undefined && Math.abs(k.seat - k.x) < 3 && (k.rest > 0 || k.idle === 'sit') && !va.startsWith('snack') && (!sceneA || sceneA === 'sit' || sceneA === 'warm'))
        this.snug.drawAtFire(ctx, k, k.x + wob, dy, fh, t);
      // Werkzeug: ausgeholt hinter dem Körper (Gesicht bleibt frei), beim Aufschlag vorne
      if (swingT && TOOL_KINDS.has(k.kind) && va.startsWith('mine')) this.drawTool(ctx, k, tool, k.x + wob + lungeX, dy, fh, spinFlip, alpha, true);
      if (k.rage > 0 && rnd() < 0.15) this.parts.length < FX.cap && this.parts.push({ k: 'dot', x: k.x + (rnd() - 0.5) * 8, y: k.y - 10, vx: (rnd() - 0.5) * 15, vy: -25, life: 0.35, max: 0.35, color: '#ff5a5a', size: 1.5, grav: 0 });
      if (k.drum > 0 && rnd() < 0.03) this.float(k.x + (rnd() - 0.5) * 6, k.y - 10, '♪', FC.talk, 5);
      if (k.rested > 0 && rnd() < 0.02) this.sparkle(k.x, k.y - 8, 1);
      if (glow && rnd() < glow.rate * gdt && this.parts.length < FX.cap) {
        // Krümel-Glanz aus dem Gem-Laden: kleine Funken (nur Optik)
        this.parts.push({ k: 'dot', x: k.x + (rnd() - 0.5) * 10, y: k.y - 4 - rnd() * 8, vx: (rnd() - 0.5) * 8, vy: glow.rise ? -14 - rnd() * 8 : -4, life: 0.9, max: 0.9,
          color: glow.colors[Math.floor(rnd() * glow.colors.length)], size: 1 + rnd(), grav: 0 });
      }
    }

    this.renderMythic(ctx, rdt);
    this.renderHeroes(ctx, rdt);
    this.play.renderFront(ctx); // Runde 34: Bälle zwischen spielenden Krümeln
    this.life.renderBees(ctx);
    this.life.renderSnow(ctx);
    this.monsters.render(ctx);
    this.klang.render(ctx);
    this.geode.renderFront(ctx);
    this.ding.renderFront(ctx);
    this.gaeste.renderFront(ctx);
    this.klopf.render(ctx);
    this.wurm.render(ctx);
    this.zoo.render(ctx);
    this.curios.render(ctx);
    this.drusen.render(ctx);
    this.regel.render(ctx);

    // Runde 31 (Wunsch der Person: keine glatten Vektor-Linien quer durchs Bild): Laser als kurzer Pixel-Strahl,
    // der aus dem Block ein paar Blöcke weit herausschießt und in Stufen verblasst (Schaden bleibt die ganze Reihe/Spalte)
    for (const l of this.lasers) {
      const q = 1 - l.life / 0.5;
      const reach = Math.round(LASER_REACH * BLOCK * Math.min(1, q * 3));
      const fade = Math.ceil(Math.min(1, l.life * 3) * 4) / 4 * LASER_ALPHA;
      const cx = Math.round(l.x), cy = Math.round(l.y);
      const x0 = Math.max(Math.round(l.w0), cx - reach), x1 = Math.min(Math.round(l.w1), cx + reach);
      const y0 = Math.max(0, cy - reach), y1 = Math.min(Math.round(l.h1), cy + reach);
      // in Stufen je halbem Block nach außen leiser; 4 Arme, je Arm Schein (3 px) + Kern (1 px)
      const arms: [number, number, number][] = [[-1, 0, cx - x0], [1, 0, x1 - cx], [0, -1, cy - y0], [0, 1, y1 - cy]];
      const step = BLOCK / 2;
      for (let d = 1; d < reach; d += step) {
        const a = fade * Math.ceil((1 - d / reach) * 4) / 4;
        if (a <= 0.01) continue;
        for (const [dx, dy, lim] of arms) {
          const e = Math.min(d + step, reach, lim + 1);
          if (e <= d) continue;
          const n = e - d;
          const rx = dx < 0 ? cx - d - n + 1 : dx > 0 ? cx + d : cx, ry = dy < 0 ? cy - d - n + 1 : dy > 0 ? cy + d : cy;
          const w = dx ? n : 1, h = dy ? n : 1;
          ctx.fillStyle = `rgba(255,110,220,${(a * 0.4).toFixed(3)})`;
          ctx.fillRect(dx ? rx : rx - 1, dy ? ry : ry - 1, dx ? w : 3, dy ? h : 3);
          ctx.fillStyle = `rgba(255,206,240,${(a * 0.6).toFixed(3)})`;
          ctx.fillRect(rx, ry, w, h);
        }
      }
      ctx.fillStyle = `rgba(255,206,240,${fade.toFixed(3)})`;
      ctx.fillRect(cx - 1, cy - 1, 3, 3);
    }
    // Runde 31: Blitze/Arme/Strahlen als Pixel statt glatter Linien. Kurze ganz (in Stufen ausgeblendet),
    // lange nur als kleiner Funke, der vom Krümel zum Ziel wandert (kein Strahlen-Fächer quer übers Bild).
    for (const b of this.bolts) {
      if (b.max === undefined) b.max = b.life;
      const col = b.color === '255,255,255' ? '232,222,250' : b.color;
      const len = Math.hypot(b.x2 - b.x1, b.y2 - b.y1), k = b.life / b.max;
      const sz = len > BOLT_SHORT ? 1 : Math.max(1, Math.min(2, Math.round(b.w ?? 1)));
      if (len <= BOLT_SHORT) {
        ctx.fillStyle = `rgba(${col},${(BOLT_ALPHA * Math.ceil(k * 3) / 3).toFixed(3)})`;
        if (!b.straight) {
          if (!b.pts) {
            // Zickzack einmal festlegen (kein Zittern je Bild), Knicke auf ganzen Pixeln
            b.pts = [b.x1, b.y1];
            for (let s = 1; s < 3; s++) b.pts.push(Math.round(b.x1 + ((b.x2 - b.x1) * s) / 3 + (Math.random() - 0.5) * 6), Math.round(b.y1 + ((b.y2 - b.y1) * s) / 3 + (Math.random() - 0.5) * 6));
            b.pts.push(b.x2, b.y2);
          }
          for (let s = 0; s + 3 < b.pts.length; s += 2) drawPixelLine(ctx, b.pts[s], b.pts[s + 1], b.pts[s + 2], b.pts[s + 3], 0, 1, sz);
        } else drawPixelLine(ctx, b.x1, b.y1, b.x2, b.y2, 0, 1, sz);
        continue;
      }
      const [t0, t1] = pulseSpan(1 - k, len, BOLT_DASH);
      const mid = (t0 + t1) / 2;
      ctx.fillStyle = `rgba(${col},${(BOLT_ALPHA * 0.35).toFixed(3)})`;
      drawPixelLine(ctx, b.x1, b.y1, b.x2, b.y2, t0, mid, 1);
      ctx.fillStyle = `rgba(${col},${BOLT_ALPHA.toFixed(3)})`;
      drawPixelLine(ctx, b.x1, b.y1, b.x2, b.y2, mid, t1, 1);
      if (t1 >= 1) {
        // angekommen: kleines Pixel-Kreuz am Ziel
        const tx = Math.round(b.x2), ty = Math.round(b.y2);
        ctx.fillStyle = `rgba(${col},${(BOLT_ALPHA * Math.ceil(k * 3) / 3).toFixed(3)})`;
        ctx.fillRect(tx - 1, ty, 3, 1); ctx.fillRect(tx, ty - 1, 1, 3);
      }
    }

    const pb = this.partBatch;
    // Runde 44 (Grafikkarte Schritt 3): einfarbige Teilchen-Rechtecke malt im GPU-Weg die Grafikkarte
    // (8 Zahlen je Rechteck in Leinwand-Pixeln: x, y, w, h, r, g, b, a); sonst wie bisher gebündelt per RectBatch.
    const gr = this.gpuRects, tm = gr ? ctx.getTransform() : null;
    const put = (col: string, al: number, x: number, y: number, w: number, h: number) => {
      const c = gr ? cssRgba(col) : null;
      if (!c) { pb.add(col + '|' + al, x, y, w, h); return; }
      const A = c[3] * al;
      if (A <= 0 || w <= 0 || h <= 0) return;
      gr!.push(tm!.a * x + tm!.e, tm!.d * y + tm!.f, tm!.a * w, tm!.d * h, c[0] * A, c[1] * A, c[2] * A, A);
    };
    for (const p of this.parts) {
      // Runde 14 (Leistung): Partikel außerhalb des Bildes nicht zeichnen (Explosionen sind bis ~size×20 groß)
      if (!this.inView(p.x, p.y, 40 + p.size * (p.k === 'sprite' ? 48 : 2))) continue;
      const a = Math.max(0, Math.min(1, (p.life / p.max) * 2));
      if (p.k === 'sprite') {
        const a = sheets.explosion.animations.boom;
        const fr = Math.min(a.frames.length - 1, Math.floor((1 - p.life / p.max) * a.frames.length));
        drawSprite(ctx, 'explosion', 'boom', 0, p.x, p.y, { frame: fr, scale: p.size, smooth: true, alpha: BOOM_ALPHA });
      } else if (p.k === 'frag') {
        const sh = sheets[p.src![0]];
        if (sh) {
          // schrumpft beim Verblassen: wirkt wie zerbröselnder Stein
          const k = Math.min(1, p.life / p.max * 1.6), w = Math.max(2, Math.round(p.size * (0.45 + 0.55 * k)));
          ctx.globalAlpha = Math.min(1, k * 1.4);
          ctx.drawImage(sh.img, p.src![1], p.src![2], p.size, p.size, Math.round(p.x - w / 2), Math.round(p.y - w / 2), w, w);
        }
      } else if (p.k === 'chunk') {
        // Runde 40: Pixel-Brocken mit dunklem Rand und Glanz-Pixel; liegt er, verblasst er in Stufen
        // voll deckend (sonst scheint der Rand durch); am Ende bröselt er in Stufen kleiner statt durchsichtig zu werden
        const left = p.life / p.max, sh = left < 0.12 ? 2 : left < 0.25 ? 1 : 0;
        const w = Math.max(1, p.size - sh), h = Math.max(1, (p.h ?? p.size) - sh), bx = Math.round(p.x - w / 2), by = Math.round(p.y - h);
        if (p.rim && sh < 2) put(p.rim, 1, bx - 1, by - 1, w + 2, h + 2);
        put(p.color, 1, bx, by, w, h);
        if (p.shine && w > 1 && h > 1) put(p.shine, 1, bx, by, 1, 1);
        continue;
      } else if (p.k === 'twinkle') {
        // Runde 40: Funkel-Kreuz, Arme wachsen und schrumpfen einmal (kein Blinken)
        const arm = twinkleArm(1 - p.life / p.max) * p.size;
        if (arm > 0) {
          const cx = Math.round(p.x), cy = Math.round(p.y), al = 0.85;
          put(p.color, al, cx - arm, cy, arm, 1);
          put(p.color, al, cx + 1, cy, arm, 1);
          put(p.color, al, cx, cy - arm, 1, arm);
          put(p.color, al, cx, cy + 1, 1, arm);
          put(p.color, al, cx, cy, 1, 1);
        }
        continue;
      } else if (p.k === 'home') {
        if (!(p.target === 'ore' && this.fogAt(p.x, p.y))) drawSprite(ctx, 'ore', p.sprite!, 0, p.x, p.y, { alpha: Math.min(1, p.life * 3), smooth: true });
      } else if (p.k === 'ring') {
        // Runde 31: Ring aus Pixeln (große gepunktet), leiser und in Stufen ausgeblendet statt glatter Vektor-Kreise
        const k = p.life / p.max;
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.ceil(k * 3) / 3 * RING_ALPHA;
        drawPixelRing(ctx, p.x, p.y, p.size * (1 - k) + 2);
      } else if (p.k === 'flash') {
        // Runde 25: weicher Lichtschein statt flacher weißer Scheibe
        const k = p.life / p.max;
        ctx.globalAlpha = 1;
        // Runde 27 (Wunsch der Person: gemütlich, keine „Flashbangs“): warm getönt und leiser, nie reines Weiß
        const rgb = cozyRgb(p.color.length === 7 ? p.color : '#ffffff');
        softGlow(ctx, p.x, p.y, p.size * 1.6, rgb, FLASH_ALPHA * k, 'soft');
        ctx.fillStyle = `rgb(${rgb})`;
        ctx.globalAlpha = Math.min(0.8, k);
        ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 2);
      } else if (p.k === 'smoke') {
        // Leistung: gleiche Farbe/Deckkraft in einen Pfad (Deckkraft in 5-%-Stufen), gezeichnet nach der Schleife
        put(p.color + (Math.round(7 * (p.life / p.max)) / 20).toFixed(2) + ')', 1, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        continue;
      } else {
        put(p.color, Math.round(a * 20) / 20, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        continue;
      }
      ctx.globalAlpha = 1;
    }
    pb.flush(ctx, st => { const j = st.lastIndexOf('|'); ctx.fillStyle = st.slice(0, j); ctx.globalAlpha = Number(st.slice(j + 1)); });
    ctx.globalAlpha = 1;
    this.pets.render(ctx);
    this.rewards.render(ctx);
    this.blitze.render(ctx);
    ctx.restore();
    this.renderDark(ctx);
    this.ambience.renderLight(this.layers.light ?? null, this.fxLean);
    this.renderFx(ctx);
  }

  /** Zahlen und Banner in Bildschirmgröße, auf eigener Ebene über der Dunkelheit. */
  private renderFx(main: CanvasRenderingContext2D) {
    const W = this.viewW, H = this.viewH;
    const ctx = this.layers.fx ?? main;
    if (ctx !== main) {
      if (!this.floaters.length && !this.splash && !this.fxDirty && !this.deepVista.breaking && !this.wucht.aktiv) return;
      ctx.clearRect(0, 0, W, H);
      this.fxDirty = this.floaters.length > 0 || !!this.splash || this.deepVista.breaking || this.wucht.aktiv;
      // leere Ebene gar nicht erst zusammensetzen lassen
      ctx.canvas.style.visibility = this.fxDirty ? 'visible' : 'hidden';
    }
    if (this.wucht.aktiv) {
      const [ox, oy] = this.toScreen(0, 0);
      ctx.save(); ctx.translate(Math.round(ox), Math.round(oy)); ctx.scale(this.zoom, this.zoom);
      this.wucht.render(ctx);
      ctx.restore();
    }
    const ui = this.uiScale;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fs = clamp(this.zoom * 0.9, 1.6, 2.6) * Math.max(1, ui * 0.8);
    // Rand wächst mit der UI-Größe mit, sonst wirkt die Schrift auf 1440p wie ohne Umriss
    const edge = Math.max(3, Math.round(2 * ui));
    ctx.lineJoin = 'round';
    // Runde 11 (Lesbarkeit beim Rauszoomen): Mindestgröße am Bildschirm, wichtige Texte zuerst,
    // Überlappungen weichen nach oben aus; beim Rauszoomen fällt leises Gemurmel (kleine Einzel-Texte) weg.
    const far = this.zoom < this.fitZoom() * 1.05;
    const minPx = Math.round(13 * Math.max(1, ui * 0.8));
    const weight = (fl: Floater) => fl.size + (fl.val !== undefined ? 3 : 0) + Math.min(4, fl.n - 1);
    // Runde 35: Zahlen nur nah dran (große Summen immer), damit das Feld beim Zuschauen ruhig bleibt
    const numsOk = this.zoom >= FLOAT_NUM_ZOOM;
    const order = this.floaters.filter(fl => !(far && fl.size < 7 && fl.n === 1 && fl.val === undefined) && (fl.val === undefined || numsOk || fl.size >= FLOAT_BIG || fl.board || this.onBoardText(fl.x, fl.y))).sort((a, b) => weight(b) - weight(a));
    const placed: number[] = [];
    const hits = (x0: number, y0: number, x1: number, y1: number) => {
      for (let i = 0; i < placed.length; i += 4) if (x0 < placed[i + 2] && x1 > placed[i] && y0 < placed[i + 3] && y1 > placed[i + 1]) return true;
      return false;
    };
    for (const fl of order) {
      let [x, y] = this.toScreen(fl.x, fl.y);
      if (x < -60 || y < -30 || x > W + 60 || y > H + 30) continue;
      const px = Math.max(minPx, Math.round(fl.size * fs * (1 + 0.3 * fl.pop)));
      ctx.font = `${px}px Silkscreen, monospace`;
      // Runde 31: kein „JACKPOT ×10 ×2“ – Texte mit eigener ×-Zahl zählen nicht noch einmal
      const tx = fl.n > 1 && fl.val === undefined && !fl.text.includes('×') ? `${fl.text} ×${fl.n}` : fl.text;
      const hw = ctx.measureText(tx).width / 2 + 2 + (fl.coin ? px * 0.6 : 0), hh = px * 0.55;
      // Runde 31: einmal ausgewichen bleibt der Text dort (kein Springen je Bild), Abstand etwas großzügiger
      const pad = 4;
      y -= fl.lift ?? 0;
      let tries = 0;
      while (hits(x - hw - pad, y - hh - pad, x + hw + pad, y + hh + pad) && tries < 1 && (fl.lift ?? 0) < hh * 2.2) { y -= hh * 2.2; fl.lift = (fl.lift ?? 0) + hh * 2.2; tries++; }
      // immer noch im Gedränge: lieber weglassen als übereinander (Wichtigeres steht schon da)
      if (hits(x - hw - pad, y - hh - pad, x + hw + pad, y + hh + pad)) continue;
      placed.push(x - hw, y - hh, x + hw, y + hh);
      ctx.globalAlpha = Math.min(1, fl.life * 2);
      ctx.lineWidth = fl.n > 1 ? edge + 1 : edge;
      ctx.strokeStyle = '#120d1c';
      if (fl.coin) {
        // Münz-Icon rechts neben der Zahl, beides zusammen mittig
        const fsz = px;
        const ic = Math.max(10, Math.round(fsz / 10) * 10), half = ctx.measureText(tx).width / 2;
        const cx = Math.round(x - ic / 2 - 1);
        ctx.strokeText(tx, cx, y);
        ctx.fillStyle = fl.color; // Runde 31: beim Aufploppen nicht mehr weiß (kein Aufblitzen)
        ctx.fillText(tx, cx, y);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(coinCanvas(fl.coin), Math.round(cx + half + 2), Math.round(y - ic / 2), ic, ic);
        continue;
      }
      ctx.strokeText(tx, x, y);
      ctx.fillStyle = fl.color; // Runde 31: beim Aufploppen nicht mehr weiß (kein Aufblitzen)
      ctx.fillText(tx, x, y);
    }
    ctx.globalAlpha = 1;
    if (this.splash) this.renderSplash(ctx, W, H, ui);
    this.deepVista.renderBreak(ctx, W, H, ui);
  }

  /** Zonen-Wechsel: das Bild färbt sich kurz in der Farbe der Zone, der Name erscheint Buchstabe für Buchstabe. */
  private renderSplash(ctx: CanvasRenderingContext2D, W: number, H: number, ui: number) {
    const b = this.splash!, age = b.max - b.life;
    const out = clamp(b.life / 0.5, 0, 1);
    // Farbwechsel: erst kräftig, dann in drei Stufen weg (Pixel-Look statt weichem Verlauf)
    const fl = age < 0.9 ? Math.ceil((1 - age / 0.9) * 4) / 4 : 0;
    // Runde 27 (Wunsch der Person: keine „Flashbangs“): nur noch ein leiser Farbschleier statt kräftiger Färbung
    if (fl > 0) { ctx.globalAlpha = SPLASH_TINT * fl; ctx.fillStyle = b.color; ctx.fillRect(0, 0, W, H); }
    const cy = Math.round(H * 0.5);
    // Runde 50: Schrift mittig im freien Teil des Bilds (lief vorher hinter die Leiste rechts: „Wurzelwa…“)
    const f = b.area === undefined ? (b.area = this.headless ? null : this.freeArea?.() ?? null) : b.area;
    const mx = f && f.x1 - f.x0 > W * 0.3 ? (f.x0 + f.x1) / 2 : W / 2;
    const span = f && f.x1 - f.x0 > W * 0.3 ? f.x1 - f.x0 : W;
    const size = Math.round(Math.min(64 * ui, (span * 0.86) / Math.max(6, b.text.length) / 0.84));
    ctx.globalAlpha = out;
    // dunkles Band nur hinter der Schrift, Kanten als Raster
    // lange Sätze werden kleiner, Überschrift und Unterzeile aber nie unlesbar klein: dann wächst das Band mit
    const lf = Math.max(Math.min(16 * ui, 24), size * 0.3), sf = Math.max(15 * ui, size * 0.26), ob = (lf - size * 0.3) * 1.2, un = (sf - size * 0.26) * 1.6;
    const bh0 = Math.round(size * 2.1), by = cy - Math.round(bh0 * 0.52 + ob), bh = Math.round(bh0 + ob + un);
    ctx.fillStyle = 'rgba(12,7,22,0.72)';
    ctx.fillRect(0, by, W, bh);
    ctx.fillStyle = b.color;
    const grow = clamp(age / 0.35, 0, 1), lw = Math.round(W * 0.5 * grow), px = Math.max(2, Math.round(2 * ui));
    ctx.fillRect(mx - lw, by, lw * 2, px);
    ctx.fillRect(mx - lw, by + bh - px, lw * 2, px);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(lf)}px Silkscreen, monospace`;
    ctx.lineWidth = Math.max(3, size * 0.06);
    ctx.strokeStyle = '#120d1c';
    ctx.strokeText(b.label, mx, cy - size * 0.66 - ob * 0.5);
    ctx.fillStyle = '#e8e2f2';
    ctx.fillText(b.label, mx, cy - size * 0.66 - ob * 0.5);
    // Name: Buchstaben ploppen nacheinander auf, die ersten Momente blinkt die Schrift zwischen Weiß und Zonen-Farbe
    ctx.font = `${size}px Silkscreen, monospace`;
    const shown = Math.min(b.text.length, Math.floor(age / 0.045));
    const full = ctx.measureText(b.text).width;
    ctx.textAlign = 'left';
    ctx.lineWidth = Math.max(5, size * 0.12);
    let x = mx - full / 2;
    for (let i = 0; i < shown; i++) {
      const ch = b.text[i], w = ctx.measureText(ch).width;
      const fresh = age - i * 0.045 < 0.12;
      const yy = cy + size * 0.12 - (fresh ? Math.round(size * 0.12) : 0);
      ctx.strokeText(ch, x, yy);
      ctx.fillStyle = fresh || (age < 0.9 && Math.floor(age * 12) % 2 === 0) ? '#ffffff' : b.color;
      ctx.fillText(ch, x, yy);
      x += w;
    }
    ctx.textAlign = 'center';
    if (age > 0.5) {
      ctx.font = `${Math.round(sf)}px Tiny5, "Pixelify Sans", sans-serif`;
      ctx.lineWidth = Math.max(3, Math.round(2 * ui));
      ctx.strokeText(b.sub, mx, cy + size * 0.82 + un * 0.4);
      ctx.fillStyle = '#e8e2f2';
      ctx.fillText(b.sub, mx, cy + size * 0.82 + un * 0.4);
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Runde 25 (Gesamtbild): Unterkante des Erdreichs über offenen Zellen der obersten Reihe. Vorher endete die Erde
   * mit einer schnurgeraden Linie über der Höhle; jetzt hängt sie in kleinen, unregelmäßigen Zungen herab und wirft
   * einen weichen Schatten. Nur Optik, fest aus der Spalte (kein rnd()).
   */
  /**
   * Runde 31 (nur Optik): Das Gestein neben dem Feld greift in unregelmäßigen Zungen über den festen Rand-Fels
   * der äußersten Spalten, statt mit einer schnurgeraden senkrechten Kante zu enden.
   */
  renderSideLip(ctx: CanvasRenderingContext2D) {
    const f = this.field, v = this.view;
    if (this.zoom < 0.9) return;
    const pat = this.boardHall.sideFill() ?? this.rockPattern(ctx, false); // Runde 49: dasselbe Gestein wie daneben
    if (!pat) return;
    const y0 = Math.max(0, Math.floor(v.y0 / 2) * 2), y1 = Math.min(f.height, Math.ceil(v.y1));
    for (const side of [0, 1] as const) {
      const ex = side === 0 ? f.left : f.left + f.width;
      if (ex < v.x0 - 16 || ex > v.x1 + 16) continue;
      const tip: number[] = [];
      ctx.fillStyle = pat;
      // alle Streifen einer Seite als ein Pfad (überlappen nie; Leistung Runde 31)
      ctx.beginPath();
      for (let y = y0; y < y1; y += 2) {
        const w = this.sideLipW(side, y);
        if (!w) continue;
        ctx.rect(side === 0 ? ex : ex - w, y, w, 2);
        tip.push(side === 0 ? ex + w : ex - w - 1, y);
      }
      if (!tip.length) continue;
      if (this.boardHall.sideFill()) {
        ctx.save();
        ctx.clip();
        this.boardHall.fillSide(ctx, side === 0 ? ex : ex - BLOCK - 4, y0, BLOCK + 4, y1 - y0);
        ctx.restore();
      } else ctx.fill();
      ctx.fillStyle = 'rgba(8,4,14,0.45)';
      ctx.beginPath();
      for (let n = 0; n < tip.length; n += 2) ctx.rect(tip[n], tip[n + 1], 1, 2);
      ctx.fill();
    }
  }
  /** Breite der Gesteins-Zunge am Feldrand in Welt-Höhe y (0 = keine); auch das Relief rechnet damit. */
  private sideLipW(side: 0 | 1, yy: number): number {
    const f = this.field, y = Math.floor(yy / 2) * 2;
    const i = f.at(side === 0 ? 0 : f.cols - 1, Math.floor(y / BLOCK));
    if (i < 0 || f.isChasm(i)) return 0;
    const h1 = (n: number) => ((Math.imul(n + f.seed * 31 + 11, 2654435761) >>> 0) % 1000) / 1000;
    const k = Math.floor((y + side * 7919) / 6), u = (y % 6) / 6, s = u * u * (3 - 2 * u);
    const m = Math.floor((y + side * 4973) / 22), mu = (y % 22) / 22, sm = mu * mu * (3 - 2 * mu);
    // Runde 53: dazu große, langsame Buchten, damit der Rand auch rausgezoomt nicht gerade wirkt
    const g = Math.floor((y + side * 3301) / 70), gu = (y % 70) / 70, sg = gu * gu * (3 - 2 * gu);
    const w = Math.min(BLOCK, Math.round(1 + (h1(k) * (1 - s) + h1(k + 1) * s) * 3 + (h1(m + 500) * (1 - sm) + h1(m + 501) * sm) * 6 + (h1(g + 900) * (1 - sg) + h1(g + 901) * sg) * 9));
    // Runde 49: auch über Blöcke und offene Höhle, sonst steht am kleinen Feld eine schnurgerade Wand. Über Blöcken und
    // festem Fels nur am Saum: sonst blieb vom Fels ein schmaler heller Streifen übrig, der wie eine Linie wirkte (26.12.).
    const fest = (n: number) => !!(f.solid[n] || f.edge[n] || f.hp[n] > 0);
    // schmale Fels-Leiste vor offener Höhle: ganz ins Gestein daneben aufnehmen
    if ((f.solid[i] || f.edge[i]) && !fest(side === 0 ? i + 1 : i - 1)) return BLOCK + Math.min(3, w >> 2);
    return fest(i) ? Math.min(9, Math.ceil(w * 0.85)) : w;
  }

  private renderEarthLip(ctx: CanvasRenderingContext2D) {
    const f = this.field, v = this.view;
    if (v.y0 > BLOCK * 2 || v.y1 < 0 || this.zoom < 0.9) return;
    const pat = this.rockPattern(ctx, false);
    if (!pat) return;
    const c0 = clamp(Math.floor((v.x0 - f.left) / BLOCK), 0, f.cols - 1), c1 = clamp(Math.ceil((v.x1 - f.left) / BLOCK), 0, f.cols - 1);
    const open = (c: number) => c >= 0 && c < f.cols && f.hp[c] <= 0 && !f.solid[c] && !f.edge[c];
    const inShaft = (c: number) => { const x = f.left + c * BLOCK; return x + BLOCK > f.shaftX0 && x < f.shaftX1; };
    const h1 = (n: number) => ((Math.imul(n + f.seed * 31 + 7, 2654435761) >>> 0) % 1000) / 1000;
    // Höhe der Zunge je 2-px-Spalte, weich über die Nachbarn gemittelt
    const lip = (wx: number) => {
      const k = Math.floor(wx / 2), u = (wx / 2) - k;
      const a = h1(k), b = h1(k + 1);
      const m = Math.floor(wx / 9), mu = wx / 9 - m, s = mu * mu * (3 - 2 * mu);
      const w = h1(m + 5000) + (h1(m + 5001) - h1(m + 5000)) * s;
      return Math.max(0, Math.round((a + (b - a) * u) * 1.4 + w * 5 - 0.6));
    };
    const rects: number[] = [];
    let runStart = -1;
    const flushShadow = (a: number, b: number) => {
      const x0 = f.left + a * BLOCK, x1 = f.left + (b + 1) * BLOCK;
      const g = ctx.createLinearGradient(0, 0, 0, 12);
      g.addColorStop(0, 'rgba(6,3,14,0.42)');
      g.addColorStop(1, 'rgba(6,3,14,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x0, 0, x1 - x0, 12);
    };
    for (let c = c0; c <= c1 + 1; c++) {
      const ok = c <= c1 && open(c) && !inShaft(c);
      if (ok && runStart < 0) runStart = c;
      if (!ok && runStart >= 0) { flushShadow(runStart, c - 1); runStart = -1; }
      if (!ok) continue;
      const x0 = f.left + c * BLOCK;
      // an Wänden (Nachbar zu) etwas tiefer, damit die Ecke rund in den Fels übergeht
      const wl = !open(c - 1) ? 3 : 0, wr = !open(c + 1) ? 3 : 0;
      for (let px = 0; px < BLOCK; px++) {
        const side = Math.max(wl * (1 - px / 5), wr * (1 - (BLOCK - 1 - px) / 5), 0);
        const hh = lip(x0 + px) + Math.round(side);
        if (hh > 0) rects.push(x0 + px, hh);
      }
    }
    // 26.12. (Person: Feld wirkt klar abgetrennt): Erde franst auch über die obersten Blöcke, sonst liegt dort eine gerade helle Kante
    for (let c = c0; c <= c1; c++) {
      if (open(c) || inShaft(c) || f.isChasm(c)) continue;
      const x0 = f.left + c * BLOCK;
      for (let px = 0; px < BLOCK; px++) { const hh = Math.min(5, lip(x0 + px)); if (hh > 0) rects.push(x0 + px, hh); }
    }
    // Muster etwas weiter oben abgreifen: dort ist sicher Erde (direkt unter 0 beginnt im Muster schon das Feld-Gestein)
    ctx.save();
    ctx.translate(0, LIP_SAMPLE);
    ctx.fillStyle = pat;
    ctx.beginPath();
    for (let k = 0; k < rects.length; k += 2) ctx.rect(rects[k], -LIP_SAMPLE, 1, rects[k + 1]);
    ctx.fill();
    ctx.restore();
  }

  private renderField(ctx: CanvasRenderingContext2D) {
    const f = this.field, t = this.time;
    // dunkler Hintergrund = ausgegrabene Stollen
    // Rückwand der Höhle: ausgegrabene Stellen zeigen dunklen Fels statt Leere
    const cave = this.rockPattern(ctx, true);
    ctx.fillStyle = cave ?? '#0d0918';
    ctx.fillRect(f.left, 0, f.width, f.height);
    this.scenery.renderBack(ctx);
    if (SLIM) traumFarbe(ctx, this, FARBE_WAND);
    // Runde 20: Mehrblock-Motive in der Rückwand, sichtbar wo die Blöcke davor abgebaut sind
    this.funde.sync(f, `${fieldId(f)}|${f.depth0}|${f.cols}|${f.rows}|${f.seed}`);
    this.funde.drawBack(ctx, f, this.view);
    // Runde 11d: Zellen außerhalb der Feldform zeigen das Erdreich wie neben dem Feld
    if (f.edge.length) {
      const earth = this.rockPattern(ctx, false);
      ctx.fillStyle = earth ?? '#1a1226';
      for (let i = 0; i < f.edge.length; i++) if (f.edge[i]) ctx.fillRect(f.left + f.x(i) * BLOCK, f.y(i) * BLOCK, BLOCK, BLOCK);
    }
    const nCrack = sheets.block_crack?.animations.crack?.frames.length ?? 3;
    const nGigaCrack = hasSheet('block_giga_crack') ? sheets.block_giga_crack.animations.crack?.frames.length ?? 3 : nCrack;
    const crackOf = (fr: number, n: number) => (fr < 0.85 ? Math.min(n - 1, Math.floor(((0.85 - fr) / 0.85) * n)) : -1);
    const glows: [number, number, string, number, number?][] = [];
    const ol = this.oreLights;
    ol.length = 0;
    // nur sichtbare Zellen zeichnen (+1 Rand für 2x2-Giga-Blöcke)
    const v = this.view;
    const c0 = clamp(Math.floor((v.x0 - f.left) / BLOCK) - 1, 0, f.cols - 1), c1 = clamp(Math.ceil((v.x1 - f.left) / BLOCK), 0, f.cols - 1);
    const r0 = clamp(Math.floor(v.y0 / BLOCK) - 1, 0, f.rows - 1), r1 = clamp(Math.ceil(v.y1 / BLOCK) + 1, 0, f.rows - 1);
    // weit rausgezoomt sind sehr viele Blöcke im Bild: dann leuchtet nur jeder zweite/dritte (dafür etwas größer)
    const cellsInView = (c1 - c0 + 1) * (r1 - r0 + 1);
    const thin = (cellsInView > 7000 ? 3 : cellsInView > 3000 ? 2 : 1) * (this.fxLean ? 2 : 1);
    // randlose Steine brauchen die Kanten zu offenen Gängen immer (außer bei sehr vielen Blöcken im Bild)
    const rimOn = this.zoom >= 1.2 || cellsInView <= 7000;
    const seams = this.seams, seamB = seamless('block'), seamZ = seamless('zone_ore'), seamO = seamless('ore_rock');
    let oreA: string | null = null;
    seams.begin(f.cols * f.rows);
    seams.soft = this.tileSeams.soft = this.rockVariety.on;
    seams.same = this.tileSeams.same = !this.blend;
    seams.diff = this.tileSeams.diff = !this.blend || !this.rockVariety.on;
    const odist = this.rockShade.get(f, this.shadeVer, t);
    // Runde 18: Fog of War – was noch im Dunkeln liegt, leuchtet auch nicht durch
    {
      const fog = this.fog, dt = this.fogT < 0 ? 0 : clamp(t - this.fogT, 0, 0.25);
      this.fogT = t;
      // Gitter ab dem Dorf-Boden: Erdreich-Reihen (Schacht, Seile, Lagerhöhle offen) + Feld
      const S = SHAFT_ROWS, cols = f.cols, { portals, wurm, klang, ding } = this, lay = this.expedition.plus.campLayout();
      const earthOpen = (x: number, r: number) => f.isEntry(x) || (!!lay && r >= S - 2 && f.left + (x + 0.5) * BLOCK > lay.x0 && f.left + (x + 0.5) * BLOCK < lay.x1);
      fog.update({ cols, rows: f.rows + S,
        isOpen: j => { const r = Math.floor(j / cols); if (r < S) return earthOpen(j - r * cols, r); const i = j - S * cols; return !f.isAlive(i) && !f.solid[i]; },
        canSee: j => { if (j < S * cols) return true; const sd = f.sideOf(j - S * cols); return sd === 0 || f.wing.open[sd < 0 ? 0 : 1]; },
        // erst beim Neurechnen des Nebels gelesen (die Gänge des Wurms werden lang, je Bild wäre das viel kurzlebiger Speicher)
        get extra() { return portals.active || wurm.tunnel.length || klang.tunnel.length || ding.tunnel.length ? [...(portals.active ? portals.cells : []), ...wurm.tunnel, ...klang.tunnel, ...ding.tunnel].map(c => c + S * cols) : undefined; } },
        `${fieldId(f)}|${f.depth0}|${f.cols}|${f.rows}|${f.seed}`, this.shadeVer, t, dt, S);
    }
    const fogged = (i: number) => this.fog.hidden(i);
    const calm = this.calm = this.calmOn && f.depth0 >= CALM_DEPTH;
    /** Zonen-Erz leuchtet in der Tiefe nur an offenen Kanten. */
    const zoneGlow = (i: number) => (calm && !f.exposed[i]) || !this.oreBodies.glows(f, i, ((i + f.depth0 * 977) * 2654435761) >>> 0) ? undefined : ZONE_GLOW[f.vein[f.anchor(i)]];
    /** Erz, Magma und Sonderblöcke leuchten selbst: farbiger Schein (additiv) plus ein Loch in der Dunkelheit. */
    const selfGlow = (i: number, x: number, y: number, key: string, hh: number, dens: number, size: number) => {
      const og = ORE_GLOW[key];
      if (fogged(i)) return;
      if (!og || !glowsAt(calm, f.exposed[i], dens === 2, hh, og[2]) || (thin > 1 && (hh >>> 3) % thin !== 0)) return;
      if (!this.oreBodies.glows(f, i, hh)) return; // Runde 35: bei viel Erz leuchtet nur das Leit-Erz, und nur jeder n-te Block
      const rich = dens === 2 ? 1 : dens === 1 ? 0.7 : 0.45;
      const ex = f.exposed[i] ? 1 : 0.6;
      // Runde 11 (Wunsch Person: weniger Blinken): langsames, sanftes Atmen statt Aufblitzen
      const pulse = 0.5 + 0.5 * Math.sin(t * (0.45 + (hh % 7) * 0.06) + (hh % 628) / 100);
      const a = og[1] * rich * ex * (0.36 + 0.16 * pulse);
      const r = (9 + dens * 2.5 + pulse * 1.5) * size * (thin > 1 ? 1.25 : 1) * (calm ? 0.75 : 1);
      glows.push([x, y, og[0], r, Math.min(0.9, a)]);
      if (!calm || f.exposed[i]) ol.push(x, y, r * 1.5, Math.min(1, 0.3 + a * 0.75));
    };
    // Runde 14 (Leistung): gewöhnliche Blöcke kommen fertig gemalt aus dem Zwischenspeicher (fieldcache.ts),
    // hier wird für sie nur noch gezeichnet, was sich bewegt oder leuchtet. Sonderblöcke und wackelnde Blöcke wie bisher.
    const fc = this.fieldCache;
    const useCache = !!this.layers.dark && FIELD_CACHE;
    this.rockVariety.prepare(`${fieldId(f)}|${f.depth0}|${f.cols}|${f.rows}|${f.seed}|${this.rockVariety.on}`, f.seed, f.cols, f.rows, f.geo.vein,
      f.xc(0), this.globalRow(0), (cx, cy) => this.shownRock(cy * f.cols + cx));
    if (useCache) {
      fc.begin(`${this.crackNew}|${this.rockBands}|${this.oreBodies.aderOn}|${this.weltLook.id}|${this.rockVariety.on}|${this.blend}|${this.openSoft}|${this.blockVolume}|${this.calm}|${fieldId(f)}|${f.depth0}|${f.cols}|${f.rows}|${f.left}|${f.seed}|${f.ropeCols.join()}|${rimOn}|${seamB}|${seamZ}|${seamO}|${hasSheet('ore_rock')}|${nCrack}|${hasSheet('block')}${hasSheet('zone_ore')}${hasSheet('block_crack')}`, f.cols * f.rows,
        `${fieldId(f)}|${f.depth0}|${f.cols}|${f.left}|${f.seed}`);
      // Runde 22: der weiche Schatten hängt auch an den Nachbarn: 4-Bit-Fingerabdruck aus eigenem und Nachbar-Abstand
      const cols = f.cols, nC = cols * f.rows;
      const shadeKey = (i: number) => {
        const x = i % cols;
        const l = x > 0 ? odist[i - 1] : 0, r = x < cols - 1 ? odist[i + 1] : 0, u = i >= cols ? odist[i - cols] : 0, d = i + cols < nC ? odist[i + cols] : 0;
        return (odist[i] * 7 + l * 3 + r * 5 + u * 11 + d * 13 + (l ^ r) * 2 + (u ^ d)) & 15;
      };
      const code = (i: number): number => {
        if (!f.isAlive(i)) return f.solid[i] ? -1 : 0;
        const c = 1 | (f.built(i) ? 2 : 0) | (f.solid[i] ? 4 : 0);
        const sp = f.special[i];
        if (f.link[i] >= 0 || (sp && !cachedSpecial(sp))) return c | 8;
        if (sp) return c | 8 | ((crackOf(f.hp[i] / f.maxHp[i], nCrack) + 1) << 4) | (f.exposed[i] ? 256 : 0) | (this.blend ? shadeKey(i) << 9 : 0) | (veinId(sp) << 16);
        return c | ((crackOf(f.hp[i] / f.maxHp[i], nCrack) + 1) << 4) | ((this.blend ? shadeKey(i) : odist[i]) << 9) | (f.density[i] << 13) | (veinId(f.vein[i]) << 16) | (f.vein[i] ? this.oreBodies.mask(f, i) << 21 : 0);
      };
      if (this.blend) this.syncShade(odist);
      fc.draw(ctx, f.cols, f.rows, f.left, c0, c1, r0, r1, code, (c, cells) => {
        const ts = this.tileSeams;
        ts.begin(f.cols * f.rows);
        for (const i of cells) fc.kind[i] = this.paintCachedCell(c, i, ts, odist, nCrack, crackOf, rimOn, seamB, seamZ, seamO);
        ts.draw(c, f.cols, f.rows, f.left, BLOCK);
      });
    }
    const fck = fc.kind;
    for (let row = r0; row <= r1; row++) for (let i = row * f.cols + c0, ie = row * f.cols + c1; i <= ie; i++) {
      if (!f.isAlive(i) || !f.built(i) || f.solid[i] || f.special[i] === 'tree') continue;
      const x = f.left + f.x(i) * BLOCK + BLOCK / 2;
      const y = f.y(i) * BLOCK + BLOCK / 2;
      if (useCache && fck[i] && !(f.flash[i] > 0)) {
        // fertig gemalt: nur Leuchten, Glitzern, Glanz-Streifen, Blumen (gleiche Regeln wie unten für Blöcke ohne Sonderart)
        const kk = fck[i], hh = ((i + f.depth0 * 977) * 2654435761) >>> 0;
        if ((kk & 7) === 4) {
          // Sonderblock ohne eigene Zeichnung (Gold, Bombe, Schatz …): Leuchten und Funkeln wie unten
          const sp = f.special[i];
          const hidden = (sp === 'treasure' || sp === 'ultra') && !f.exposed[i];
          if (!hidden) selfGlow(i, x, y, sp === 'gold' ? 'gold_special' : sp, hh, 2, 1);
          const dn = this.denyFx.get(i);
          if (dn !== undefined) this.drawDeny(ctx, x, y, dn);
          if ((kk & 8) && f.y(i) === 0 && f.depth0 === 0 && hasSheet('flora') && hh % 3 !== 0) {
            const kind = FLORA[(hh >>> 9) % FLORA.length];
            drawSprite(ctx, 'flora', kind, t, x + ((hh >>> 3) % 5) - 2, y - BLOCK, { flip: (hh & 2) > 0 });
          }
          if (!fogged(i)) this.specialFx(ctx, i, sp, hidden, x, y, glows);
          continue;
        }
        if ((kk & 3) !== 3) {
          const zc = zoneGlow(i);
          if (zc) glows.push([x, y, zc, 9 + 1.5 * Math.sin(t * 0.7 + i * 1.7), 0.32 + 0.12 * Math.sin(t * 0.7 + i * 1.7)]);
        }
        const d = f.density[i];
        selfGlow(i, x, y, f.ore(i), hh, d, 1);
        const dn = this.denyFx.get(i);
        if (dn !== undefined) this.drawDeny(ctx, x, y, dn);
        if (d >= 1 && SPARKLY_ORE.has(f.ore(i))) {
          const ph = (t * (0.35 + d * 0.25) + (hh % 997) / 97) % (d === 2 ? 7 : 16);
          if (ph < 0.5) {
            const sx = x - 5 + (hh % 11), sy = y - 5 + ((hh >>> 5) % 11);
            if (hasSheet('sparkle')) drawSprite(ctx, 'sparkle', 'twinkle', 0, sx, sy, { frame: Math.floor(ph * 12) });
            else { ctx.fillStyle = '#c8fbff'; ctx.fillRect(sx, sy, 1, 1); }
          }
        }
        if (d >= 1 && (SPARKLY_ORE.has(f.ore(i)) || f.vein[i]) && this.zoom >= 1) {
          const gp = (t * (d === 2 ? 0.07 : 0.035) + ((hh >>> 11) % 1000) / 1000) % 1;
          if (gp < 0.06) this.glint(ctx, x - BLOCK / 2, y - BLOCK / 2, gp / 0.06);
        }
        if ((kk & 8) && f.y(i) === 0 && f.depth0 === 0 && hasSheet('flora') && hh % 3 !== 0) {
          const kind = FLORA[(hh >>> 9) % FLORA.length];
          drawSprite(ctx, 'flora', kind, t, x + ((hh >>> 3) % 5) - 2, y - BLOCK, { flip: (hh & 2) > 0 });
        }
        continue;
      }
      const fr = f.hp[i] / f.maxHp[i];
      const crackFrame = crackOf(fr, nCrack);
      if (f.isGiga(i)) {
        if (f.anchor(i) !== i) continue;
        const gx = x + BLOCK / 2, gy = y + BLOCK / 2;
        const ore = f.ore(i);
        // Runde 22: Riesenbrocken liegt im Gestein der Umgebung statt auf eigener großer Fliese
        const gb = this.blend && seamB !== 'block';
        if (gb) for (const c of f.cellsOf(i)) this.paintHost(ctx, c, f.left + f.x(c) * BLOCK + BLOCK / 2, f.y(c) * BLOCK + BLOCK / 2, ((c + f.depth0 * 977) * 2654435761) >>> 0, seams, seamB);
        if (hasAnim('zone_ore_giga', ore)) drawSprite(ctx, gb ? itemSheet('zone_ore_giga', true) : 'zone_ore_giga', ore, t, gx, gy);
        else if (hasSheet('block_giga')) drawSprite(ctx, gb ? itemSheet('block_giga', true) : 'block_giga', hasAnim('block_giga', ore) ? ore : 'stone', t, gx, gy);
        else {
          drawSprite(ctx, 'block', this.blockAnim(i), t, gx, gy, { scale: 2 });
          ctx.strokeStyle = 'rgba(255,122,224,0.55)';
          ctx.lineWidth = 1;
          ctx.strokeRect(gx - BLOCK + 0.5, gy - BLOCK + 0.5, BLOCK * 2 - 1, BLOCK * 2 - 1);
        }
        if (crackFrame >= 0) {
          if (hasSheet('block_giga_crack')) drawSprite(ctx, 'block_giga_crack', 'crack', 0, gx, gy, { frame: crackOf(fr, nGigaCrack) });
          else drawSprite(ctx, 'block_crack', 'crack', 0, gx, gy, { frame: crackFrame, scale: 2 });
        }
        const dn = this.denyFx.get(i);
        if (dn !== undefined) for (const [ox, oy] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) this.drawDeny(ctx, gx + ox, gy + oy, dn);
        if (f.flash[i] > 0) hitGlow(ctx, f.flash[i], gx - BLOCK, gy - BLOCK, BLOCK * 2);
        glows.push([gx, gy, '255,122,224', 14 + 2 * Math.sin(t * 0.8 + i), 0.3 + 0.1 * Math.sin(t * 0.8 + i)]);
        selfGlow(i, gx, gy, ore, 0, 2, 1.7);
        if (rimOn) for (const c of f.cellsOf(i)) this.rim(ctx, f, c);
        continue;
      }
      const sp = f.special[i];
      const hidden = (sp === 'treasure' || sp === 'ultra') && !f.exposed[i];
      const anim = this.blockAnim(i);
      const va = sheets.block?.animations[anim];
      // Steinsorten haben mehrere Optik-Varianten (fps 0): fester Zufalls-Frame pro Block
      const hh = ((i + f.depth0 * 977) * 2654435761) >>> 0;
      // Treffer: der Block ruckt kurz (klingt mit dem weißen Blitz ab)
      const fl = f.flash[i];
      const bx = fl > 0 ? x + Math.sin(t * 85 + i) * fl * 1.3 : x, by = fl > 0 ? y + Math.cos(t * 67 + i) * fl * 0.7 : y;
      if (sp === 'rubble' || sp === 'crust') this.zones.drawBlock(ctx, sp, i, bx, by);
      else if (isBlockKind(sp)) this.blocks.draw(ctx, i, bx, by, t);
      else if (!sp && f.vein[f.anchor(i)] && (oreA = this.oreRockAnim(i, anim))) {
        // Runde 12: Erz sitzt im Gestein drumherum (Sheet ore_rock, `<erz>@<gestein>`); Fuge wie im Fels
        const host = () => this.paintHost(ctx, i, bx, by, hh, seams, seamB);
        if (!this.oreBodies.draw(ctx, f, i, bx, by, hh, host) && !this.oreBodies.drawSingle(ctx, f, i, bx, by, hh, host)) {
          const ra = sheets.ore_rock!.animations[oreA];
          // Runde 35: bei viel Erz verschwimmen Nicht-Leit-Erze leise im Gestein (kein Erz-Konfetti)
          const qa = this.oreBodies.quietAlpha(f, i);
          if (qa < 1) { host(); ctx.globalAlpha = qa; }
          drawSprite(ctx, seamO, oreA, t, bx, by, { flip: (hh & 64) > 0, frame: hh % ra.frames.length });
          ctx.globalAlpha = 1;
          if (seamO !== 'ore_rock') seams.note(i, oreA.slice(oreA.indexOf('@') + 1));
          this.paintRockVariety(ctx, i, bx, by, 'ore', hh);
        }
        const sho = this.blend ? 0 : DEPTH_SHADE[odist[i]] ?? 0;
        if (sho) { ctx.fillStyle = `rgba(8,3,20,${sho * 0.75})`; ctx.fillRect(bx - BLOCK / 2, by - BLOCK / 2, BLOCK, BLOCK); }
        const zc = zoneGlow(i);
        if (zc) glows.push([x, y, zc, 9 + 1.5 * Math.sin(t * 0.7 + i * 1.7), 0.32 + 0.12 * Math.sin(t * 0.7 + i * 1.7)]);
      } else if (!sp && hasAnim('zone_ore', anim)) {
        // Zonen-Erz (Runde 3): eigenes Sheet, leuchtet in der Farbe der Zone
        const za = sheets.zone_ore?.animations[anim];
        const zfr = za && za.fps === 0 && za.frames.length > 1 ? hh % za.frames.length : undefined;
        const qz = this.oreBodies.quietAlpha(f, i);
        if (this.zoneInHost(seamB)) { this.paintHost(ctx, i, bx, by, hh, seams, seamB); ctx.globalAlpha = qz; drawSprite(ctx, itemSheet('zone_ore', true), anim, t, bx, by, { flip: (hh & 64) > 0, frame: zfr }); ctx.globalAlpha = 1; }
        else {
          if (qz < 1) { this.paintHost(ctx, i, bx, by, hh, seams, seamB); ctx.globalAlpha = qz; }
          drawSprite(ctx, seamZ, anim, t, bx, by, { flip: (hh & 64) > 0, frame: zfr });
          ctx.globalAlpha = 1;
          if (seamZ !== 'zone_ore') seams.note(i, anim);
        }
        const shz = this.blend ? 0 : DEPTH_SHADE[odist[i]] ?? 0;
        if (shz) { ctx.fillStyle = `rgba(8,3,20,${shz * 0.6})`; ctx.fillRect(bx - BLOCK / 2, by - BLOCK / 2, BLOCK, BLOCK); }
        const zc = zoneGlow(i);
        if (zc) glows.push([x, y, zc, 9 + 1.5 * Math.sin(t * 0.7 + i * 1.7), 0.32 + 0.12 * Math.sin(t * 0.7 + i * 1.7)]);
      } else {
        // Runde 11: gewöhnliches Gestein randlos, damit es wie gewachsener Fels wirkt (Sonderblöcke bleiben Kacheln)
        const smooth = (!sp || (this.blend && !isItemAnim(anim))) && seamB !== 'block' && !anim.startsWith('grass');
        const vfr = va && va.fps === 0 && va.frames.length > 1 ? (sp ? hh % va.frames.length : this.rockFrame(anim, i, hh, va.frames.length)) : undefined;
        if (this.blend && sp && !hidden && isItemAnim(anim) && seamB !== 'block') {
          // Runde 22: Ding im Gestein der Umgebung statt auf eigener Fliese
          this.paintHost(ctx, i, bx, by, hh, seams, seamB);
          ctx.globalAlpha = this.oreBodies.specialAlpha(f, i); // Runde 35: viele gleiche Dinge verschwimmen etwas im Gestein
          drawSprite(ctx, itemSheet('block'), anim, t, bx, by, { frame: vfr });
          ctx.globalAlpha = 1;
        } else drawSprite(ctx, smooth ? seamB : 'block', anim, t, bx, by, { frame: vfr, flip: !f.special[i] && (hh & 64) > 0 });
        if (smooth) {
          seams.note(i, anim);
          this.paintRockVariety(ctx, i, bx, by, false, hh);
          // tief im Fels dunkler, an Gängen hell: der Fels bekommt Masse
          const sh = this.blend ? 0 : DEPTH_SHADE[odist[i]] ?? 0;
          if (sh) { ctx.fillStyle = `rgba(8,3,20,${sh})`; ctx.fillRect(bx - BLOCK / 2, by - BLOCK / 2, BLOCK, BLOCK); }
        }
        // Runde 11: Gesteins-Schichten (helle und dunkle Bänder, nur Optik; Runde 22: weiche Ebene statt je Block)
        if (!sp && !f.vein[i] && !this.blend) {
          const tn = f.tint(i);
          if (tn) {
            ctx.fillStyle = tn > 0 ? `rgba(255,236,210,${tn})` : `rgba(8,4,18,${-tn * 1.6})`;
            ctx.fillRect(bx - BLOCK / 2, by - BLOCK / 2, BLOCK, BLOCK);
          }
        }
      }
      if (this.blend && !(sp === 'rubble' || sp === 'crust')) this.shadeLayer.cell(ctx, i, bx - BLOCK / 2, by - BLOCK / 2);
      if (crackFrame >= 0 && !(this.crackNew && drawCrack(ctx, hh, crackFrame, bx, by))) drawSprite(ctx, 'block_crack', 'crack', 0, bx, by, { frame: crackFrame });
      if (rimOn && sp !== 'crust') this.rim(ctx, f, i);
      if (!hidden) selfGlow(i, x, y, sp === 'gold' ? 'gold_special' : sp ? sp : f.ore(i), hh, sp ? 2 : f.density[i], 1);
      const dn = this.denyFx.get(i);
      if (dn !== undefined) this.drawDeny(ctx, x, y, dn);
      if (f.flash[i] > 0) hitGlow(ctx, f.flash[i], x - BLOCK / 2, y - BLOCK / 2, BLOCK);
      // Erz glitzert: dicke Adern oft, normale ab und zu (Funkel-Sprite, sonst ein Pixel)
      const d = f.density[i];
      if (!sp && d >= 1 && SPARKLY_ORE.has(f.ore(i))) {
        const ph = (t * (0.35 + d * 0.25) + (hh % 997) / 97) % (d === 2 ? 7 : 16); // selten, nicht dauernd
        if (ph < 0.5) {
          const sx = x - 5 + (hh % 11), sy = y - 5 + ((hh >>> 5) % 11);
          if (hasSheet('sparkle')) drawSprite(ctx, 'sparkle', 'twinkle', 0, sx, sy, { frame: Math.floor(ph * 12) });
          else { ctx.fillStyle = '#c8fbff'; ctx.fillRect(sx, sy, 1, 1); }
        }
      }
      // Runde 11: Glanz-Streifen wandert ab und zu schräg über Erz (reiche Adern öfter)
      if (!sp && d >= 1 && (SPARKLY_ORE.has(f.ore(i)) || f.vein[i]) && this.zoom >= 1) {
        const gp = (t * (d === 2 ? 0.07 : 0.035) + ((hh >>> 11) % 1000) / 1000) % 1;
        if (gp < 0.06) this.glint(ctx, x - BLOCK / 2, y - BLOCK / 2, gp / 0.06);
      }
      // Oberfläche: Gras, Blumen und Steinchen auf der obersten Reihe
      if (f.y(i) === 0 && f.depth0 === 0 && hasSheet('flora') && anim.startsWith('grass') && hh % 3 !== 0) {
        const kind = FLORA[(hh >>> 9) % FLORA.length];
        drawSprite(ctx, 'flora', kind, t, x + ((hh >>> 3) % 5) - 2, y - BLOCK, { flip: (hh & 2) > 0 });
      }
      if (!this.blend && !sp && d === 0 && !hasAnim('block', f.ore(i) + '_poor')) {
        ctx.fillStyle = 'rgba(10,6,20,0.3)';
        ctx.fillRect(x - BLOCK / 2, y - BLOCK / 2, BLOCK, BLOCK);
      }
      if (!fogged(i)) this.specialFx(ctx, i, sp, hidden, x, y, glows);
    }
    seams.draw(ctx, f.cols, f.rows, f.left, BLOCK);
    this.renderEarthLip(ctx);
    this.build.render(ctx);
    this.geode.render(ctx); // Runde 49
    this.ding.render(ctx); // Runde 51
    this.gaeste.render(ctx);
    this.digPlans.render(ctx);
    this.expedition.render(ctx);
    if (this.rockscape.on) this.renderSideLip(ctx); // Runde 53: erst nach dem Areal-Schleier, der deckte die Zungen zu (gerade Kante)
    // oben etwas heller, unten dunkler (die eigentliche Dunkelheit kommt im Licht-Pass, damit Fackeln sie aufhellen)
    const dg = ctx.createLinearGradient(0, 0, 0, f.height);
    dg.addColorStop(0, 'rgba(6,2,14,0)');
    dg.addColorStop(1, `rgba(6,2,14,${Math.min(0.35, 0.15 + f.depth0 / 400)})`);
    ctx.fillStyle = dg;
    ctx.fillRect(f.left, 0, f.width, f.height);
    if (this.boardHall.sideFill()) dimBeside(ctx, f.left, f.left + f.width, 0, f.height, DIM_W);
    // Runde 20: leuchtende Funde im Fels (Pilze, Kristalle, Meteorit, Glut)
    this.funde.glows(f, (gx, gy, c, r, a) => glows.push([gx, gy, c, r, a]), fogged, t);
    // Leuchten (additiv)
    glowMany(ctx, glows);
    for (const [gx, gy, , r, a] of glows) if (a === undefined) ol.push(gx, gy, r * 1.6, 0.6); // Schatz, Laser, Bombe: auch im Dunkeln zu sehen
    // Aufbau-Kante leuchtet
    // Runde 22: kein harter Strich quer übers Feld mehr, sondern ein weicher Schimmer nur über den Blöcken, die gerade nachwachsen
    if (f.appear < 1) {
      let r0 = 0;
      while (r0 < f.rows && !f.built(r0 * f.cols)) r0++;
      if (r0 < f.rows) {
        const yy = r0 * BLOCK, H = 7;
        const sg = ctx.createLinearGradient(0, yy - H, 0, yy + 2);
        sg.addColorStop(0, 'rgba(200,140,255,0)');
        sg.addColorStop(0.75, 'rgba(200,140,255,0.22)');
        sg.addColorStop(1, 'rgba(200,140,255,0)');
        ctx.fillStyle = sg;
        let run = -1;
        for (let c = 0; c <= f.cols; c++) {
          const i = r0 * f.cols + c;
          const on = c < f.cols && f.isAlive(i) && !f.solid[i] && !fogged(i);
          if (on && run < 0) run = c;
          else if (!on && run >= 0) { ctx.fillRect(f.left + run * BLOCK, yy - H, (c - run) * BLOCK, H + 2); run = -1; }
        }
      }
    }
    this.renderTorches(ctx);
  }

  private fogLightBuf: number[] = [];
  /**
   * Wunsch der Person: Licht lichtet den Nebel im Umkreis (Fackeln, Laternen, Pilzlichter, leuchtende Krümel …).
   * Gitter-Koordinaten wie fog.update (Reihe 0 = Dorf-Boden). Nur Optik.
   */
  private fogLights(): number[] {
    const f = this.field, top = this.fog.topRows, out = this.fogLightBuf;
    out.length = 0;
    const add = (x: number, y: number, R: number) => {
      if (y < GROUND_Y || y >= f.height) return;
      out.push((x - f.left) / BLOCK, y / BLOCK + top, R);
    };
    // Pixel-Radius des Lichts -> Zellen (kleine Funzeln zählen nicht)
    const cells = (r: number) => r < 16 ? 0 : Math.min(6, Math.max(2.5, r / 9));
    for (const [x, y] of this.shownTorches()) if (!this.intro?.hidesTorch(x, y)) add(x, y - 4, 6);
    for (const [x, y, r] of this.ambience.lights) { const R = cells(r); if (R) add(x, y, R); }
    for (const [x, y, r] of this.scenery.lights) { const R = cells(r * 2.4); if (R) add(x, y, R); }
    for (const src of [this.build.lights(), this.expedition.lights(), this.zoo.lights(), this.curios.lights(), this.drusen.lights()])
      for (const [x, y, r] of src) { const R = cells(r); if (R) add(x, y, R); }
    let n = 0;
    for (const k of this.krumel) { if (n++ > 200) break; add(k.x, k.y - 4, 3.6); }
    return out;
  }

  /** Runde 18: Fog of War über Feld und Gestein daneben, danach was man trotzdem wissen soll (Tiefen, unerforschte Stollen). */
  private renderFog(ctx: CanvasRenderingContext2D) {
    const f = this.field, v = this.view;
    if (this.fog.on) this.fog.setLights(this.fogLights());
    if (v.y1 >= GROUND_Y && v.y0 <= f.height) this.fog.draw(ctx, f.left, BLOCK, v.x0, v.x1, f.height);
    // Runde 53 (Stil: jede Angabe nur einmal im Bild): die Tiefe zeigen die Holzschilder am Feldrand
    // (ambience.renderMine); der alte Text „140M“ lag genau darüber und fällt weg.
    this.expedition.renderUnexplored(ctx);
    this.build.renderMarks(ctx);
  }

  /** Leuchten und Funkeln der Sonderblöcke (Schatz, Laser, Bombe, Gold), jedes Bild. */
  private specialFx(ctx: CanvasRenderingContext2D, i: number, sp: string, hidden: boolean, x: number, y: number, glows: [number, number, string, number, number?][]) {
    const t = this.time;
    if (sp === 'treasure' || sp === 'ultra') {
      if (!hidden) {
        const r0 = this.calm ? 13 : 20;
        glows.push([x, y, sp === 'ultra' ? '140,240,255' : '255,200,90', r0 + 3 * Math.sin(t * 1.1 + i), (this.calm ? 0.36 : 0.45) + 0.1 * Math.sin(t * 1.1 + i)]);
        if (rnd() < 0.012) this.sparkle(x + (rnd() - 0.5) * 12, y + (rnd() - 0.5) * 12, 1);
      } else {
        // versteckt: ganz leichtes, langsames Schimmern durch den Stein
        const sh = Math.max(0, Math.sin(t * 0.35 + i * 2.1));
        if (sh > 0.6) glows.push([x, y, sp === 'ultra' ? '140,240,255' : '255,200,90', 8, (sh - 0.6) * 0.5]);
      }
    } else if (sp === 'laser') glows.push([x, y, '255,90,216', 10 + 1.5 * Math.sin(t * 1.2 + i)]);
    else if (sp === 'bomb' && (!this.calm || this.field.exposed[i])) glows.push([x, y, '255,140,80', 8 + 1 * Math.sin(t * 1.6 + i)]);
    else if (sp === 'gold' && Math.sin(t * 1.1 + i) > 0.97) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 4 + ((i * 5) % 8), y - 5 + ((i * 3) % 6), 1, 1);
    }
  }

  private fieldCache = new FieldCache();
  private trailBatch = new RectBatch();
  private partBatch = new RectBatch();
  private pegBatch = new RectBatch();
  private tileSeams = new Seams();
  /** Runde 22 (nur Optik): Blöcke ohne Kachel-Raster (Dinge im Gestein, Material ausgefranst, weicher Schatten). */
  blend = BLOCK_BLEND;
  private shadeLayer = new ShadeLayer();
  private shadeCell: ShadeCell = { dark: 0, light: 0 };
  /** Gestein der Umgebung unter einem Sonderblock (wie ein gewöhnlicher Block: randlos, Provinz, Fuge). */
  paintHost(ctx: CanvasRenderingContext2D, i: number, x: number, y: number, hh: number, seams: Seams | null, seamB = seamless('block')) {
    const rock = this.hostMat(i);
    const ra = sheets.block?.animations[rock];
    drawSprite(ctx, seamB, rock, this.time, x, y, { frame: ra && ra.fps === 0 && ra.frames.length > 1 ? this.rockFrame(rock, i, hh, ra.frames.length) : undefined, flip: (hh & 64) > 0 });
    seams?.note(i, rock);
    this.paintRockVariety(ctx, i, x, y, false, hh);
  }
  /** Runde 22: Abdunkeln tief im Fels, Schicht-Bänder und arme Blöcke als eine weiche Ebene (statt Quadrat je Block). */
  private syncShade(odist: Uint8Array) {
    const f = this.field;
    let h = 0;
    for (let i = 0; i < odist.length; i++) h = (Math.imul(h, 31) + odist[i] * 3 + (f.isAlive(i) && f.built(i) ? 1 : 0)) | 0;
    const key = `${fieldId(f)}|${f.depth0}|${f.cols}|${f.rows}|${f.seed}|${h}`;
    const sc = this.shadeCell;
    this.shadeLayer.sync(key, f.cols, f.rows, i => {
      if (!f.isAlive(i) || !f.built(i) || f.solid[i] || f.isGiga(i)) return null;
      const sp = f.special[i];
      // Runde 22 (zweite Bewertung): gleiche Regel für jeden Block (Erz und Sonderblöcke nicht mehr heller als ihr Fels),
      // Schicht-Band über alle Blöcke, arme Blöcke nur leicht dunkler; danach weichgezeichnet (soften)
      let dark = DEPTH_SHADE[odist[i]] ?? 0, light = 0;
      const tn = f.tint(i);
      if (tn > 0) light = tn; else if (tn < 0) dark += -tn * 1.6;
      if (!sp && f.density[i] === 0 && !hasAnim('block', f.ore(i) + '_poor')) dark += 0.15 * (1 - dark);
      sc.dark = dark; sc.light = light;
      return sc;
    });
  }
  /**
   * Runde 14 (Leistung): malt einen gewöhnlichen Block (ohne Sonderart) ruhend in eine Kachel des Zwischenspeichers:
   * Bild, Abdunkeln, Schicht-Band, Riss, Kantenlicht, Armut-Schatten – genau wie in renderField, nur ohne Wackeln.
   * Gibt zurück, wie er gemalt wurde (1 Erz im Gestein, 2 Zonen-Erz, 3 Gestein, +8 Gras), 0 = nicht hier (live gezeichnet).
   */
  /** Runde 17 (nur Optik): Gesteins-Provinzen, Mischkanten, Adern, Einschlüsse über einem Gesteins-Block. */
  private paintRockVariety(ctx: CanvasRenderingContext2D, i: number, x: number, y: number, ore: boolean | 'ore' | 'host', hh: number) {
    const rv = this.rockVariety;
    if (!rv.on) return;
    const f = this.field, cx = f.x(i), cy = f.y(i);
    rv.paint(ctx, x - BLOCK / 2, y - BLOCK / 2, this.shownRock(i), f.xc(cx), this.globalRow(cy), ore, (dx, dy) => {
      const j = f.at(cx + dx, cy + dy);
      return j < 0 || f.edge[j] ? null : this.shownRock(j);
    }, cx, cy, f.cols, hh, this.blend ? {
      self: this.mixMat(i),
      nb: (dx, dy) => { const j = f.at(cx + dx, cy + dy); return j < 0 || f.edge[j] || !f.isAlive(j) || f.solid[j] ? null : this.mixMat(j); },
      draw: (c, dx, dy) => {
        // Runde 22: Bild des Nachbar-Materials an seiner eigenen Stelle (Muster läuft nahtlos herein)
        const j = f.at(cx + dx, cy + dy), r = this.mixMat(j), ra = sheets.block?.animations[r];
        const hj = ((j + f.depth0 * 977) * 2654435761) >>> 0;
        drawSprite(c, seamless('block'), r, this.time, x + dx * BLOCK, y + dy * BLOCK, { frame: ra && ra.fps === 0 && ra.frames.length > 1 ? this.rockFrame(r, j, hj, ra.frames.length) : undefined, flip: (hj & 64) > 0 });
      },
    } : undefined);
    if (ore === false) this.weltLook.paintRock(ctx, x - BLOCK / 2, y - BLOCK / 2, f.xc(cx), this.globalRow(cy));
  }
  /** Reihe im ganzen Untergrund (für Muster, die über Ebenen-Grenzen weiterlaufen). */
  private globalRow(y: number): number {
    const f = this.field;
    return Math.round(f.depth0 / Math.max(0.25, f.span / f.rows)) + y;
  }
  /** Runde 22: sichtbares Grund-Material einer Zelle für die Mischgrenze: gewöhnlicher Block = sein Bild, Erz/Sonderblock = Gestein drumherum. */
  private mixMat(i: number): string {
    const f = this.field;
    if (f.vein[f.anchor(i)]) return this.shownRock(i);
    if (f.special[i]) return this.hostMat(i);
    return this.plainMat(i) ?? this.shownRock(i);
  }
  /** Bild eines gewöhnlichen Blocks (ohne Sonderart/Erz) oder null. */
  private plainMat(i: number): string | null {
    const f = this.field;
    if (f.special[i] || f.vein[f.anchor(i)]) return null;
    const a = this.blockAnim(i);
    return hasAnim('zone_ore', a) || a.startsWith('grass') || !hasAnim('block', a) ? null : a;
  }
  /** Runde 22: Gestein unter einem Sonderblock = was die gewöhnlichen Nachbarn zeigen (Mehrheit), sonst sein Gestein. */
  private hostMat(i: number): string {
    const f = this.field, cx = f.x(i), cy = f.y(i);
    let best: string | null = null, bn = 0;
    const seen: string[] = [];
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const j = f.at(cx + dx, cy + dy);
      if (j < 0 || f.solid[j]) continue;
      const m = this.plainMat(j);
      if (!m) continue;
      seen.push(m);
      const n = seen.filter(v => v === m).length;
      if (n > bn) { bn = n; best = m; }
    }
    return best ?? this.shownRock(i);
  }
  /** Gezeigtes Gestein einer Zelle (ab 200 m die Kern-Schicht statt Magma). */
  shownRock(i: number): string {
    const f = this.field, r = f.rock(i);
    if (r === 'magma' && f.depth0 + f.span >= 200) {
      const dk = deepRock(f.rowDepth(f.y(i)));
      if (dk && hasAnim('block', dk)) return dk;
    }
    return r;
  }

  private paintCachedCell(ctx: CanvasRenderingContext2D, i: number, seams: Seams, odist: Uint8Array, nCrack: number,
    crackOf: (fr: number, n: number) => number, rimOn: boolean, seamB: string, seamZ: string, seamO: string): number {
    const f = this.field, t = this.time;
    const sp = f.special[i];
    if (!f.isAlive(i) || !f.built(i) || f.solid[i] || (sp && !cachedSpecial(sp)) || f.isGiga(i)) return 0;
    const x = f.left + f.x(i) * BLOCK + BLOCK / 2;
    const y = f.y(i) * BLOCK + BLOCK / 2;
    const anim = this.blockAnim(i);
    const va = sheets.block?.animations[anim];
    const hh = ((i + f.depth0 * 977) * 2654435761) >>> 0;
    let kind = 3, oreA: string | null = null;
    if (sp) {
      // Sonderblock mit einfachem Bild (Gold, Bombe, Splitter, Münze, Schatz …): Kachel ohne Abdunkeln und Bänder
      kind = 4;
      const fr = va && va.fps === 0 && va.frames.length > 1 ? hh % va.frames.length : undefined;
      // Runde 22: Ding sitzt im Gestein der Umgebung statt auf eigener Stein-Fliese
      if (this.blend && isItemAnim(anim) && seamB !== 'block' && (sp === 'treasure' || sp === 'ultra' ? f.exposed[i] : true)) {
        this.paintHost(ctx, i, x, y, hh, seams, seamB);
        ctx.globalAlpha = this.oreBodies.specialAlpha(f, i);
        drawSprite(ctx, itemSheet('block'), anim, t, x, y, { frame: fr, flip: false });
        ctx.globalAlpha = 1;
      } else if (this.blend && seamB !== 'block' && !isItemAnim(anim) && !anim.startsWith('grass')) {
        // Sonderblock, der wie Gestein/Erz aussieht (Käfig, Bernstein …): randlos wie ein gewöhnlicher Block
        drawSprite(ctx, seamB, anim, t, x, y, { frame: fr, flip: (hh & 64) > 0 });
        seams.note(i, anim);
        this.paintRockVariety(ctx, i, x, y, false, hh);
      } else drawSprite(ctx, 'block', anim, t, x, y, { frame: fr, flip: false });
    } else if (f.vein[f.anchor(i)] && (oreA = this.oreRockAnim(i, anim))) {
      kind = 1;
      // Runde 19: gleiche Erz-Nachbarn = ein gemeinsamer Brocken (Gestein + Brocken-Bild), sonst das Einzel-Bild
      const host = () => this.paintHost(ctx, i, x, y, hh, seams, seamB);
      if (!this.oreBodies.draw(ctx, f, i, x, y, hh, host) && !this.oreBodies.drawSingle(ctx, f, i, x, y, hh, host)) {
        const ra = sheets.ore_rock!.animations[oreA];
        const qa = this.oreBodies.quietAlpha(f, i);
        if (qa < 1) { host(); ctx.globalAlpha = qa; }
        drawSprite(ctx, seamO, oreA, t, x, y, { flip: (hh & 64) > 0, frame: hh % ra.frames.length });
        ctx.globalAlpha = 1;
        if (seamO !== 'ore_rock') seams.note(i, oreA.slice(oreA.indexOf('@') + 1));
        this.paintRockVariety(ctx, i, x, y, 'ore', hh);
      }
      const sho = this.blend ? 0 : DEPTH_SHADE[odist[i]] ?? 0;
      if (sho) { ctx.fillStyle = `rgba(8,3,20,${sho * 0.75})`; ctx.fillRect(x - BLOCK / 2, y - BLOCK / 2, BLOCK, BLOCK); }
    } else if (hasAnim('zone_ore', anim)) {
      kind = 2;
      const za = sheets.zone_ore?.animations[anim];
      const zfr = za && za.fps === 0 && za.frames.length > 1 ? hh % za.frames.length : undefined;
      // Runde 30: Zonen-Erz sitzt im Gestein der Nachbarn statt auf eigener Fliese (sonst harte Kachel-Kante)
      const qz = this.oreBodies.quietAlpha(f, i);
      if (this.zoneInHost(seamB)) { this.paintHost(ctx, i, x, y, hh, seams, seamB); ctx.globalAlpha = qz; drawSprite(ctx, itemSheet('zone_ore', true), anim, t, x, y, { flip: (hh & 64) > 0, frame: zfr }); ctx.globalAlpha = 1; }
      else {
        if (qz < 1) { this.paintHost(ctx, i, x, y, hh, seams, seamB); ctx.globalAlpha = qz; }
        drawSprite(ctx, seamZ, anim, t, x, y, { flip: (hh & 64) > 0, frame: zfr });
        ctx.globalAlpha = 1;
        if (seamZ !== 'zone_ore') seams.note(i, anim);
      }
      const shz = this.blend ? 0 : DEPTH_SHADE[odist[i]] ?? 0;
      if (shz) { ctx.fillStyle = `rgba(8,3,20,${shz * 0.6})`; ctx.fillRect(x - BLOCK / 2, y - BLOCK / 2, BLOCK, BLOCK); }
    } else {
      const smooth = seamB !== 'block' && !anim.startsWith('grass');
      drawSprite(ctx, smooth ? seamB : 'block', anim, t, x, y, { frame: va && va.fps === 0 && va.frames.length > 1 ? this.rockFrame(anim, i, hh, va.frames.length) : undefined, flip: (hh & 64) > 0 });
      if (smooth) {
        seams.note(i, anim);
        this.paintRockVariety(ctx, i, x, y, false, hh);
        const sh = this.blend ? 0 : DEPTH_SHADE[odist[i]] ?? 0;
        if (sh) { ctx.fillStyle = `rgba(8,3,20,${sh})`; ctx.fillRect(x - BLOCK / 2, y - BLOCK / 2, BLOCK, BLOCK); }
      }
      if (!f.vein[i] && !this.blend) {
        const tn = f.tint(i);
        if (tn) {
          ctx.fillStyle = tn > 0 ? `rgba(255,236,210,${tn})` : `rgba(8,4,18,${-tn * 1.6})`;
          ctx.fillRect(x - BLOCK / 2, y - BLOCK / 2, BLOCK, BLOCK);
        }
      }
    }
    if (this.blend) this.shadeLayer.cell(ctx, i, x - BLOCK / 2, y - BLOCK / 2, true);
    const crackFrame = crackOf(f.hp[i] / f.maxHp[i], nCrack);
    if (crackFrame >= 0 && !(this.crackNew && drawCrack(ctx, hh, crackFrame, x, y))) drawSprite(ctx, 'block_crack', 'crack', 0, x, y, { frame: crackFrame });
    if (rimOn) this.rim(ctx, f, i);
    if (this.blend && this.openSoft) this.softOpenEdge(ctx, f, i, hh);
    if (!this.blend && !sp && f.density[i] === 0 && !hasAnim('block', f.ore(i) + '_poor')) {
      ctx.fillStyle = 'rgba(10,6,20,0.3)';
      ctx.fillRect(x - BLOCK / 2, y - BLOCK / 2, BLOCK, BLOCK);
    }
    return kind | (anim.startsWith('grass') ? 8 : 0);
  }

  /** Schräger Glanz-Streifen über einen Block, u = 0…1 Fortschritt (zwei Pixel breit, Mitte heller). */
  private glint(ctx: CanvasRenderingContext2D, L: number, T: number, u: number) {
    const pos = Math.round(u * (BLOCK * 2 + 4)) - 2;
    for (let k = 0; k < BLOCK; k++) {
      const yy = pos - k;
      if (yy < 0 || yy >= BLOCK) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(L + k, T + yy, 1, 1);
      if (yy + 1 < BLOCK) { ctx.fillStyle = 'rgba(255,250,230,0.12)'; ctx.fillRect(L + k, T + yy + 1, 1, 1); }
    }
  }

  /** Runde 30 (Wunsch der Person: weniger harte Schnitte): Kanten zum offenen Raum leicht angeknabbert, Ecken rund. */
  openSoft = typeof location === 'undefined' || !/[?&]kanten=0/.test(location.search);
  /** Runde 42: frei stehende Blöcke (2+ offene Seiten) unten dunkler in 2-px-Stufen = Volumen statt blasser Fläche (`?volumen=0`). */
  /** Runde 51: Erz-Guck-Kugel nur an manchen Blöcken und an wechselnder Stelle (`?guck=0` = alt). */
  peekCalm = typeof location === 'undefined' || !/[?&]guck=0/.test(location.search);
  /** Runde 51: eigene Riss-Form je Block statt überall dasselbe X (`?risse=0` = alt). */
  crackNew = typeof location === 'undefined' || !/[?&]risse=0/.test(location.search);
  blockVolume = typeof location === 'undefined' || !/[?&]volumen=0/.test(location.search);
  private zoneInHost(seamB: string) { return this.blend && this.openSoft && seamB !== 'block'; }
  private softOpenEdge(ctx: CanvasRenderingContext2D, f: Field, i: number, hh: number) {
    const xx = f.x(i), yy = f.y(i), cols = f.cols;
    const mask = (xx > 0 && f.isOpen(i - 1) ? SIDE_L : 0) | (xx < cols - 1 && f.isOpen(i + 1) ? SIDE_R : 0)
      | (yy > 0 && f.isOpen(i - cols) ? SIDE_U : 0) | (yy < f.rows - 1 && f.isOpen(i + cols) ? SIDE_D : 0);
    if (!mask) return;
    const L = f.left + xx * BLOCK, T = yy * BLOCK, seed = hh & 0xffff;
    const top = new Int8Array(BLOCK).fill(-1);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    // alle Schnitt-Stücke als ein Pfad (überlappen nie, Ergebnis wie einzeln; Leistung Runde 30)
    ctx.beginPath();
    for (let y = 0; y < BLOCK; y++) {
      let run = -1;
      for (let x = 0; x <= BLOCK; x++) {
        const cut = x < BLOCK && openEdgeCut(x, y, mask, seed);
        if (cut && run < 0) run = x;
        if (!cut && run >= 0) { ctx.rect(L + run, T + y, x - run, 1); run = -1; }
        if (x < BLOCK && !cut && top[x] < 0) top[x] = y;
      }
    }
    ctx.fill();
    ctx.restore();
    // helle Oberkante folgt der neuen Form (nur wo etwas weggebrochen ist, sonst liegt sie schon da)
    if (mask & SIDE_U) {
      ctx.fillStyle = this.calm ? RIM_TOP_CALM : RIM_TOP;
      ctx.beginPath();
      let any = false;
      for (let x = 0; x < BLOCK; x++) if (top[x] > 0 && top[x] < BLOCK / 2) { ctx.rect(L + x, T + top[x], 1, 1); any = true; }
      if (any) ctx.fill();
    }
  }

  /** Kantenlicht für einen Block: helle Oberkante (dort laufen die Krümel), zarte Seiten, Schatten unter Decken. */
  private rim(ctx: CanvasRenderingContext2D, f: Field, i: number) {
    const xx = f.x(i), yy = f.y(i);
    const L = f.left + xx * BLOCK, T = yy * BLOCK;
    const calm = this.calm, side = calm ? RIM_SIDE_CALM : RIM_SIDE;
    if (this.blockVolume) {
      const n = (yy > 0 && f.isOpen(i - f.cols) ? 1 : 0) + (xx > 0 && f.isOpen(i - 1) ? 1 : 0)
        + (xx < f.cols - 1 && f.isOpen(i + 1) ? 1 : 0) + (yy < f.rows - 1 && f.isOpen(i + f.cols) ? 1 : 0);
      if (n >= 2) for (let k = 0; k < VOLUME_STEPS.length; k++) {
        ctx.fillStyle = VOLUME_STEPS[k]; ctx.fillRect(L, T + BLOCK - 2 * (VOLUME_STEPS.length - k), BLOCK, 2);
      }
    }
    if (yy === 0 ? f.isEntry(xx) : f.isOpen(i - f.cols)) { ctx.fillStyle = calm ? RIM_TOP_CALM : RIM_TOP; ctx.fillRect(L, T, BLOCK, 1); ctx.fillStyle = calm ? RIM_TOP2_CALM : RIM_TOP2; ctx.fillRect(L, T + 1, BLOCK, 2); }
    if (xx > 0 && f.isOpen(i - 1)) { ctx.fillStyle = side; ctx.fillRect(L, T, 1, BLOCK); }
    if (xx < f.cols - 1 && f.isOpen(i + 1)) { ctx.fillStyle = side; ctx.fillRect(L + BLOCK - 1, T, 1, BLOCK); }
    if (yy < f.rows - 1 && f.isOpen(i + f.cols)) {
      ctx.fillStyle = RIM_UNDER; ctx.fillRect(L, T + BLOCK - 1, BLOCK, 1);
      ctx.fillStyle = RIM_AO; ctx.fillRect(L, T + BLOCK, BLOCK, 2); ctx.fillRect(L, T + BLOCK + 2, BLOCK, 1);
    }
  }

  private vigCv: HTMLCanvasElement | null = null;
  /** Abgedunkelte Ränder, einmal pro Fenstergröße berechnet. */
  private vignette(w: number, h: number): HTMLCanvasElement {
    let c = this.vigCv;
    if (c && c.width === w && c.height === h) return c;
    c = this.vigCv = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d')!;
    const v = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(4,0,10,0.55)');
    x.fillStyle = v;
    x.fillRect(0, 0, w, h);
    return c;
  }
  private darkCv: HTMLCanvasElement | null = null;
  /** Runde 43c: gesetzt = Lichtinseln nur sammeln (x, y, R, a in CSS-Pixeln), die Grafikkarte stanzt sie (world/gpulight.ts) */
  gpuLights: number[] | null = null;
  /** Runde 44: Teilchen-Rechtecke für die Grafikkarte (gesetzt von main.ts, nur im GPU-Weg) */
  gpuRects: number[] | null = null;
  private lightCv: HTMLCanvasElement | null = null;
  /** Dunkelheit mit Lichtinseln (Fackeln, Laternen der Krümel, Kugeln, Fächer). */
  private renderDark(ctx: CanvasRenderingContext2D) {
    const W = this.viewW, H = this.viewH;
    if (!this.lightCv) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d')!;
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.6)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
      this.lightCv = c;
    }
    const dpr = ctx.getTransform().a || 1;
    if (!this.darkCv) this.darkCv = this.layers.dark ?? document.createElement('canvas');
    const dc = this.darkCv;
    const pw = Math.ceil(W / 2), ph = Math.ceil(H / 2); // halbe Auflösung reicht für weiches Licht
    if (dc.width !== pw || dc.height !== ph) { dc.width = pw; dc.height = ph; }
    const d = dc.getContext('2d')!;
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, pw, ph);
    d.fillStyle = this.ambience.darkFill(); // Farbstimmung je Zone und Tageszeit
    d.fillRect(0, 0, pw, ph);
    {
      // tiefer im Bau wird es richtig dunkel: Fackeln lohnen sich
      const f = this.field;
      const [, ty] = this.toScreen(0, 0), [, by] = this.toScreen(0, f.height);
      const [lx] = this.toScreen(f.left, 0), [rx] = this.toScreen(f.left + f.width, 0);
      const g = d.createLinearGradient(0, ty / 2, 0, by / 2);
      g.addColorStop(0, 'rgba(6,2,16,0)');
      g.addColorStop(0.25, 'rgba(6,2,16,0.2)');
      g.addColorStop(1, `rgba(6,2,16,${Math.min(0.7, 0.45 + f.depth0 / 600)})`);
      d.fillStyle = g;
      const x0 = Math.round(lx / 2), x1 = Math.round(rx / 2);
      d.fillRect(x0, ty / 2, x1 - x0, (by - ty) / 2);
      if (this.boardHall.sideFill()) dimBeside(d, x0, x1, ty / 2, (by - ty) / 2, Math.max(1, Math.round(DIM_W * this.zoom / 2)));
    }
    {
      // Runde 28: abends/nachts liegt über dem Dorf ein tiefer, kühler Schleier (oben weich auslaufend, der Himmel bleibt wie er ist),
      // damit Fenster, Laternen und Lagerfeuer als warme Inseln leuchten statt alles taghell zu zeigen.
      const nb = villageNightVeil(this.sky.day);
      const [, gy] = this.toScreen(0, GROUND_Y), [, ty] = this.toScreen(0, GROUND_Y - VEIL_H), [, by] = this.toScreen(0, GROUND_Y + 10);
      if (nb > 0.01 && by > 0 && ty < H) {
        const g = d.createLinearGradient(0, ty / 2, 0, by / 2);
        const c = (a: number) => `rgba(10,8,32,${(a * nb).toFixed(3)})`;
        g.addColorStop(0, c(0)); g.addColorStop(0.55, c(0.55)); g.addColorStop((gy - ty) / (by - ty), c(1)); g.addColorStop(1, c(0));
        d.fillStyle = g;
        d.fillRect(0, Math.max(0, ty / 2), pw, Math.min(ph, by / 2) - Math.max(0, ty / 2));
      }
    }
    d.globalCompositeOperation = 'destination-out';
    {
      // Runde 36: im All liegt kein Nacht-Schleier (sonst sieht man Sterne nur, wo der Mond ein Loch stanzt);
      // weicher Übergang über dem Himmel, ganz oben bleibt ein Rest, damit es ruhig und dunkel bleibt
      const [, sy] = this.toScreen(0, SPACE_Y), [, ty] = this.toScreen(0, SPACE_Y - SPACE_CLEAR_H);
      if (sy > 0) {
        const g = d.createLinearGradient(0, sy / 2, 0, ty / 2);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${SPACE_CLEAR})`);
        d.fillStyle = g;
        d.fillRect(0, 0, pw, Math.min(ph, sy / 2));
      }
    }
    const gl = this.gpuLights;
    const light = (wx: number, wy: number, r: number, a = 1) => {
      const [sx, sy] = this.toScreen(wx, wy);
      const R = r * this.zoom;
      if (sx + R < 0 || sy + R < 0 || sx - R > W || sy - R > H) return;
      // Licht im Nebel stanzt kein Loch in die Dunkelheit (sonst schaut dort der schwarze Nebel als dunkler Fleck durch)
      const fa = this.fogAlpha(wx, wy);
      if (fa >= 0.8) return;
      if (gl) { gl.push(sx, sy, R, Math.min(1, a * (1 - fa))); return; } // Runde 43c: Lichtinseln malt die Grafikkarte
      d.globalAlpha = a * (1 - fa);
      d.drawImage(this.lightCv!, (sx - R) / 2, (sy - R) / 2, R, R);
    };
    const t = this.time;
    for (const [x, y] of this.shownTorches()) if (!this.intro?.hidesTorch(x, y)) light(x, y - 4, 82, 0.96 + 0.04 * Math.sin(t * 1.7 + x)); // Runde 56: Fackeln atmen ruhig, der Lichtkreis bleibt gleich groß
    // leuchtende Blöcke und Höhlen-Deko (Kristalle, Pilze, Lava) scheinen durch die Dunkelheit
    const ol = this.oreLights;
    for (let n = 0; n < ol.length; n += 4) light(ol[n], ol[n + 1], ol[n + 2], ol[n + 3]);
    for (const [x, y, r] of this.scenery.lights) if (!this.fogAt(x, y)) light(x, y, r * (this.calm ? 1.8 : 2.4), 0.6);
    for (const [x, y, r] of this.build.lights()) light(x, y, r, 0.8);
    for (const [x, y, r] of this.expedition.lights()) light(x, y, r, 0.6);
    for (const [x, y, r] of this.zoo.lights()) light(x, y, r, 0.8);
    for (const [x, y, r] of this.curios.lights()) light(x, y, r, 0.8);
    for (const [x, y, r] of this.drusen.lights()) light(x, y, r, 0.6);
    for (const [x, y, r] of this.rewards.lights()) light(x, y, r + Math.sin(t * 5 + x) * 3);
    for (const [x, y, r] of this.village.lights()) light(x, GROUND_Y + y, r, 0.7 - 0.3 * villageNightVeil(this.sky.day)); // Runde 28: nachts kleinere Lichtinseln, sonst ist das Dorf taghell
    for (const [x, y, r, a] of this.sky.lights) light(x, y, r, a);
    for (const [x, y, r, a] of this.cosmos.lights) light(x, y, r, a);
    for (const [x, y, r] of this.ambience.lights) light(x, y, r, 0.7);
    this.deepVista.darkLights(light);
    {
      // Über dem Boden ist keine Höhle: nachts etwas, am Tag fast alle Dunkelheit wegnehmen
      const [, gy] = this.toScreen(0, GROUND_Y);
      if (gy > 0) {
        // Runde 28: über den Dächern wie bisher; zum Boden hin nimmt der Abend weniger Dunkelheit weg (Dorf bleibt dämmrig)
        const A = 0.4 + 0.45 * this.sky.day, keep = 1 - 0.85 * villageNightVeil(this.sky.day) / VEIL_MAX;
        const [, vy] = this.toScreen(0, GROUND_Y - VEIL_H);
        if (keep < 0.99 && vy < gy) {
          const gr = d.createLinearGradient(0, vy / 2, 0, gy / 2);
          gr.addColorStop(0, `rgba(0,0,0,${A.toFixed(3)})`); gr.addColorStop(1, `rgba(0,0,0,${(A * keep).toFixed(3)})`);
          d.globalAlpha = 1; d.fillStyle = gr;
        } else { d.globalAlpha = A; d.fillStyle = '#000'; }
        d.fillRect(0, 0, pw, Math.min(ph, gy / 2));
      }
    }
    const vk = 1 - 0.45 * villageNightVeil(this.sky.day);
    for (const p of this.envProps) if (p.kind === 'urkruemel') { light(p.x - 53, GROUND_Y - 37, 58 * vk, 0.9); light(p.x + 53, GROUND_Y - 37, 58 * vk, 0.9); light(p.x, GROUND_Y - 40, 56 * vk, 0.7); }
    for (const p of this.envProps) if (p.light) light(p.x, GROUND_Y + (p.kind === 'lamp' ? -22 : -12), p.kind === 'lamp' ? 60 * vk : p.kind === 'campfire' ? 70 : 36 * vk, 0.8);
    let n = 0;
    for (const k of this.krumel) { if (n++ > 120) break; light(k.x, k.y - 4, 22, 0.7); }
    // Leistung: bei Hunderten Kugeln nur die ersten 160 im Bild als eigenes Licht (das Brett ist dann ohnehin hell)
    let nb = 0;
    for (const b of this.balls) { if (!this.inView(b.x, b.y, 12)) continue; if (nb++ > (gl ? 600 : 160)) break; light(b.x, b.y, 12, 0.6); }
    for (const [x, y, r, a] of this.px.lights()) light(x, y, r, a);
    for (const [x, y, r, a] of this.deep.lights()) light(x, y, r, a);
    for (const [x, y, r, a] of this.wucht.lights()) light(x, y, r, a);
    for (const [x, y, r, a] of this.blitze.lights()) light(x, y, r, a);
    for (let k = 0; k < this.binCount; k++) light(this.boardLeft + (k + 0.5) * this.binW, this.binTop + BIN_H / 2, this.binW * 1.2, 0.5 + 0.5 * Math.min(1, this.binFlash[k] || 0));
    light(0, (this.boardTop + this.binTop) / 2, Math.max(120, (this.boardRight - this.boardLeft) * 0.6), 0.6);
    for (const p of this.parts) if (p.k === 'flash' || p.k === 'sprite') light(p.x, p.y, 40, Math.min(1, p.life / p.max * 2));
    for (const l of this.lasers) { light(l.x, l.y, 120, Math.min(1, l.life * 2)); }
    d.globalAlpha = 1;
    // eigene Ebene: der Browser skaliert sie beim Zusammensetzen hoch; Vignette als fertiges Bild dazu
    if (dc === this.layers.dark) {
      d.globalCompositeOperation = 'source-over';
      if (!gl) d.drawImage(this.vignette(pw, ph), 0, 0); // mit Grafikkarte macht der Shader die Vignette
      return;
    }
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(dc, 0, 0, W, H);
    // Vignette
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(4,0,10,0.55)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    ctx.imageSmoothingEnabled = false;
  }

  // ---------------- Umgebung: Erdreich, Dorf, Lampen ----------------

  /** Erdreich-Muster: Gras, dann dieselben Schichten wie im Feld. dark = Rückwand in ausgegrabenen Gängen. */
  private rockPattern(ctx: CanvasRenderingContext2D, dark: boolean): CanvasPattern | null {
    const f = this.field;
    const key = `${this.rockVariety.on}|${f.depth0}|${f.rows}|${f.seed}|${hasSheet('block')}|${seamless('block')}|${hasSheet('cave_wall')}|${hasSheet('shaft_wall')}|${dark}`;
    const cache = dark ? this.cavePatC : this.earthPatC;
    if (cache.key === key && cache.pat) return cache.pat;
    // Runde 47 (Leistung): neue Ebene = neues Muster in Häppchen, bis dahin bleibt das alte stehen (reicht es nicht
    // tief genug, wird es so lange ein wenig gestreckt)
    if (cache.pat && cache.rows >= f.rows * 0.7 && typeof performance !== 'undefined') {
      if (!cache.job || cache.jobKey !== key) { cache.jobKey = key; cache.job = this.rockPatternJob(dark); }
      const c = sliceValue(cache.job);
      if (!c) {
        const k = Math.max(1, (SHAFT_ROWS + f.rows) / (SHAFT_ROWS + cache.rows));
        cache.pat.setTransform(new DOMMatrix().translate(0, GROUND_Y).scale(1, k));
        return cache.pat;
      }
      cache.pat = ctx.createPattern(c, 'repeat-x');
    } else cache.pat = ctx.createPattern(runAll(this.rockPatternJob(dark)), 'repeat-x');
    cache.pat?.setTransform(new DOMMatrix().translate(0, GROUND_Y));
    cache.job = null; cache.key = key; cache.rows = f.rows;
    return cache.pat;
  }
  private *rockPatternJob(dark: boolean): Job<HTMLCanvasElement> {
    const f = this.field;
    const rows = SHAFT_ROWS + f.rows;
    const c = document.createElement('canvas');
    // Runde 11b: 24 statt 8 Spalten, damit sich das Gestein neben dem Feld nicht sichtbar wiederholt
    const PW = 24;
    c.width = BLOCK * PW;
    c.height = rows * BLOCK;
    const x = c.getContext('2d')!;
    x.imageSmoothingEnabled = false;
    const sheet = dark && hasSheet('cave_wall') ? 'cave_wall' : 'block';
    const seamB = seamless('block');
    for (let r = 0; r < rows; r++) {
      yield;
      for (let col = 0; col < PW; col++) {
        const fr0 = r - SHAFT_ROWS;
        // Zonen greifen auch hier in weichen Zungen ineinander (gleiches Rauschen wie im Feld)
        // Runde 20: Erdreich unter dem Dorf mit welliger Grenze Erde/Lehm statt geradem Streifen
        const dirtRows = 2 + (Math.sin(col * 1.3) + ((col * 2654435761) >>> 0) / 4294967296 > 0.9 ? 1 : 0) - (((col * 40503) >>> 0) % 7 === 0 ? 1 : 0);
        let rock: string = r === 0 ? 'grass' : fr0 < 0 ? (r <= dirtRows ? 'dirt' : 'loam') : oreAt(Math.max(0, f.rowDepth(fr0) + Math.round(softNoise(col + 60, f.rowDepth(fr0), ZONE_NOISE_SEED) * 4.2)));
        // Runde 10: ab 200 m auch neben dem Feld das Gestein der Kern-Schicht (Sheet block, wird unten abgedunkelt)
        // Runde 20: Lehm unter dem Dorf greift in welligen Zungen in den Fels darunter (keine gerade Kante)
        if (!dark && fr0 >= 0 && fr0 < 3 && fr0 < Math.floor(1.2 + Math.sin(col * 0.71) * 1.1 + Math.sin(col * 0.23 + 2) * 0.9 + (((col * 2246822519) >>> 0) % 100) / 160)) rock = 'loam';
        const deep = rock === 'magma' && fr0 >= 0 ? deepRock(f.rowDepth(fr0)) : null;
        if (deep && hasAnim('block', deep)) rock = deep;
        const h = (r * 7919 + col * 104729) >>> 0;
        // unabbaubarer Fels zwischen Dorf und Feld (neben dem Schacht)
        // Runde 20 (Design-Rundgang): kein Ziegel-Raster mehr unter dem Dorf, sondern gewachsene Erde wie im Feld
        const bed = false;
        const sh1 = rock.startsWith('deep_') ? 'block' : sheet;
        const sh2 = bed ? 'shaft_wall' : sh1, an = bed ? 'bedrock' : sheets[sh1]?.animations[rock] ? rock : 'stone';
        const a = sheets[sh2]?.animations[an];
        const fr = a && a.frames.length > 1 ? h % a.frames.length : 0;
        // Runde 11: wie im Feld randlos, mit zarter Fuge (Gras und Schacht-Fels bleiben Kacheln)
        const smooth = !dark && sh2 === 'block' && seamB !== 'block'; // Runde 20: auch die Gras-Reihe randlos (vorher Kachel-Raster unter dem Dorfweg)
        drawSprite(x, smooth ? seamB : sh2, an, 0, col * BLOCK + BLOCK / 2, r * BLOCK + BLOCK / 2, { frame: fr, flip: h % 2 === 0 });
        // Runde 20: im Erdreich unter dem Dorf ohne Fugen-Raster
        if (smooth && fr0 >= 0) { x.fillStyle = SEAM_SAME; x.fillRect(col * BLOCK + BLOCK - 1, r * BLOCK, 1, BLOCK); x.fillRect(col * BLOCK, r * BLOCK + BLOCK - 1, BLOCK, 1); }
        // Schicht-Bänder wie im Feld
        if (!bed && fr0 >= 0) {
          const tn = bandTint(geoFor(f.seed), col + 60, fr0, f.seed);
          if (tn) { x.fillStyle = tn > 0 ? `rgba(255,236,210,${tn})` : `rgba(8,4,18,${-tn * 1.6})`; x.fillRect(col * BLOCK, r * BLOCK, BLOCK, BLOCK); }
        }
        // Runde 17: Gesteins-Provinzen auch neben dem Feld (gleiche Spalten-Lage wie die Bänder)
        if (!bed && fr0 >= 0 && an !== 'grass') this.rockVariety.province(x, col * BLOCK, r * BLOCK, an, col + 60, this.globalRow(fr0));
      }
    }
    yield;
    // Runde 47: Erdreich unter dem Dorf als ein durchgehendes Bild (vorher Kacheln mit sichtbarem Raster)
    if (!dark) x.drawImage(earthCanvas(c.width, SHAFT_ROWS * BLOCK), 0, 0);
    x.globalCompositeOperation = 'source-atop';
    const g = x.createLinearGradient(0, 0, 0, c.height);
    const k = dark && sheet === 'block' ? 0.3 : 0;
    g.addColorStop(0, `rgba(8,4,18,${0.45 + k})`);
    g.addColorStop(1, `rgba(8,4,18,${Math.min(0.92, 0.85 + k)})`);
    x.fillStyle = g;
    x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  private earthPatC: RockPat = { key: '', pat: null, rows: 0, job: null, jobKey: '' };
  private cavePatC: RockPat = { key: '', pat: null, rows: 0, job: null, jobKey: '' };

  /** Häuser (mit Betten) im Dorf, wer gerade darin schläft. */
  houses: { x: number; used: number }[] = [];
  /** Dorf: Gebäude, Bewohner und Gebäude-Effekte (siehe village.ts). */
  village!: Village;
  heroes = new Heroes();
  get villageHalf() { return this.village?.half ?? 0; }
  get envProps(): EnvProp[] { return this.village?.props ?? []; }

  private layoutEnv() {
    this.village.layout();
  }

  private renderEnv(ctx: CanvasRenderingContext2D) {
    const f = this.field, t = this.time;
    const hw = this.viewW / this.zoom, x0 = this.camX - hw, x1 = this.camX + hw;
    this.layoutEnv();
    this.sky.render(ctx);
    this.cosmos.render(ctx);
    this.weather.renderBack(ctx);
    this.villageFx.renderBack(ctx);
    ctx.save();
    ctx.translate(0, GROUND_Y);
    // Berge (Parallaxe), ferne Siedlung und Dorf-Hintergrund, unten bündig auf dem Boden: je nach Oberwelt-Stufe und Biom
    this.surface.renderBack(ctx, x0, x1);
    ctx.restore();
    // Erdreich: links und rechts vom Feld und über dem Feld (außer im Schacht)
    const pat = this.rockPattern(ctx, false);
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(x0, GROUND_Y, f.left - x0, f.height - GROUND_Y);
      ctx.fillRect(f.left + f.width, GROUND_Y, x1 - f.left - f.width, f.height - GROUND_Y);
      ctx.fillRect(f.left, GROUND_Y, f.shaftX0 - f.left, -GROUND_Y);
      ctx.fillRect(f.shaftX1, GROUND_Y, f.left + f.width - f.shaftX1, -GROUND_Y);
    }
    this.renderShaft(ctx);
    this.ambience.renderSurface(ctx);
    for (const c of f.ropeCols) this.drawRope(ctx, f.left + c * BLOCK + BLOCK / 2, c);
    this.intro?.renderCover(ctx, pat); // Runde 20: Intro beim ersten Start, Schacht noch nicht gegraben
    // Runde 31: keine gerade lila Rahmenlinie mehr an den Feld-Seiten (Fels und Feld gehen ineinander über)
    ctx.fillStyle = '#1a0f2a';
    ctx.fillRect(x0, f.height, f.left - x0, 3);
    ctx.fillRect(f.left + f.width, f.height, x1 - f.left - f.width, 3);
    // Gebäude, Bäume, Lampen
    ctx.save();
    ctx.translate(0, GROUND_Y);
    const own = hasSheet('env');
    this.weltOben.renderGround(ctx, x0, x1);
    this.surface.renderGround(ctx, x0, x1);
    this.village.drawPath(ctx, x0, x1);
    this.winter.renderGround(ctx, x0, x1);
    this.surface.renderAnimals(ctx, x0, x1);
    for (const p of this.envProps) {
      if (p.x + p.w / 2 < x0 - 40 || p.x - p.w / 2 > x1 + 40) continue;
      // Runde 20: im Intro wachsen Förderturm und Denkmal Stück für Stück von unten
      const iv = this.intro?.propVis(p.kind) ?? 1;
      if (iv <= 0) continue;
      if (iv < 1) { ctx.save(); ctx.beginPath(); ctx.rect(p.x - 80, -this.intro!.propH(p.kind) * iv, 160, 200); ctx.clip(); }
      const hs = /^house_/.test(p.kind) ? this.houses.find(h => h.x === p.x) : undefined;
      const kind = hs && hs.used <= 0 && own && hasAnim('env', p.kind + '_dark') ? p.kind + '_dark' : p.kind;
      if (this.village.drawProp(ctx, p, !!hs && hs.used <= 0)) { if (hs) this.weltOben.renderHaus(ctx, p.x, p.w, p.n ?? 0); /* Dorf zeichnet selbst */ }
      else if (p.kind.startsWith('tree') && this.village.drawTree(ctx, p)) { /* Runde 11: Dorfbäume mit Varianten */ }
      else if (hasSheet('env_small') && hasAnim('env_small', p.kind)) drawSprite(ctx, 'env_small', p.kind, t + p.x * 0.01, p.x, -16); // Runde 11: detailreichere Deko
      else if (own && hasAnim('env', kind)) drawSprite(ctx, 'env', kind, t + p.x * 0.01, p.x, -16, { pal: kind.startsWith('tree') ? this.surface.pal(kind as 'tree') : undefined });
      else this.drawPropFallback(ctx, p.kind, p.x);
      if (own && /house|bakery|smithy|tavern/.test(p.kind) && hasAnim('env', 'smoke')) { const [cdx, cy] = this.village.chimney(p); drawSprite(ctx, 'env', 'smoke', t + p.x, p.x + cdx, cy - 6, { alpha: 0.7 }); }
      if (p.kind === 'campfire' && !(own && hasAnim('env', 'campfire'))) {
        const h = 4 + Math.sin(t * 11 + p.x) * 1.5;
        ctx.fillStyle = '#ff7a3c'; ctx.fillRect(p.x - 3, -2 - h, 6, h);
        ctx.fillStyle = '#ffd36a'; ctx.fillRect(p.x - 1, -1 - h * 0.6, 2, h * 0.6);
      }
      const gl = p.kind === 'lamp' ? [p.x, -22, 22] : p.kind === 'campfire' ? [p.x, -6, 30] : p.kind === 'smithy' ? [p.x + 8, -9, 16] : null;
      if (gl) glow(ctx, gl[0], gl[1], gl[2] + Math.sin(t * 7 + p.x) * 1.5, '255,150,130', 0.45, 'lin');
      if (iv < 1) ctx.restore();
    }
    this.village.renderLife(ctx, x0, x1);
    this.intro?.render(ctx);
    this.village.drawHover(ctx);
    this.surface.renderFront(ctx, x0, x1);
    this.weltOben.renderMotes(ctx, x0, x1);
    this.heroes.draw(ctx, this.time, x0, x1);
    // schlafende Krümel: Fenster leuchtet, Zzz steigt auf
    for (const h of this.houses) if (h.used > 0) {
      if (hasSheet('zzz')) drawSprite(ctx, 'zzz', 'float', t + h.x, h.x + 8, this.village.topAt(h.x) + 2);
      else if (rnd() < 0.02) this.float(h.x + 6, GROUND_Y - 30, 'z', '#b9a7e8', 6);
      glow(ctx, h.x - 6, -14, 14, '255,185,120', 0.45 + 0.1 * Math.sin(t * 2 + h.x), 'lin');
    }
    ctx.restore();
    if (!this.lite) this.villageFx.render(ctx);
    if (!this.lite) this.winter.renderFlakes(ctx);
    this.weather.renderFront(ctx);
    this.cosmos.renderWish(ctx); // Runde 47: Wunschstern der Nacht
  }

  /** Schacht unter dem Dorf: Holzstützen, Leiter, dunkle Rückwand. */
  private renderShaft(ctx: CanvasRenderingContext2D) {
    const f = this.field, X0 = f.shaftX0, X1 = f.shaftX1;
    if (hasSheet('shaft_wall')) {
      const cols = (X1 - X0) / BLOCK, mid = Math.floor(cols / 2), nWood = sheets.shaft_wall.animations.wood?.frames.length || 1;
      for (let r = 0; r < SHAFT_ROWS; r++) for (let c = 0; c < cols; c++) {
        const x = X0 + c * BLOCK + 8, y = GROUND_Y + r * BLOCK + 8;
        drawSprite(ctx, 'shaft_wall', 'wood', 0, x, y, { frame: (r * 3 + c * 7) % nWood });
        if (c === 0 || c === cols - 1) drawSprite(ctx, 'shaft_wall', 'post', 0, x, y, { flip: c > 0 });
        if (c === mid) drawSprite(ctx, 'shaft_wall', 'ladder', 0, x, y);
        if (r === 0) drawSprite(ctx, 'shaft_wall', 'beam', 0, x, y);
      }
      this.mineDeco.renderShaft(ctx);
      return;
    }
    ctx.fillStyle = '#0c0716';
    ctx.fillRect(X0, GROUND_Y, X1 - X0, -GROUND_Y);
    ctx.fillStyle = '#4a3328';
    ctx.fillRect(X0, GROUND_Y, 3, -GROUND_Y); ctx.fillRect(X1 - 3, GROUND_Y, 3, -GROUND_Y);
    for (let y = GROUND_Y + 14; y < 0; y += 16) { ctx.fillStyle = '#5a3f30'; ctx.fillRect(X0, y, X1 - X0, 2); ctx.fillStyle = '#2a1a16'; ctx.fillRect(X0, y + 2, X1 - X0, 1); }
    const lx = (X0 + X1) / 2 - 4;
    ctx.fillStyle = '#7a5a3a';
    ctx.fillRect(lx, GROUND_Y - 4, 1, -GROUND_Y + 4); ctx.fillRect(lx + 7, GROUND_Y - 4, 1, -GROUND_Y + 4);
    for (let y = GROUND_Y; y < 0; y += 5) ctx.fillRect(lx, y, 8, 1);
    this.mineDeco.renderShaft(ctx);
  }

  /** Einfache Ersatz-Deko, solange es keine Grafik gibt. */
  /** Kletterseil: schmaler Schacht durchs Erdreich, Holzgestell mit Rolle oben, Seil bis ins Feld. */
  private drawRope(ctx: CanvasRenderingContext2D, x: number, c: number) {
    const f = this.field, t = this.time;
    const top = GROUND_Y + 2;
    ctx.fillStyle = '#120a1e';
    ctx.fillRect(x - 5, top, 10, -top);
    ctx.fillStyle = 'rgba(181,107,255,0.18)';
    ctx.fillRect(x - 5, top, 1, -top);
    ctx.fillRect(x + 4, top, 1, -top);
    // Seil (leicht schwingend), unten hängt es in die erste Reihe, wenn dort schon gegraben ist
    const open0 = !f.isAlive(f.at(c, 0));
    const bot = open0 ? BLOCK - 3 : -1;
    // Seil mit etwas Physik: ein gedämpftes Pendel, das kletternde Krümel anstoßen (nur Optik)
    let sw = this.ropeSw.get(c);
    if (!sw) { sw = { a: 0, v: 0, t }; this.ropeSw.set(c, sw); }
    const dt = clamp(t - sw.t, 0, 0.05);
    sw.t = t;
    let load = 0;
    for (const k of this.krumel) if (k.y < 0 && k.y > GROUND_Y && Math.abs(k.x - x) < 3) { load++; sw.v += (k.vy !== 0 ? Math.sign(Math.sin(k.hop * Math.PI)) : 0) * dt * 6; }
    sw.v += (-sw.a * (load ? 9 : 5) - sw.v * (load ? 2.2 : 0.9)) * dt + (Math.sin(t * 0.7 + c * 1.7) * 0.15) * dt; // Feder + Dämpfung + leiser Luftzug
    sw.a = clamp(sw.a + sw.v * dt * 6, -1.6, 1.6);
    const sway = sw.a;
    if (hasAnim('rope', 'rope')) {
      for (let y = GROUND_Y - 8; y < bot; y += 16) drawSprite(ctx, 'rope', 'rope', t, x + sway * ((y - GROUND_Y) / -GROUND_Y), y + 8);
    } else {
      for (let y = GROUND_Y - 8; y < bot; y += 2) {
        const sx = Math.round(x + sway * ((y - GROUND_Y) / -GROUND_Y));
        ctx.fillStyle = (y >> 1) % 4 === 0 ? '#a07a52' : '#d8b080';
        ctx.fillRect(sx, y, 1, 2);
      }
      if (open0) { ctx.fillStyle = '#a07a52'; ctx.fillRect(Math.round(x + sway) - 1, bot, 3, 2); }
    }
    // Holzgestell mit Rolle
    if (hasAnim('rope_top', 'top')) {
      ctx.fillStyle = '#5a3a26';
      ctx.fillRect(x - 7, GROUND_Y - 8, 2, 10);
      ctx.fillRect(x + 5, GROUND_Y - 8, 2, 10);
      drawSprite(ctx, 'rope_top', 'top', t, x, GROUND_Y - 10);
    } else {
      ctx.fillStyle = '#5a3a26';
      ctx.fillRect(x - 7, GROUND_Y - 11, 2, 13);
      ctx.fillRect(x + 5, GROUND_Y - 11, 2, 13);
      ctx.fillStyle = '#8a5a36';
      ctx.fillRect(x - 8, GROUND_Y - 12, 16, 2);
      ctx.fillStyle = '#c89a62';
      ctx.fillRect(x - 1, GROUND_Y - 10, 3, 3);
    }
  }

  private drawPropFallback(ctx: CanvasRenderingContext2D, kind: string, x: number) {
    if (kind === 'plot') {
      // leeres Baufeld mit Schild
      ctx.fillStyle = '#3a2840'; ctx.fillRect(x - 14, -2, 28, 2);
      ctx.fillStyle = '#5a4060'; for (let k = -12; k <= 12; k += 6) ctx.fillRect(x + k, -5, 1, 5);
      ctx.fillStyle = '#6a4a3a'; ctx.fillRect(x - 1, -14, 2, 12); ctx.fillStyle = '#8a6a4a'; ctx.fillRect(x - 6, -16, 12, 6);
      return;
    }
    if (kind === 'shaft') {
      // Förderturm über dem Schacht
      ctx.fillStyle = '#3a2a4a';
      ctx.fillRect(x - 17, -30, 2, 30); ctx.fillRect(x + 15, -30, 2, 30); ctx.fillRect(x - 17, -32, 34, 3);
      ctx.fillStyle = '#5a4070'; ctx.beginPath(); ctx.arc(x, -32, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd08a'; ctx.fillRect(x - 1, -28, 1, 20);
      return;
    }
    if (/house|tavern|smithy|stall/.test(kind)) {
      ctx.fillStyle = '#2a1d3e'; ctx.fillRect(x - 12, -18, 24, 18);
      ctx.fillStyle = '#3d2357';
      ctx.beginPath(); ctx.moveTo(x - 15, -18); ctx.lineTo(x, -30); ctx.lineTo(x + 15, -18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffc46a'; ctx.fillRect(x - 7, -12, 4, 4); ctx.fillRect(x + 3, -12, 4, 4);
    } else if (kind.startsWith('tree')) {
      ctx.fillStyle = '#3a2830'; ctx.fillRect(x - 1, -10, 3, 10);
      ctx.fillStyle = kind === 'tree_blossom' ? '#8a4a8a' : '#2e3a4e';
      ctx.beginPath(); ctx.arc(x, -16, 9, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'lamp') {
      ctx.fillStyle = '#3a2d4a'; ctx.fillRect(x - 1, -20, 2, 20);
      ctx.fillStyle = '#ffd08a'; ctx.fillRect(x - 2, -24, 4, 4);
    } else {
      ctx.fillStyle = '#2f2342'; ctx.fillRect(x - 6, -6, 12, 6);
    }
  }

  /** Zu harter Block wurde getroffen: rotes Aufleuchten mit Schloss. */
  private drawDeny(ctx: CanvasRenderingContext2D, x: number, y: number, v: number) {
    const p = 1 - v / 0.6;
    const a = Math.sin(p * Math.PI);
    if (hasSheet('block_lock') && hasAnim('block_lock', 'deny')) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, 14);
      g.addColorStop(0, `rgba(220,90,100,${DENY_GLOW * a})`);
      g.addColorStop(1, 'rgba(220,90,100,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 14, y - 14, 28, 28);
      const n = sheets.block_lock.animations.deny.frames.length;
      drawSprite(ctx, 'block_lock', 'deny', 0, x, y, { frame: Math.min(n - 1, Math.floor(p * n)), alpha: DENY_SPRITE * Math.min(1, 0.35 + a) });
      return;
    }
    ctx.fillStyle = `rgba(220,80,100,${0.18 * a})`;
    ctx.fillRect(x - 8, y - 8, 16, 16);
    ctx.strokeStyle = `rgba(230,130,150,${0.7 * a})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 7.5, y - 7.5, 15, 15);
    ctx.fillStyle = `rgba(255,220,230,${a})`;
    ctx.fillRect(x - 2.5, y - 1, 5, 4); // Schloss
    ctx.fillRect(x - 1.5, y - 3, 1, 2); ctx.fillRect(x + 0.5, y - 3, 1, 2); ctx.fillRect(x - 1.5, y - 4, 3, 1);
  }

  /** Sprite-Animation eines Blocks: Spezial, sonst Erz + Dichte (wenn die Grafik sie hat). */
  /** Runde 12 (nur Optik): Erz-Bild passend zum Gestein drumherum, oder null (dann das alte Bild). */
  private oreRockAnim(i: number, anim: string): string | null {
    if (!hasSheet('ore_rock')) return null;
    const f = this.field;
    let host: string = f.rock(i);
    if (host === 'magma' && f.depth0 + f.span >= 200) {
      const dk = deepRock(f.rowDepth(f.y(i)));
      if (dk && hasAnim('block', dk)) host = dk;
    }
    const a = `${anim}@${host}`;
    return hasAnim('ore_rock', a) ? a : null;
  }

  private blockAnim(i: number): string {
    const f = this.field;
    const sp = f.special[i];
    if (sp && sp !== 'cage' && sp !== 'amber' && sp !== 'burrow' && sp !== 'curio' && sp !== 'urdruse' && !((sp === 'treasure' || sp === 'ultra') && !f.exposed[i])) return sp;
    const ore = f.ore(i);
    // Runde 10: ab 200 m hat jede Kern-Schicht ihr eigenes Gestein (nur Optik, bleibt Magma)
    if (!sp && ore === 'magma' && f.depth0 + f.span >= 200) {
      const dk = deepRock(f.rowDepth(f.y(i)));
      if (dk && hasAnim('block', dk)) return dk;
    }
    const da = ore + DENSITY_ANIM[f.density[f.anchor(i)]];
    if (hasAnim('zone_ore', da)) return da;
    return hasAnim('block', da) ? da : ore;
  }

  /** Fackeln am oberen Rand und an den Seiten des Feldes. */
  private seams = new Seams();
  /** Runde 17: abwechslungsreicher Untergrund (nur Optik). */
  rockVariety = new RockVariety();
  /** Runde 19: Erz-Formen als gemeinsame Brocken zeichnen (nur Optik) */
  oreBodies = new OreBodies();
  /** Runde 20: Mehrblock-Funde im Fels (nur Optik) */
  funde = new Relics();
  /** Runde 11: Kanten-Details, Tropfen, Lager in den Gängen (nur Optik) */
  caveLife = new CaveLife(this);
  /** Runde 12: Wandlaternen, Rinnsale, Fledermäuse, Plätze am Feuer (nur Optik) */
  cozy = new Cozy(this);
  /** Runde 34: Spielecke (Spielpausen an Ort und Stelle; mit Grafik zur Spielecke laufen und spielen) */
  play = new Playground(this);
  playOn = false;
  playBoost = 1;
  /** Runde 29: Minenschacht und Lagerhöhle ausgeschmückt (nur Optik) */
  mineDeco = new MineDeco(this);
  /** Runde 21: Wasser fließt nach unten und versickert (nur Optik, siehe waterflow.ts) */
  water = new WaterFlow(this);
  /** Runde 20: Krümel tragen Fundstücke ins Lager hoch (erst dort zählen sie) */
  relicRun = new RelicRun(this);
  /** Runde 18: Nebel, Glühwürmchen, Pilzlichter, Krümel am Feuer, Regen im Schacht, Areal-Lichter (nur Optik). */
  snug = new Snug(this);
  /** Runde 15: Rückwand-Motive, Kanten und kleine Animationen je tiefer Höhle (nur Optik). */
  deepDetail = new DeepDetail(this);
  /** Runde 20: unzerstörbarer Fels als Kulisse (Textur, Mehrblock-Motive, lebendige Kanten; nur Optik). */
  rockscape = new Rockscape(this);
  /** Runde 16: ferne Kulisse der tiefsten Höhlen, Kern-Naht, Kernbruch-Moment (nur Optik). */
  deepVista = new DeepVista(this);
  /** Runde 20: Brett-Halle um das Nagelbrett (nur Optik). */
  boardHall = new BoardHall(this);
  /** Runde 13: Krümel-Portale im großen Feld */
  portals = new Portals(this);
  private torchCache: { f: unknown; arr: number[]; n: number; rows: number; x0: number; x1: number; out: [number, number][] } | null = null;
  torchSpots(): [number, number][] {
    const f = this.field, c = this.torchCache;
    // zwischengespeichert, bis sich Feld, Fackeln oder Schacht ändern (wird pro Biss abgefragt)
    if (c && c.f === f && c.arr === f.torches && c.n === f.torches.length && c.rows === f.rows && c.x0 === f.shaftX0 && c.x1 === f.shaftX1) return c.out;
    const out: [number, number][] = [];
    this.torchCache = { f, arr: f.torches, n: f.torches.length, rows: f.rows, x0: f.shaftX0, x1: f.shaftX1, out };
    out.push([f.shaftX0 + 5, GROUND_Y + 22], [f.shaftX1 - 5, GROUND_Y + 22], [f.shaftX0 + 5, -10], [f.shaftX1 - 5, -10]); // im Schacht
    for (const c of f.torches) { const [x, y] = f.center(c); out.push([x, y + 2]); } // von Krümeln aufgestellt
    for (let r = 6; r < f.rows; r += 8) { out.push([f.left - 6, r * BLOCK]); out.push([f.left + f.width + 6, r * BLOCK]); }
    return out;
  }

  /**
   * Runde 31 (nur Optik): wo die Fackeln zu sehen sind. Krümel-Fackeln stehen auf dem Boden statt frei in der Luft
   * (nach Abbau der Umgebung fielen sie sonst als gleichmäßiges Gitter auf), die Fackeln am Feldrand stehen nicht
   * mehr in starrem Takt. Die Spiel-Wirkung (`torchSpots`, Fackel-Bonus) bleibt unverändert.
   */
  shownTorches(): [number, number][] {
    const f = this.field;
    const src = this.torchSpots();
    const c = this.shownTorchCache;
    if (c && c.src === src && c.t === this.time) return c.out;
    const out: [number, number][] = [];
    const n0 = 4 + f.torches.length;
    for (let k = 0; k < Math.min(4, src.length); k++) out.push(src[k]);
    const free = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && f.isOpen(i); };
    for (const cell of f.torches) {
      let x = f.x(cell), y = f.y(cell);
      const held = !free(x, y + 1) || y + 1 >= f.rows || !free(x - 1, y) || !free(x + 1, y);
      if (!held) {
        let d = 1;
        while (d <= 10 && y + d < f.rows && free(x, y + d)) d++;
        if (d > 10) continue; // tief unten kein Boden in Sicht: Fackel nicht zeigen
        y += d - 1;
      }
      const [cx, cy] = f.center(f.at(x, y));
      if (out.some(([ox, oy], j) => j >= 4 && Math.abs(ox - cx) < BLOCK * 2 && Math.abs(oy - cy) < BLOCK * 2)) continue;
      out.push([cx, cy + 2]);
    }
    for (let k = n0; k < src.length; k++) {
      const [x, y] = src[k], r = Math.round(y / BLOCK), side = x < f.left ? 0 : 1;
      const h = ((r * 2654435761 + side * 40503 + f.layer * 97) >>> 0) % 1000 / 1000;
      if (h < 0.25) continue; // nicht jede Stelle hat eine Fackel
      out.push([x + (side ? 1 : -1) * Math.round(h * 4), y + Math.round((h - 0.5) * 5) * BLOCK / 2]);
    }
    this.shownTorchCache = { src, t: this.time, out };
    return out;
  }
  private shownTorchCache: { src: [number, number][]; t: number; out: [number, number][] } | null = null;

  private renderTorches(ctx: CanvasRenderingContext2D) {
    const t = this.time;
    const own = hasSheet('torch');
    for (const [x, y] of this.shownTorches()) {
      const fl = Math.sin(t * 9 + x) * 0.5 + Math.sin(t * 13.7 + y) * 0.5;
      if (!this.inView(x, y, 32) || this.intro?.hidesTorch(x, y)) continue;
      // warmes Feuerlicht: weiter, weicher Schein in Orange, heller Kern in Gelb
      glow(ctx, x, y - 4, (this.calm ? 46 : 64) + fl * 5, '255,138,60', this.calm ? 0.12 : 0.16); // ruhige Tiefe: kleinerer Hof
      glowPx(ctx, x, y - 4, 32, 'warm', 0.42); // Runde 12: Pixel-Licht statt Verlauf (ruhig, ohne Flackern)
      if (rnd() < 0.05 && this.zoom > 1.5) this.push({ k: 'dot', x: x + (rnd() - 0.5) * 2, y: y - 6, vx: (rnd() - 0.5) * 8, vy: -14 - rnd() * 12, life: 0.9, max: 0.9, color: rnd() < 0.5 ? '#ffb36a' : '#ffe08a', size: 1, grav: -6 });
      if (own) { drawSprite(ctx, 'torch', 'burn', t, x, y); continue; }
      ctx.fillStyle = '#4a3328';
      ctx.fillRect(x - 1, y - 1, 2, 7);
      ctx.fillStyle = '#2a1d2e';
      ctx.fillRect(x - 2, y + 5, 4, 2);
      const h = 4 + fl;
      ctx.fillStyle = '#ff7a3c';
      ctx.fillRect(x - 1.5, y - 1 - h, 3, h);
      ctx.fillStyle = '#ffd36a';
      ctx.fillRect(x - 0.75, y - h * 0.7, 1.5, h * 0.6);
      if (rnd() < 0.04) this.push({ k: 'dot', x, y: y - h, vx: (rnd() - 0.5) * 6, vy: -12 - rnd() * 10, life: 0.8, max: 0.8, color: '#ffb36a', size: 1, grav: -4 });
    }
  }

  /** Kugel-Trichter (Auto-Einwurf): Zahnräder drehen sich, Balken zeigt die Zeit bis zum nächsten Einwurf. */
  private renderDropper(ctx: CanvasRenderingContext2D, ty: number) {
    const every = this.st.plinko.autoDrop, t = this.time;
    if (every <= 0) return;
    const q = Math.min(1, this.autoDropT);
    if (this.chute.on) {
      // Runde 21: kein zweiter Trichter über dem Trichter. Die Zeit bis zum Einwurf füllt das lila Band am Auslauf.
      const y = this.boardTop - 12;
      ctx.fillStyle = 'rgba(20,12,36,0.85)'; ctx.fillRect(-22, y, 44, 2);
      ctx.fillStyle = q > 0.9 ? '#ffe08a' : '#7af0c8'; ctx.fillRect(-22, y, Math.round(44 * q), 2);
      return;
    }
    if (hasSheet('ball_dropper') && hasAnim('ball_dropper', 'idle')) {
      drawSprite(ctx, 'ball_dropper', this.dropQueue > 0 && hasAnim('ball_dropper', 'drop') ? 'drop' : 'idle', t, 0, ty - 22);
    } else {
      for (const [gx, dir] of [[-30, 1], [30, -1]] as const) {
        const a = t * 3 * dir;
        ctx.fillStyle = '#8a7aa8';
        for (let k = 0; k < 6; k++) { const qq = a + (k * Math.PI) / 3; ctx.fillRect(gx + Math.cos(qq) * 5 - 1, ty - 14 + Math.sin(qq) * 5 - 1, 2, 2); }
        ctx.fillStyle = '#5c4f78'; ctx.fillRect(gx - 3, ty - 17, 6, 6);
        ctx.fillStyle = '#ffd76a'; ctx.fillRect(gx - 1, ty - 15, 2, 2);
      }
    }
    ctx.fillStyle = 'rgba(20,12,36,0.8)'; ctx.fillRect(-20, ty - 16, 40, 3);
    ctx.fillStyle = q > 0.9 ? '#ffe08a' : '#7af0c8'; ctx.fillRect(-20, ty - 16, 40 * q, 3);
  }

  /** Runde 21 (Wunsch der Person): goldener Pfeil am Nagelbrett nicht dauernd, nur 15 s wenn etwas Neues kaufbar wird, sonst alle 3 min kurz. */
  private boardArrow = { last: 0, until: 0, next: 0 };
  private boardArrowOn(): boolean {
    const n = this.placeHints?.get('board') ?? 0, a = this.boardArrow, t = this.time;
    if (n > a.last) { a.until = t + 15; a.next = t + 180; }
    a.last = n;
    if (n <= 0) return false;
    if (t >= a.next) { a.until = t + 8; a.next = t + 180; }
    return t < a.until;
  }
  /** Brett geöffnet: Pfeil sofort weg. */
  hideBoardArrow() { this.boardArrow.until = 0; }
  private renderBoard(ctx: CanvasRenderingContext2D) {
    const t = this.time;
    this.art.renderBack(ctx, t);
    this.boardHall.renderSeam(ctx); // Runde 30: weicher Saum Feld → Brett-Halle (über dem Brett-Hintergrund, unter Texten/Kugeln)
    this.px.spec.renderBack(ctx, t);
    // Nägel: beim Treffer ein kurzer Pixel-Blitz in der Farbe der Kugel
    for (const p of this.pegs) {
      if (!this.inView(p.x, p.y, 10)) continue;
      this.px.pegGlow(ctx, p, t);
      // Nagel-Level (nur normale Nägel): Lv 1-2 nur Farbe, ab Lv 3 heller Rand, ab Lv 4 Leuchten, Lv 5 funkelt
      const kind = p.lv && p.type === 0 && p.key ? pegKind(p.key, p.lv) : null;
      const kid = kind ? kind.name.toLowerCase() : '';
      if (kind && hasAnim('peg_kind', kid)) {
        // Runde 11 Grafik: eigene Pixel-Nägel je Art (Niete, Schraube, gefasster Knopf, Edelstein, Kristall …)
        // Schein ist im Sprite (ab Lv 4), Lv 5 bewegt sich selbst
        // Runde 27 (ruhiges Brett): Nägel gedämpft, damit Kugeln vorne stehen; beim Treffer kurz voll
        if (p.lit <= 0.3) ctx.globalAlpha = PEG_CALM;
        drawSprite(ctx, 'peg_kind', p.lit > 0.3 ? kid + '_lit' : kid, t + (p.x * 0.37 + p.y * 0.11) % 3, p.x, p.y);
        ctx.globalAlpha = 1;
      } else if (kind) {
        const col = kind.color === 'rainbow' ? PEG_RAINBOW[Math.floor(t * 3 + p.x * 0.05) % PEG_RAINBOW.length] : kind.color;
        const X = Math.round(p.x), Y = Math.round(p.y), lv = p.lv!;
        if (lv >= 4) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = lv >= 5 ? 0.12 : 0.08; // Runde 27: leises, ruhiges Glimmen statt Pulsieren
          ctx.fillStyle = col;
          pixelDisc(ctx, p.x, p.y, 4); // Runde 53 (Stil): Pixel-Scheibe statt glatter Kreis
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        }
        // eigener Pixel-Nagel in der Farbe der Art: Licht oben links, Schatten unten rechts, beim Treffer heller
        for (const [dx, dy, sh] of PEG_DISC) {
          ctx.fillStyle = sh > 0 ? '#ffffff' : sh < 0 ? '#000000' : col;
          const calm = p.lit > 0.3 ? 1 : PEG_CALM;
          ctx.globalAlpha = (sh > 0 ? 0.55 : sh < 0 ? 0.35 : 1) * calm;
          if (sh) { ctx.fillStyle = col; ctx.globalAlpha = calm; ctx.fillRect(X + dx, Y + dy, 1, 1); ctx.fillStyle = sh > 0 ? '#ffffff' : '#000000'; ctx.globalAlpha = (sh > 0 ? 0.35 : 0.35) * calm; }
          ctx.fillRect(X + dx, Y + dy, 1, 1);
        }
        ctx.globalAlpha = 1;
        if (p.lit > 0.3) { ctx.fillStyle = col; ctx.globalAlpha = 0.35 * p.lit; ctx.fillRect(X - 2, Y - 2, 4, 4); ctx.globalAlpha = 1; }
        if (lv >= 3) {
          ctx.globalAlpha = 0.5;
          ctx.fillStyle = kind.edge;
          for (const [dx, dy] of PEG_RING) ctx.fillRect(X + dx, Y + dy, 1, 1);
          ctx.globalAlpha = 1;
        }
      } else drawSprite(ctx, 'peg', this.px.pegAnim(p, this.st.pegBonus > 0), t, p.x, p.y);
    }
    ctx.globalCompositeOperation = 'lighter';
    // Leistung: Treffer-Blitze gleicher Farbe/Deckkraft (5-%-Stufen) als ein Pfad; additiv, also Reihenfolge egal
    const gb = this.pegBatch, q20 = (v: number) => Math.round(v * 20) / 20;
    for (const p of this.pegs) {
      if (p.lit <= 0 || !this.inView(p.x, p.y, 10)) continue;
      // Runde 27 (ruhiges Brett, keine grellen Blitze): kurzes, weiches Aufglimmen in Kugel-Farbe, kein Weiß
      const a = p.lit * PEG_HIT_ALPHA, X = Math.round(p.x), Y = Math.round(p.y);
      const n = 1 + Math.round((1 - p.lit) * 2), c = p.hue || '#e8c890';
      const sa = c + '|' + q20(a);
      gb.add(sa, X - 1 - n, Y - 1, 2 + 2 * n, 2);
      gb.add(sa, X - 1, Y - 1 - n, 2, 1 + n);
      gb.add(sa, X - 1, Y + 1, 2, n);
      // Runde 13: kleiner Licht-Ring, der sich vom getroffenen Nagel ausbreitet und verblasst
      if (p.lit < 0.9 && p.lit > 0.4 && !this.fxLean) {
        const rr = 3 + (1 - p.lit) * 5, ring: number[] = [];
        for (let q = 0; q < 12; q++) {
          const an = q * Math.PI / 6;
          ring.push(Math.round(p.x + Math.cos(an) * rr), Math.round(p.y + Math.sin(an) * rr), 1, 1);
        }
        gb.addShape(c + '|' + q20(0.3 * a), ring);
      }
    }
    gb.flush(ctx, st => { const j = st.lastIndexOf('|'); ctx.fillStyle = st.slice(0, j); ctx.globalAlpha = Number(st.slice(j + 1)); });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    this.art.renderBins(ctx, t);
    this.px.renderBins(ctx, t);
    this.px.renderFever(ctx, t);
    this.px.renderSlot(ctx, t);
    this.deep.renderTraps(ctx, t);
    this.art.renderBallShadows(ctx);
    // Schweif in der Farbe der Kugel: drei kleiner werdende Pixel-Tupfen gegen die Flugrichtung.
    // Runde 53 (Stil): im Welt-Raster, Ecken abgeschnitten, dunklere Töne der Kugel statt Durchsichtigkeit (vorher graue, halb durchsichtige Kästchen)
    const segs = this.fxLean ? 2 : 3;
    const tb = this.trailBatch;
    for (const b of this.balls) {
      if (b.vx * b.vx + b.vy * b.vy < 900 || !this.inView(b.x, b.y, 16)) continue;
      let col = this.px.trailColor(b, t);
      const own = !b.kind && this.s.look.trail !== 'none'; // Kugel-Schweif aus dem Gem-Laden (nur normale Kugeln)
      for (let k = 1; k <= segs; k++) {
        if (own) col = trailTint(this.s.look, k, t, b.x * 0.01) ?? col;
        const n = Math.max(1, Math.round(b.r * (1.75 - 0.5 * k)));
        const X = Math.round(b.x - b.vx * 0.026 * k - n / 2), Y = Math.round(b.y - b.vy * 0.026 * k - n / 2);
        // ab 4 Pixel Breite ohne Ecken (bei 3 gäbe das ein Kreuzchen)
        tb.addShape(shadeHex(col, own ? 1.12 - 0.12 * k : TRAIL_SHADE[k]), n >= 4 ? [X, Y + 1, n, n - 2, X + 1, Y, n - 2, 1, X + 1, Y + n - 1, n - 2, 1] : [X, Y, n, n]);
      }
    }
    tb.flush(ctx, st => { ctx.fillStyle = st; });
    for (const b of this.balls) {
      if (!this.inView(b.x, b.y, 16)) continue;
      if (b.kind === 'laterne' || b.kind === 'igel' || b.kind === 'knack') continue;
      const d = this.px.ballDraw(b, t);
      drawSprite(ctx, 'ball', d.anim, t, b.x, b.y, { smooth: true, scale: d.scale, tint: d.tint });
    }
    // Runde 48: Sonderkugeln zuletzt, damit sie im Gewimmel sichtbar bleiben
    for (const b of this.balls) if ((b.kind === 'laterne' || b.kind === 'igel') && this.inView(b.x, b.y, 16)) this.px.sonder.drawBall(ctx, b);
    this.gaeste.drawBalls(ctx);
    this.art.renderRail(ctx, t);
    this.chute.renderPile(ctx);
    this.art.renderFunnel(ctx, t);
    this.renderDropper(ctx, this.boardTop - 30);
    // Runde 15: Hover-Umriss und goldener Pfeil auch am Nagelbrett
    if (this.hover === 'board') hoverFrame(ctx, this.boardLeft - 6, this.boardTop - 34, this.boardRight + 6, this.boardBottom() + 4, t);
    if (this.boardArrowOn()) { const sc = Math.max(2, Math.min(4, Math.round((this.boardRight - this.boardLeft) / 120))); goldArrow(ctx, 0, this.boardTop - 56 - 3 * sc + Math.sin(t * 2.4) * sc, sc); }
  }
}
