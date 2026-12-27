import { glowPx } from './glow';
// Dorf: Anordnung der Gebäude, Leben im Dorf (Bewohner, Glühwürmchen, Lichterketten)
// und die Gebäude-Effekte (Kuchen-Rausch, Weckruf, Zinsen, Gratis-Packs).
import { fixMischungen, fixTraeume, MISCHUNGEN, SLIM, TRAEUME, traeumeVon, traumName, WECKEN } from '../data/schlank';
import { drawBubbleBox } from './bubble';
import { THEMES_ON } from './scenery';
import { DORF_RANG, PLATZ_RANK, RANK_DECO, decoShown, dorfRang, FLOWER_SHARE, henCount, lampEvery, pathKind } from '../data/dorfrang';
import { PLATZ_OUTLINE, PLATZ_W, withOutline, platzArt, platzColor, platzFor, type PlatzId } from './dorfplatz';
import { StripCache } from './stripcache';
import { RectBatch } from './batch';
/** Runde 14: weicher Schein eines Birnchens (Radius 4 um die Mitte 1 unter der Birne), einmal je Farbe gemalt */
const halos = new Map<string, HTMLCanvasElement>();
/** Runde 14: festes Bild einmal malen (Welt-Pixel = Bild-Pixel) und dann nur noch stempeln. paint malt bei (0, 0) = links oben. */
const stamps = new Map<string, HTMLCanvasElement>();
function stamp(ctx: CanvasRenderingContext2D, key: string, x: number, y: number, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  let cv = stamps.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    paint(cv.getContext('2d')!);
    stamps.set(key, cv);
  }
  ctx.drawImage(cv, x, y);
}
function bulbHalo(c: string): HTMLCanvasElement {
  let cv = halos.get(c);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = cv.height = 64; // 8 Welt-Pixel, 8-fach fein
  const x = cv.getContext('2d')!;
  x.scale(8, 8);
  const g = x.createRadialGradient(4, 4, 0, 4, 4, 4);
  g.addColorStop(0, c + '88'); g.addColorStop(1, c + '00');
  x.fillStyle = g; x.fillRect(0, 0, 8, 8);
  halos.set(c, cv);
  return cv;
}
import { oreTxt } from '../coins';
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { BAU_STUFEN, bauStufe, naechsteBauStufe, STUFE_NAME } from '../data/baustufe';
import { BUILD_REQ, BUILDINGS, VILLAGE_UPGRADES, buildUnlocked, erstSpaeter, floorsBuilt, HOUSE_STYLE_NAMES, HOUSE_STYLES, HOUSE_TIERS, houseFloors, houseStyle, houseStyleIn, NO_SLOT, SLOTS } from '../data/village';
import { biomeChoices, SURFACE_BIOMES } from '../data/surface';
import { fxN } from './fx';
import { UPGRADE_BY_ID } from '../data/upgrades';
import { isUnlocked } from '../data/unlocks';
import { fmt } from '../format';
import { GROUND_Y } from './field';
import type { Game } from './game';
import { VillageLife } from './villagelife';
import { PlaceLife } from './placelife';
import { FESTS, MAYPOLE, SPOTS, fmtLeft, type Carry, type JobDef } from '../data/villagelife';
import { daylight, dayPhase } from './sky';
import { BULB_COLS, bulbBreath, pathFlies } from './dorfabend';
import { bldLight, windowGlow } from './bldlight';
import { FAME_REASONS, fameCount, fameList, hallStage, STATUE_MATS, type FameWhy } from '../data/fame';
import { outlined } from './label';
import { goldArrow, hoverFrame, selectFrame } from './marks';
import { drawWindows, drawYardLife, houseGlow, type HouseView } from './houselife';
import { FUNCTION_BUILDINGS } from '../data/places';
import { holzRate, steinRate, werkOn, werkRates } from '../data/werkhof';
import { holzWidth, steinWidth } from '../data/werkplatz';
import { Werkplatz } from './werkplatz';
import { BUILD_HELP } from '../data/buildhelp';
import { zooBonusText } from '../data/zoo';
import { isMusicOn } from '../sfx';
import { currentTrack } from '../music';
import { Wheel } from './wheel';
import { ausgestellt } from '../data/ausstellung';
import { curioCount } from '../data/curios';
import { isGold } from '../data/reisen';
import { WishWell } from './wishwell';
import { denkmal, glanzTotal, MON_TIERS, MON_STAGES, MONUMENTS, monKernMult, rankOfStages, stagesDone } from '../data/denkmal';

const rnd = Math.random;
export interface EnvProp {
  kind: string; x: number; light: boolean; w: number; tier?: number;
  /** Häuser: Stockwerke über dem Erdgeschoss und Nummer (für Zufalls-Deko) */
  floors?: number; n?: number;
  /** Runde 32: echte Stockwerke (floors = sichtbare, höchstens `showCap`). */
  realFloors?: number;
  /** Runde 36: Szene eines Dorf-Platzes (dorfplatz.ts). */
  scene?: string;
  /** Runde 39: Deko, die vor dem Platz steht, solange das Dorf noch klein ist. */
  deco?: string;
  /** Gesperrter Bauplatz: Name und Bedingung */
  lockName?: string; lockText?: string;
}
/** Knopf in der Info-Blase (Runde 10: Haus-Stil, Biom-Wahl). */
export interface InfoButton { label: string; on?: boolean; act: () => void }

export interface Villager {
  x: number; tx: number; wait: number; inside: number; v: number; dir: number; variant: string; carry: Carry; phase: number; courier?: boolean;
  /** Runde 6: Job, Job-Schritt (go/work/carry, home, fest), Arbeits-Timer, Haus (Index), schläft, Nachtwächter */
  job?: JobDef; js?: string; jt?: number; home?: number; asleep?: boolean; watch?: boolean;
  /** Runde 12: Nummer (Name/Wesen in data/villagers.ts), Tagesplan (für die Karte), Hüpfer (Freude) */
  id?: number; plan?: string; hop?: number;
}
interface Fly { x0: number; y0: number; p: number; r: number }
export interface VPart { x: number; y: number; vx: number; vy: number; life: number; max: number; kind: 'bread' | 'coin' | 'steam' | 'note' | 'star' | 'dust' | 'spark' | 'chip' | 'confetti' | 'firework' | 'heart'; c?: string }

/** Runde 13: kleine Ruhe-Animationen der Bewohner (Sheet villager, je Stil mit _b/_c). */
const VILLAGER_FIDGETS = ['stretch', 'look', 'yawn', 'wave', 'hum', 'sweep'];

/** Runde 14: Denkmal-Platz: acht Sockel nebeneinander. */
const DENKMAL_GAP = 15;
const DENKMAL_W = DENKMAL_GAP * 8 + 22;
/** Breite eines Bauplatzes in Welt-Pixeln. */
const WIDTH: Record<string, number> = {
  // Runde 11: Gebäude aus env_detail sind breiter gezeichnet (bis 44 px) und brauchen etwas mehr Platz
  house: 36, tavern: 46, smithy: 46, stall: 46, plot: 36, library: 46, storehouse: 46, bakery: 46, windmill: 40,
  statue: 34, jukebox: 30, forscher: 108, winterbaum: 58, winterstand: 46, bank: 46, cardshop: 44, observatory: 42, belltower: 34, campfire: 42, well: 40, greenhouse: 38, wishwell: 30, townhall: 46, gluecksrad: 44, steinbruch: 62, saegewerk: 62, signpost: 20,
  friedhof: 64, tiergarten: 128, ruhmeshalle: 50, denkmal: DENKMAL_W, woodpile: 28, garden_patch: 30, notice_board: 18, maypole: 22, lamp: 16, sign: 16, barrel: 16, crate: 16, tree: 26, tree_round: 26, tree_blossom: 26, bench: 26, fence: 26, hausgarten: 26,
};
/** Runde 12: Abstand links und rechts eines Gebäudes mit Funktion (Platz für Pflaster und Schild). */
const YARD = 9;
/** Runde 52: Werke mit eigenem Werkplatz am Dorfrand (Prop `werkhof_stein`/`werkhof_holz`). */
const WERKE = new Set(['steinbruch', 'saegewerk']);
const WERKHOF: Record<string, string> = { werkhof_stein: 'steinbruch', werkhof_holz: 'saegewerk' };
/**
 * Runde 12: größere Fassungen der Gebäude mit Funktion (Sheet env_grand, 64x56, Boden unten), sobald die Grafik sie liefert.
 * Bis dahin die normalen 48x40-Sprites.
 */
const GRAND_W = 62;
const STUFEN = new Set<string>(BAU_STUFEN);
const grand = (kind: string) => hasSheet('env_grand') && hasAnim('env_grand', kind);
/** Farbe des Schilds je Gebäude (Runde 12). */
const SIGN_COLOR: Record<string, string> = {
  campfire: '#ff8a3c', tavern: '#e0a040', well: '#6ab8ff', bakery: '#ffcf8a', smithy: '#c8c8e0', stall: '#ff7aa8',
  storehouse: '#c8a070', belltower: '#ffd166', library: '#9a8aff', windmill: '#f0f0d0', bank: '#ffd166', cardshop: '#ff9ad0',
  observatory: '#9fe0ff', greenhouse: '#7ae07a', wishwell: '#8ad0ff', townhall: '#ff6a6a', gluecksrad: '#ff5f6d', steinbruch: '#b8b0c8', saegewerk: '#d89a5a', friedhof: '#b9a7e8', tiergarten: '#7ad07a',
};
/** Runde 49: linke obere Ecke der drei Regal-Fächer im Bild `forscher` */
const REGAL_FACH: [number, number][] = [[15, 9], [4, 34], [25, 34]];
const LIT = /jukebox|forscher|lamp|house|tavern|smithy|campfire|bakery|library|cardshop|observatory|bank|belltower|storehouse|stall|greenhouse|townhall|wishwell|gluecksrad|steinbruch|saegewerk/;
/** Runde 39: Huhn (Blick nach rechts), Umriss kommt automatisch. w Körper, d Flügel, r Kamm, b Schnabel, e Auge, y Beine. */
const HEN_ART: Record<string, string[]> = {
  walk: ['.....r.', '....web', 'ww.www.', 'wwddww.', '.wwww..', '..y.y..'],
  peck: ['.......', 'w......', 'wwwww..', 'wwddwwr', '.wwwweb', '..y.y..'],
  sit: ['.......', '.....r.', '....web', 'ww.www.', 'wwddww.', '.wwww..'],
};
const DECOR = ['lamp', 'tree', 'barrel', 'tree_round', 'bench', 'crate', 'lamp', 'tree_blossom', 'fence', 'sign', 'tree'];
const SPOT_KINDS = new Set(['woodpile', 'garden_patch', 'notice_board', 'maypole', 'signpost']);
/** Runde 11: Schornsteine in den Sprites aus env_detail (dx zur Mitte, y über dem Boden). */
const DETAIL_CHIMNEY: Record<string, [number, number]> = { tavern: [12, -38], smithy: [0, -39], bakery: [10, -39] };
const NEW_KINDS = new Set(['library', 'storehouse', 'bakery', 'windmill', 'bank', 'cardshop', 'observatory', 'belltower', 'greenhouse', 'wishwell', 'townhall']);

export class Village {
  props: EnvProp[] = [];
  half = 0;
  /** Tempo-Faktor (Kuchen-Rausch) und Schadens-Faktor (Weckruf) für die Krümel. */
  speedMult = 1;
  dmgMult = 1;
  private key = '';
  villagers: Villager[] = [];
  private flies: Fly[] = [];
  parts: VPart[] = [];
  /** Runde 6: Jobs, Tag/Nacht-Alltag, Dorffeste */
  life = new VillageLife(this);
  rushT = 0;
  private bellT = 0;
  private bellRing = 0;
  /** Stockwerke je Haus beim letzten Layout (für die Bau-Animation) */
  private floorMem = new Map<number, number>();
  private buildFx: { x: number; top: number; t: number }[] = [];

  /** Runde 13: Besucher, Tauben, Kerzen und mehr an Tiergarten, Ruhmeshalle und Friedhof (nur Optik) */
  places: PlaceLife;
  /** Runde 15: Glücksrad */
  wheel: Wheel;
  well: WishWell;
  constructor(private g: Game) {
    this.places = new PlaceLife(g); this.wheel = new Wheel(g); this.well = new WishWell(g);
    const L = (id: string) => this.L(id);
    this.werkplatz = new Werkplatz({ get time() { return g.time; }, level: L, get state() { return g.s; }, pal: part => g.surface?.pal(part) });
  }
  /** Runde 52: Werkplätze von Steinbruch und Sägewerk (nur Optik) */
  private werkplatz: Werkplatz;
  /** Aufbau der Ruhmeshalle (für das Orts-Leben). */
  hallInfo() { return hallParts(this.g.s); }
  get game() { return this.g; }
  /** Erz-Faktor während eines Dorffests. */
  get oreBoost() { return this.life.ore; }

  private L(id: string) { return this.g.s.upgrades[id] || 0; }
  /** Runde 39: Dorf-Rang 0-5 (nur Optik, siehe data/dorfrang.ts). */
  rang = 0;
  private seenRang = -1;
  private calcRang(): number {
    const s = this.g.s;
    if (!isUnlocked(s, 'dorf')) return 0;
    const force = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('dorfrang') : null;
    if (force !== null && force !== '') return Math.max(0, Math.min(DORF_RANG.length - 1, Number(force) | 0));
    return dorfRang({ houses: this.L('house'), buildings: BUILDINGS.filter(b => this.L(b) > 0).length, kern: s.kern.count | 0, depth: s.run.maxDepth || 0 });
  }
  private find(kind: string) { return this.props.find(p => p.kind === kind); }

  /** Gebäude abwechselnd links und rechts vom Schacht; nur Gebautes rückt zusammen, außen je ein Baufeld. */
  layout(): boolean {
    const f = this.g.field, L = (id: string) => this.L(id);
    const s = this.g.s;
    const winter = this.g.winter.on && isUnlocked(s, 'dorf');
    const ur = SLIM && s.kern.count >= WECKEN; // schlanke Fassung: der wache Ur-Krümel wohnt neben der Statue
    const key = `${winter ? 'w|' : ''}${ur ? 'u|' : ''}${ur && s.kern.ende ? 'a|' : ''}${this.hatForscher() ? 'f|' : ''}${f.cols}|${f.shaftX0}|${L('house')}|${L('houselvl')}|${floorsBuilt(L)}|${BUILDINGS.map(b => L(b) + (buildUnlocked(b, s) ? 'u' : '')).join(',')}|${this.g.monsters.hasGraveyard()}|${this.g.zoo.hasGarden()}|${isUnlocked(s, 'dorf')}|${(s.village.fests || 0) > 0}|${isUnlocked(s, 'ruhm')}|${hallStage(s)}|${Math.min(3, fameCount(s))}|${JSON.stringify(s.home?.styles ?? {})}|${s.kern.count > 0}|${isUnlocked(s, 'denkmal')}|${THEMES_ON.on ? this.g.surface?.biome?.id : '-'}`;
    if (key === this.key) return false;
    this.key = key;
    const used = this.g.houses.map(h => h.used);
    this.g.houses = [];
    this.props = [{ kind: 'shaft', x: (f.shaftX0 + f.shaftX1) / 2, light: true, w: 0 }];
    const cur = [f.shaftX0 - 6, f.shaftX1 + 6];
    // Runde 12: Krümel-Statue gleich neben dem Schacht (von Anfang an da): hier gibt es die Arbeiter-Upgrades
    { const w = WIDTH.statue; this.props.push({ kind: 'statue', x: cur[1] + w / 2, light: true, w }); cur[1] += w; }
    if (ur) { const w = this.g.headless ? 80 : 126; this.props.push({ kind: 'urkruemel', x: cur[1] + w / 2, light: true, w }); cur[1] += w; }
    if (ur && s.kern.ende && !this.g.headless) { const w = 78; this.props.push({ kind: 'urandenken', x: cur[1] + w / 2, light: true, w }); cur[1] += w; }
    // Runde 13: Musik-Box links neben dem Schacht, sobald es ein Dorf gibt (Stücke wählen, sperren, Zufall)
    if (isUnlocked(s, 'dorf')) { const w = WIDTH.jukebox; this.props.push({ kind: 'jukebox', x: cur[0] - w / 2, light: true, w }); cur[0] -= w; }
    // Runde 49: Forscherhaus daneben, sobald es Reisen oder den ersten kuriosen Fund gibt
    if (this.hatForscher()) { const w = WIDTH.forscher; this.props.push({ kind: 'forscher', x: Math.round(cur[0] - w / 2), light: true, w }); cur[0] -= w; }
    // Runde 45: Winterfest-Baum und Punsch-Bude links neben dem Schacht
    if (winter) for (const kind of ['winterbaum', ...(L('house') > 0 ? ['winterstand'] : [])]) { const w = WIDTH[kind]; this.props.push({ kind, x: Math.round(cur[0] - w / 2), light: true, w }); cur[0] -= w; }
    let d = 0, n = 0, houseN = 0;
    const tier = L('houselvl');
    const floors = houseFloors(L('house'), floorsBuilt(L));
    let locked: string | null = null;
    let lastPlatz = -99, nPlatz = 0;
    const place = (side: number, kind: string, extra: Partial<EnvProp> = {}) => {
      const si = side < 0 ? 0 : 1, w = extra.w ?? (kind === 'ruhmeshalle' ? hallParts(s).w : grand(kind) ? GRAND_W : WIDTH[kind.replace(/_[a-c]$/, '')] ?? WIDTH[kind] ?? 26);
      const x = cur[si] + side * w / 2;
      cur[si] += side * w;
      this.props.push({ kind, x, light: LIT.test(kind), w, ...extra });
      return x;
    };
    const next: string[] = [];
    const edge = typeof document !== 'undefined' && !this.g.headless; // Bot (ohne Seite): altes Dorf, siehe unten
    for (const b of SLOTS) {
      if (NO_SLOT.has(b)) continue;
      const built = b === 'house' ? houseN < L('house') : L(b) > 0;
      if (!built) {
        // nächstes Baufeld: ein Haus oder ein Gebäude, das man schon sehen kann
        const def = UPGRADE_BY_ID[b];
        const seen = b === 'house' ? houseN === L('house') && houseN < (def?.max ?? 99) : def && s.totals.ore >= def.unlockOre;
        // Baupläne: noch gesperrte Gebäude zeigen einen Bauplatz mit Schloss (nur das nächste)
        if (b !== 'house' && !buildUnlocked(b, s)) { if (!locked || (erstSpaeter(locked, s) && !erstSpaeter(b, s))) locked = b; continue; }
        if (seen && next.length < 2 && !next.includes(b)) next.push(b);
        if (b === 'house') houseN++;
        continue;
      }
      // Runde 52 (Wunsch der Person): Steinbruch und Sägewerk stehen ganz außen (siehe unten); Seite und Deko der
      // anderen Gebäude bleiben, wie sie waren, damit alte Dörfer nicht durcheinandergeraten. Nur mit Grafik: ohne
      // Grafik (Bot) bleibt das alte Dorf, sonst ändern sich die Wege der Dorf-Jobs und das Bot-Ergebnis
      if (edge && WERKE.has(b)) { n++; d++; continue; }
      const side = n++ % 2 ? 1 : -1;
      // Runde 20: vor manchen Häusern ein kleiner Hausgarten statt Deko (gleiche Breite, nichts verschiebt sich)
      const deco = DECOR[d++ % DECOR.length];
      const garden = b === 'house' && houseN >= 2 && WIDTH[deco] === 26 && hashN(houseN * 11 + 1) % 3 === 0;
      // Runde 36: selten ein kleiner Szenen-Platz je Biom (Brunnen, Marktstand, Holzstapel …), gleiche Breite wie die Deko
      const platz = !garden && b === 'house' && WIDTH[deco] === PLATZ_W && THEMES_ON.on ? platzFor(houseN, this.g.surface?.biome?.id, hashN, lastPlatz, nPlatz) : null;
      if (platz) { place(side, 'dorfplatz', { scene: platz, deco }); lastPlatz = houseN; nPlatz++; }
      else place(side, garden ? 'hausgarten' : deco);
      if (b === 'house') {
        const kind = 'house_' + HOUSE_STYLES[this.styleOf(houseN)];
        const fl = floors[houseN] ?? 0;
        // Runde 32 (Wunsch der Person: keine schmalen Hochhaus-Türme): höchstens 1-3 Stockwerke sichtbar (fest je Haus),
        // die übrigen zeigt der Dachaufbau (Gaube, Türmchen, Doppel-Schornstein)
        const cap = showCap(houseN, kind);
        const x = place(side, kind, { tier, floors: Math.min(fl, cap), realFloors: fl, n: houseN });
        const before = this.floorMem.get(houseN);
        if (before !== undefined && fl > before) this.buildFx.push({ x, top: -this.houseTop(kind, Math.min(fl, cap)), t: 1.4 });
        this.floorMem.set(houseN, fl);
        this.g.houses.push({ x, used: used[this.g.houses.length] ?? 0 });
        houseN++;
      } else {
        // Runde 12: Gebäude mit Funktion bekommen einen eigenen Platz (Pflaster, Schild) mit Abstand zu den Wohnhäusern
        cur[side < 0 ? 0 : 1] += side * YARD;
        place(side, b);
        cur[side < 0 ? 0 : 1] += side * YARD;
      }
    }
    // Runde 5: vor der Freischaltung "Dorf" keine Bauplätze, nur der Schacht und ein paar Bäume
    const dorf = isUnlocked(s, 'dorf');
    if (dorf) for (let k = 0; k < next.length; k++) place(n++ % 2 ? 1 : -1, 'plot');
    if (dorf && locked) place(n++ % 2 ? 1 : -1, 'plot_locked', { lockName: UPGRADE_BY_ID[locked]?.name ?? locked, lockText: BUILD_REQ[locked]?.text ?? '' });
    // Ruhmeshalle (Runde 8): Ehrenplatz für besondere Krümel, links neben den Gebäuden
    if (isUnlocked(s, 'ruhm')) place(-1, 'ruhmeshalle');
    // Runde 14: Denkmal-Platz (Endgame-Ziele), rechts neben den Gebäuden
    if (isUnlocked(s, 'denkmal')) place(1, 'denkmal');
    // Friedhof (Runde 3): nach dem ersten Krümel, den ein Monster erwischt hat, am linken Dorfrand
    if (this.g.monsters.hasGraveyard()) place(-1, 'friedhof');
    // Tiergarten (Runde 4): ab 50 m als Vorgeschmack, nach dem ersten befreiten Tier mit Tieren, am rechten Dorfrand
    if (this.g.zoo.hasGarden()) place(1, 'tiergarten');
    // Runde 6: Anlaufstellen ohne Upgrade (Holzplatz, Schwarzes Brett, Gemüsebeet) und der Maibaum nach dem ersten Fest
    if (dorf) {
      const hs = L('house');
      let side = 1;
      for (const sp of SPOTS) if (hs >= sp.minHouses) { place(side, sp.kind); side = -side; }
      if ((s.village.fests || 0) > 0) place(-1, MAYPOLE.kind);
    }
    // Runde 10: Wegweiser nach dem ersten Kernbruch – hier wählt man, wohin das Dorf zieht
    if (dorf && s.kern.count > 0) place(1, 'signpost');
    // Runde 52: Steinbruch ganz links, Sägewerk ganz rechts, je mit einem Werkplatz nach außen, der mit der Stufe wächst
    if (edge && L('steinbruch') > 0) {
      cur[0] -= YARD; place(-1, 'steinbruch'); cur[0] -= 2;
      place(-1, 'werkhof_stein', { w: steinWidth(L('steinbruch')), light: false });
    }
    if (edge && L('saegewerk') > 0) {
      cur[1] += YARD; place(1, 'saegewerk'); cur[1] += 2;
      place(1, 'werkhof_holz', { w: holzWidth(L('saegewerk')), light: false });
    }
    place(-1, 'tree'); place(1, 'tree_round');
    place(-1, 'tree_blossom'); place(1, 'tree');
    this.half = Math.max(-cur[0], cur[1]) + 10;
    this.spawnLife();
    return true;
  }

  private spawnLife() {
    // Runde 5: Bewohner gibt es erst, wenn es Häuser gibt (vorher: woher sollten sie kommen?)
    const built = BUILDINGS.filter(b => this.L(b) > 0 && !NO_SLOT.has(b)).length;
    const houses = this.L('house');
    const want = houses ? Math.min(32, 1 + houses + Math.floor(built / 2)) : 0;
    const variants = ['', '_b', '_c'];
    while (this.villagers.filter(v => !v.courier).length < want) {
      const x = this.randomSpot();
      const id = this.villagers.filter(v => !v.courier).length;
      this.villagers.push({ id, x, tx: x, wait: rnd() * 3, inside: 0, v: 9 + rnd() * 7, dir: 1, variant: variants[Math.floor(rnd() * 3)], carry: '', phase: rnd() * 6 });
    }
    this.life.assign();
    this.flies = [];
    for (const p of this.props) if (p.kind.startsWith('tree')) for (let k = 0; k < 2; k++) this.flies.push({ x0: p.x, y0: -14 - rnd() * 14, p: rnd() * 10, r: 6 + rnd() * 10 });
  }

  private randomSpot(): number {
    const doors = this.props.filter(p => p.kind !== 'shaft' && p.w >= 26 && !(p.kind in WERKHOF));
    if (!doors.length) return (rnd() - 0.5) * 100;
    return doors[Math.floor(rnd() * doors.length)].x + (rnd() - 0.5) * 8;
  }

  // ---------------- Effekte ----------------
  update(dt: number) {
    const g = this.g, vs = g.st.village, T = g.s.village;
    this.checkPlans();
    this.layout();
    // Runde 39: Dorf-Rang (nur Optik, darum nicht im Bot)
    if (!g.headless) {
      this.rang = this.calcRang();
      if (this.seenRang >= 0 && this.rang > this.seenRang) {
        const R = DORF_RANG[this.rang];
        g.rewards?.toast({ text: `Das Dorf wird schöner: ${R.name}`, sub: R.text, color: '#ffd36a', life: 6, quiet: SLIM && g.s.kern.count > 0 }); // jeder Lauf baut das Dorf neu auf, ab Lauf 2 nur in den Verlauf
      }
      this.seenRang = this.rang;
      this.checkBauStufen();
    }
    for (const b of this.buildFx) {
      b.t -= dt;
      if (rnd() < dt * 20) this.parts.push({ x: b.x + (rnd() - 0.5) * 24, y: b.top + rnd() * 6, vx: (rnd() - 0.5) * 20, vy: -10 - rnd() * 10, life: 0.8, max: 0.8, kind: 'dust' });
    }
    this.buildFx = this.buildFx.filter(b => b.t > 0);
    // Runde 13: aus der Musik-Box schweben Noten, solange Musik läuft (nur Optik, nicht im Bot)
    if (!g.headless && isMusicOn() && currentTrack()) {
      const jb = this.props.find(p => p.kind === 'jukebox');
      if (jb && Math.random() < dt * 1.4) this.parts.push({ x: jb.x + (Math.random() - 0.5) * 10, y: -38, vx: 0, vy: -9 - Math.random() * 5, life: 2.2, max: 2.2, kind: 'note' });
    }
    // Kuchen-Rausch: die Bäckerei verteilt Kuchen, alle Krümel arbeiten doppelt so schnell
    if (vs.rushEvery > 0) {
      T.rush = (T.rush || 0) + dt;
      if (T.rush >= vs.rushEvery) { T.rush = 0; this.rush(vs.rushDur); }
    }
    if (this.rushT > 0) this.rushT -= dt;
    this.life.update(dt);
    this.places.update(dt);
    this.speedMult = (this.rushT > 0 ? 2 : 1) * this.life.speed;
    // Weckruf: Glockenturm weckt alle und macht sie kurz wütend stark
    if (vs.bellEvery > 0) {
      T.bell = (T.bell || 0) + dt;
      if (T.bell >= vs.bellEvery) { T.bell = 0; this.bell(); }
    }
    if (this.bellT > 0) this.bellT -= dt;
    this.bellRing = Math.max(0, this.bellRing - dt);
    this.dmgMult = (this.bellT > 0 ? vs.bellMult : 1) * this.life.dmg;
    // Zinsen aus der Schatzkammer
    if (vs.bankPct > 0) {
      T.bank = (T.bank || 0) + dt;
      if (T.bank >= vs.bankEvery) { T.bank = Math.min(T.bank - vs.bankEvery, vs.bankEvery); this.interest(); }
    }
    // Runde 34: Steinbruch und Sägewerk machen von selbst Baumaterial (Rest wird mitgenommen, stimmt auch bei dt = 0,2 s)
    this.werke(dt);
    this.well.update(dt); // Runde 47: Wunschbrunnen
    // Kartenladen: ab und zu ein Gratis-Pack
    if (vs.packEveryMin > 0) {
      T.pack = (T.pack || 0) + dt;
      if (T.pack >= vs.packEveryMin * 60) { T.pack = 0; this.freePack(); }
    }
    // Runde 15: Glücksrad lädt Drehungen auf und dreht
    this.wheel.update(dt);
    this.updateLife(dt);
  }

  /** Neue Baupläne: einmal ein Banner, wenn ein Gebäude freigeschaltet wird. */
  private planT = 0;
  private checkPlans() {
    const g = this.g, s = g.s;
    if ((this.planT -= 1) > 0) return; // nicht jedes Bild prüfen
    this.planT = 30;
    let fresh: string | null = null;
    for (const id of Object.keys(BUILD_REQ)) {
      const k = 'plan_' + id;
      if (s.village[k] || !buildUnlocked(id, s)) continue;
      s.village[k] = 1;
      // beim Laden keine Banner-Flut; vor dem Dorf still merken (Runde 14: sonst ein Dutzend Meldungen über ein Dorf, das es noch nicht gibt)
      if (s.totals.playSec > 5 && isUnlocked(s, 'dorf')) fresh = id;
    }
    if (!fresh) return;
    const name = UPGRADE_BY_ID[fresh]?.name ?? fresh;
    g.banner = { text: `Bauplan: ${name}`, sub: 'neu im Dorf freigeschaltet', life: 2.8, color: '#ffd9a0', keep: true, quiet: SLIM && s.kern.count > 0 }; // ab Lauf 2 kennt man sie: nur in den Verlauf
    g.emit('stats');
  }

  /** Höhe eines Hauses über dem Boden (bis zur Dachspitze). */
  houseTop(kind: string, floors: number): number {
    const st = kind.slice(-1), P = HOUSE_LOOK[st] ?? HOUSE_LOOK.a;
    const sprite = hasSheet('house_parts') && hasAnim('house_parts', 'house_base_' + st);
    return sprite ? 16 * (floors + 2) : P.base + floors * P.storey + P.roofH;
  }
  /** Wo Rauch und Zzz über einem Gebäude starten (y relativ zum Boden, negativ). */
  topY(p: EnvProp): number {
    if (p.kind.startsWith('house_')) return -this.houseTop(p.kind, p.floors ?? 0) - this.roofExtraH(p) - 8;
    if (p.kind === 'statue') return -44;
    if (p.kind === 'urkruemel' || p.kind === 'urandenken') return -72;
    if (p.kind === 'winterbaum') return -82;
    if (p.kind === 'forscher') return -64;
    if (p.kind === 'tiergarten') return -54; // Runde 53: Sterne und Pfeil über Bläschen und Bonus-Zeile
    if (p.kind === 'gluecksrad') return -56;
    const bb = this.bauBild(p);
    if (bb) return bb[2] * 2;
    if (grand(p.kind)) return -56;
    return -40 - (p.tier ? 14 : 0);
  }
  /** Runde 11: Schornstein der detailreichen Gebäude (env_detail), versetzt zur Mitte und y relativ zum Boden. */
  chimney(p: EnvProp): [number, number] {
    const bb = this.bauBild(p), detail = bb ? bb[0] === 'env_detail' : hasSheet('env_detail') && hasAnim('env_detail', p.kind);
    const c = detail ? DETAIL_CHIMNEY[p.kind] : undefined;
    return c ?? [6, this.topY(p) + 6];
  }
  topAt(x: number): number {
    const p = this.props.find(q => q.x === x);
    return p ? this.topY(p) : -38;
  }

  /** Sekunden bis zum nächsten Ereignis eines Gebäudes (für Anzeigen), sonst -1. */
  timeLeft(kind: 'rush' | 'bell' | 'bank' | 'pack'): number {
    const vs = this.g.st.village, T = this.g.s.village;
    const every = kind === 'rush' ? vs.rushEvery : kind === 'bell' ? vs.bellEvery : kind === 'bank' ? (vs.bankPct > 0 ? vs.bankEvery : 0) : vs.packEveryMin * 60;
    return every > 0 ? Math.max(0, every - (T[kind] || 0)) : -1;
  }

  rush(dur: number) {
    this.rushT = dur;
    const b = this.find('bakery');
    const sx = (this.g.field.shaftX0 + this.g.field.shaftX1) / 2;
    if (b) {
      for (let k = 0; k < 14; k++) {
        const tx = sx + (rnd() - 0.5) * 40, t = 0.9 + rnd() * 0.5;
        this.parts.push({ x: b.x, y: -22, vx: (tx - b.x) / t, vy: -90 - rnd() * 40, life: t, max: t, kind: 'bread' });
      }
      this.g.float(b.x, GROUND_Y - 40, 'Kuchen-Rausch!', '#ffcf7a', 9);
    }
    this.g.float(sx, GROUND_Y - 28, `${fmt(dur)} s doppeltes Tempo`, '#ffe0b0', 7);
    for (const k of this.g.krumel) if (k.mode === 'work' && rnd() < 0.3) this.g.sparkle(k.x, k.y - 4, 2);
  }

  /** Runde 15: kleine Feier (Sterne und Münzen) an einem Ort im Dorf, y relativ zum Boden. Nur Optik. */
  burst(x: number, y: number, n: number) {
    for (let k = 0; k < fxN(n); k++) this.parts.push({ x: x + (rnd() - 0.5) * 8, y, vx: (rnd() - 0.5) * 70, vy: -50 - rnd() * 60, life: 1.3, max: 1.3, kind: k % 3 ? 'star' : 'coin' });
  }

  private bell() {
    const g = this.g;
    this.bellT = 6;
    this.bellRing = 1.6;
    let woke = 0;
    for (const k of g.krumel) {
      if (k.mode === 'work' && k.rest > 0 && !k.placing) { k.rest = 0; woke++; }
      else if (k.mode === 'sleep' && k.rest > 0.4) { k.rest = 0.4; woke++; }
    }
    const b = this.find('belltower');
    if (b) {
      for (let k = 0; k < 5; k++) this.parts.push({ x: b.x + (rnd() - 0.5) * 10, y: -34, vx: (rnd() - 0.5) * 30, vy: -20 - rnd() * 15, life: 1.6, max: 1.6, kind: 'note' });
      g.float(b.x, GROUND_Y - 46, woke ? `BIMM! ${woke} geweckt` : 'BIMM!', '#ffe9a8', 8);
    }
  }

  private interest() {
    const g = this.g, vs = g.st.village;
    const gain = Math.min(g.s.ore * vs.bankPct, Math.max(1, g.s.oreRate) * vs.bankCapSec);
    if (gain < 1) return;
    const b = this.find('bank');
    const x = b ? b.x : 0;
    g.addOre(gain, x, GROUND_Y - 20, true);
    for (let k = 0; k < 16; k++) this.parts.push({ x, y: -20, vx: (rnd() - 0.5) * 70, vy: -60 - rnd() * 50, life: 1.2, max: 1.2, kind: 'coin' });
    g.float(x, GROUND_Y - 44, `+${fmt(gain)} Zinsen`, '#ffd76a', 8);
  }

  /** Runde 10: Stil eines Hauses – selbst gewählt (bleibt über den Kernbruch) oder der feste Zufall. */
  styleOf(i: number): number {
    const v = this.g.s.home?.styles?.[i];
    return typeof v === 'number' && v >= 0 && v < HOUSE_STYLES.length ? v : THEMES_ON.on ? houseStyleIn(i, this.g.surface?.biome?.id) : houseStyle(i);
  }
  setStyle(i: number, st: number | null) {
    const s = this.g.s;
    s.home = s.home ?? {};
    const m = { ...(s.home.styles ?? {}) };
    if (st === null) delete m[i]; else m[i] = ((st % HOUSE_STYLES.length) + HOUSE_STYLES.length) % HOUSE_STYLES.length;
    s.home.styles = m;
    this.layout();
    const p = this.props.find(q => q.n === i && q.kind.startsWith('house_'));
    if (p) this.buildFx.push({ x: p.x, top: -this.houseTop(p.kind, p.floors ?? 0), t: 0.8 });
  }

  private freePack() {
    const g = this.g;
    g.s.packs++;
    g.emit('pack');
    g.banner = { text: 'Gratis-Pack!', sub: 'der Kartenladen hat dir eins zurückgelegt', life: 2.8, color: '#9fe8ff' };
    const shop = this.find('cardshop');
    if (shop) {
      // ein Bote läuft mit dem Pack zum Schacht
      const sx = (g.field.shaftX0 + g.field.shaftX1) / 2;
      this.villagers.push({ x: shop.x, tx: sx, wait: 0, inside: 0, v: 26, dir: 1, variant: '_b', carry: 'pack', phase: 0, courier: true });
      for (let k = 0; k < 10; k++) this.parts.push({ x: shop.x, y: -24, vx: (rnd() - 0.5) * 60, vy: -40 - rnd() * 40, life: 1, max: 1, kind: 'star' });
    }
  }

  private updateLife(dt: number) {
    const t = this.g.time;
    for (const v of this.villagers) {
      v.phase += dt;
      if (v.inside > 0) { if (!v.asleep) v.inside -= dt; continue; }
      const dx = v.tx - v.x;
      if (!v.courier && this.life.step(v, dt, Math.abs(dx) < 1)) {
        const ddx = v.tx - v.x;
        // Runde 16 (Fehler „Emotes beim Fest verbuggt“): im Kreistanz wandert das Ziel jedes Bild ein Stück weiter.
        // Nah dran rastet der Tänzer ein, sonst springt er jedes Bild zwischen Lauf- und Tanz-Bild hin und her.
        if (v.js === 'fest' && Math.abs(ddx) < 4) { if (Math.abs(ddx) > 0.05) v.dir = Math.sign(ddx); v.x = v.tx; continue; }
        if (Math.abs(ddx) >= 1) {
          v.dir = Math.sign(ddx);
          const sp = v.v * (this.rushT > 0 ? 1.6 : 1) * (v.carry ? 0.8 : 1) * (v.js === 'fest' || v.js === 'home' ? 2.5 : 1);
          v.x += Math.sign(ddx) * Math.min(Math.abs(ddx), sp * dt);
        }
        continue;
      }
      if (Math.abs(dx) < 1) {
        if (v.courier) { v.wait = -1; continue; }
        v.wait -= dt;
        if (v.wait <= 0) {
          // manchmal ins Haus gehen, dann weiter zum nächsten Ziel, ab und zu mit Brot, Buch oder Münze
          if (rnd() < 0.35) v.inside = 2 + rnd() * 5;
          // Runde 12: Tagesablauf (Lieblingsort, Freund besuchen, Feierabend am Feuer), sonst irgendwohin
          const plan = this.life.idleTarget(v);
          v.tx = plan ?? this.randomSpot();
          v.wait = 1 + rnd() * 4;
          const near = this.props.find(p => Math.abs(p.x - v.x) < 12)?.kind;
          v.carry = near === 'bakery' ? 'bread' : near === 'library' ? 'book' : near === 'bank' ? 'coin' : rnd() < 0.7 ? '' : v.carry;
        }
      } else {
        v.dir = Math.sign(dx);
        v.x += Math.sign(dx) * Math.min(Math.abs(dx), v.v * dt * (this.rushT > 0 ? 1.6 : 1));
      }
    }
    this.villagers = this.villagers.filter(v => !(v.courier && v.wait < 0));
    // Dampf aus der Bäckerei, Rauch aus der Schmiede-Esse
    const bakery = this.find('bakery');
    if (bakery && rnd() < dt * (this.rushT > 0 ? 8 : 2)) this.parts.push({ x: bakery.x + 8, y: -30, vx: (rnd() - 0.5) * 4, vy: -8 - rnd() * 4, life: 2.2, max: 2.2, kind: 'steam' });
    for (const p of this.parts) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'bread' || p.kind === 'coin' || p.kind === 'chip') p.vy += 220 * dt;
      else if (p.kind === 'firework' || p.kind === 'spark') { p.vy += 40 * dt; p.vx *= 1 - dt * 1.5; }
      else if (p.kind === 'confetti') { p.vy = Math.min(p.vy + 60 * dt, 14); p.vx = p.vx * (1 - dt * 2) + Math.sin(t * 3 + p.y) * 0.5; }
      if ((p.kind === 'chip' || p.kind === 'confetti') && p.y > -1) { p.y = -1; p.vy = 0; p.vx = 0; }
      if (p.kind === 'note') p.vx = Math.sin(t * 6 + p.y) * 12;
      if (p.kind === 'heart') { p.vx *= 1 - dt * 2; p.vy *= 1 - dt * 0.8; }
    }
    this.parts = this.parts.filter(p => p.life > 0);
  }

  // ---------------- Zeichnen ----------------
  /** Zeichnet ein Gebäude mit Sprite oder Platzhalter. false = nicht zuständig (Game zeichnet es). ctx steht auf Bodenhöhe. */
  drawProp(ctx: CanvasRenderingContext2D, p: EnvProp, dark: boolean): boolean {
    // Runde 12: Gebäude mit Funktion heben sich ab (eigener gepflasterter Platz, Schild), Statue für die Arbeiter
    // Runde 39: kleines Dorf = weniger Kleinkram; dafür Gras und Steinchen am Platz
    if (RANK_DECO.has(p.kind) && isUnlocked(this.g.s, 'dorf') && !decoShown(this.rang, hash01(p.x * 0.77 + 3))) { this.drawTuft(ctx, p.x); return true; }
    if (p.kind === 'dorfplatz' && this.rang < PLATZ_RANK) return this.drawPlatzDeco(ctx, p);
    if (p.kind in WERKHOF) { this.drawWerkhof(ctx, p); return true; }
    const fn = FUNCTION_BUILDINGS.includes(p.kind) && p.kind !== 'tiergarten';
    if (fn) this.drawYard(ctx, p);
    if (p.kind === 'statue') this.drawStatue(ctx, p);
    if (p.kind === 'jukebox') this.drawJukebox(ctx, p);
    if (p.kind === 'forscher') this.drawForscher(ctx, p);
    if (p.kind === 'urandenken') { drawSprite(ctx, 'urfest', this.g.urfest.on ? 'torte' : 'andenken', this.g.time, Math.round(p.x), -41); return true; }
    if (p.kind === 'urkruemel') { // sein Bett: Kopfteil, er selbst, Fußteil mit Kuchentisch (Sheet `urplatz`)
      const x = Math.round(p.x), pose = dark && !this.g.urfest.on ? 'schlaf' : this.g.time % 17 < 0.4 ? 'blinzel' : 'wach';
      drawSprite(ctx, 'urplatz', 'hinten', 0, x, -41);
      drawSprite(ctx, 'urkruemel', pose, this.g.time, x, -35);
      drawSprite(ctx, 'urplatz', 'vorn', 0, x, -41);
      const na = 1 - daylight(dayPhase(this.g.time));
      if (na > 0.1) for (const s of [-1, 1]) { glowPx(ctx, x + s * 53, -37, 26, 'warm', 0.5 * na); this.g.ambience.lights.push([x + s * 45, -36, 62 * na]); }
      this.g.ambience.lights.push([x, -40, 60]);
      return true;
    }
    const done = p.kind === 'statue' || p.kind === 'jukebox' || p.kind === 'forscher' || this.drawPropInner(ctx, p, dark);
    if (done) { this.drawGlanz(ctx, p); this.drawHint(ctx, p); }
    return done;
  }

  /**
   * Runde 52b (Wunsch der Person: Gebäude sollen sich beim Aufwerten richtig verändern): Bild-Stufe I–III aus der
   * Ausbau-Stufe (`data/baustufe.ts`). Gibt Sheet, Animation und y der Mitte (über dem Boden) zurück, oder null,
   * wenn das Gebäude keine Stufen hat. I = schlichte 48x40-Fassung, II = große, III = Pracht (64x72).
   */
  bauBild(p: EnvProp, anim = p.kind): [string, string, number] | null {
    if (!STUFEN.has(p.kind) || !grand(p.kind)) return null;
    const st = this.bauStufeOf(p.kind);
    if (st === 3 && hasAnim('env_pracht', anim)) return ['env_pracht', anim, -36];
    if (st === 1) {
      for (const sh of ['env_detail', 'env_wide']) if (hasAnim(sh, anim)) return [sh, anim, -20];
    }
    return hasAnim('env_grand', anim) ? ['env_grand', anim, -28] : null;
  }
  bauStufeOf(kind: string): 1 | 2 | 3 {
    const lvl = this.g.s.upgrades[kind] || 0;
    const max = VILLAGE_UPGRADES.find(u => u.id === kind)?.max ?? 10;
    return bauStufe(lvl, max);
  }
  /** Bild-Stufe gestiegen: Konfetti am Gebäude und eine Meldung (nur mit Grafik, nur nach einem Kauf). */
  private bauSeen = new Map<string, number>();
  private checkBauStufen() {
    for (const kind of BAU_STUFEN) {
      const lvl = this.g.s.upgrades[kind] || 0;
      if (!lvl) { this.bauSeen.delete(kind); continue; }
      const st = this.bauStufeOf(kind), was = this.bauSeen.get(kind);
      this.bauSeen.set(kind, st);
      if (was !== undefined && st > was && this.find(kind)) {
        this.placeParty(kind, '#ffd166', st === 3);
        const name = VILLAGE_UPGRADES.find(u => u.id === kind)?.name ?? kind;
        this.g.rewards?.toast({ text: st === 3 ? `${name}: Prachtbau!` : `${name} ausgebaut!`, sub: st === 3 ? 'Stufe III, mit Türmchen' : 'Stufe II, jetzt groß', color: '#ffd166' });
      }
    }
  }

  /** Runde 15: welches Gebäude zu einem Ort-Schlüssel der Upgrade-Leiste gehört (statue, homes, Gebäude-Art). */
  private propFor(key: string): EnvProp | undefined {
    if (key === 'homes') return this.props.find(q => q.kind.startsWith('house_') && q.n === 0);
    return this.find(key);
  }
  /**
   * Runde 17: Welt-Rechteck eines Orts für die Kamera nach einem Kauf (x0, y0, x1, y1). 'newhouse' = das
   * zuletzt gebaute Wohnhaus. Mit etwas Dorf drumherum, damit man sieht, wo es steht.
   */
  placeRect(key: string): [number, number, number, number] | null {
    const p = key === 'newhouse'
      ? this.props.filter(q => q.kind.startsWith('house_')).reduce<EnvProp | undefined>((a, q) => (!a || (q.n ?? 0) > (a.n ?? 0) ? q : a), undefined)
      : this.propFor(key);
    if (!p) return null;
    // Runde 52: bei den Werken gehört der Werkplatz dazu (dort sieht man, was die Stufe gebracht hat)
    const yard = WERKE.has(key) ? this.find(key === 'steinbruch' ? 'werkhof_stein' : 'werkhof_holz') : undefined;
    if (yard) { const a = Math.min(p.x - p.w / 2, yard.x - yard.w / 2), b = Math.max(p.x + p.w / 2, yard.x + yard.w / 2); return [a - 20, GROUND_Y - 70, b + 20, GROUND_Y + 14]; }
    const w = Math.max(p.w ?? 30, 40);
    return [p.x - w * 1.6, GROUND_Y + this.topY(p) - 24, p.x + w * 1.6, GROUND_Y + 14];
  }
  /** Ort-Schlüssel eines Gebäudes (Gegenstück zu propFor). */
  private keyOf(p: EnvProp): string {
    return p.kind.startsWith('house_') ? (p.n === 0 ? 'homes' : '') : p.kind;
  }

  /**
   * Runde 15: Upgrade-Meilenstein oder neues Gebäude: Konfetti und Sterne steigen am Gebäude auf. Nur Optik
   * (wird nur aus der Upgrade-Leiste aufgerufen, nie vom Bot).
   */
  placeParty(key: string, color = '#ffd166', big = false) {
    const p = this.propFor(key);
    if (!p) return;
    const y0 = this.topY(p) + 10;
    const cols = [color, '#fff3c8', color, '#ffffff'];
    const n = fxN(big ? 36 : 20);
    for (let k = 0; k < n; k++) this.parts.push({ x: p.x + (rnd() - 0.5) * (p.w ?? 30) * 0.8, y: y0 - rnd() * 8, vx: (rnd() - 0.5) * 50, vy: -35 - rnd() * 40, life: 2, max: 2, kind: 'confetti', c: cols[k % cols.length] });
    for (let k = 0; k < fxN(big ? 10 : 5); k++) this.parts.push({ x: p.x + (rnd() - 0.5) * 24, y: y0 - rnd() * 10, vx: (rnd() - 0.5) * 16, vy: -12 - rnd() * 12, life: 1.6, max: 1.6, kind: 'star' });
    this.glanzGlow.set(this.keyOf(p), 2.5);
  }
  /** Runde 15: kurzer warmer Schein über den Sternen nach einem Meilenstein (klingt weich ab, kein Blinken). */
  private glanzGlow = new Map<string, number>();

  /**
   * Runde 15: Glanz-Sterne über einem Ort (1-5): je mehr Meilensteine seine Upgrades erreicht haben, desto mehr
   * und edlere Sterne (Bronze, Silber, Gold, Kristall). Der goldene Pfeil sitzt dann etwas höher.
   */
  private drawGlanz(ctx: CanvasRenderingContext2D, p: EnvProp) {
    const key = this.keyOf(p);
    const n = key ? this.g.placeGlanz?.get(key) ?? 0 : 0;
    if (!n) return;
    const col = n >= 5 ? '#7ef0ff' : n >= 4 ? '#ffd166' : n >= 3 ? '#d4dcf0' : '#e09a5a';
    const x0 = Math.round(p.x - (n * 6 - 1) / 2), y = Math.round(this.topY(p) + (p.kind === 'statue' ? -5 : 2));
    let gl = this.glanzGlow.get(key) ?? 0;
    if (gl > 0) { gl = Math.max(0, gl - 1 / 60); this.glanzGlow.set(key, gl); }
    for (let i = 0; i < n; i++) {
      const sx = x0 + i * 6;
      // sanftes Wippen nacheinander, kein Aufblitzen
      const sy = y + Math.round(Math.sin(this.g.time * 1.6 + i * 0.7) * 0.6);
      drawGlanzStar(ctx, sx, sy, col);
    }
    if (gl > 0) {
      ctx.globalAlpha = Math.min(0.5, gl * 0.25);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = col;
      ctx.fillRect(x0 - 2, y - 3, n * 6 + 3, 9);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  }

  /** Runde 12: Pflaster-Platz und Schild mit Farbe des Gebäudes. Nur Optik. */
  /** Runde 52: Werkplatz neben Steinbruch (links) bzw. Sägewerk (rechts); Kante am Gebäude = innere Seite des Props. */
  private drawWerkhof(ctx: CanvasRenderingContext2D, p: EnvProp) {
    if (!this.werkplatz.ready()) return;
    if (p.kind === 'werkhof_stein') this.werkplatz.drawStein(ctx, Math.round(p.x + p.w / 2));
    else this.werkplatz.drawHolz(ctx, Math.round(p.x - p.w / 2));
  }
  private drawYard(ctx: CanvasRenderingContext2D, p: EnvProp) {
    // Runde 14 (Leistung): Platz und Schild sind fest, darum einmal je Art und Breite als Bild gemalt
    const half = Math.round(p.w / 2) + YARD - 2;
    stamp(ctx, `yard|${p.kind}|${half}`, Math.round(p.x) - half - 1, -14, half * 2 + 2, 16, c => this.paintYard(c, p, half, 1));
  }
  private paintYard(ctx: CanvasRenderingContext2D, p: EnvProp, half: number, x0: number) {
    ctx.translate(0, 14);
    ctx.fillStyle = '#4a4260'; ctx.fillRect(x0, -1, half * 2, 2);
    ctx.fillStyle = '#6e6688';
    for (let k = 1; k < half * 2 - 1; k += 3) ctx.fillRect(x0 + k, -1, 2, 1);
    ctx.fillStyle = '#2a2238'; ctx.fillRect(x0, 1, half * 2, 1);
    // Schild an einem Pfosten links vom Gebäude
    const c = SIGN_COLOR[p.kind] ?? '#ffd166', sx = x0 + 2;
    ctx.fillStyle = '#5a3e2a'; ctx.fillRect(sx, -12, 1, 11);
    ctx.fillStyle = '#2a1a10'; ctx.fillRect(sx - 3, -14, 8, 6);
    ctx.fillStyle = '#8a5a3a'; ctx.fillRect(sx - 2, -13, 6, 4);
    ctx.fillStyle = c; ctx.fillRect(sx, -12, 2, 2);
  }

  /** Runde 12: Krümel-Statue (Stein, ab 5 Krümel Bronze, ab 15 Gold) auf großem Sockel mit goldenem Schild. */
  private drawStatue(ctx: CanvasRenderingContext2D, p: EnvProp) {
    const x = Math.round(p.x), n = this.g.crewSize();
    const mat = n >= 15 ? 'gold' : n >= 5 ? 'bronze' : 'stone';
    // Runde 47: Statue und Sockel aus einem Bild (vorher das kleine Figürchen doppelt so groß gezogen)
    const art = hasAnim('kstatue', mat);
    if (art) drawSprite(ctx, 'kstatue', mat, 0, x, -28);
    else {
    ctx.fillStyle = '#3a3450'; ctx.fillRect(x - 15, -3, 30, 3);
    ctx.fillStyle = '#5a5478'; ctx.fillRect(x - 15, -3, 30, 1);
    ctx.fillStyle = '#4a4466'; ctx.fillRect(x - 11, -13, 22, 10);
    ctx.fillStyle = '#6e6890'; ctx.fillRect(x - 11, -13, 22, 1); ctx.fillRect(x - 11, -13, 1, 10);
    ctx.fillStyle = '#2a2440'; ctx.fillRect(x + 10, -12, 1, 9);
    ctx.fillStyle = '#c89a38'; ctx.fillRect(x - 6, -10, 12, 4);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 5, -9, 10, 2);
    if (hasAnim('fame_statue', mat)) drawSprite(ctx, 'fame_statue', mat, this.g.time, x, -13 - 22, { scale: 2 });
    else { ctx.fillStyle = mat === 'gold' ? '#ffd166' : mat === 'bronze' ? '#c8824a' : '#9a92b0'; ctx.fillRect(x - 8, -33, 16, 20); }
    }
    // Runde 15: Arbeiter-Meilensteine sieht man an der Statue: Lorbeer am Schild (ab 3 Glanz-Sternen), Krone (ab 4)
    const gl = this.g.placeGlanz?.get('statue') ?? 0;
    const ly = art ? -2 : 0; // das Schild sitzt am neuen Sockel etwas höher
    if (gl >= 3) {
      ctx.fillStyle = '#2f6a3a'; ctx.fillRect(x - 9, ly - 11, 2, 6); ctx.fillRect(x + 7, ly - 11, 2, 6);
      ctx.fillStyle = '#5fbf5a'; ctx.fillRect(x - 10, ly - 10, 2, 1); ctx.fillRect(x - 9, ly - 8, 2, 1); ctx.fillRect(x + 8, ly - 10, 2, 1); ctx.fillRect(x + 7, ly - 8, 2, 1);
      ctx.fillStyle = '#9fe38a'; ctx.fillRect(x - 10, ly - 10, 1, 1); ctx.fillRect(x + 9, ly - 10, 1, 1);
    }
    if (gl >= 4) {
      const cx = art ? x - 2 : x, cy = art ? -39 : -42, c = gl >= 5 ? '#7ef0ff' : '#ffd166';
      ctx.fillStyle = '#1a0f2c'; ctx.fillRect(cx - 5, cy - 3, 11, 5);
      ctx.fillStyle = c; ctx.fillRect(cx - 4, cy - 1, 9, 2); ctx.fillRect(cx - 4, cy - 2, 1, 1); ctx.fillRect(cx, cy - 2, 1, 1); ctx.fillRect(cx + 4, cy - 2, 1, 1);
      ctx.fillStyle = '#ff6fb4'; ctx.fillRect(cx, cy - 1, 1, 1);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 4, cy - 1, 1, 1);
    }
    // sanfter Glanz (wird langsam hell und wieder dunkel, kein Aufblitzen)
    const sh = mat === 'gold' ? Math.pow(Math.max(0, Math.sin(this.g.time * 0.8)), 6) : 0;
    if (sh > 0.02) { ctx.globalAlpha = sh; ctx.fillStyle = '#ffffff'; const gx = art ? x - 8 : x + 5, gy = art ? -36 : -33; ctx.fillRect(gx, gy - 1, 1, 1); ctx.fillRect(gx - 1, gy, 3, 1); ctx.fillRect(gx, gy + 1, 1, 1); ctx.globalAlpha = 1; }
  }

  /** Runde 13: Musik-Box (Platte dreht sich, solange Musik läuft; sonst gedimmt). */
  /** Runde 49: steht das Forscherhaus schon? */
  hatForscher() { const s = this.g.s; return isUnlocked(s, 'dorf') && (SLIM ? s.kern.count > 0 && (curioCount(s) > 0 || !!s.helden?.length) : isUnlocked(s, 'expedition') || curioCount(s) > 0); }
  forscherX(): number | null { return this.props.find(p => p.kind === 'forscher')?.x ?? null; }
  /** Forscherhaus: Regal mit den ausgestellten Kuriositäten links, Haus rechts, wartende Kisten vor der Tür. */
  private drawForscher(ctx: CanvasRenderingContext2D, p: EnvProp) {
    const x = Math.round(p.x), s = this.g.s, t = this.g.time;
    if (!hasSheet('forscher')) return;
    drawSprite(ctx, 'forscher', 'idle', t, x, -30);
    ausgestellt(s.curio).forEach((id, i) => {
      const [fx, fy] = REGAL_FACH[i];
      if (hasAnim('curio', id)) drawSprite(ctx, 'curio', id, t, x - 52 + fx + 8, -59 + fy + 8);
    });
    // wartende Kisten: höchstens vier sichtbar, dahinter die Zahl
    const k = s.reise.kisten, n = Math.min(4, k.length);
    for (let i = 0; i < n; i++) drawSprite(ctx, 'forscher_ding', isGold(k[i]) ? 'kiste_gold' : 'kiste', 0, x + [34, 46, 2, 40][i], i === 3 ? -19 : -8, { frame: 0 });
    if (n) {
      const gold = k.some(isGold), a = 0.16 + 0.08 * Math.sin(t * 1.6);
      ctx.globalAlpha = a; ctx.fillStyle = gold ? '#ffd166' : '#ffb870';
      ctx.fillRect(x + 27, -4, 27, 4); ctx.fillRect(x + 24, -2, 33, 2);
      ctx.globalAlpha = 1;
    }
  }

  private drawJukebox(ctx: CanvasRenderingContext2D, p: EnvProp) {
    const x = Math.round(p.x), on = isMusicOn() && !!currentTrack();
    if (hasAnim('jukebox', 'play')) { drawSprite(ctx, 'jukebox', on ? 'play' : 'off', this.g.time, x, -20); return; }
    ctx.fillStyle = '#a86e43'; ctx.fillRect(x - 11, -34, 22, 34);
    ctx.fillStyle = '#1c1230'; ctx.fillRect(x - 7, -28, 14, 12);
    ctx.fillStyle = '#ff4fb4'; ctx.fillRect(x - 1, -23, 2, 2);
  }

  /** Runde 29: angeklicktes Gebäude (solange die Info-Blase offen ist): Art und Nummer, Häuser nur über die Nummer. */
  picked: { kind: string; n?: number } | null = null;
  private pickedProp(): EnvProp | null {
    const k = this.picked;
    if (!k) return null;
    if (k.kind.startsWith('house_')) return this.props.find(q => q.kind.startsWith('house_') && q.n === k.n) ?? null;
    return this.props.find(q => q.kind === k.kind && q.n === k.n) ?? this.props.find(q => q.kind === k.kind) ?? null;
  }

  /** Runde 29: aus welchem Sheet ein Gebäude gezeichnet wird (Sheet, Anim, Mitte-y relativ zum Boden). */
  lightSrc(p: EnvProp): [string, string, number] | null {
    const bb = this.bauBild(p);
    if (bb) return bb;
    if (grand(p.kind)) return ['env_grand', p.kind, -28];
    if (hasSheet('env_detail') && hasAnim('env_detail', p.kind)) return ['env_detail', p.kind, -20];
    return null;
  }
  /** Runde 29: Laternchen am Schild-Pfosten (siehe paintYard), Welt-x und y relativ zum Boden. */
  signLamp(p: EnvProp): [number, number] {
    const half = Math.round(p.w / 2) + YARD - 2;
    return [Math.round(p.x) - half + 8, -9];
  }
  /** Runde 29: Fenster der Gebäude glühen abends sanft nach, Laternchen am Schild (jedes Bild, über den festen Teilen). */
  drawBuildingGlow(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const t = this.g.time, wg = windowGlow(daylight(dayPhase(t)));
    for (const p of this.props) {
      if (!FUNCTION_BUILDINGS.includes(p.kind) || p.kind === 'tiergarten' || p.x < x0 - 40 || p.x > x1 + 40) continue;
      const src = this.lightSrc(p), L = src && bldLight(src[0], src[1]);
      if (L) {
        const op = ctx.globalCompositeOperation;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.38 * wg * (0.94 + 0.06 * Math.sin(t * 0.8 + p.x));
        ctx.drawImage(L.mask, Math.round(p.x - L.fw / 2), Math.round(src![2] - L.fh / 2));
        ctx.globalCompositeOperation = op;
        ctx.globalAlpha = 1;
      }
      // Laternchen: Bügel, Gehäuse, warmes Licht (abends heller)
      const [lx, ly] = this.signLamp(p);
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(lx - 2, ly - 3, 1, 1); ctx.fillRect(lx - 1, ly - 2, 3, 4);
      ctx.fillStyle = '#1a0f2c'; ctx.fillRect(lx - 1, ly + 2, 3, 1);
      ctx.globalAlpha = 0.55 + 0.45 * wg;
      ctx.fillStyle = '#ffd38a'; ctx.fillRect(lx, ly - 1, 1, 2);
      ctx.globalAlpha = 1;
    }
  }

  /** Runde 15: goldene Ecken um den Ort unter der Maus (nach allen Props gezeichnet). Runde 29: Rahmen ums gewählte Gebäude. */
  drawHover(ctx: CanvasRenderingContext2D) {
    const sel = this.pickedProp();
    if (sel) {
      const half = Math.max(8, Math.round(sel.w / 2) + 1);
      selectFrame(ctx, sel.x - half, this.topY(sel) - 4, sel.x + half, 2, this.g.time);
    }
    const p = this.g.hover;
    if (p === sel) return;
    if (!p || p === 'board' || !this.props.includes(p)) return;
    const half = Math.max(8, Math.round(p.w / 2) - 1);
    hoverFrame(ctx, p.x - half, this.topY(p) - 3, p.x + half, 2, this.g.time);
  }

  /** Runde 12: goldener Pfeil über einem Ort, an dem gerade etwas kaufbar ist (sanft auf und ab, kein Blinken). */
  private drawHint(ctx: CanvasRenderingContext2D, p: EnvProp) {
    const h = this.g.placeHints;
    if (!h || !h.size) return;
    const key = p.kind.startsWith('house_') ? (p.n === 0 ? 'homes' : '') : p.kind === 'plot' ? 'plot' : p.kind;
    if (!key || !(h.get(key)! > 0)) return;
    const up = this.g.placeGlanz?.get(this.keyOf(p)) ? 7 : 0; // Runde 15: Platz für die Glanz-Sterne
    goldArrow(ctx, p.x, this.topY(p) - 2 - up + Math.sin(this.g.time * 2.4 + p.x) * 1.5);
  }

  private drawPropInner(ctx: CanvasRenderingContext2D, p: EnvProp, dark: boolean): boolean {
    const t = this.g.time;
    // Runde 34: Steinbruch und Sägewerk sind nur animiert, wenn sie laufen
    if ((p.kind === 'steinbruch' || p.kind === 'saegewerk') && grand(p.kind)) {
      const on = werkOn(this.g.s, p.kind);
      drawSprite(ctx, 'env_grand', on ? p.kind : p.kind + '_still', t + p.x * 0.01, p.x, -28, { pal: this.g.surface?.pal('building') });
      return true;
    }
    const bb = this.bauBild(p);
    if (bb) {
      const ring = p.kind === 'belltower' && this.bellRing > 0;
      const bloom = p.kind === 'greenhouse' && this.life.fest;
      const alt = ring ? this.bauBild(p, 'belltower_ring') : bloom ? this.bauBild(p, 'greenhouse_bloom') : null;
      const [sh, anim, y] = alt ?? bb;
      drawSprite(ctx, sh, anim, (p.kind === 'windmill' && this.rushT > 0 ? t * 2 : t) + p.x * 0.01, p.x, y, { pal: this.g.surface?.pal('building') });
      return true;
    }
    if (grand(p.kind)) {
      const ring = p.kind === 'belltower' && this.bellRing > 0 && hasAnim('env_grand', 'belltower_ring');
      drawSprite(ctx, 'env_grand', ring ? 'belltower_ring' : p.kind, (p.kind === 'windmill' && this.rushT > 0 ? t * 2 : t) + p.x * 0.01, p.x, -28, { pal: this.g.surface?.pal('building') });
      return true;
    }
    if (p.kind.startsWith('house_')) {
      this.drawHouse(ctx, p, dark && !this.life.litHome(p.x));
      this.drawRoofExtra(ctx, p, dark && !this.life.litHome(p.x));
      this.drawTier(ctx, p, dark);
      // Runde 15: Fensterlicht, Bewohner am Fenster, Wäsche, Gärtner, Balkon (nur Optik)
      const hv = this.houseView(p, dark);
      if (hv) { drawWindows(ctx, hv); drawYardLife(ctx, hv); }
      return true;
    }
    if (p.kind === 'winterbaum' || p.kind === 'winterstand') { this.g.winter.drawProp(ctx, p); return true; }
    if (p.kind === 'plot_locked') { this.drawLockedPlot(ctx, p); return true; }
    if (p.kind === 'gluecksrad') { this.wheel.draw(ctx, p, this.g.surface?.pal('building')); return true; }
    // Runde 11 (Polish): großer Förderturm über dem Schacht, Seilscheiben drehen sich
    if (p.kind === 'shaft' && hasSheet('env_shaft')) { drawSprite(ctx, 'env_shaft', 'tower', t, p.x, -42); return true; }
    if (p.kind === 'friedhof') { this.g.monsters.drawGraveyard(ctx, p); return true; }
    if (p.kind === 'tiergarten') { this.g.zoo.drawGarden(ctx, p.x); return true; }
    if (p.kind === 'ruhmeshalle') { this.drawHall(ctx, p); return true; }
    if (p.kind === 'denkmal') { this.drawDenkmal(ctx, p, dark); return true; }
    if (SPOT_KINDS.has(p.kind)) { this.drawSpot(ctx, p); return true; }
    if (p.kind === 'hausgarten') { this.drawHomeGarden(ctx, p); return true; }
    if (p.kind === 'dorfplatz') { this.drawPlatz(ctx, p); return true; }
    // Runde 11 (Polish): detailreiche Fassungen der Gebäude, 48x40, Boden unten
    if (hasSheet('env_detail') && hasAnim('env_detail', p.kind)) {
      const ring = p.kind === 'belltower' && this.bellRing > 0 && hasAnim('env_detail', 'belltower_ring');
      const tt = p.kind === 'windmill' && this.rushT > 0 ? t * 2 : t;
      drawSprite(ctx, 'env_detail', ring ? 'belltower_ring' : p.kind, tt + p.x * 0.01, p.x, -20, { pal: this.g.surface?.pal('building') });
      return true;
    }
    if (!NEW_KINDS.has(p.kind)) return false;
    // Runde 10 (Grafik): breite Gebäude (Gewächshaus, Wunschbrunnen, Rathaus) im Sheet env_wide, 48x40, Boden unten
    if (hasSheet('env_wide') && hasAnim('env_wide', p.kind)) {
      const anim = p.kind === 'greenhouse' && this.life.fest && hasAnim('env_wide', 'greenhouse_bloom') ? 'greenhouse_bloom' : p.kind;
      drawSprite(ctx, 'env_wide', anim, t + p.x * 0.01, p.x, -20, { pal: this.g.surface?.pal('building') });
      return true;
    }
    const ring = p.kind === 'belltower' && this.bellRing > 0 && hasAnim('env', 'belltower_ring');
    if (hasSheet('env') && hasAnim('env', p.kind)) {
      drawSprite(ctx, 'env', ring ? 'belltower_ring' : p.kind, t + p.x * 0.01, p.x, -16);
      if (p.kind === 'windmill' && hasAnim('env', 'windmill_blades')) drawSprite(ctx, 'env', 'windmill_blades', t * (this.rushT > 0 ? 2 : 1), p.x, -16);
      else if (p.kind === 'windmill') this.drawBlades(ctx, p.x, -24);
      return true;
    }
    this.drawFallback(ctx, p.kind, p.x);
    return true;
  }

  /**
   * Runde 11 (Polish): Plausch. Stehen zwei Bewohner ohne Arbeit nebeneinander, erzählen sie sich abwechselnd etwas:
   * kleine Sprechblase mit Herz, Note, Münze, Stern, Blume oder Punkten. Nur Optik.
   */
  private drawChat(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const t = this.g.time;
    if (this.life.fest) { this.drawFestChat(ctx, x0, x1); return; }
    const idle = this.villagers.filter(v => v.inside <= 0 && !v.asleep && !v.job && !v.courier && v.js !== 'fest' && Math.abs(v.tx - v.x) < 1 && v.x > x0 - 10 && v.x < x1 + 10);
    if (idle.length < 2) return;
    idle.sort((a, b) => a.x - b.x);
    for (let i = 0; i + 1 < idle.length; i++) {
      const a = idle[i], b = idle[i + 1];
      if (b.x - a.x > 14 || b.x - a.x < 3) continue;
      const seed = hash01(Math.round(a.phase * 100) + Math.round(b.phase * 37));
      const q = t / 2.6 + seed * 5, slot = Math.floor(q), f = q - slot;
      if (f > 0.7) continue;
      const who = slot % 2 ? a : b;
      this.drawBubble(ctx, Math.round(who.x), -22 - Math.round(Math.sin(f * Math.PI) * 1), Math.floor(hash01(slot + seed * 13) * 6), Math.min(1, f * 8, (0.7 - f) * 8));
      i++; // ein Bewohner plauscht nur mit einem Nachbarn
    }
  }

  /**
   * Runde 16 (Fehler-Fix): beim Fest kein Plausch (die Tänzer stehen nie still, die Blasen sprangen jedes Bild hin und her).
   * Stattdessen zeigt ab und zu ein Tänzer eine Freude-Blase (Herz, Note, Stern), fest je Bewohner und Zeitfenster,
   * die mit ihm mitwandert und mithüpft. Nur Optik, kein Zufall.
   */
  private drawFestChat(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const t = this.g.time, ICONS = [0, 1, 3];
    for (const v of this.villagers) {
      if (v.js !== 'fest' || v.inside > 0 || v.id === undefined || v.x < x0 - 10 || v.x > x1 + 10) continue;
      if (Math.abs(v.tx - v.x) >= 1) continue; // läuft noch zum Festplatz
      const seed = hash01(v.id * 7.31 + 2);
      const q = t / 3.2 + seed * 9, slot = Math.floor(q), f = q - slot;
      if (f > 0.75 || hash01(slot * 13.7 + v.id * 3.1) > 0.2) continue;
      const icon = ICONS[Math.floor(hash01(slot + v.id * 5.3) * ICONS.length) % ICONS.length];
      this.drawBubble(ctx, Math.round(v.x), -22 - this.life.lift(v) - Math.round(Math.sin(f * Math.PI)), icon, Math.min(1, f * 8, (0.75 - f) * 8));
    }
  }

  private drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number, icon: number, a: number) {
    ctx.globalAlpha = a;
    drawBubbleBox(ctx, x - 4, y, 9, 6);
    const P = (dx: number, dy: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x + dx, y + dy, 1, 1); };
    if (icon === 0) { for (const [dx, dy] of [[-2, 1], [-1, 1], [1, 1], [2, 1], [-2, 2], [-1, 2], [0, 2], [1, 2], [2, 2], [-1, 3], [0, 3], [1, 3], [0, 4]]) P(dx, dy, '#ff4fb4'); }
    else if (icon === 1) { for (const [dx, dy] of [[1, 1], [1, 2], [1, 3], [2, 1], [-1, 3], [0, 3], [-1, 4], [0, 4]]) P(dx, dy, '#7d3cd0'); }
    else if (icon === 2) { for (const [dx, dy] of [[-1, 1], [0, 1], [1, 1], [-2, 2], [2, 2], [-2, 3], [2, 3], [-1, 4], [0, 4], [1, 4]]) P(dx, dy, '#d08a2a'); P(-1, 2, '#ffd04d'); P(0, 2, '#ffd04d'); P(1, 2, '#ffd04d'); P(-1, 3, '#ffd04d'); P(0, 3, '#ffd04d'); P(1, 3, '#ffd04d'); }
    else if (icon === 3) { for (const [dx, dy] of [[0, 1], [-2, 2], [-1, 2], [0, 2], [1, 2], [2, 2], [-1, 3], [0, 3], [1, 3], [-1, 4], [1, 4]]) P(dx, dy, '#ffd04d'); }
    else if (icon === 4) { for (const [dx, dy] of [[0, 1], [-1, 2], [1, 2], [0, 3]]) P(dx, dy, '#ff8a4c'); P(0, 2, '#fff3a8'); P(0, 4, '#4f9e70'); P(1, 4, '#4f9e70'); }
    else { P(-2, 3, '#7a84ad'); P(0, 3, '#7a84ad'); P(2, 3, '#7a84ad'); }
    ctx.globalAlpha = 1;
  }

  /** Runde 11 (Polish): Dorfbäume aus env_tree, drei Varianten je Art (fest je Platz), gespiegelt, je Biom umgefärbt. */
  drawTree(ctx: CanvasRenderingContext2D, p: EnvProp): boolean {
    const v = Math.floor(hash01(p.x * 0.73 + 3) * 3), anim = `${p.kind}_${v}`;
    if (!hasSheet('env_tree') || !hasAnim('env_tree', anim)) return false;
    const kind = p.kind as 'tree' | 'tree_round' | 'tree_blossom';
    drawSprite(ctx, 'env_tree', anim, this.g.time + hash01(p.x) * 7, p.x, -24, { flip: hash01(p.x * 1.7 + 11) < 0.5, pal: this.g.surface?.pal(kind) });
    return true;
  }

  /**
   * Runde 11 (Polish): gepflasterter Dorfweg im Gras, vom äußersten Gebäude links bis rechts (nicht über dem Schacht).
   * Steine fest je Platz, mal größer, mal kleiner, mit Fugen, Moos und Gras am Rand. ctx steht auf Bodenhöhe.
   */
  drawPath(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    if (!isUnlocked(this.g.s, 'dorf')) return;
    let a = Infinity, b = -Infinity;
    for (const p of this.props) {
      if (p.kind === 'shaft' || p.kind.startsWith('tree') || p.kind === 'friedhof' || p.kind === 'tiergarten' || p.kind in WERKHOF) continue;
      a = Math.min(a, p.x - p.w / 2); b = Math.max(b, p.x + p.w / 2);
    }
    if (!(b > a)) return;
    const f = this.g.field, s0 = f.shaftX0 - 2, s1 = f.shaftX1 + 2;
    // vor der Ruhmeshalle: helle Marmorplatten und ein roter Teppich
    const hall = this.find('ruhmeshalle');
    const h0 = hall ? hall.x - hall.w / 2 + 4 : 0, h1 = hall ? hall.x + hall.w / 2 - 4 : 0;
    const hx = hall ? Math.round(hall.x + hallParts(this.g.s).off) : 0;
    // Runde 14 (Leistung): der Weg steht still, darum einmal in Kacheln malen statt jedes Bild ~2500 Rechtecke
    const pk = pathKind(this.rang), fl = FLOWER_SHARE[this.rang] ?? 0, bio = this.g.surface?.biome?.id ?? 'tal';
    this.pathCache.draw(ctx, Math.max(a, x0) - 8, Math.min(b, x1) + 8, `${a}|${b}|${s0}|${s1}|${h0}|${h1}|${hx}|${pk}|${fl}|${bio}|${this.rang >= 5}`,
      (c, xa, xb) => {
        if (pk <= 1) this.paintTrail(c, a, b, s0, s1, pk, xa, xb);
        else this.paintPath(c, a, b, s0, s1, hall ? [h0, h1, hx] : null, xa, xb, pk === 3 ? (this.rang >= 5 ? 0.13 : 0.07) : 0);
        if (fl > 0) this.paintFlowers(c, a, b, s0, s1, fl, bio, xa, xb);
      });
  }
  private pathCache = new StripCache(-3, 7);
  /** Malt die Wegsteine von a bis b; gezeichnet wird nur, was zwischen xa und xb liegt (die Steinfolge bleibt gleich). */
  private paintPath(ctx: CanvasRenderingContext2D, a: number, b: number, s0: number, s1: number, hall: [number, number, number] | null, xa: number, xb: number, mosaic = 0) {
    const [h0, h1, hx] = hall ?? [0, 0, 0];
    const to = Math.ceil(b);
    let x = Math.floor(a);
    // Steine reihen sich aneinander: Breite 3-6 px, je Platz fest
    while (x < to) {
      if (x > xb) break;
      if (hall && x + 6 > h0 && x < h1) {
        if (x + 6 < xa) { x += 6; continue; }
        const m = Math.floor((x - h0) / 6) % 2;
        ctx.fillStyle = '#5a5070'; ctx.fillRect(x, 0, 6, 3);
        ctx.fillStyle = m ? '#cfc6e0' : '#b9b0cc'; ctx.fillRect(x, 0, 5, 2);
        ctx.fillStyle = '#efe8fa'; ctx.fillRect(x, 0, 4, 1);
        x += 6;
        continue;
      }
      const w = 3 + Math.floor(hash01(Math.floor(x) * 0.91 + 4) * 4);
      if (x + w > s0 && x < s1) { x = s1; continue; }
      // Runde 39: ab Rang 4 liegt ab und zu ein Mosaik-Stein (Sonne) im Pflaster
      if (mosaic > 0 && Math.min(x - a, b - x) > 20 && hash01(Math.floor(x / 7) * 3.7 + 1) < mosaic && x + 7 >= xa) {
        this.paintMosaic(ctx, x);
        x += 7;
        continue;
      }
      // zu den Enden hin lückenhafter (Weg läuft aus)
      const edge = Math.min(x - a, b - x);
      const r = hash01(x * 1.31 + 9);
      if ((edge > 14 || r < edge / 14) && x + w >= xa) {
        const tone = r < 0.33 ? '#8c8198' : r < 0.66 ? '#7a6f88' : '#9a8ea4';
        const h = r > 0.5 ? 2 : 3;
        ctx.fillStyle = '#3e3448'; ctx.fillRect(x, 0, w, h + 1);                     // Fuge/Schatten
        ctx.fillStyle = tone; ctx.fillRect(x, 0, w - 1, h);
        ctx.fillStyle = '#b4a8bc'; ctx.fillRect(x, 0, Math.max(1, w - 2), 1);       // Licht von oben
        ctx.fillStyle = 'rgba(30,20,40,0.35)'; ctx.fillRect(x + w - 2, 1, 1, h - 1); // Schatten rechts
        if (r > 0.86) { ctx.fillStyle = '#4f7a5a'; ctx.fillRect(x + w - 1, 0, 1, 1); } // Moos in der Fuge
      }
      x += w;
    }
    if (hall) {
      ctx.fillStyle = '#ffd166'; ctx.fillRect(hx - 5, 0, 10, 2);
      ctx.fillStyle = '#a8304e'; ctx.fillRect(hx - 4, 0, 8, 2);
      ctx.fillStyle = '#d04a6a'; ctx.fillRect(hx - 4, 0, 8, 1);
    }
  }

  // ---------------- Runde 39: Dorf wächst mit dem Spielstand (nur Optik) ----------------
  /** Rang 0-1: Trampelpfad (Erde) bzw. Kiesweg (Kies mit einzelnen Steinen). */
  private paintTrail(ctx: CanvasRenderingContext2D, a: number, b: number, s0: number, s1: number, kind: number, xa: number, xb: number) {
    const x0 = Math.max(Math.floor(a), Math.floor(xa)), x1 = Math.min(Math.ceil(b), Math.ceil(xb));
    for (let x = x0; x < x1; x++) {
      if (x >= s0 && x < s1) continue;
      const edge = Math.min(x - a, b - x), r = hash01(x * 1.73 + 5);
      if (edge < 14 && r > edge / 14) continue; // läuft zu den Enden aus
      if (kind === 0) {
        // Erde, mal schmaler, mal breiter; ab und zu ein Grasbüschel mitten im Pfad
        // Runde 39b: heller, staubiger Lehm mit dunkler Unterkante, damit der Pfad auf dem dunklen Boden zu sehen ist
        const w = r < 0.2 ? 2 : 3;
        ctx.fillStyle = '#3a2c30'; ctx.fillRect(x, w - 1, 1, 1);                    // Schatten unten
        ctx.fillStyle = r < 0.5 ? '#8a7060' : '#967a68'; ctx.fillRect(x, 0, 1, w - 1);
        if (r > 0.7) { ctx.fillStyle = '#b0967e'; ctx.fillRect(x, 0, 1, 1); }       // Staub im Licht
        if (r > 0.95) { ctx.fillStyle = '#4f7a5a'; ctx.fillRect(x, -1, 1, 1); }     // Grasbüschel im Pfad
        else if (r < 0.05) { ctx.fillStyle = '#5a4a48'; ctx.fillRect(x, 1, 1, 1); } // Fußtapfe
      } else {
        // Kies: graue Körnchen, dazwischen kleine flache Steine
        ctx.fillStyle = r < 0.5 ? '#5a5064' : '#655a70'; ctx.fillRect(x, 0, 1, 3);
        if (r > 0.6) { ctx.fillStyle = '#8c8198'; ctx.fillRect(x, (r * 7 | 0) % 3, 1, 1); }
        if (hash01(Math.floor(x / 9) * 2.3 + 7) < 0.35 && x % 9 < 4) {
          ctx.fillStyle = '#3e3448'; ctx.fillRect(x, 0, 1, 3);
          ctx.fillStyle = '#8c8198'; ctx.fillRect(x, 0, 1, 2);
          if (x % 9 < 3) { ctx.fillStyle = '#b4a8bc'; ctx.fillRect(x, 0, 1, 1); }
        }
      }
    }
  }

  /** Rang 4+: kleiner Mosaik-Stein (Sonne) im Pflaster, 7 px breit. */
  private paintMosaic(ctx: CanvasRenderingContext2D, x: number) {
    ctx.fillStyle = '#3e3448'; ctx.fillRect(x, 0, 7, 4);
    ctx.fillStyle = '#9a8ea4'; ctx.fillRect(x, 0, 6, 3);
    ctx.fillStyle = '#c8a050'; ctx.fillRect(x + 2, 0, 2, 3); ctx.fillRect(x + 1, 1, 4, 1);
    ctx.fillStyle = '#e8c878'; ctx.fillRect(x + 2, 1, 2, 1);
    ctx.fillStyle = '#b4a8bc'; ctx.fillRect(x, 0, 1, 1); ctx.fillRect(x + 5, 0, 1, 1);
  }

  /** Rang 2+: Blumentupfer am Wegrand (über dem Weg, zwischen den Häusern sichtbar). */
  private paintFlowers(ctx: CanvasRenderingContext2D, a: number, b: number, s0: number, s1: number, share: number, biome: string, xa: number, xb: number) {
    const cols = biome === 'winter' ? ['#dfe8f5', '#a8c8e8', '#f0d0e0'] : biome === 'wueste' ? ['#e8a050', '#d06a5a', '#f0d070'] : biome === 'kristall' ? ['#8af0ff', '#c8a0ff', '#ff9ad8'] : biome === 'herbst' ? ['#e8a040', '#d0603a', '#f0d070'] : ['#ff9ad8', '#ffd36a', '#a8d8ff', '#f0f0e0'];
    const stem = biome === 'winter' ? '#6a8a8a' : biome === 'wueste' ? '#7a7a3a' : '#3f6a4a';
    for (let x = Math.max(Math.floor(a) + 4, Math.floor(xa)); x < Math.min(b - 4, xb); x += 3) {
      if (x >= s0 - 2 && x < s1 + 2) continue;
      const r = hash01(x * 2.17 + 31);
      if (r >= share) continue;
      const tall = r < share * 0.4;
      ctx.fillStyle = stem; ctx.fillRect(x, tall ? -2 : -1, 1, tall ? 2 : 1);
      if (r < share * 0.5) ctx.fillRect(x + 1, -1, 1, 1);
      ctx.fillStyle = cols[Math.floor(hash01(x * 0.61 + 3) * cols.length)];
      ctx.fillRect(x, tall ? -3 : -2, 1, 1);
    }
  }

  /** Statt Kleinkram: ein Büschel Gras und ein Steinchen (kleines Dorf). */
  private drawTuft(ctx: CanvasRenderingContext2D, px: number) {
    const x = Math.round(px), h = hashN(x * 5 + 2), bio = this.g.surface?.biome?.id ?? 'tal';
    const g1 = bio === 'winter' ? '#c8d4e4' : bio === 'wueste' ? '#8a6a3a' : bio === 'herbst' ? '#7a6a32' : bio === 'kristall' ? '#4a6a7a' : '#3f6a4a';
    const g2 = bio === 'winter' ? '#eef4fa' : bio === 'wueste' ? '#a8844a' : bio === 'herbst' ? '#a08a3a' : bio === 'kristall' ? '#6a9aaa' : '#5a8a5a';
    const dx = (h % 7) - 3;
    ctx.fillStyle = '#1a1226';
    ctx.fillRect(x + dx - 3, -3, 1, 3); ctx.fillRect(x + dx - 1, -5, 1, 5); ctx.fillRect(x + dx + 1, -4, 1, 4);
    ctx.fillStyle = g1; ctx.fillRect(x + dx - 2, -2, 1, 2); ctx.fillRect(x + dx, -4, 1, 4);
    ctx.fillStyle = g2; ctx.fillRect(x + dx, -4, 1, 1); ctx.fillRect(x + dx - 2, -2, 1, 1);
    if (h & 8) { // Steinchen daneben
      const sx = x + dx + ((h & 16) ? 4 : -7);
      ctx.fillStyle = '#1a1226'; ctx.fillRect(sx - 1, -2, 5, 2); ctx.fillRect(sx, -3, 3, 1);
      ctx.fillStyle = '#7a6f88'; ctx.fillRect(sx, -2, 3, 2);
      ctx.fillStyle = '#9a8ea4'; ctx.fillRect(sx, -2, 2, 1);
    }
  }

  /** Dorf-Platz, solange das Dorf noch klein ist: die Deko, die vorher dort stand. */
  private drawPlatzDeco(ctx: CanvasRenderingContext2D, p: EnvProp): boolean {
    const d = p.deco ?? 'tree';
    if (d.startsWith('tree')) return this.drawTree(ctx, { ...p, kind: d });
    if (RANK_DECO.has(d) && !decoShown(this.rang, hash01(p.x * 0.77 + 3))) { this.drawTuft(ctx, p.x); return true; }
    if (hasSheet('env_small') && hasAnim('env_small', d)) { drawSprite(ctx, 'env_small', d, this.g.time + p.x * 0.01, p.x, -16); return true; }
    this.drawTuft(ctx, p.x);
    return true;
  }

  /** Rang 3+: Plätze der Wegleuchten an den Grenzen zwischen Häusern/Gebäuden (Welt-x). */
  private wayLamps(): number[] {
    const every = lampEvery(this.rang);
    if (!every || !isUnlocked(this.g.s, 'dorf')) return [];
    const key = `${this.props.length}|${every}|${this.props[0]?.x ?? 0}|${this.props[this.props.length - 1]?.x ?? 0}`;
    if (key === this.lampKey) return this.lampXs;
    const f = this.g.field, s0 = f.shaftX0 - 12, s1 = f.shaftX1 + 12;
    const big = this.props.filter(q => q.kind !== 'shaft' && !q.kind.startsWith('tree') && q.w >= 26 && !(q.kind in WERKHOF)).sort((u, v) => u.x - v.x);
    const out: number[] = [];
    for (let i = 0; i + 1 < big.length; i++) {
      const x = Math.round((big[i].x + big[i].w / 2 + big[i + 1].x - big[i + 1].w / 2) / 2);
      if (x > s0 && x < s1) continue;
      if (big[i + 1].x - big[i + 1].w / 2 - (big[i].x + big[i].w / 2) > 40) continue; // keine Leuchte mitten im Nichts
      if (hashN(x * 7 + 3) % every === 0) out.push(x);
    }
    this.lampKey = key; this.lampXs = out;
    return out;
  }
  private lampKey = '';
  private lampXs: number[] = [];

  /** Kleine Wegleuchte (Steinpfosten mit warmem Licht), vor den Häusern. */
  private drawWayLamps(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const xs = this.wayLamps();
    if (!xs.length) return;
    const night = 1 - daylight(dayPhase(this.g.time));
    for (const x of xs) {
      if (x < x0 - 6 || x > x1 + 6) continue;
      if (this.rang >= 5) { this.drawFlowerLamp(ctx, x, night); continue; }
      stamp(ctx, 'waylamp2', x - 2, -9, 5, 9, c => {
        c.fillStyle = '#1a1226'; c.fillRect(1, 0, 3, 1); c.fillRect(0, 1, 5, 4); c.fillRect(1, 5, 3, 2); c.fillRect(0, 7, 5, 2);
        c.fillStyle = '#7a3a3a'; c.fillRect(1, 1, 3, 1);                       // Dächlein
        c.fillStyle = '#4a3e52'; c.fillRect(2, 5, 1, 2); c.fillRect(1, 7, 3, 1); // Pfosten und Fuß
        c.fillStyle = '#6a5a72'; c.fillRect(1, 7, 1, 1);
      });
      // Glas: am Tag gedämpft, abends warm (kein Blinken)
      ctx.fillStyle = night > 0.3 ? '#ffd98a' : '#8a7458'; ctx.fillRect(x - 1, -7, 3, 2);
      ctx.fillStyle = night > 0.3 ? '#fff0c0' : '#a88a5a'; ctx.fillRect(x - 1, -7, 1, 1);
    }
  }

  /** Rang 5: Blumenlaterne – schlanker Eisenmast mit Laterne und hängendem Blumenkorb (17 px hoch). */
  private drawFlowerLamp(ctx: CanvasRenderingContext2D, x: number, night: number) {
    const bio = this.g.surface?.biome?.id ?? 'tal';
    const fl = bio === 'winter' ? '#dfe8f5' : bio === 'wueste' ? '#e8a050' : bio === 'kristall' ? '#8af0ff' : bio === 'herbst' ? '#e8a040' : '#ff9ad8';
    const leaf = bio === 'winter' ? '#6a8a8a' : bio === 'wueste' ? '#7a7a3a' : '#3f6a4a';
    stamp(ctx, `flowerlamp|${bio}`, x - 5, -17, 10, 17, c => {
      const O = '#1a1226';
      c.fillStyle = O;
      c.fillRect(3, 0, 3, 1); c.fillRect(2, 1, 5, 5);           // Laterne
      c.fillRect(3, 6, 3, 9); c.fillRect(2, 15, 5, 2);          // Mast und Fuß
      c.fillRect(0, 7, 4, 1); c.fillRect(0, 8, 1, 2);           // Arm zum Korb
      c.fillRect(0, 9, 5, 1); c.fillRect(0, 10, 5, 3); c.fillRect(1, 13, 3, 1); // Korb mit Umriss (links)
      c.fillStyle = '#7a3a3a'; c.fillRect(3, 1, 3, 1);          // Dach
      c.fillStyle = '#3a3448'; c.fillRect(4, 6, 1, 9); c.fillRect(3, 15, 3, 1); c.fillRect(1, 7, 2, 1);
      c.fillStyle = '#5a4e66'; c.fillRect(4, 7, 1, 3);          // Licht am Mast
      c.fillStyle = '#7a5a3a'; c.fillRect(1, 11, 3, 2);         // Korb
      c.fillStyle = leaf; c.fillRect(0, 10, 5, 1); c.fillRect(1, 12, 1, 2);
      c.fillStyle = fl; c.fillRect(1, 9, 1, 1); c.fillRect(3, 9, 1, 1); c.fillRect(2, 10, 1, 1); c.fillRect(0, 11, 1, 1);
    });
    // Glas der Laterne (kein Blinken)
    ctx.fillStyle = night > 0.3 ? '#ffd98a' : '#8a7458'; ctx.fillRect(x - 2, -15, 3, 3);
    ctx.fillStyle = night > 0.3 ? '#fff0c0' : '#a88a5a'; ctx.fillRect(x - 2, -15, 1, 1);
  }

  /** Rang 1+: Hühner picken vor einigen Häusern (nur aus der Zeit berechnet, nachts sitzen sie). */
  private drawHens(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const n = henCount(this.rang);
    if (!n) return;
    const homes = this.props.filter(q => q.kind.startsWith('house_')).sort((u, v) => u.x - v.x);
    if (!homes.length) return;
    const t = this.g.time, night = 1 - daylight(dayPhase(t));
    for (let i = 0; i < n; i++) {
      const home = homes[Math.min(homes.length - 1, Math.floor((i + 0.5) * homes.length / n))];
      const seed = hash01(home.x * 0.37 + i * 11);
      const span = 8 + seed * 6;
      const ph = t * (0.12 + seed * 0.06) + seed * 9;
      const x = Math.round(home.x + (seed < 0.5 ? -1 : 1) * 6 + Math.sin(ph) * span);
      if (x < x0 - 8 || x > x1 + 8) continue;
      const dir = Math.cos(ph) >= 0 ? 1 : -1;
      const brown = seed > 0.55;
      const pose = night > 0.6 ? 'sit' : Math.floor(t * 0.9 + seed * 7) % 3 === 0 ? 'peck' : 'walk';
      this.drawHen(ctx, x, pose, dir, brown);
    }
  }
  private drawHen(ctx: CanvasRenderingContext2D, x: number, pose: string, dir: number, brown: boolean) {
    const art = withOutline(HEN_ART[pose] ?? HEN_ART.walk), h = art.length, w = art[0].length;
    stamp(ctx, `hen|${pose}|${dir}|${brown}`, x - Math.floor(w / 2), -h + 1, w, h, c => {
      for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
        const ch = art[y][dir > 0 ? xx : w - 1 - xx];
        const col = ch === 'O' ? PLATZ_OUTLINE : ch === 'w' ? (brown ? '#b0764a' : '#ece4d6') : ch === 'd' ? (brown ? '#8a5436' : '#c8bcae') : ch === 'r' ? '#d0443e' : ch === 'b' ? '#f0b040' : ch === 'y' ? '#d89a3a' : ch === 'e' ? '#1a1226' : null;
        if (col) { c.fillStyle = col; c.fillRect(xx, y, 1, 1); }
      }
    });
  }

  /** Runde 13 (nur Optik): Bewohner strecken sich, schauen sich um, gähnen, winken, summen oder klopfen Staub ab.
   *  Fest per Hash je Bewohner und 4-s-Fenster, ohne Zufallszahlen. */
  private idleFidget(v: Villager): string {
    const seed = (v.id ?? 0) * 13.37 + (v.home ?? 0) * 3.1 + v.variant.length;
    const win = Math.floor(this.g.time / 4 + seed * 0.37);
    const h = (n: number) => { const x = Math.sin(seed * 127.1 + win * 311.7 + n * 74.7) * 43758.5453; return x - Math.floor(x); };
    if (h(1) > 0.3) return 'idle';
    const a = VILLAGER_FIDGETS[Math.floor(h(2) * VILLAGER_FIDGETS.length) % VILLAGER_FIDGETS.length];
    return hasAnim('villager', a + v.variant) ? a : 'idle';
  }

  /** Lichterketten, Bewohner, Glühwürmchen und Effekte. ctx steht auf Bodenhöhe. */
  renderLife(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const t = this.g.time;
    this.g.winter.renderDecor(ctx, x0, x1);
    this.drawBuildingGlow(ctx, x0, x1);
    this.drawLanterns(ctx, t, x0, x1);
    this.drawWayLamps(ctx, x0, x1);
    this.drawHens(ctx, x0, x1);
    this.life.render(ctx, x0, x1);
    this.g.urfest.render(ctx);
    { const fx = this.forscherX(); if (fx !== null) this.g.expedition.reisen.render(ctx, fx - 52); }
    for (const b of this.buildFx) this.drawScaffold(ctx, b.x, b.top, b.t);
    for (const v of this.villagers) {
      if (v.inside > 0 || v.x < x0 - 20 || v.x > x1 + 20) continue;
      const moving = Math.abs(v.tx - v.x) >= 1;
      const anim = (moving ? 'walk' : this.idleFidget(v)) + v.variant;
      const lift = this.life.lift(v), job = this.life.jobAnim(v, moving);
      // Schatten wie bei Krümeln und Monstern: zwei dunkle Pixel-Streifen unter den Füßen
      ctx.fillStyle = 'rgba(4,1,10,0.34)';
      ctx.fillRect(Math.round(v.x) - 3, -1, 6, 1);
      ctx.fillStyle = 'rgba(4,1,10,0.22)';
      ctx.fillRect(Math.round(v.x) - 4, 0, 8, 1);
      if (job) drawSprite(ctx, 'villager_job', job, v.phase, v.x, -6 - lift, { flip: v.dir < 0 });
      else if (hasSheet('villager') && hasAnim('villager', anim)) drawSprite(ctx, 'villager', anim, v.phase, v.x, -6 - lift, { flip: v.dir < 0 });
      else this.drawVillager(ctx, v, moving, lift);
      if (this.g.winter.on && !v.courier) this.g.winter.hat(ctx, job ? 'villager_job' : 'villager', job ?? anim, v.phase, v.x, -6 - lift, v.dir < 0, v.id ?? 0, true);
      if (!job) this.life.drawTool(ctx, v, -lift);
      if (v.carry && job !== 'carry' && !job?.startsWith('carry')) this.drawCarry(ctx, v.carry, v.x + v.dir * 3, -9 - (moving ? Math.abs(Math.sin(v.phase * 10)) : 0));
    }
    this.drawChat(ctx, x0, x1);
    this.life.errands.draw(ctx, x0, x1);
    this.well.draw(ctx, x0, x1);
    this.g.runde.render(ctx);
    const sel = this.selected;
    if (sel && this.villagers.includes(sel) && sel.inside <= 0) {
      const x = Math.round(sel.x), y = -18 - Math.round(Math.abs(Math.sin(t * 3)) * 2) - this.life.lift(sel);
      ctx.fillStyle = '#1a0f2c'; ctx.fillRect(x - 3, y - 1, 7, 2); ctx.fillRect(x - 2, y + 1, 5, 1); ctx.fillRect(x - 1, y + 2, 3, 1);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 2, y - 1, 5, 1); ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y + 1, 1, 1);
    }
    // Glühwürmchen um die Bäume (Runde 28: am Tag kaum zu sehen, abends mehr, dazu nachts welche über dem Weg)
    ctx.globalCompositeOperation = 'lighter';
    const nightF = 1 - daylight(dayPhase(t));
    const flyA = 0.15 + 0.85 * nightF;
    const fl = this.flies.map(f => ({ x: f.x0 + Math.sin(t * 0.7 + f.p) * f.r, y: f.y0 + Math.sin(t * 1.1 + f.p * 2) * 5, a: flyA * (0.4 + 0.6 * Math.max(0, Math.sin(t * 1.4 + f.p * 3))), p: f.p }));
    for (const [x, y, a] of pathFlies(x0, x1, nightF, t)) fl.push({ x, y, a, p: x * 0.37 });
    for (const f of fl) {
      const x = f.x, y = f.y, a = f.a;
      if (x < x0 || x > x1) continue;
      if (hasSheet('firefly') && hasAnim('firefly', 'glow')) drawSprite(ctx, 'firefly', 'glow', t + f.p, x, y, { alpha: a });
      else {
        ctx.fillStyle = `rgba(200,255,140,${a})`; ctx.fillRect(x - 0.5, y - 0.5, 1.5, 1.5);
        ctx.fillStyle = `rgba(160,255,120,${0.18 * a})`; ctx.fillRect(x - 2, y - 2, 4.5, 4.5);
      }
    }
    // Kuchen-Rausch: warmes Leuchten über dem Dorf
    if (this.rushT > 0) {
      const b = this.find('bakery');
      if (b) {
        const r = 40 + Math.sin(t * 6) * 4;
        const gr = ctx.createRadialGradient(b.x, -16, 0, b.x, -16, r);
        gr.addColorStop(0, 'rgba(255,190,100,0.35)'); gr.addColorStop(1, 'rgba(255,120,80,0)');
        ctx.fillStyle = gr; ctx.fillRect(b.x - r, -16 - r, r * 2, r * 2);
      }
    }
    if (this.bellRing > 0) {
      const b = this.find('belltower');
      if (b) for (let k = 0; k < 3; k++) {
        const q = ((1.6 - this.bellRing) * 1.5 + k * 0.33) % 1;
        ctx.strokeStyle = `rgba(255,230,160,${0.6 * (1 - q)})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(b.x, -36, 4 + q * 34, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const p of this.parts) {
      const a = Math.min(1, p.life / p.max * 2);
      if (p.kind === 'dust') {
        ctx.fillStyle = `rgba(200,180,160,${0.5 * p.life / p.max})`;
        ctx.fillRect(p.x, p.y, 2, 2);
      } else if (p.kind === 'steam') {
        ctx.fillStyle = `rgba(230,220,255,${0.25 * p.life / p.max})`;
        const s = 3 + (1 - p.life / p.max) * 5;
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      } else if (p.kind === 'note') {
        ctx.fillStyle = `rgba(255,233,168,${a})`;
        ctx.fillRect(p.x, p.y, 2, 2); ctx.fillRect(p.x + 1, p.y - 4, 1, 4); ctx.fillRect(p.x + 2, p.y - 4, 2, 1);
      } else if (p.kind === 'spark' || p.kind === 'chip' || p.kind === 'confetti' || p.kind === 'firework') {
        const f = p.life / p.max;
        ctx.globalAlpha = p.kind === 'confetti' ? Math.min(1, f * 3) : f;
        if (p.kind === 'firework' || p.kind === 'spark') ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = p.c ?? '#ffd76a';
        const w = p.kind === 'confetti' ? (Math.sin(p.life * 12 + p.x) > 0 ? 2 : 1) : p.kind === 'chip' ? 1.5 : 1;
        ctx.fillRect(p.x, p.y, w, p.kind === 'confetti' ? 1 : w);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      } else if (p.kind === 'heart') {
        // Runde 18: Herzchen (Bitte erfüllt), sanft ausblenden
        ctx.globalAlpha = Math.min(1, p.life / p.max * 1.6);
        ctx.fillStyle = p.c ?? '#ff8ac8';
        const hx = Math.round(p.x), hy = Math.round(p.y);
        ctx.fillRect(hx - 2, hy, 2, 1); ctx.fillRect(hx + 1, hy, 2, 1); ctx.fillRect(hx - 2, hy + 1, 5, 1); ctx.fillRect(hx - 1, hy + 2, 3, 1); ctx.fillRect(hx, hy + 3, 1, 1);
        ctx.globalAlpha = 1;
      } else if (p.kind === 'star') {
        ctx.fillStyle = `rgba(160,232,255,${a})`;
        ctx.fillRect(p.x - 1, p.y, 3, 1); ctx.fillRect(p.x, p.y - 1, 1, 3);
      } else this.drawCarry(ctx, p.kind, p.x, p.y);
    }
  }

  /** Zusätzliche Lichter (Welt-x, y relativ zum Boden, Radius). */
  lights(): [number, number, number][] {
    const out: [number, number, number][] = [];
    this.g.winter.lights(out);
    const lan = this.L('lanterns');
    if (lan) this.lanternBulbs(0).forEach(([x, y], i) => { if (i % 3 === 1) out.push([x, y, 13]); }); // Runde 28: nur jede 3. Birne als Licht, sonst ein greller Streifen über dem Weg
    const b = this.find('bakery');
    if (b && this.rushT > 0) out.push([b.x, -14, 90]);
    // Runde 11 (Polish): Laternen am Förderturm
    const sh = this.find('shaft');
    if (sh && hasSheet('env_shaft') && (this.g.intro?.propVis('shaft') ?? 1) >= 1) { out.push([sh.x - 32, -24, 16]); out.push([sh.x + 32, -24, 16]); }
    // Runde 11 (Polish): warmes Licht aus der Ruhmeshalle
    const hall = this.find('ruhmeshalle');
    if (hall) out.push([hall.x + hallParts(this.g.s).off, -14, 30]);
    // Runde 15: warmes Fensterlicht der Wohnhäuser am Abend
    const night = 1 - daylight(dayPhase(this.g.time));
    if (night > 0.2) for (const p of this.props) {
      if (!p.kind.startsWith('house_')) continue;
      const hs = this.g.houses.find(q => q.x === p.x);
      const hv = this.houseView(p, !!hs && hs.used <= 0);
      if (hv && houseGlow(hv) > 0.3) out.push([p.x, -10 - (p.floors ?? 0) * 8, 12 + (p.floors ?? 0) * 4]);
    }
    // Runde 15: Gebäude mit Funktion haben am Abend warmes Licht in den Fenstern
    // Runde 29: Licht genau an den Fenstern der Sprites, dazu das Laternchen am Schild
    const wg = windowGlow(daylight(dayPhase(this.g.time)));
    if (wg > 0.3) for (const p of this.props) {
      if (!FUNCTION_BUILDINGS.includes(p.kind) || p.kind === 'tiergarten') continue;
      const src = this.lightSrc(p), L = src && bldLight(src[0], src[1]);
      if (L) for (const [dx, dy, n] of L.spots) out.push([p.x + dx, src![2] + dy, 5 + Math.min(n, 14) * 0.5]);
      else out.push([p.x, -16, 18]);
      const [lx, ly] = this.signLamp(p);
      out.push([lx, ly, 9]);
    }
    const ws = this.find('werkhof_stein'), wh = this.find('werkhof_holz');
    if (ws || wh) this.werkplatz.lights(out, ws ? ws.x + ws.w / 2 : null, wh ? wh.x - wh.w / 2 : null);
    for (const x of this.wayLamps()) out.push(this.rang >= 5 ? [x - 1, -14, 14] : [x, -6, 10]); // Runde 39: Wegleuchten
    this.life.lights(out);
    return out;
  }

  // ---------------- Lichterketten ----------------
  private lanternBulbs(_t: number): [number, number, string][] {
    const lvl = this.L('lanterns');
    if (!lvl) return [];
    // Ketten zwischen benachbarten Gebäuden, von der Mitte nach außen, 2 pro Stufe
    const anchors = this.props.filter(p => p.kind !== 'shaft' && p.w >= 26 && !(p.kind in WERKHOF) && !p.kind.startsWith('tree') && p.kind !== 'plot' && p.kind !== 'bench' && p.kind !== 'fence').sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
    const out: [number, number, string][] = [];
    const cols = BULB_COLS; // Runde 28: ruhige warme Farben, kein Farbwechsel
    let chains = 0;
    for (const side of [-1, 1]) {
      const list = anchors.filter(p => Math.sign(p.x) === side);
      for (let k = 0; k + 1 < list.length && k < lvl; k++, chains++) {
        const a = list[k], b = list[k + 1];
        const n = Math.max(4, Math.round(Math.abs(b.x - a.x) / 6));
        for (let j = 1; j < n; j++) {
          const q = j / n, x = a.x + (b.x - a.x) * q, y = -22 + Math.sin(q * Math.PI) * 5;
          out.push([x, y, cols[(j + chains) % cols.length]]);
        }
      }
    }
    return out;
  }

  private drawLanterns(ctx: CanvasRenderingContext2D, t: number, x0 = -Infinity, x1 = Infinity) {
    // Runde 14 (Leistung): nur Birnchen im Bild; Draht und Birnen gleicher Farbe als ein Pfad, Schein als fertiges Bild
    const bulbs = this.lanternBulbs(t).filter(([x]) => x > x0 - 8 && x < x1 + 8);
    if (!bulbs.length) return;
    // dünner Draht, kleine Birnchen mit weichem Schein
    const B = this.bulbBatch;
    for (const [x, y] of bulbs) B.add('rgba(30,18,40,0.8)', x - 3, y - 0.5, 6, 0.5);
    B.flush(ctx);
    ctx.globalCompositeOperation = 'lighter';
    const sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    // Runde 28: Schein atmet langsam statt zu wechseln, am Tag kaum, abends voll
    const night = 1 - daylight(dayPhase(t));
    const ga = ctx.globalAlpha;
    bulbs.forEach(([x, y, c], i) => { ctx.globalAlpha = ga * (0.35 + 0.65 * night) * bulbBreath(t, i); ctx.drawImage(bulbHalo(c), x - 4, y - 3, 8, 8); });
    ctx.globalAlpha = ga;
    ctx.imageSmoothingEnabled = sm;
    for (const [x, y, c] of bulbs) B.add(c, x - 0.5, y, 1, 1.5);
    B.flush(ctx);
    ctx.globalCompositeOperation = 'source-over';
  }
  private bulbBatch = new RectBatch();

  // ---------------- Anlaufstellen ----------------
  private drawSpot(ctx: CanvasRenderingContext2D, p: EnvProp) {
    const t = this.g.time, x = p.x;
    // Runde 11 (Polish): detailreiche Fassungen im Sheet env_spot (32x48, Boden unten); Scheite und Bänder zeichnet der Code dazu
    const spot = p.kind === 'notice_board' && this.life.fest ? 'notice_board_fest' : p.kind;
    const fine = hasSheet('env_spot') && hasAnim('env_spot', spot);
    if (fine && p.kind !== 'woodpile') {
      drawSprite(ctx, 'env_spot', spot, t + x * 0.13, x, -24);
      if (p.kind !== 'maypole') return;
    }
    if (p.kind === 'signpost') {
      // Runde 10: Wegweiser mit drei Schildern, das oberste wackelt im Wind
      const w = Math.round(Math.sin(t * 1.4 + x) * 0.6 + (this.g.weather?.wind ?? 0) * 0.6);
      ctx.fillStyle = '#5a3a2a'; ctx.fillRect(x - 1, -22, 3, 22);
      ctx.fillStyle = '#7a5236'; ctx.fillRect(x, -22, 1, 22);
      const sign = (y: number, dir: number, c: string, dx = 0) => {
        const x0 = dir > 0 ? x + 1 : x - 9;
        ctx.fillStyle = c; ctx.fillRect(x0 + dx, y, 9, 4);
        ctx.fillRect(dir > 0 ? x0 + 9 + dx : x0 - 1 + dx, y + 1, 1, 2);
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x0 + dx, y + 3, 9, 1);
        ctx.fillStyle = '#f0e0c0'; ctx.fillRect(x0 + 2 + dx, y + 1, 5, 1);
      };
      sign(-21, 1, '#c89a5a', w); sign(-15, -1, '#a8784a'); sign(-9, 1, '#8a6a9a');
      ctx.fillStyle = '#2e5a3e'; ctx.fillRect(x - 4, -1, 2, 1); ctx.fillRect(x + 3, -1, 2, 1);
      return;
    }
    if (p.kind === 'woodpile') {
      const logs = Math.min(18, this.g.s.village.logs || 0);
      if (fine) drawSprite(ctx, 'env_spot', 'woodpile', t + x * 0.13, x, -24);
      else if (hasSheet('env') && hasAnim('env', 'woodpile')) drawSprite(ctx, 'env', 'woodpile', t, x, -16);
      else {
        // Hackklotz mit Axt
        ctx.fillStyle = '#6a4a32'; ctx.fillRect(x - 11, -4, 5, 4);
        ctx.fillStyle = '#a87a52'; ctx.fillRect(x - 11, -5, 5, 1);
        ctx.fillStyle = '#8a6a4a'; ctx.fillRect(x - 8, -9, 1, 5);
        ctx.fillStyle = '#c8c8d8'; ctx.fillRect(x - 9, -10, 3, 2);
      }
      // gestapelte Scheite: wachsen mit jeder Lieferung (Pyramide, hinten heller)
      let k = 0;
      for (let row = 0; row < 4 && k < logs; row++) for (let c = 0; c < 5 - row && k < logs; c++, k++) {
        const lx = x - 3 + c * 3 + row * 1.5, ly = -2 - row * 2;
        ctx.fillStyle = '#7a4a2a'; ctx.fillRect(lx, ly, 3, 2);
        ctx.fillStyle = '#d8a870'; ctx.fillRect(lx + 1, ly, 1, 1);
      }
      return;
    }
    if (!fine && hasSheet('env') && hasAnim('env', p.kind)) { drawSprite(ctx, 'env', p.kind, t + x * 0.01, x, -16); return; }
    if (p.kind === 'garden_patch') {
      ctx.fillStyle = '#3a2620'; ctx.fillRect(x - 13, -2, 26, 2);
      for (let k = -11; k <= 11; k += 4) {
        ctx.fillStyle = '#3e7a3a'; ctx.fillRect(x + k, -4, 1, 2); ctx.fillRect(x + k - 1, -5, 3, 1);
        if ((k + 11) % 8 === 0) { ctx.fillStyle = '#ff9a3a'; ctx.fillRect(x + k - 1, -3, 3, 2); }
      }
      ctx.fillStyle = '#8a6a4a'; ctx.fillRect(x - 14, -6, 1, 6); ctx.fillRect(x + 13, -6, 1, 6); ctx.fillRect(x - 14, -5, 28, 1);
    } else if (p.kind === 'notice_board') {
      ctx.fillStyle = '#5a3e2a'; ctx.fillRect(x - 6, -6, 1, 6); ctx.fillRect(x + 5, -6, 1, 6);
      ctx.fillStyle = '#2a2030'; ctx.fillRect(x - 7, -16, 14, 10);
      ctx.fillStyle = '#8a6a4a'; ctx.fillRect(x - 7, -17, 14, 1);
      ctx.fillStyle = '#e8e0d0'; ctx.fillRect(x - 5, -14, 4, 4); ctx.fillRect(x + 1, -13, 4, 5);
      ctx.fillStyle = this.life.fest ? '#ffd36a' : '#ff8ad8'; ctx.fillRect(x - 4, -13, 2, 1);
    } else if (p.kind === 'maypole') {
      if (!fine) {
        ctx.fillStyle = '#c8a070'; ctx.fillRect(x, -40, 1, 40);
        ctx.fillStyle = '#3e7a3a'; ctx.fillRect(x - 3, -42, 7, 3);
      }
      const cols = ['#ff8ad8', '#ffd36a', '#8af0ff', '#b98aff'];
      const spin = t * (this.life.fest ? 2.5 : 0.3);
      for (let k = 0; k < 4; k++) {
        const a = spin + k * Math.PI / 2, ex = Math.cos(a) * 9, ey = -6 + Math.sin(a) * 2;
        ctx.strokeStyle = cols[k]; ctx.lineWidth = 0.6;
        ctx.beginPath(); ctx.moveTo(x + 0.5, -38); ctx.lineTo(x + ex, ey); ctx.stroke();
      }
    }
  }

  // ---------------- Gebäude-Info (Klick) ----------------
  /** Gebäude/Platz unter einem Klick (Welt-Koordinaten). */
  /** Runde 8: Klick auf die Ruhmeshalle? */
  hallAt(x: number, y: number): boolean {
    const p = this.find('ruhmeshalle');
    if (!p) return false;
    return Math.abs(p.x - x) <= p.w / 2 && y <= GROUND_Y + 3 && y >= GROUND_Y - (hallStage(this.g.s) >= 3 ? 70 : 44);
  }

  /** Runde 9: Ehrungs-Moment an der Halle (neuer Eintrag): Konfetti in den Farben der Ehre, Funkeln. */
  /** Runde 14: neue Denkmal-Stufe: Denkmal leuchtet ein paar Sekunden sanft auf, Lichtfunken steigen. */
  monumentParty(id: string) {
    const p = this.find('denkmal');
    const i = MONUMENTS.findIndex(m => m.id === id);
    this.monGlow[id] = 4;
    if (!p || i < 0) return;
    const mx = p.x - (DENKMAL_GAP * 7) / 2 + i * DENKMAL_GAP;
    const col = MON_TIERS[Math.max(0, (denkmal(this.g.s).tier[id] || 1) - 1)].color;
    for (let k = 0; k < 18; k++) this.parts.push({ x: mx + (rnd() - 0.5) * 12, y: -10 - rnd() * 16, vx: (rnd() - 0.5) * 10, vy: -12 - rnd() * 14, life: 2.2, max: 2.2, kind: 'star', c: col });
  }
  private monGlow: Record<string, number> = {};

  /**
   * Runde 14: Denkmal-Platz. Acht Sockel; ein Denkmal erscheint ab Bronze und wechselt mit jeder Stufe das Material
   * (Sprite denkmal: <id>_<stufe 0..5>, leerer Sockel <id>_ghost). Ab Gold sanftes Leuchten (kein Blinken),
   * Glanz-Sterne kreisen langsam über dem Denkmal.
   */
  private drawDenkmal(ctx: CanvasRenderingContext2D, p: EnvProp, dark: boolean) {
    const t = this.g.time, s = this.g.s, d = denkmal(s), x = Math.round(p.x);
    const half = Math.round(p.w / 2) - 2;
    // Pflaster mit Rand
    ctx.fillStyle = '#4a4260'; ctx.fillRect(x - half, -1, half * 2, 2);
    ctx.fillStyle = '#6e6688';
    for (let k = 1; k < half * 2 - 1; k += 4) ctx.fillRect(x - half + k, -1, 3, 1);
    ctx.fillStyle = '#2a2238'; ctx.fillRect(x - half, 1, half * 2, 1);
    // Laternen an beiden Enden (nachts warmes, ruhiges Licht)
    for (const side of [-1, 1]) {
      const lx = x + side * (half - 3);
      ctx.fillStyle = '#3a3048'; ctx.fillRect(lx, -16, 1, 15);
      ctx.fillStyle = '#5a5070'; ctx.fillRect(lx - 1, -18, 3, 2);
      ctx.fillStyle = dark ? '#ffd890' : '#c8b890'; ctx.fillRect(lx - 1, -21, 3, 3);
      ctx.fillStyle = '#3a3048'; ctx.fillRect(lx - 1, -22, 3, 1);
      if (dark) {
        ctx.globalCompositeOperation = 'lighter';
        const gr = ctx.createRadialGradient(lx, -19, 0, lx, -19, 12);
        gr.addColorStop(0, 'rgba(255,200,120,0.35)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
        ctx.fillStyle = gr; ctx.fillRect(lx - 12, -31, 24, 24);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    MONUMENTS.forEach((m, i) => {
      const mx = Math.round(x - (DENKMAL_GAP * 7) / 2 + i * DENKMAL_GAP);
      const tier = Math.min(MON_TIERS.length, d.tier[m.id] || 0);
      const boost = this.monGlow[m.id] || 0;
      if (boost > 0) this.monGlow[m.id] = Math.max(0, boost - 1 / 60);
      const glow = (tier ? MON_TIERS[tier - 1].glow : 0) * (dark ? 1.3 : 0.8) + Math.min(1, boost / 2) * 0.6;
      if (glow > 0) {
        // sanftes Atmen des Lichts (langsam, nie ganz aus)
        const a = glow * (0.8 + 0.2 * Math.sin(t * 0.9 + i * 0.8));
        const col = tier ? MON_TIERS[tier - 1].color : m.color;
        ctx.globalCompositeOperation = 'lighter';
        const gr = ctx.createRadialGradient(mx, -16, 0, mx, -16, 14);
        gr.addColorStop(0, hexA(col, 0.45 * a)); gr.addColorStop(1, hexA(col, 0));
        ctx.fillStyle = gr; ctx.fillRect(mx - 14, -30, 28, 28);
        ctx.globalCompositeOperation = 'source-over';
      }
      const anim = tier ? `${m.id}_${tier - 1}` : `${m.id}_ghost`;
      if (hasAnim('denkmal', anim)) drawSprite(ctx, 'denkmal', anim, t, mx, -16);
      else {
        // Platzhalter: Sockel und Block in Stufenfarbe
        ctx.fillStyle = '#5c5070'; ctx.fillRect(mx - 6, -6, 12, 6);
        if (tier) { ctx.fillStyle = MON_TIERS[tier - 1].color; ctx.fillRect(mx - 4, -6 - 4 - tier * 2, 8, 4 + tier * 2); }
      }
      // Glanz-Sterne kreisen langsam über dem Denkmal
      const gl = Math.min(5, d.glanz[m.id] || 0);
      for (let k = 0; k < gl; k++) {
        const a = t * 0.6 + (k / gl) * Math.PI * 2;
        const sx = Math.round(mx + Math.cos(a) * 6), sy = Math.round(-29 + Math.sin(a) * 2);
        ctx.fillStyle = '#fffbe0'; ctx.fillRect(sx, sy, 1, 1);
        ctx.fillStyle = 'rgba(200,200,255,0.6)'; ctx.fillRect(sx - 1, sy, 1, 1); ctx.fillRect(sx + 1, sy, 1, 1);
      }
    });
  }

  hallParty(color = '#ffd166') {
    const p = this.find('ruhmeshalle');
    if (!p) return;
    const hx = p.x + hallParts(this.g.s).off;
    this.hallGlow = 3;
    const cols = [color, '#ffe9a0', '#ff8af0', '#8ae8ff', '#9fe3a0'];
    for (let k = 0; k < 40; k++) this.parts.push({ x: hx + (rnd() - 0.5) * 40, y: -38 - rnd() * 10, vx: (rnd() - 0.5) * 60, vy: -40 - rnd() * 40, life: 2.4, max: 2.4, kind: 'confetti', c: cols[k % cols.length] });
    for (let k = 0; k < 8; k++) this.parts.push({ x: hx + (rnd() - 0.5) * 30, y: -30 - rnd() * 14, vx: (rnd() - 0.5) * 20, vy: -10 - rnd() * 10, life: 1.4, max: 1.4, kind: 'star' });
  }
  private hallGlow = 0;

  /**
   * Ruhmeshalle (Runde 8, Ausbau Runde 9). Sprite 'ruhmeshalle' vom Grafik-Thread, sonst Platzhalter.
   * Wächst mit den Einträgen: Banner der häufigsten Ehren, Flügel links (ab 4) und rechts (ab 8), Turm (ab 12),
   * davor die Statuen der drei Besten (Gold, Bronze, Stein).
   */
  private drawHall(ctx: CanvasRenderingContext2D, p: EnvProp) {
    const t = this.g.time, s = this.g.s;
    const hp = hallParts(s), x = p.x + hp.off;
    const n = Math.min(6, fameCount(s));
    if (this.hallGlow > 0) this.hallGlow = Math.max(0, this.hallGlow - 1 / 60);
    // Turm hinter der Halle (ab 12 Einträgen)
    if (hp.stage >= 3) {
      if (hasAnim('fame_wing', 'tower')) drawSprite(ctx, 'fame_wing', 'tower', t, x, -20 - 18);
      else {
        ctx.fillStyle = '#3a3256'; ctx.fillRect(x - 7, -58, 14, 30);
        ctx.fillStyle = '#b8b0d0'; ctx.fillRect(x - 8, -46, 16, 2); ctx.fillRect(x - 7, -58, 1, 30); ctx.fillRect(x + 6, -58, 1, 30);
        ctx.fillStyle = Math.sin(t * 1.7) > -0.3 ? '#ffcf7a' : '#e0a050'; ctx.fillRect(x - 2, -54, 4, 5);
        ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, -58, 7, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#fff0b0'; ctx.fillRect(x - 3, -63, 2, 2);
        const tw = Math.sin(t * 4) > 0.4;
        ctx.fillStyle = tw ? '#ffffff' : '#ffe08a'; ctx.fillRect(x - 1, -70, 2, 5); ctx.fillRect(x - 2, -68, 4, 1);
      }
    }
    // Flügel (Anbauten)
    const wing = (side: number) => {
      const wx = x + side * (22 + 15);
      if (hasAnim('fame_wing', side < 0 ? 'left' : 'right')) { drawSprite(ctx, 'fame_wing', side < 0 ? 'left' : 'right', t, wx, -20); return wx; }
      ctx.fillStyle = '#4a4260'; ctx.fillRect(wx - 15, -3, 30, 3);
      ctx.fillStyle = '#2a2240'; ctx.fillRect(wx - 13, -24, 26, 21);
      ctx.fillStyle = '#b8b0d0';
      for (const cx of [-13, 10]) { ctx.fillRect(wx + cx, -24, 3, 21); ctx.fillStyle = '#d8d0ec'; ctx.fillRect(wx + cx, -24, 1, 21); ctx.fillStyle = '#b8b0d0'; }
      ctx.fillStyle = '#c8c0dc'; ctx.fillRect(wx - 15, -27, 30, 3);
      ctx.fillStyle = '#8a7aa8'; ctx.fillRect(wx - 14, -29, 28, 2);
      // warmes Fenster (flackert leicht)
      const fl = 0.85 + Math.sin(t * 2.3 + side) * 0.15;
      ctx.fillStyle = `rgba(255,${Math.round(190 * fl)},${Math.round(110 * fl)},1)`;
      ctx.fillRect(wx + side * 4 - 3, -19, 6, 8);
      ctx.fillStyle = '#2a2240'; ctx.fillRect(wx + side * 4, -19, 1, 8); ctx.fillRect(wx + side * 4 - 3, -15, 6, 1);
      return wx;
    };
    const wings: number[] = [];
    if (hp.stage >= 1) wings.push(wing(-1));
    if (hp.stage >= 2) wings.push(wing(1));
    if (hasSheet('ruhmeshalle')) {
      drawSprite(ctx, 'ruhmeshalle', 'idle', t, x, -20);
    } else {
      // Stufen, Säulen, Giebel
      ctx.fillStyle = '#4a4260'; ctx.fillRect(x - 24, -3, 48, 3);
      ctx.fillStyle = '#5a5274'; ctx.fillRect(x - 22, -5, 44, 2);
      ctx.fillStyle = '#2a2240'; ctx.fillRect(x - 20, -27, 40, 22);
      ctx.fillStyle = '#b8b0d0';
      for (const cx of [-19, -11, 8, 16]) { ctx.fillRect(x + cx, -27, 3, 22); ctx.fillStyle = '#d8d0ec'; ctx.fillRect(x + cx, -27, 1, 22); ctx.fillStyle = '#b8b0d0'; }
      ctx.fillStyle = '#c8c0dc'; ctx.fillRect(x - 23, -30, 46, 3);
      ctx.fillStyle = '#8a7aa8';
      ctx.beginPath(); ctx.moveTo(x - 24, -30); ctx.lineTo(x, -41); ctx.lineTo(x + 24, -30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 1, -37, 3, 3); // Stern im Giebel
      // goldenes Krümel-Standbild in der Mitte
      ctx.fillStyle = '#6a5a3a'; ctx.fillRect(x - 4, -9, 9, 4);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 3, -18, 7, 9);
      ctx.fillStyle = '#fff0b0'; ctx.fillRect(x - 2, -17, 2, 2);
      ctx.fillStyle = '#c89a3a'; ctx.fillRect(x + 2, -14, 2, 5);
      // Fackeln links und rechts
      for (const fx of [-25, 25]) {
        ctx.fillStyle = '#5a3a2a'; ctx.fillRect(x + fx, -14, 1, 6);
        const fl = Math.sin(t * 13 + fx) > 0 ? 1 : 0;
        ctx.fillStyle = '#ff9a3a'; ctx.fillRect(x + fx - 1, -17 - fl, 3, 3);
        ctx.fillStyle = '#ffe08a'; ctx.fillRect(x + fx, -16 - fl, 1, 1);
      }
      // Ehrentafeln: je besonderer Krümel ein leuchtendes Plättchen (max. 6) unter dem Giebel
      for (let i = 0; i < n; i++) {
        const px = x - 16 + i * 6 + (i >= 3 ? 8 : 0);
        ctx.fillStyle = Math.sin(t * 2 + i) > 0.6 ? '#fff0b0' : '#ffd166';
        ctx.fillRect(px, -24, 3, 3);
      }
    }
    // Banner der häufigsten Ehren: zwei Fahnenmasten neben der Halle, je eins an jedem Flügel
    const bw = hp.banners;
    const banner = (bx: number, by: number, why: FameWhy, i: number) => {
      if (hasAnim('fame_banner', why)) { drawSprite(ctx, 'fame_banner', why, t + i * 0.37, bx, by + 10); return; }
      const col = FAME_REASONS[why].color;
      const sway = Math.round(Math.sin(t * 2.2 + i * 1.3) * 1);
      ctx.fillStyle = '#c8a050'; ctx.fillRect(bx - 3, by, 7, 1);
      ctx.fillStyle = col; ctx.fillRect(bx - 2, by + 1, 5, 11);
      ctx.fillRect(bx - 2 + sway, by + 12, 2, 2); ctx.fillRect(bx + 1 + sway, by + 12, 2, 2);
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(bx - 2, by + 1, 1, 11);
      ctx.fillStyle = '#2a2240'; ctx.fillRect(bx, by + 5, 1, 3);
    };
    if (bw.length) for (let i = 0; i < 2 && i < bw.length; i++) {
      const side = i ? 1 : -1, px = x + side * (24 + (side < 0 ? hp.wingL : hp.wingR) + hp.pole / 2);
      ctx.fillStyle = '#5a4a3a'; ctx.fillRect(px, -26, 1, 26);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(px, -27, 1, 1);
      banner(px + side * 3, -26, bw[i], i);
    }
    wings.forEach((wx, j) => { const why = bw[2 + j] ?? bw[j]; if (why) banner(wx + (j ? -4 : 4), -24, why, 2 + j); });
    // Runde 11 (Polish): Blumenkübel links und rechts der Treppe
    for (const side of [-1, 1]) {
      const ux = Math.round(x + side * 27);
      ctx.fillStyle = '#8a82a0'; ctx.fillRect(ux - 3, -5, 6, 5);
      ctx.fillStyle = '#c8c0dc'; ctx.fillRect(ux - 4, -6, 8, 1); ctx.fillRect(ux - 3, -5, 1, 4);
      ctx.fillStyle = '#3e7a4a'; ctx.fillRect(ux - 3, -9, 6, 3);
      ctx.fillStyle = '#5ab06a'; ctx.fillRect(ux - 2, -10, 3, 1);
      const cols = ['#ff8ad8', '#ffd166', '#ffffff'];
      for (let k = 0; k < 3; k++) { ctx.fillStyle = cols[(k + (side > 0 ? 1 : 0)) % 3]; ctx.fillRect(ux - 3 + k * 2 + (k === 2 ? 1 : 0), -10 + (k % 2), 1, 1); }
    }
    // Statuen der drei Besten vor der Halle
    hp.statues.forEach((sx, i) => {
      const mat = STATUE_MATS[i];
      const ax = x + sx;
      if (hasAnim('fame_statue', mat)) drawSprite(ctx, 'fame_statue', mat, t + i, ax, -12);
      else {
        ctx.fillStyle = '#8a82a0'; ctx.fillRect(ax - 6, -5, 12, 5);
        ctx.fillStyle = mat === 'gold' ? '#ffd166' : mat === 'bronze' ? '#c8824a' : '#9a92b0';
        ctx.fillRect(ax - 4, -14, 8, 9);
      }
    });
    // Runde 13: Laternen, Tauben, Blumen, Besucher, Hausmeister; Gold-Glanz sanft statt Aufblitzen
    this.places.hallFront(ctx, p, x, hp.stage, hp.statues);
    // Ehrungs-Glanz nach einem neuen Eintrag
    if (this.hallGlow > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, this.hallGlow) * 0.35;
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x - 22, -40, 44, 40);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  }

  /** Runde 12: angeklickter Bewohner (Karte offen) bekommt einen kleinen Pfeil über dem Kopf. */
  selected: Villager | null = null;

  /** Runde 12: Bewohner unter dem Mauszeiger (vor den Gebäuden, weil sie davor stehen). */
  pickVillager(x: number, y: number): Villager | null {
    const gy = y - GROUND_Y;
    if (gy > 3 || gy < -16) return null;
    let best: Villager | null = null, bd = 6;
    for (const v of this.villagers) {
      if (v.courier || v.inside > 0) continue;
      const d = Math.abs(v.x - x);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }

  /** Bewohner von links nach rechts (Karte durchklicken). */
  people(): Villager[] { return this.villagers.filter(v => !v.courier && v.inside <= 0).sort((a, b) => a.x - b.x); }

  pick(x: number, y: number): EnvProp | null {
    const early = !isUnlocked(this.g.s, 'dorf') && !this.L('house');
    const gy = y - GROUND_Y;
    if (gy > 3) return null;
    let best: EnvProp | null = null, bd = 1e9;
    for (const q of this.props) {
      const p = q.kind in WERKHOF ? this.find(WERKHOF[q.kind]) ?? q : q;
      if (!infoKind(p.kind) || (early && p.kind !== 'statue')) continue;
      const half = Math.max(8, q.w / 2 - 2), d = Math.abs(q.x - x);
      if (d > half || gy < this.topY(p) - 2) continue;
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  /** Runde 12b: Statue und Gebäude mit Funktion von links nach rechts (zum Durchklicken). */
  tour(): EnvProp[] {
    return this.props.filter(q => q.kind === 'statue' || FUNCTION_BUILDINGS.includes(q.kind)).sort((a, b) => a.x - b.x);
  }
  /** Nächstes/voriges Gebäude: Kamera fährt hin, Blase und Upgrade-Leiste wechseln mit. */
  browse(p: EnvProp, dir: number) {
    const t = this.tour(), i = t.indexOf(p);
    const q = t[(i + dir + t.length) % t.length];
    if (!q) return;
    this.g.lookAt(q.x, GROUND_Y - 24);
    this.g.onBrowse?.(q);
  }

  /** Was die Info-Blase zu einem Gebäude zeigt; live neu berechnet. */
  /** Runde 34: Steinbruch und Sägewerk legen Stein/Holz in den Vorrat; ab und zu zeigt ein Schwebe-Text, was kam. */
  private werke(dt: number) {
    const g = this.g, s = g.s, T = s.village, r = werkRates(s);
    for (const [kind, mat, rate] of [['steinbruch', 'stein', r.stein], ['saegewerk', 'holz', r.holz]] as const) {
      if (rate <= 0) continue;
      const acc = (T[kind + 'Acc'] || 0) + rate * dt, n = Math.floor(acc);
      T[kind + 'Acc'] = acc - n;
      if (n <= 0) continue;
      s.mats[mat] = (s.mats[mat] || 0) + n;
      T[kind + 'Made'] = (T[kind + 'Made'] || 0) + n;
      if (g.headless) continue;
      // gesammelt anzeigen (höchstens alle 6 s), damit es nicht flimmert
      T[kind + 'Show'] = (T[kind + 'Show'] || 0) + n;
      const now = g.time, last = this.werkShown[kind] ?? -99;
      if (now - last < 6) continue;
      const p = this.find(kind);
      if (p) g.float(p.x, this.topY(p) - 4, `+${T[kind + 'Show']} ${mat === 'stein' ? 'Stein' : 'Holz'}`, mat === 'stein' ? '#d8d0e8' : '#e0a868', 7);
      this.werkShown[kind] = now; T[kind + 'Show'] = 0;
    }
  }
  private werkShown: Record<string, number> = {};

  info(p: EnvProp): { title: string; lines: string[]; timer?: { text: string; frac: number }; buttons?: InfoButton[] } | null {
    const g = this.g, s = g.s, vs = g.st.village, T = s.village;
    if (p.kind === 'winterbaum' || p.kind === 'winterstand') return this.g.winter.info(p.kind);
    const lines: string[] = [];
    let timer: { text: string; frac: number } | undefined;
    const up = UPGRADE_BY_ID[p.kind];
    const lvl = this.L(p.kind);
    let title = up?.name ?? p.kind;
    const next = (label: string, left: number, total: number) => { timer = { text: `${label} in ${fmtLeft(left)}`, frac: total > 0 ? 1 - left / total : 0 }; };
    if (p.kind.startsWith('house_')) {
      const hs = g.houses.find(h => h.x === p.x);
      title = `Haus ${(p.n ?? 0) + 1}`;
      lines.push(`${(p.realFloors ?? p.floors ?? 0) + 1} Stockwerk${(p.realFloors ?? p.floors) ? 'e' : ''} · ${hs && hs.used > 0 ? `${hs.used} Krümel schlafen hier` : 'gerade schläft niemand hier'}`);
      const people = this.villagers.filter(v => !v.courier && this.life.homeX(v) === p.x);
      if (people.length) lines.push(`Hier wohnen: ${people.slice(0, 3).map(v => this.life.nameOf(v) + (v.job ? ` (${v.job.name})` : '')).join(', ')}${people.length > 3 ? ' …' : ''}`);
      // Runde 10: Ausbaustufe und Stil (Stil per Klick wählbar, bleibt für immer)
      const i = p.n ?? 0, st = this.styleOf(i), own = s.home?.styles?.[i] !== undefined;
      lines.push(`${HOUSE_TIERS[Math.min(HOUSE_TIERS.length - 1, p.tier ?? 0)]} · Stil: ${HOUSE_STYLE_NAMES[st]}${own ? '' : ' (Zufall)'}`);
      return { title, lines, buttons: [
        ...(this.g.onHouseView ? [{ label: 'Hineinschauen ⌂', act: () => this.g.onHouseView?.(i) }] : []),
        { label: '◀', act: () => this.setStyle(i, st - 1) },
        { label: 'Stil ▶', act: () => this.setStyle(i, st + 1) },
        ...(own ? [{ label: 'Zufall', act: () => this.setStyle(i, null) }] : []),
      ] };
    } else if (p.kind === 'shaft') {
      // Runde 25: der Förderturm zeigte nur seinen Code-Namen
      title = 'Förderturm'; lines.push('Hier fahren die Krümel in den Schacht hinunter. Der Förderkorb bringt sie bis ganz nach unten.');
    } else if (p.kind === 'statue') {
      const n = this.g.crewSize();
      title = 'Krümel-Statue';
      lines.push(`${fmt(n)} Krümel im Trupp`, 'Hier gibt es alle Arbeiter-Upgrades (links in der Leiste).');
      lines.push(n >= 15 ? 'Aus purem Gold!' : n >= 5 ? `Aus Bronze · ab 15 Krümeln aus Gold` : `Aus Stein · ab 5 Krümeln aus Bronze`);
    } else if (p.kind === 'urkruemel') {
      const da = fixTraeume(s.kern.traum), tr = traeumeVon(s), misch = fixMischungen(s.kern.misch).length, SPRUCH = ['„Früher war das hier alles Teig.“', '„Habt ihr noch ein Stück Kuchen?“', '„Unter meinem Bart ist es warm.“', '„Grabt nur, ich passe hier oben auf.“', '„Wer hat die sieben Decken wieder hingelegt?“'];
      title = 'Der Ur-Krümel';
      lines.push(SPRUCH[Math.floor(g.time / 20) % SPRUCH.length], `${da.length} von ${TRAEUME.length} Träumen erfüllt`);
      if (misch) lines.push(`${misch} von ${MISCHUNGEN.length} Mischungen geträumt`);
      if (tr.length) lines.push(`Gerade: ${traumName(tr)}`);
    } else if (p.kind === 'urandenken') {
      const f = this.g.urfest;
      title = f.on ? 'Festkuchen' : 'Andenken';
      lines.push(f.on ? 'Fünf Kerzen, drei Schichten, null Rosinen.' : 'Für alle, die den Ur-Krümel geweckt haben.');
      return { title, lines, buttons: [{ label: 'Unsere Reise', act: () => this.g.onReise?.() }, ...(f.on ? [] : [{ label: 'Noch einmal feiern', act: () => { f.start(); } }])] };
    } else if (p.kind === 'jukebox') {
      title = 'Musik-Box';
      const now = currentTrack();
      lines.push(now ? `Läuft: ${now}` : 'Gerade läuft keine Musik.', 'Stücke wählen, sperren oder mischen.');
      return { title, lines, buttons: [{ label: 'Öffnen ♪', act: () => this.g.onJukebox?.() }] };
    } else if (p.kind === 'forscher') {
      if (SLIM) {
        const c = curioCount(s), h = s.helden?.length || 0;
        return { title: 'Forscherhaus', lines: ['Hier steht, was ihr Seltsames findet, und hier wohnen die Helden.', [c ? `${c} ${c === 1 ? 'Kuriosität' : 'Kuriositäten'}` : '', h ? `${h} ${h === 1 ? 'Held' : 'Helden'}` : ''].filter(Boolean).join(' · ')], buttons: [{ label: 'Betreten', act: () => this.g.onForscher?.() }] };
      }
      const n = s.reise.kisten.length;
      title = 'Forscherhaus';
      if (n) lines.push(n === 1 ? 'Eine Kiste wartet!' : `${n} Kisten warten!`);
      lines.push('Trupps losschicken und kuriose Funde ausstellen.');
      return { title, lines, buttons: [{ label: 'Betreten', act: () => this.g.onForscher?.() }] };
    } else if (p.kind === 'friedhof') {
      title = 'Friedhof'; lines.push('Hier ruhen Krümel, die ein Monster erwischt hat. Die Friedhof-Upgrades stehen links.');
      if (this.g.s.monster?.revived) lines.push(`Schon ${fmt(this.g.s.monster.revived)}-mal ist ein Krümel wieder aufgestanden.`);
    } else if (p.kind === 'denkmal') {
      const n = stagesDone(s), r = rankOfStages(n), gl = glanzTotal(s);
      title = 'Denkmal-Platz';
      lines.push(`Rang: ${r.name} · ${n} von ${MON_STAGES} Stufen${gl ? ` · ${gl} Glanz-Sterne` : ''}`);
      lines.push(r.next ? `Nächster Rang „${r.next.name}“ bei ${r.next.need} Stufen` : 'Alle Denkmäler aus Sternen!');
      lines.push(`Jede Stufe: dauerhaft +1 % Kernsplitter (jetzt +${Math.round((monKernMult(s) - 1) * 100)} %)`);
      return { title, lines, buttons: [{ label: 'Ziele ansehen', act: () => this.g.onDenkmal?.() }] };
    } else if (p.kind === 'tiergarten') {
      title = 'Tiergarten'; lines.push('Befreite Tiere wohnen hier. Klick auf den Tiergarten = hinein, dort Tiere streicheln (kurz mehr Erz). Die Tiergarten-Upgrades stehen links.');
      // Runde 30 (Wunsch der Person): sichtbar machen, was die Tiere bringen
      const zb = zooBonusText(s.zoo);
      if (zb) lines.push(`Deine Tiere geben dir für immer: ${zb}`);
      if (this.g.zoo.pets.length && this.g.onZooPark) return { title, lines, buttons: [{ label: 'Betreten ♥', act: () => this.g.onZooPark?.() }] };
    } else if (p.kind === 'plot') {
      title = 'Bauplatz'; lines.push('Hier kann als Nächstes gebaut werden: schau im Reiter Dorf.');
    } else if (p.kind === 'plot_locked') {
      title = `Bauplan: ${p.lockName ?? ''}`; lines.push(`braucht: ${p.lockText ?? ''}`);
    } else if (p.kind === 'signpost') {
      title = 'Wegweiser';
      const pick = s.home?.biome;
      lines.push('Wohin soll das Dorf ziehen? Nur Orte, an denen ihr schon wart.');
      lines.push(pick === undefined ? 'Gerade: nach jedem Kernbruch weiterziehen' : `Gerade: das Dorf bleibt hier (${SURFACE_BIOMES[pick].name})`);
      return { title, lines, buttons: [
        { label: 'Weiterziehen', on: pick === undefined, act: () => { const h = { ...(s.home ?? {}) }; delete h.biome; s.home = h; } },
        ...biomeChoices(s).map(i => ({ label: SURFACE_BIOMES[i].name, on: pick === i, act: () => { s.home = { ...(s.home ?? {}), biome: i }; } })),
      ] };
    } else if (p.kind === MAYPOLE.kind) {
      title = MAYPOLE.name; lines.push(MAYPOLE.text, `${T.fests || 0} Dorffeste gefeiert`);
      // Runde 16: welche Feste es in diesem Lauf schon gab
      const kinds = FESTS.filter(f => T['fk_' + f.id]).map(f => `${f.name} ×${T['fk_' + f.id]}`);
      if (kinds.length) lines.push(kinds.join(' · '));
      if (T.festGifts) lines.push(`${T.festGifts} Festgeschenke gefangen`);
    } else if (SPOT_KINDS.has(p.kind)) {
      const sp = SPOTS.find(q => q.kind === p.kind);
      title = sp?.name ?? p.kind; lines.push(sp?.text ?? '');
      if (p.kind === 'woodpile') lines.push(`${fmt(T.logs || 0)} Scheite gebracht`);
    } else if (up) {
      lines.push(`Stufe ${lvl} · ${up.effect(lvl)}`);
      // Runde 52b: wann sich das Gebäude sichtbar verändert
      if (STUFEN.has(p.kind) && lvl > 0) {
        const nx = naechsteBauStufe(lvl, up.max ?? 10), st = this.bauStufeOf(p.kind);
        lines.push(nx ? `Aussehen ${STUFE_NAME[st]} · ab Stufe ${nx} ${st === 1 ? 'groß ausgebaut' : 'ein Prachtbau'}` : 'Aussehen III · Prachtbau');
      }
      // Runde 30 (Wunsch der Person): sagen, wo bzw. wie man das Gebäude nutzt
      const bh = BUILD_HELP[p.kind];
      const use = bh?.nutzen.replace(/^Wirkt von allein\.\s*/, '').replace(/^Klick drauf zeigt.*$/, '').replace(/^Klick drauf: h/, 'H') ?? '';
      if (use) lines.push(use);
    }
    // Zeitgeber: wann tut das Gebäude wieder etwas?
    const fest = this.life.fest;
    if (p.kind === 'bakery' && vs.rushEvery > 0) {
      if (this.rushT > 0) timer = { text: `Kuchen-Rausch läuft noch ${fmtLeft(this.rushT)}`, frac: 1 };
      else next('Nächster Kuchen-Rausch', vs.rushEvery - (T.rush || 0), vs.rushEvery);
    } else if (p.kind === 'belltower' && vs.bellEvery > 0) next('Nächster Weckruf', vs.bellEvery - (T.bell || 0), vs.bellEvery);
    else if (p.kind === 'bank' && vs.bankPct > 0) {
      next('Nächste Zinsen', vs.bankEvery - (T.bank || 0), vs.bankEvery);
      lines.push(`etwa +${oreTxt(Math.min(s.ore * vs.bankPct, Math.max(1, s.oreRate) * vs.bankCapSec))}`);
    } else if (p.kind === 'cardshop' && vs.packEveryMin > 0) next('Nächstes Gratis-Pack', vs.packEveryMin * 60 - (T.pack || 0), vs.packEveryMin * 60);
    else if (p.kind === 'wishwell') {
      lines.push(...this.well.info().lines);
      if (this.well.nextIn() >= 0) next('Nächster Wunsch', this.well.nextIn(), this.well.everySec());
      if (T.wishes) lines.push(`Schon erfüllt: ${fmt(T.wishes)}`);
    } else if (p.kind === 'steinbruch' || p.kind === 'saegewerk') {
      // Runde 34: Werke
      const l = this.L(p.kind), stein = p.kind === 'steinbruch', on = werkOn(s, p.kind);
      const rate = stein ? steinRate(l) : holzRate(l), mat = stein ? 'Stein' : 'Holz';
      if (!on) lines.push(`angehalten: macht gerade kein ${mat} (sonst ${fmt(rate)} pro Minute)`);
      lines.push(`du hast ${fmt(Math.floor(s.mats[stein ? 'stein' : 'holz'] || 0))} ${mat}`);
      if (T[p.kind + 'Made']) lines.push(`${fmt(T[p.kind + 'Made'])} ${mat} gemacht (in diesem Lauf)`);
    } else if (p.kind === 'gluecksrad') {
      // Runde 15: Glücksrad
      const w = this.wheel, n = w.stock(), cap = w.cap(), left = w.nextIn();
      lines.push(`Drehungen: ${n} von ${cap}${n >= cap ? ' · voll, ein Bewohner dreht gleich' : ''}`);
      if (left >= 0) next('Nächste Drehung', left, w.everySec());
      if (T.radX2) lines.push('Der nächste Gewinn zählt doppelt!');
      if (w.last) lines.push(`Zuletzt: ${w.last.seg.name}`);
      if (T.radSpins) lines.push(`${fmt(T.radSpins)}-mal gedreht${T.radJack ? `, ${fmt(T.radJack)} Jackpots` : ''} (in diesem Lauf)`);
    }
    else if (p.kind === 'campfire' || p.kind === 'notice_board' || p.kind === MAYPOLE.kind) {
      const left = this.life.nextFestIn();
      if (fest) {
        timer = { text: `${fest.def.name} läuft noch ${fmtLeft(fest.left)}`, frac: Math.max(0, 1 - fest.left / fest.dur) };
        if (fest.gift === 1) lines.push('Über dem Feuer schwebt ein Festgeschenk: anklicken!');
      }
      else if (left !== null) next('Nächstes Dorffest', left, T.festNext || left || 1);
      else lines.push('Dorffeste gibt es ab 4 Häusern mit Lagerfeuer.');
    } else if (up && !timer && !p.kind.startsWith('house_')) lines.push('wirkt die ganze Zeit');
    // Wer arbeitet hier?
    for (const w of this.life.workersAt(p).slice(0, 2)) lines.push(`Hier arbeitet: ${this.life.nameOf(w)}, ${w.job!.name} (${this.life.status(w)})`);
    if (fest && !timer) lines.push(`Gerade: ${fest.def.name}!`);
    const d = daylight(dayPhase(g.time));
    if (p.kind === 'notice_board') lines.push(d < 0.12 ? 'Es ist Nacht: das Dorf schläft.' : 'Tagsüber wird gearbeitet, nachts geschlafen.');
    // Runde 12b (Wunsch der Person): durch die Gebäude mit Funktion durchklicken
    const tour = this.tour();
    const buttons: InfoButton[] | undefined = tour.includes(p) && tour.length > 1 ? [
      { label: '◀', act: () => this.browse(p, -1) },
      { label: '▶', act: () => this.browse(p, 1) },
    ] : undefined;
    if (p.kind === 'wishwell') return { title, lines: lines.filter(Boolean), timer, buttons: [...this.well.info().buttons, ...(buttons ?? [])] };
    if (p.kind === 'notice_board' && isUnlocked(this.g.s, 'daily')) return { title, lines: lines.filter(Boolean), timer, buttons: [{ label: 'Bitten ansehen', act: () => this.g.onBoard?.() }, ...(buttons ?? [])] };
    if (p.kind === 'gluecksrad') return { title, lines: lines.filter(Boolean), timer, buttons: [{ label: 'Zum Rad', act: () => this.g.onWheel?.() }, ...(buttons ?? [])] };
    if ((p.kind === 'steinbruch' || p.kind === 'saegewerk') && up) {
      const key = p.kind + 'Off', off = !!T[key];
      return { title, lines: lines.filter(Boolean), timer, buttons: [{ label: off ? 'Weiter arbeiten' : 'Anhalten', act: () => { if (off) delete T[key]; else T[key] = 1; } }, ...(buttons ?? [])] };
    }
    return { title, lines: lines.filter(Boolean), timer, buttons };
  }

  // ---------------- Platzhalter-Grafik (bis die Sprites da sind) ----------------
  private drawVillager(ctx: CanvasRenderingContext2D, v: Villager, moving: boolean, lift = 0) {
    const bob = (moving ? Math.abs(Math.sin(v.phase * 10)) : 0) + lift;
    const body = v.variant === '_b' ? '#5a8ad0' : v.variant === '_c' ? '#c86a8a' : '#8a6ac8';
    const x = Math.round(v.x), y = -Math.round(bob);
    ctx.fillStyle = body; ctx.fillRect(x - 2, y - 6, 5, 5);
    ctx.fillStyle = '#ffd8b0'; ctx.fillRect(x - 1, y - 9, 3, 3);
    ctx.fillStyle = '#3a2440'; ctx.fillRect(x - 2, y - 10, 5, 1);
    ctx.fillStyle = '#2a1a30';
    const s = moving ? Math.round(Math.sin(v.phase * 10)) : 0;
    ctx.fillRect(x - 2 + s, y - 1, 1, 1); ctx.fillRect(x + 2 - s, y - 1, 1, 1);
  }

  private drawCarry(ctx: CanvasRenderingContext2D, kind: string, x: number, y: number) {
    const anim = kind === 'coin' ? 'coin' : kind === 'pack' ? '' : kind;
    if (anim && hasSheet('ore') && hasAnim('ore', anim)) { drawSprite(ctx, 'ore', anim, this.g.time, x, y, { scale: 0.6 }); return; }
    if (kind === 'log') { ctx.fillStyle = '#8a5a3a'; ctx.fillRect(x - 3, y - 1, 6, 2); ctx.fillStyle = '#d8a870'; ctx.fillRect(x + 2, y - 1, 1, 2); return; }
    if (kind === 'tool') { ctx.fillStyle = '#8a6a4a'; ctx.fillRect(x, y - 2, 1, 5); ctx.fillStyle = '#c8c8e0'; ctx.fillRect(x - 2, y - 2, 5, 1); return; }
    ctx.fillStyle = ({ bread: '#d89050', book: '#6a8aff', pack: '#ff6ad0', bucket: '#7a8ab0', flour: '#e8e0d0', veg: '#ff9a3a' } as Record<string, string>)[kind] ?? '#ffd76a';
    ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    if (kind === 'bucket') { ctx.fillStyle = '#8ad0ff'; ctx.fillRect(x - 1, y - 1.5, 2, 1); }
    if (kind === 'veg') { ctx.fillStyle = '#5ab04a'; ctx.fillRect(x, y - 2.5, 1, 1); }
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x - 1.5, y - 1.5, 1, 1);
  }

  private drawBlades(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const a = this.g.time * (this.rushT > 0 ? 2.4 : 1.1);
    ctx.strokeStyle = '#d8c8e8'; ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      const q = a + k * Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(q) * 14, y + Math.sin(q) * 14); ctx.stroke();
    }
    ctx.fillStyle = '#5a4070'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }

  /** Haus aus Erdgeschoss, Stockwerken und Dach; Stil und Kleinkram per Zufall je Haus (fest). */
  private drawHouse(ctx: CanvasRenderingContext2D, p: EnvProp, dark: boolean) {
    const st = p.kind.slice(-1), fl = p.floors ?? 0, x = p.x, t = this.g.time;
    const h = hashN(p.n ?? 0);
    // Runde 11 (Polish): detailreichere Hausteile aus house_parts2, sonst die alten aus house_parts
    const hp = hasSheet('house_parts2') && hasAnim('house_parts2', 'house_base_' + st) ? 'house_parts2' : 'house_parts';
    if (hasSheet(hp) && hasAnim(hp, 'house_base_' + st)) {
      const pick = (part: string) => { const n = `house_${part}_${st}`; return dark && hasAnim(hp, n + '_dark') ? n + '_dark' : n; };
      // Runde 13: Putz in der Farbe des Bioms (Wüste Lehm, Küste weiß-blau, Winter kühl …)
      const wall = this.g.surface?.pal('wall');
      drawSprite(ctx, hp, pick('base'), t, x, -8, { pal: wall });
      for (let k = 0; k < fl; k++) drawSprite(ctx, hp, pick('mid'), t, x, -24 - 16 * k, { flip: ((h >>> k) & 1) > 0, pal: wall });
      drawSprite(ctx, hp, pick('roof'), t, x, -24 - 16 * fl, { pal: this.g.surface?.pal('roof') });
      this.houseDeco(ctx, x, -16, fl, 16, h, t);
      return;
    }
    const P = HOUSE_LOOK[st] ?? HOUSE_LOOK.a, w = P.w, half = w / 2;
    const top = -(P.base + fl * P.storey);
    // Wände
    ctx.fillStyle = P.wall; ctx.fillRect(x - half, top, w, -top);
    ctx.fillStyle = P.trim;
    if (st === 'b' || st === 'f') for (let yy = top + 2; yy < 0; yy += 4) for (let xx = -half + ((yy >> 2) & 1) * 3; xx < half - 1; xx += 6) ctx.fillRect(x + xx, yy, 4, 1);
    if (st === 'c') { for (let xx = -half; xx <= half - 1; xx += 8) ctx.fillRect(x + xx, top, 1, -top); ctx.fillRect(x - half, top, w, 1); }
    if (st === 'a') for (let xx = -half + 3; xx < half; xx += 5) ctx.fillRect(x + xx, top, 1, -top);
    if (st === 'g') for (let yy = top + 2; yy < 0; yy += 3) ctx.fillRect(x - half, yy, w, 1); // Blockhaus-Balken
    if (st === 'h') { ctx.fillRect(x - half, top, 1, -top); ctx.fillRect(x + half - 1, top, 1, -top); }
    // Stockwerk-Kanten
    ctx.fillStyle = P.trim;
    for (let k = 0; k < fl; k++) ctx.fillRect(x - half - 1, -P.base - k * P.storey, w + 2, 1);
    // Fenster: Erdgeschoss 1, jedes Stockwerk 2 (manchmal ein rundes)
    const lit = (k: number) => !dark || ((h >>> (k + 3)) & 3) === 0;
    const win = (wx: number, wy: number, k: number, round = false) => {
      ctx.fillStyle = lit(k) ? (Math.sin(t * 0.7 + k + x) > 0.97 ? '#ffe0a0' : '#ffc46a') : '#2a2040';
      if (round) { ctx.fillRect(x + wx, wy + 1, 4, 2); ctx.fillRect(x + wx + 1, wy, 2, 4); }
      else ctx.fillRect(x + wx, wy, 4, 4);
      ctx.fillStyle = P.trim; ctx.fillRect(x + wx + 1.5, wy, 1, 4);
    };
    win(st === 'e' ? -2 : -half + 4, -P.base + 3, 0);
    for (let k = 0; k < fl; k++) {
      const wy = -P.base - (k + 1) * P.storey + 3;
      if (st === 'e') win(-2, wy, k + 1, ((h >>> k) & 3) === 0);
      else { win(-half + 4, wy, k * 2 + 1, ((h >>> (k * 2)) & 7) === 0); win(half - 8, wy, k * 2 + 2); }
    }
    // Tür
    ctx.fillStyle = '#1a1028'; ctx.fillRect(x + (st === 'e' ? -2 : 2), -7, 4, 7);
    ctx.fillStyle = '#ffd76a'; ctx.fillRect(x + (st === 'e' ? 1 : 5), -4, 1, 1);
    // Dach
    ctx.fillStyle = P.roof;
    if (st === 'g') {
      // Strohdach: breit, flach, mit Halm-Streifen, hängt über
      ctx.beginPath(); ctx.moveTo(x - half - 5, top + 2); ctx.lineTo(x - 3, top - P.roofH); ctx.lineTo(x + 3, top - P.roofH); ctx.lineTo(x + half + 5, top + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8c070';
      for (let xx = -half - 3; xx < half + 4; xx += 3) ctx.fillRect(x + xx, top - 1 - ((h >>> (xx & 15)) & 1), 1, 3);
      ctx.fillStyle = '#7a5a2a'; ctx.fillRect(x - half - 5, top + 1, w + 10, 1);
    } else if (st === 'h') {
      // Türmchen mit Zwiebeldach und Spitze
      ctx.beginPath(); ctx.ellipse(x, top - 4, half + 1, 6, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - half + 1, top - 4); ctx.lineTo(x, top - P.roofH); ctx.lineTo(x + half - 1, top - 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = P.trim; ctx.fillRect(x - half - 1, top - 1, w + 2, 1);
      ctx.fillStyle = '#ffd76a'; ctx.fillRect(x, top - P.roofH - 3, 1, 3);
      if (Math.sin(t * 1.3 + x) > 0.9) { ctx.fillStyle = '#fff6c0'; ctx.fillRect(x - 1, top - P.roofH - 3, 3, 1); }
    } else if (st === 'd') {
      ctx.beginPath(); ctx.ellipse(x, top, half + 4, P.roofH, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#e8d0d8';
      for (let k = 0; k < 4; k++) ctx.fillRect(x - half + 2 + ((h >>> (k * 3)) % (w - 2)), top - 2 - ((h >>> (k * 2)) % (P.roofH - 3)), 2, 2);
    } else if (st === 'b' || st === 'f') {
      ctx.fillRect(x - half - 2, top - P.roofH, w + 4, P.roofH);
      ctx.fillStyle = P.trim; ctx.fillRect(x - half - 2, top - 1, w + 4, 1);
      for (let xx = -half; xx < half; xx += 4) ctx.fillRect(x + xx, top - P.roofH - 2, 2, 2); // Zinnen
    } else {
      ctx.beginPath(); ctx.moveTo(x - half - 3, top); ctx.lineTo(x, top - P.roofH); ctx.lineTo(x + half + 3, top); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath(); ctx.moveTo(x, top - P.roofH); ctx.lineTo(x + half + 3, top); ctx.lineTo(x + half - 1, top); ctx.closePath(); ctx.fill();
    }
    this.houseDeco(ctx, x, -P.base, fl, P.storey, h, t, top - P.roofH, half);
  }

  /** Runde 15: Blick auf ein Wohnhaus für houselife.ts (Fenster, Garten, Balkon). Nur für Sprite-Häuser. */
  private houseView(p: EnvProp, dark: boolean): HouseView | null {
    const st = p.kind.slice(-1);
    if (!hasSheet('house_parts2') || !hasAnim('house_parts2', 'house_base_' + st) || !Number.isInteger(p.x)) return null;
    const fl = p.floors ?? 0, h2 = hashN((p.n ?? 0) + 99), look = HOUSE_LOOK[st] ?? HOUSE_LOOK.a;
    return {
      x: p.x, n: p.n ?? 0, style: st, floors: fl, tier: p.tier ?? 0,
      warm: !(dark && !this.life.litHome(p.x)),
      night: 1 - daylight(dayPhase(this.g.time)), wind: this.g.weather?.wind ?? 0, t: this.g.time,
      h: hashN(p.n ?? 0), side: (h2 & 1) ? 1 : -1, half: Math.floor(look.w / 2) - 1, top: -this.houseTop(p.kind, fl),
    };
  }

  /** Kleinkram an Häusern: Blumenkasten, Wäscheleine, Katze, Wetterfahne, Schild (fest je Haus). */
  private houseDeco(ctx: CanvasRenderingContext2D, x: number, base: number, fl: number, storey: number, h: number, t: number, roofTop = base - fl * storey - 16, half = 12) {
    const own = (k: string) => hasSheet('house_deco') && hasAnim('house_deco', k);
    const put = (k: string, dx: number, dy: number, flip = false) => drawSprite(ctx, 'house_deco', k, t + (h % 13), x + dx, dy, { flip });
    if ((h & 3) === 0 && fl > 0) { // Blumenkasten
      const wy = base - storey + 7;
      if (own('deco_flowerbox')) put('deco_flowerbox', -half + 7, wy - 3);
      else { ctx.fillStyle = '#5a3a2a'; ctx.fillRect(x - half + 3, wy, 6, 2); ctx.fillStyle = ['#ff8ad8', '#ffd36a', '#8af0ff'][h % 3]; ctx.fillRect(x - half + 3, wy - 1, 1, 1); ctx.fillRect(x - half + 6, wy - 1, 1, 1); ctx.fillRect(x - half + 8, wy - 1, 1, 1); }
    }
    if (((h >>> 2) & 3) === 1 && fl >= 2) { // Wäscheleine zwischen zwei Stockwerken
      const wy = base - storey * 1.5;
      if (own('deco_laundry')) put('deco_laundry', half + 6, wy + 4);
      else {
        ctx.fillStyle = '#8a7a9a'; ctx.fillRect(x + half, wy, 8, 1);
        const sw = Math.round(Math.sin(t * 2 + x) * 0.6);
        ctx.fillStyle = '#c86a8a'; ctx.fillRect(x + half + 1 + sw, wy + 1, 2, 3);
        ctx.fillStyle = '#6ab0d8'; ctx.fillRect(x + half + 5 + sw, wy + 1, 2, 2);
      }
    }
    if (((h >>> 4) & 7) === 2) { // Katze auf dem Dach, wedelt mit dem Schwanz
      if (own('deco_cat')) put('deco_cat', 5, roofTop + 2);
      else {
        const cy = roofTop + 3 + Math.round((half - 4) * 0.4);
        ctx.fillStyle = '#1a1020'; ctx.fillRect(x + 4, cy - 2, 3, 2); ctx.fillRect(x + 4, cy - 3, 1, 1); ctx.fillRect(x + 6, cy - 3, 1, 1);
        ctx.fillRect(x + 7 + Math.round(Math.sin(t * 3 + x)), cy - 3, 1, 2);
        ctx.fillStyle = '#ffd76a'; ctx.fillRect(x + 5, cy - 2, 1, 1);
      }
    }
    if (own('deco_ivy') && ((h >>> 12) & 3) === 0) put('deco_ivy', half - 5, -10, (h & 1) > 0); // Efeu an der Wand
    if (own('deco_mailbox') && ((h >>> 14) & 3) === 1) put('deco_mailbox', half + 4, -8);
    if (own('deco_pumpkin') && ((h >>> 16) & 7) === 2) put('deco_pumpkin', -half - 3, -8);
    if (own('deco_lantern') && ((h >>> 18) & 3) === 3) put('deco_lantern', half + 3, -12);
    if (own('deco_birdhouse') && fl >= 1 && ((h >>> 20) & 3) === 0) put('deco_birdhouse', -half - 4, base - storey * fl);
    // Runde 32 (Wunsch der Person): keine Antenne und keine Wetterfahne mehr auf dem Dach
    if (((h >>> 9) & 3) === 1) { // Schild an der Tür
      if (own('deco_sign')) put('deco_sign', -half - 4, -8);
      else { ctx.fillStyle = '#6a4a3a'; ctx.fillRect(x - half - 4, -10, 5, 3); ctx.fillRect(x - half - 2, -7, 1, 7); }
    }
  }

  /** Gesperrter Bauplatz: Pflöcke, Schloss-Schild und die Bedingung als kleine Schrift. */
  private drawLockedPlot(ctx: CanvasRenderingContext2D, p: EnvProp) {
    const t = this.g.time, x = p.x;
    if (hasSheet('env') && hasAnim('env', 'plot')) drawSprite(ctx, 'env', 'plot', t, x, -16, { alpha: 0.45 });
    else { ctx.fillStyle = 'rgba(90,70,110,0.5)'; ctx.fillRect(x - 14, -2, 28, 2); ctx.fillRect(x - 14, -8, 1, 8); ctx.fillRect(x + 13, -8, 1, 8); }
    const bob = Math.round(Math.sin(t * 2 + x) * 0.6);
    if (hasSheet('house_deco') && hasAnim('house_deco', 'lock_sign')) drawSprite(ctx, 'house_deco', 'lock_sign', t, x, -8 + bob);
    else {
      ctx.fillStyle = '#5a4a3a'; ctx.fillRect(x, -10, 1, 10);
      ctx.fillStyle = '#7a6a4a'; ctx.fillRect(x - 6, -20 + bob, 13, 10);
      ctx.fillStyle = '#ffd76a'; ctx.fillRect(x - 2, -16 + bob, 5, 4);
      ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 1; ctx.strokeRect(x - 1.5, -18.5 + bob, 3, 3);
    }
    // Runde 12b (Wunsch der Person): nur Schloss und Tiefe, der Text steht in der Blase beim Anklicken
    const d = /(\d+) m tief/.exec(p.lockText ?? '')?.[1];
    if (d) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.font = '6px Silkscreen, monospace';
      ctx.fillStyle = '#ffe0a8';
      outlined(ctx, `${d} m`, x, -24);
    }
  }

  /** Baugerüst, während ein Stockwerk aufgesetzt wird. */
  private drawScaffold(ctx: CanvasRenderingContext2D, x: number, top: number, life: number) {
    const a = Math.min(1, life * 2);
    if (hasSheet('env') && hasAnim('env', 'build_scaffold')) { drawSprite(ctx, 'env', 'build_scaffold', this.g.time, x, top + 12, { alpha: a }); return; }
    ctx.globalAlpha = a;
    ctx.fillStyle = '#8a6a4a';
    ctx.fillRect(x - 15, top - 4, 1, 16); ctx.fillRect(x + 14, top - 4, 1, 16);
    ctx.fillRect(x - 15, top - 4, 30, 1); ctx.fillRect(x - 15, top + 4, 30, 1);
    ctx.fillStyle = '#ffd76a';
    const hx = x - 10 + ((this.g.time * 30) % 20);
    ctx.fillRect(hx, top - 7 + Math.round(Math.abs(Math.sin(this.g.time * 12)) * -2), 2, 2);
    ctx.globalAlpha = 1;
  }

  /**
   * Runde 20 (Design-Rundgang, nur Optik): Spät sind alle Häuser gleich hoch (volle Stockwerke) und wirkten wie eine
   * Hochhaus-Reihe. Höhere Häuser bekommen je nach Haus (fest per Hash) einen Dachaufbau: Gaube, Türmchen,
   * Taubenschlag oder Doppel-Schornstein. So wird die Dach-Linie unruhig wie in einem echten Dorf.
   */
  roofExtra(p: EnvProp): number {
        // Runde 32: Dachaufbauten wirkten wie Kisten auf dem Dach, deshalb aus (Code bleibt für später)
    void p;
    return 0;
  }
  roofExtraH(p: EnvProp): number { return [0, 6, 13, 10, 9][this.roofExtra(p)]; }
  private drawRoofExtra(ctx: CanvasRenderingContext2D, p: EnvProp, dark: boolean) {
    const kind = this.roofExtra(p);
    if (!kind) return;
    const x = Math.round(p.x), top = -this.houseTop(p.kind, p.floors ?? 0) + 3, t = this.g.time;
    const h = hashN((p.n ?? 0) * 13 + 5);
    const win = dark ? '#2a2040' : '#ffc46a';
    const roof = ['#8a3a4a', '#4a5a8a', '#6a4a3a', '#3a6a5a'][h % 4], roofHi = ['#c06a7a', '#7a8ac0', '#9a7a5a', '#6a9a8a'][h % 4];
    if (kind === 1) { // Gaube mit Fenster
      ctx.fillStyle = '#d8c8b8'; ctx.fillRect(x - 4, top - 5, 8, 6);
      ctx.fillStyle = win; ctx.fillRect(x - 2, top - 3, 4, 3);
      ctx.fillStyle = '#4a3a4a'; ctx.fillRect(x, top - 3, 1, 3);
      ctx.fillStyle = roof; ctx.fillRect(x - 5, top - 7, 10, 2); ctx.fillRect(x - 3, top - 8, 6, 1);
      ctx.fillStyle = roofHi; ctx.fillRect(x - 5, top - 7, 10, 1);
    } else if (kind === 2) { // Türmchen mit Spitzdach
      ctx.fillStyle = '#c8b8a8'; ctx.fillRect(x - 3, top - 7, 6, 8);
      ctx.fillStyle = '#8a7a6a'; ctx.fillRect(x + 2, top - 7, 1, 8);
      ctx.fillStyle = win; ctx.fillRect(x - 1, top - 5, 2, 3);
      ctx.fillStyle = roof;
      for (let k = 0; k < 5; k++) ctx.fillRect(x - 4 + k, top - 8 - k, 9 - 2 * k, 1);
      ctx.fillStyle = roofHi; ctx.fillRect(x - 4, top - 8, 3, 1);
      ctx.fillStyle = '#ffd76a'; ctx.fillRect(x, top - 14, 1, 2);
    } else if (kind === 3) { // Taubenschlag auf Stange, eine Taube kommt und geht
      ctx.fillStyle = '#6a4a3a'; ctx.fillRect(x, top - 4, 1, 5);
      ctx.fillStyle = '#d0b090'; ctx.fillRect(x - 3, top - 8, 7, 4);
      ctx.fillStyle = '#3a2a2a'; ctx.fillRect(x - 1, top - 7, 2, 2);
      ctx.fillStyle = roof; ctx.fillRect(x - 4, top - 10, 9, 2);
      ctx.fillStyle = roofHi; ctx.fillRect(x - 4, top - 10, 9, 1);
      if (Math.sin(t * 0.3 + h) > -0.2) { ctx.fillStyle = '#e8e0f0'; ctx.fillRect(x + 3, top - 12, 2, 2); ctx.fillStyle = '#ff9a6a'; ctx.fillRect(x + 5, top - 11, 1, 1); }
    } else if (kind === 4) { // zwei unterschiedlich hohe Schornsteine
      for (const [dx, hh] of [[-3, 9], [2, 6]] as [number, number][]) {
        ctx.fillStyle = '#5a3a3e'; ctx.fillRect(x + dx, top - hh + 2, 3, hh);
        ctx.fillStyle = '#8a5a5e'; ctx.fillRect(x + dx - 1, top - hh + 1, 5, 2);
      }
      if (!dark) for (let k = 0; k < 2; k++) {
        const ph = (t * 0.4 + k / 2 + (h % 5) * 0.2) % 1;
        ctx.fillStyle = `rgba(210,200,230,${0.4 * (1 - ph)})`;
        ctx.fillRect(Math.round(x - 2 + Math.sin(ph * 5 + k) * 2), Math.round(top - 9 - ph * 12), 2, 2);
      }
    }
  }

  /**
   * Runde 10: Die Ausbaustufe sieht man am Haus. 1 Schornstein, 2 Vordach über der Tür, 3 Garten mit Zaun,
   * 4 Fahne (und Balkon ab 1 Stockwerk), 5 goldene Dachspitze mit Lichterkette. Pixel-Kleinkram über dem Haus-Sprite.
   */
  private drawTier(ctx: CanvasRenderingContext2D, p: EnvProp, dark: boolean) {
    const tier = p.tier ?? 0, x = p.x, t = this.g.time;
    if (tier <= 0) return;
    const fl = p.floors ?? 0, top0 = -this.houseTop(p.kind, fl), h = hashN((p.n ?? 0) + 99);
    // Runde 20: Fahne und Goldspitze sitzen auf dem Dachaufbau (falls es einen gibt)
    const top = top0 - this.roofExtraH(p);
    const look = HOUSE_LOOK[p.kind.slice(-1)] ?? HOUSE_LOOK.a;
    const side = (h & 1) ? 1 : -1, half = Math.floor(look.w / 2) - 1, eave = top0 + 16;
    const cx = x + side * Math.min(7, half - 3), cy = eave - 5;
    // Runde 14 (Leistung): die festen Teile (Schornstein, Vordach, Garten, Fahnenmast, Balkon) als fertiges Bild,
    // nur Rauch, Fahne und Lichter werden jedes Bild gezeichnet. Sie überlappen die festen Teile nicht.
    if (Number.isInteger(x)) {
      const W = 64, H = -top + 16;
      stamp(ctx, `tier|${p.kind}|${tier}|${fl}|${side}|${top - top0}`, x - W / 2, top - 14, W, H, c => { c.translate(W / 2, -(top - 14)); this.tierStatic(c, 0, tier, fl, top, side, half, eave); });
    } else this.tierStatic(ctx, x, tier, fl, top, side, half, eave);
    // 1: Schornstein raucht, wenn jemand zuhause ist (oder tagsüber)
    if (!dark || this.life.litHome(x)) {
      for (let k = 0; k < 3; k++) {
        const ph = (t * 0.5 + k / 3 + (h % 7) * 0.13) % 1;
        ctx.fillStyle = `rgba(210,200,230,${0.45 * (1 - ph)})`;
        ctx.fillRect(Math.round(cx - 1 + Math.sin(ph * 5 + k) * 2), Math.round(cy - 8 - ph * 12), 2, 2);
      }
    }
    // Runde 32 (Wunsch der Person: komische Flaggen): keine Fahne und keine Goldspitze mehr auf dem Dach
    if (tier >= 5) { // warme Lichterkette unter dem Dach, feste Farben (kein Blinken)
      const cols = ['#ffd36a', '#ffb07a', '#ffe0a0'];
      for (let k = -half - 1, i = 0; k <= half + 1; k += 3, i++) {
        ctx.fillStyle = cols[i % 3];
        ctx.fillRect(x + k, eave + 1 + (i & 1), 1, 1);
      }
    }
  }
  /** Feste Teile der Haus-Ausbaustufen (ohne Bewegung). */
  private tierStatic(ctx: CanvasRenderingContext2D, x: number, tier: number, fl: number, _top: number, side: number, half: number, eave: number) {
    const cx = x + side * Math.min(7, half - 3), cy = eave - 5;
    ctx.fillStyle = '#4a2e36'; ctx.fillRect(cx - 2, cy - 5, 4, 6);
    ctx.fillStyle = '#7a4a52'; ctx.fillRect(cx - 3, cy - 6, 6, 2);
    if (tier >= 2) { // Vordach über der Tür auf zwei Pfosten
      const d = Math.min(5, half - 1);
      ctx.fillStyle = '#5a3a2a'; ctx.fillRect(x - d, -9, 1, 9); ctx.fillRect(x + d, -9, 1, 9);
      ctx.fillStyle = '#8a3a4a'; ctx.fillRect(x - d - 1, -11, 2 * d + 3, 2);
      ctx.fillStyle = '#c06a7a'; ctx.fillRect(x - d - 1, -11, 2 * d + 3, 1);
    }
    if (tier >= 3) { // Garten mit Zaun
      this.drawGarden(ctx, x);
      ctx.fillStyle = '#9a7a5a';
      for (let k = -17; k <= 17; k += 3) ctx.fillRect(x + k, -3, 1, 3);
      ctx.fillRect(x - 17, -2, 35, 1);
    }
    if (tier >= 4) { // Balkon am obersten Stockwerk (Runde 32: ohne Fahnenmast)
      if (fl >= 1) this.drawBalcony(ctx, side > 0 ? x - half - 5 : x + half - 1, eave + 12, side);
    }
  }

  /**
   * Runde 53 (Stil: Balkon hing ohne Rand in der Luft): Holzbalkon mit dunklem Rand, Bohlen, Geländer mit Handlauf
   * und zwei schrägen Streben bis an die Hauswand. bx = linke Kante (7 breit), by = Boden-Zeile, side wie drawTier.
   */
  private drawBalcony(ctx: CanvasRenderingContext2D, bx: number, by: number, side: number) {
    const wall = side > 0 ? 1 : -1; // Hauswand liegt rechts (1) bzw. links (-1) vom Balkon
    const px: [number, number, string][] = [];
    const P = (dx: number, dy: number, c: string) => px.push([bx + dx, by + dy, c]);
    // Handlauf, Pfosten, Boden aus Bohlen, Stirnbrett
    for (let k = 0; k < 7; k++) P(k, -4, k === 0 || k === 6 ? '#8a5a3a' : '#d8a868');
    for (let k = 0; k < 7; k += 2) for (let r = -3; r <= -1; r++) P(k, r, r === -3 ? '#b07a48' : '#8a5a3a');
    for (let k = 0; k < 7; k++) { P(k, 0, k % 3 === 1 ? '#c08850' : '#a06a40'); P(k, 1, '#6a3e2a'); }
    // Streben vom äußeren Ende schräg zur Wand
    const ox = wall > 0 ? 1 : 5;
    for (let r = 0; r < 4; r++) P(ox + wall * r, 2 + r, r === 0 ? '#7a4a30' : '#8a5a3a');
    const own = new Set(px.map(([x, y]) => x * 4096 + y));
    ctx.fillStyle = '#120c1c';
    for (const [x, y] of px) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (own.has(nx * 4096 + ny)) continue;
      // zur Hauswand hin kein Rand (der Balkon steckt in der Wand)
      if ((wall > 0 && nx >= bx + 6 && dx > 0) || (wall < 0 && nx <= bx && dx < 0)) continue;
      ctx.fillRect(nx, ny, 1, 1);
    }
    for (const [x, y, c] of px) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); }
  }

  /** Runde 36: Szenen-Platz zwischen zwei Häusern (von Hand gesetztes Pixel-Bild je Biom, einmal gemalt, dann gestempelt). */
  private drawPlatz(ctx: CanvasRenderingContext2D, p: EnvProp) {
    const id = p.scene as PlatzId | undefined;
    if (!id) return;
    const biome = this.g.surface?.biome?.id ?? 'tal';
    const art = platzArt(id, biome), h = art.length, w = art[0].length;
    stamp(ctx, `platz|${id}|${biome}`, Math.round(p.x) - Math.floor(w / 2), -h, w, h, c => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const ch = art[y][x];
        const col = ch === 'O' ? PLATZ_OUTLINE : platzColor(ch, x, biome);
        if (col) { c.fillStyle = col; c.fillRect(x, y, 1, 1); }
      }
    });
  }

  /** Runde 20: kleiner Hausgarten in der Lücke zwischen zwei Häusern (Zaun, Beet, Busch, mal Vogelbad oder Apfelbaum). */
  private drawHomeGarden(ctx: CanvasRenderingContext2D, p: EnvProp) {
    const x = Math.round(p.x), t = this.g.time, h = hashN(Math.round(p.x) * 3 + 17);
    const winter = this.g.surface?.biome?.id === 'winter';
    // Beet mit Blumen in zwei Reihen
    ctx.fillStyle = '#3a2620'; ctx.fillRect(x - 11, -2, 22, 2);
    const cols = [['#ff8ad8', '#ffd36a', '#ffffff'], ['#ff6a6a', '#ffb347', '#ffd36a'], ['#8ab4ff', '#c08aff', '#ffffff']][h % 3];
    for (let k = -10; k <= 10; k += 3) {
      const sway = Math.sin(t * 1.3 + k + x) > 0.6 ? 1 : 0;
      ctx.fillStyle = '#3e7a3a'; ctx.fillRect(x + k, -4, 1, 2);
      ctx.fillStyle = winter ? '#e8f0ff' : cols[(k + 10 + (h >> 3)) % 3];
      ctx.fillRect(x + k + sway, -5, 1, 1);
    }
    // Busch oder kleiner Baum hinten
    const bx = x + ((h & 4) ? 6 : -6);
    if (h % 5 === 0) { // Apfelbäumchen
      ctx.fillStyle = '#5a3a2a'; ctx.fillRect(bx, -10, 1, 8);
      ctx.fillStyle = winter ? '#c8d8e8' : '#3e7a3a'; ctx.fillRect(bx - 4, -16, 9, 6); ctx.fillRect(bx - 3, -17, 7, 1);
      ctx.fillStyle = winter ? '#e8f0ff' : '#5a9a4a'; ctx.fillRect(bx - 3, -16, 4, 2);
      if (!winter) { ctx.fillStyle = '#ff5a5a'; ctx.fillRect(bx - 2, -13, 1, 1); ctx.fillRect(bx + 2, -15, 1, 1); ctx.fillRect(bx + 1, -12, 1, 1); }
    } else {
      ctx.fillStyle = winter ? '#c8d8e8' : '#2e5a3e'; ctx.fillRect(bx - 4, -7, 8, 5); ctx.fillRect(bx - 3, -8, 6, 1);
      ctx.fillStyle = winter ? '#e8f0ff' : '#4a8a4a'; ctx.fillRect(bx - 3, -7, 3, 2);
    }
    // Vogelbad auf der anderen Seite, ab und zu badet ein Vogel
    if (h % 3 === 1) {
      const vx = x - ((h & 4) ? 6 : -6);
      ctx.fillStyle = '#8a8aa0'; ctx.fillRect(vx, -6, 1, 4); ctx.fillRect(vx - 2, -7, 5, 1);
      ctx.fillStyle = '#6ab8ff'; ctx.fillRect(vx - 1, -8, 3, 1);
      if (Math.sin(t * 0.4 + h) > 0.3) { ctx.fillStyle = '#7a5a4a'; ctx.fillRect(vx + 1, -10, 2, 2); ctx.fillStyle = '#ffb347'; ctx.fillRect(vx + 3, -9, 1, 1); }
    }
    // niedriger Lattenzaun vorne
    ctx.fillStyle = '#b89a7a';
    for (let k = -12; k <= 12; k += 3) ctx.fillRect(x + k, -3, 1, 3);
    ctx.fillStyle = '#8a6a4a'; ctx.fillRect(x - 12, -2, 25, 1);
  }

  private drawGarden(ctx: CanvasRenderingContext2D, x: number) {
    const cols = ['#ff8ad8', '#ffd36a', '#8af0ff'];
    for (let k = -14; k <= 14; k += 4) { ctx.fillStyle = '#2e5a3e'; ctx.fillRect(x + k, -2, 1, 2); ctx.fillStyle = cols[(k + 14) / 4 % 3]; ctx.fillRect(x + k, -3, 1, 1); }
  }

  private drawFallback(ctx: CanvasRenderingContext2D, kind: string, x: number) {
    const t = this.g.time;
    const box = (w: number, h: number, wall: string, roof: string) => {
      ctx.fillStyle = wall; ctx.fillRect(x - w / 2, -h, w, h);
      ctx.fillStyle = roof;
      ctx.beginPath(); ctx.moveTo(x - w / 2 - 3, -h); ctx.lineTo(x, -h - 11); ctx.lineTo(x + w / 2 + 3, -h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1a1028'; ctx.fillRect(x - 2, -7, 4, 7);
    };
    const win = (wx: number, wy: number, c = '#ffc46a') => { ctx.fillStyle = c; ctx.fillRect(x + wx, wy, 4, 4); };
    switch (kind) {
      case 'greenhouse': {
        // Runde 10: Gewächshaus aus Glas mit Pflanzen, die bei Festen blühen
        ctx.fillStyle = '#3a2a3a'; ctx.fillRect(x - 15, -3, 30, 3);
        ctx.fillStyle = 'rgba(150,230,220,0.28)'; ctx.fillRect(x - 14, -18, 28, 15);
        ctx.beginPath(); ctx.moveTo(x - 15, -18); ctx.lineTo(x, -27); ctx.lineTo(x + 15, -18); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#d8e8f0';
        for (const k of [-14, -7, 0, 7, 13]) ctx.fillRect(x + k, -18, 1, 15);
        ctx.fillRect(x - 15, -18, 30, 1);
        ctx.beginPath(); ctx.moveTo(x - 15, -18); ctx.lineTo(x, -27); ctx.lineTo(x + 1, -26); ctx.lineTo(x - 14, -17); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + 15, -18); ctx.lineTo(x, -27); ctx.lineTo(x - 1, -26); ctx.lineTo(x + 14, -17); ctx.closePath(); ctx.fill();
        const bloom = this.life.fest ? 1 : 0;
        for (let k = 0; k < 6; k++) {
          const px = x - 12 + k * 5, ph = 4 + ((hashN(k + 7) >>> 3) % 6) + Math.round(Math.sin(t * 0.8 + k) * 0.5);
          ctx.fillStyle = '#3e8a4e'; ctx.fillRect(px, -3 - ph, 1, ph); ctx.fillRect(px - 1, -5 - ph / 2, 1, 1); ctx.fillRect(px + 1, -6 - ph / 3, 1, 1);
          ctx.fillStyle = ['#ff8ad8', '#ffd36a', '#8af0ff', '#ff6a6a'][(k + bloom * Math.floor(t * 2)) % 4];
          ctx.fillRect(px - (bloom ? 1 : 0), -4 - ph, 1 + bloom * 2, 1 + bloom);
        }
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x - 11, -16, 1, 4); ctx.fillRect(x + 3, -16, 1, 3);
        break;
      }
      case 'wishwell': {
        // Runde 10: Wunschbrunnen: runder Steinrand, Dach, Wasser glitzert, Münzen am Boden
        ctx.fillStyle = '#4a4466'; ctx.fillRect(x - 10, -8, 20, 8);
        ctx.fillStyle = '#6a6488';
        for (let k = -10; k < 10; k += 4) ctx.fillRect(x + k + ((k >> 2) & 1), -8, 3, 2);
        ctx.fillRect(x - 11, -9, 22, 1);
        ctx.fillStyle = '#2a6a9a'; ctx.fillRect(x - 8, -9, 16, 1);
        if (Math.sin(t * 3 + x) > 0.4) { ctx.fillStyle = '#c8f0ff'; ctx.fillRect(x - 3 + Math.round(Math.sin(t) * 4), -9, 1, 1); }
        ctx.fillStyle = '#5a3a2a'; ctx.fillRect(x - 9, -22, 2, 13); ctx.fillRect(x + 7, -22, 2, 13);
        ctx.fillStyle = '#3a6a8a';
        ctx.beginPath(); ctx.moveTo(x - 13, -21); ctx.lineTo(x, -29); ctx.lineTo(x + 13, -21); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5a9ab8'; ctx.fillRect(x - 12, -21, 24, 1);
        ctx.fillStyle = '#8a6a4a'; ctx.fillRect(x - 7, -17, 14, 1);
        ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x - 1, -16, 2, 3); // Eimer
        ctx.fillStyle = '#ffd76a';
        for (let k = 0; k < 3; k++) ctx.fillRect(x - 14 + k * 2 + ((hashN(k) >>> 2) & 1), -1, 1, 1);
        if (Math.sin(t * 5 + x) > 0.85) { ctx.fillStyle = '#fff6c0'; ctx.fillRect(x - 13, -2, 1, 1); }
        break;
      }
      case 'townhall': {
        // Runde 10: Rathaus: breites Haus mit Säulen, Uhr im Giebel und Fahnen
        ctx.fillStyle = '#3a2e52'; ctx.fillRect(x - 20, -22, 40, 22);
        ctx.fillStyle = '#4e4070'; ctx.fillRect(x - 21, -23, 42, 2); ctx.fillRect(x - 22, -2, 44, 2);
        ctx.fillStyle = '#6a5a8a'; for (const k of [-17, -9, 7, 15]) ctx.fillRect(x + k, -21, 2, 19);
        ctx.fillStyle = '#5a2a5a';
        ctx.beginPath(); ctx.moveTo(x - 23, -23); ctx.lineTo(x, -36); ctx.lineTo(x + 23, -23); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#7a3a6a'; ctx.fillRect(x - 22, -24, 44, 1);
        // Uhr mit goldenem Rand; Zeiger drehen sich mit der Spielzeit
        ctx.fillStyle = '#c8a050'; ctx.fillRect(x - 3, -33, 7, 9); ctx.fillRect(x - 4, -32, 9, 7);
        ctx.fillStyle = '#f0e6cc'; ctx.fillRect(x - 2, -32, 5, 7); ctx.fillRect(x - 3, -31, 7, 5);
        ctx.fillStyle = '#2a1a38';
        ctx.fillRect(x, -32, 1, 1); ctx.fillRect(x, -26, 1, 1); ctx.fillRect(x - 3, -29, 1, 1); ctx.fillRect(x + 3, -29, 1, 1);
        const a = t * 0.6 - Math.PI / 2;
        for (let k = 0; k <= 2; k++) ctx.fillRect(x + Math.round(Math.cos(a) * k), -29 + Math.round(Math.sin(a) * k), 1, 1);
        ctx.fillStyle = '#8a3a4a'; ctx.fillRect(x, -29, 1, 1); ctx.fillRect(x + 1, -29, 1, 1);
        win(-14, -17); win(-5, -17); win(2, -17); win(11, -17);
        ctx.fillStyle = '#1a1028'; ctx.fillRect(x - 3, -10, 6, 10);
        ctx.fillStyle = '#ffd76a'; ctx.fillRect(x + 1, -6, 1, 1);
        ctx.fillStyle = '#5a4a3a'; ctx.fillRect(x - 5, -1, 10, 1);
        const wave = Math.sin(t * 3 + x) > 0 ? 1 : 0;
        for (const fx of [-20, 19]) {
          ctx.fillStyle = '#9a8aaa'; ctx.fillRect(x + fx, -34, 1, 11);
          ctx.fillStyle = fx < 0 ? '#ff6a8a' : '#6ad0ff'; ctx.fillRect(x + fx + (fx < 0 ? 1 : -4), -34 + wave, 4, 2);
        }
        break;
      }
      case 'library':
        box(26, 20, '#2a2448', '#3a3a7a');
        win(-10, -15, '#8ab0ff'); win(6, -15, '#8ab0ff');
        ctx.fillStyle = '#c86a5a'; ctx.fillRect(x - 10, -12, 1, 2); ctx.fillStyle = '#6ac88a'; ctx.fillRect(x - 8, -12, 1, 2);
        break;
      case 'storehouse':
        box(28, 16, '#3a2a28', '#5a3a2a');
        ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x - 13, -6, 6, 6); ctx.fillRect(x + 7, -6, 6, 6);
        ctx.fillStyle = '#c8b48a'; ctx.fillRect(x + 8, -12, 4, 5);
        break;
      case 'bakery': {
        box(26, 18, '#3a2438', '#7a3a4a');
        const glow = this.rushT > 0 ? 1 : 0.6 + 0.2 * Math.sin(t * 3);
        ctx.fillStyle = `rgba(255,150,70,${glow})`; ctx.fillRect(x - 10, -10, 6, 5);
        ctx.fillStyle = '#5a3a3a'; ctx.fillRect(x + 6, -32, 4, 12);
        ctx.fillStyle = '#d89050'; ctx.fillRect(x + 4, -16, 6, 3); // Brezel-Schild
        break;
      }
      case 'windmill':
        ctx.fillStyle = '#3a2a48';
        ctx.beginPath(); ctx.moveTo(x - 9, 0); ctx.lineTo(x - 5, -24); ctx.lineTo(x + 5, -24); ctx.lineTo(x + 9, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5a3a6a'; ctx.fillRect(x - 6, -27, 12, 4);
        win(-2, -16);
        this.drawBlades(ctx, x, -24);
        break;
      case 'bank':
        box(28, 18, '#3a3048', '#5a4a2a');
        ctx.fillStyle = '#6a5a7a'; for (const k of [-11, -5, 3, 9]) ctx.fillRect(x + k, -16, 2, 16);
        ctx.fillStyle = '#ffd76a'; ctx.fillRect(x - 1, -26, 3, 3);
        if (Math.sin(t * 4 + x) > 0.8) { ctx.fillStyle = '#fff6c0'; ctx.fillRect(x, -27, 1, 1); }
        break;
      case 'cardshop':
        box(24, 18, '#2e2040', '#8a3a7a');
        ctx.fillStyle = '#ffc46a'; ctx.fillRect(x - 9, -14, 8, 7);
        ctx.fillStyle = ['#ff6ad0', '#6ad0ff', '#ffd76a'][Math.floor(t) % 3]; ctx.fillRect(x - 7, -13, 4, 5);
        break;
      case 'observatory':
        ctx.fillStyle = '#2a2448'; ctx.fillRect(x - 12, -16, 24, 16);
        ctx.fillStyle = '#5a5a8a'; ctx.beginPath(); ctx.arc(x, -16, 12, Math.PI, 0); ctx.fill();
        ctx.save(); ctx.translate(x + 2, -22); ctx.rotate(-0.7 + Math.sin(t * 0.2) * 0.2);
        ctx.fillStyle = '#c8c0e8'; ctx.fillRect(0, -2, 14, 3); ctx.restore();
        win(-9, -11, '#8ab0ff');
        ctx.fillStyle = '#1a1028'; ctx.fillRect(x - 2, -7, 4, 7);
        break;
      case 'belltower': {
        ctx.fillStyle = '#2e2440'; ctx.fillRect(x - 7, -36, 14, 36);
        ctx.fillStyle = '#4a2a66';
        ctx.beginPath(); ctx.moveTo(x - 10, -36); ctx.lineTo(x, -50); ctx.lineTo(x + 10, -36); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1a1028'; ctx.fillRect(x - 4, -33, 8, 8);
        const sw = this.bellRing > 0 ? Math.sin(t * 18) * 2 : 0;
        ctx.fillStyle = '#ffd76a'; ctx.fillRect(x - 2 + sw, -31, 4, 4);
        ctx.fillStyle = '#1a1028'; ctx.fillRect(x - 2, -7, 4, 7);
        break;
      }
    }
  }
}

/** Aussehen der Haus-Stile ohne Sprite: Breite, Höhen und Farben. */
const HOUSE_LOOK: Record<string, { w: number; base: number; storey: number; roofH: number; wall: string; trim: string; roof: string }> = {
  a: { w: 24, base: 14, storey: 11, roofH: 12, wall: '#3a2648', trim: '#2a1a38', roof: '#6a2a5a' },
  b: { w: 26, base: 14, storey: 11, roofH: 4, wall: '#2a3048', trim: '#3a4262', roof: '#232740' },
  c: { w: 24, base: 14, storey: 12, roofH: 11, wall: '#6a5a58', trim: '#2e1c1a', roof: '#7a2a32' },
  d: { w: 22, base: 13, storey: 10, roofH: 9, wall: '#6a5a62', trim: '#4a3a46', roof: '#a02a4a' },
  e: { w: 16, base: 15, storey: 12, roofH: 14, wall: '#2a3a3e', trim: '#1a2628', roof: '#2e5a5a' },
  f: { w: 26, base: 14, storey: 11, roofH: 4, wall: '#34324a', trim: '#46445e', roof: '#26243a' },
  g: { w: 26, base: 13, storey: 10, roofH: 9, wall: '#5a3e2a', trim: '#3a2818', roof: '#c89a48' },
  h: { w: 18, base: 15, storey: 13, roofH: 16, wall: '#3a2a5a', trim: '#24183a', roof: '#3a8a8a' },
};

/** Runde 32: wie viele Stockwerke ein Haus höchstens zeigt (fest je Haus: 1, 2 oder selten 3), damit keine Hochhaus-Türme entstehen. */
export function showCap(n: number, kind = ''): number {
  const c = [2, 1, 2, 3, 2, 1, 2][hashN(n * 5 + 2) % 7];
  // schmale Stile (Türmchenhaus, Pilzhaus) höchstens 1 bzw. 2 Stockwerke
  return kind.endsWith('_h') ? Math.min(1, c) : kind.endsWith('_e') ? Math.min(2, c) : c;
}

function hashN(n: number): number {
  let h = Math.imul(n + 1, 2654435761) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}

/** Kann man dieses Ding im Dorf anklicken? (Bäume, Lampen und Deko nicht) */
function infoKind(kind: string): boolean {
  return kind.startsWith('house_') || BUILDINGS.includes(kind) || SPOT_KINDS.has(kind) || kind === 'plot' || kind === 'plot_locked'
    || kind === 'statue' || kind === 'urkruemel' || kind === 'urandenken' || kind === 'jukebox' || kind === 'forscher' || kind === 'winterbaum' || kind === 'winterstand' || kind === 'friedhof' || kind === 'tiergarten' || kind === 'denkmal';
}

/**
 * Runde 9: Aufbau der Ruhmeshalle im Dorf, von der Mitte aus: Halle (48), Fahnenmast-Gasse, Flügel (30),
 * Statuen-Platz (16). off = Versatz der Hallen-Mitte gegen die Mitte des Bauplatzes; statues = x der Statuen relativ zur Halle.
 */
export function hallParts(s: Parameters<typeof hallStage>[0]) {
  const stage = hallStage(s), n = fameCount(s);
  // Häufigste Ehren für die Banner
  const cnt: Partial<Record<FameWhy, number>> = {};
  for (const e of fameList(s)) for (const w of Object.keys(e.why) as FameWhy[]) cnt[w] = (cnt[w] || 0) + (e.why[w] || 0);
  const banners = (Object.keys(cnt) as FameWhy[]).sort((a, b) => (cnt[b] || 0) - (cnt[a] || 0)).slice(0, 4);
  const pole = n > 0 ? 10 : 0;
  const wingL = stage >= 1 ? 30 : 0, wingR = stage >= 2 ? 30 : 0;
  const ns = Math.min(3, n);
  const laneL = (ns >= 1 ? 16 : 0) + (ns >= 3 ? 16 : 0), laneR = ns >= 2 ? 16 : 0;
  const L = 24 + pole + wingL + laneL, R = 24 + pole + wingR + laneR;
  // Reihenfolge von der Mitte: Halle | Flügel (schließt direkt an) | Fahnenmast | Statuen
  const statues: number[] = [];
  if (ns >= 1) statues.push(-(24 + pole + wingL + 8));
  if (ns >= 2) statues.push(24 + pole + wingR + 8);
  if (ns >= 3) statues.push(-(24 + pole + wingL + 24));
  return { stage, w: L + R + 2, off: (L - R) / 2, pole, wingL: wingL ? wingL - 2 : 0, wingR: wingR ? wingR - 2 : 0, banners, statues };
}

/** Fester Zufall 0..1 je Zahl (für Varianten, die bei jedem Bild gleich bleiben). */
export function hash01(n: number): number {
  const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** '#rrggbb' + Deckkraft -> rgba(...) (Runde 14, Denkmal-Leuchten). */
function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

/**
 * Runde 53 (Stil): Glanz-Stern über einem Ort, 5×5 mit dunklem Rand #120c1c, Licht oben links (Creme statt Weiß),
 * Schatten unten rechts. sx/sy wie vorher (linke Kante, Mittelzeile - 1).
 */
const STAR_ROWS = ['..a..', '.aab.', 'aabbc', '.bbc.', '..c..'];
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16), f = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  const r = f(n >> 16 & 255), g = f(n >> 8 & 255), b = f(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}
const starTone = new Map<string, string[]>();
function drawGlanzStar(ctx: CanvasRenderingContext2D, sx: number, sy: number, col: string) {
  let t = starTone.get(col);
  if (!t) { t = [shade(col, 0.45), col, shade(col, -0.3)]; starTone.set(col, t); }
  const y0 = sy - 1;
  ctx.fillStyle = '#120c1c';
  for (let r = 0; r < 5; r++) {
    const row = STAR_ROWS[r], a = row.search(/[abc]/), b = row.length - 1 - [...row].reverse().join('').search(/[abc]/);
    ctx.fillRect(sx + a - 1, y0 + r, b - a + 3, 1);
  }
  ctx.fillRect(sx + 1, y0 - 1, 3, 1); ctx.fillRect(sx + 1, y0 + 5, 3, 1);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const ch = STAR_ROWS[r][c];
    if (ch === '.') continue;
    ctx.fillStyle = t[ch === 'a' ? 0 : ch === 'b' ? 1 : 2];
    ctx.fillRect(sx + c, y0 + r, 1, 1);
  }
}
