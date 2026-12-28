/**
 * Runde 22 „Dinge oben auf dem festen Fels“ (nur Optik, Wunsch der Person: lieber mehr unzerstörbaren Fels und mit
 * dem etwas machen, drauf und drin nur dezent). Auf flachen Fels-Oberseiten stehen fest per Ort (kontrollierte
 * Randomness) kleine Szenen: ein großes liegendes Skelett, Steinmännchen, Krümel-Zelt, Laterne am Pfahl, Pilze,
 * Kristalle, Busch, Kiste, Wegweiser, Bank mit Tasse, Vogelnest, kleine Krümel-Statue, Glutschale.
 * `planTops` ist rein (testbar), `topSprite` malt ein Bild einmal in eine Leinwand (Zwischenspeicher je Art/Stil).
 * Gezeichnet wird nur, wenn über dem Fels offen ist (`Rockscape.renderEdges`). Kein rnd(), nichts in `update`.
 */
import type { FelsStil } from './rockscape';
import { FELS_PAL, hh2, motifArt } from './rockscape';
import { TOP_ART } from './topart';
import { FAMILY_TOPS, STILL_TOPS, type Family } from './decotheme';

export type TopId = 'skelett' | 'steinmann' | 'zelt' | 'laterne' | 'pilze' | 'kristalle' | 'busch' | 'kiste' | 'schild' | 'bank' | 'nest' | 'statue' | 'glut'
  | 'rastplatz' | 'grabung' | 'kristallgarten' | 'pilzhain' | 'esse'
  | 'vorrat' | 'werkbank' | 'gedenkplatz' | 'schleiferei' | 'tuempel' | 'schmelze'
  | 'moosgarten' | 'muenzberg' | 'jadeschrein' | 'harzzapfer' | 'kerzenaltar' | 'perlenbank' | 'wohnecke' | 'zahnradlager' | 'spukecke';
/** Breite in Zellen. */
export const TOP_W: Record<TopId, number> = {
  skelett: 3, steinmann: 1, zelt: 2, laterne: 1, pilze: 1, kristalle: 1, busch: 1, kiste: 1, schild: 1, bank: 2, nest: 1, statue: 1, glut: 1,
  rastplatz: 5, grabung: 5, kristallgarten: 4, pilzhain: 4, esse: 4,
  vorrat: 4, werkbank: 4, gedenkplatz: 4, schleiferei: 4, tuempel: 4, schmelze: 4,
  moosgarten: 4, muenzberg: 4, jadeschrein: 4, harzzapfer: 4, kerzenaltar: 4, perlenbank: 4, wohnecke: 4, zahnradlager: 4, spukecke: 4,
};

/**
 * Runde 36 „Szenen-Vorlagen“ (Wunsch 7b der Person: nur dort, wo sie sich perfekt einfügen): mehrere Dinge, die
 * zusammen eine kleine Geschichte erzählen. Nur auf langen flachen Oberseiten (Breite + `SCENE_PAD` frei), nur im
 * Bereich ihrer Deko-Familie und zum Fels-Stil passend, selten (`SCENE_SHARE`) und mit großem Abstand (`SCENE_NEAR`).
 */
type SceneDef = { id: TopId; stil: FelsStil[] | null };
const SOFT: FelsStil[] = ['erde', 'lehm', 'stein', 'see'];
/** Runde 36b: 2–3 Varianten je Familie (gewählt fest je Ort). */
export const SCENES: Partial<Record<Family, SceneDef[]>> = {
  wohnlich: [{ id: 'rastplatz', stil: null }, { id: 'vorrat', stil: null }, { id: 'werkbank', stil: null }],
  knochen: [{ id: 'grabung', stil: [...SOFT, 'asche', 'magma'] }, { id: 'gedenkplatz', stil: null }],
  glanz: [{ id: 'kristallgarten', stil: null }, { id: 'schleiferei', stil: null }],
  wild: [{ id: 'pilzhain', stil: SOFT }, { id: 'tuempel', stil: SOFT }],
  glut: [{ id: 'esse', stil: null }, { id: 'schmelze', stil: null }],
};
/** Runde 36b: eigene Szene je Areal-Art (Höhlen-Id des Areals), geht vor der Familie. */
export const AREAL_SCENES: Record<string, SceneDef> = {
  moos: { id: 'moosgarten', stil: null }, schatz: { id: 'muenzberg', stil: null }, jade: { id: 'jadeschrein', stil: null },
  bernstein: { id: 'harzzapfer', stil: null }, halle: { id: 'kerzenaltar', stil: null }, koralle: { id: 'perlenbank', stil: null },
  stube: { id: 'wohnecke', stil: null }, uhr: { id: 'zahnradlager', stil: null }, geist: { id: 'spukecke', stil: null },
};
/** Areale sind klein: dort Szenen häufiger und dichter. */
export const AREAL_SCENE_SHARE = 0.8, AREAL_SCENE_NEAR = 14;
export const SCENE_SHARE = 0.5;
export const SCENE_PAD = 2;
export const SCENE_NEAR = 36;
const SCENE_IDS = new Set<TopId>([...Object.values(SCENES).flatMap(v => v!.map(d => d.id)), ...Object.values(AREAL_SCENES).map(d => d.id)]);
export const isScene = (id: TopId) => SCENE_IDS.has(id);
/** Höhe des Bildes in Pixeln (unterste Reihe sitzt auf der Fels-Oberkante). */
export const TOP_H = 26;

const COOL: TopId[] = ['steinmann', 'zelt', 'laterne', 'pilze', 'busch', 'kiste', 'schild', 'bank', 'nest', 'statue', 'skelett'];
const SHINY: TopId[] = ['steinmann', 'zelt', 'laterne', 'kristalle', 'kiste', 'schild', 'statue', 'skelett', 'pilze'];
const HOT: TopId[] = ['steinmann', 'laterne', 'kiste', 'schild', 'statue', 'skelett', 'glut', 'bank'];
export function topsFor(st: FelsStil): TopId[] {
  if (st === 'erde' || st === 'lehm' || st === 'stein' || st === 'see') return COOL;
  if (st === 'magma' || st === 'asche' || st === 'kern' || st === 'obsidian') return HOT;
  return SHINY;
}

export interface Top { id: TopId; x: number; y: number; w: number; stil: FelsStil; flip: boolean }

/** Anteil der flachen Oberseiten, auf denen etwas steht. */
export const TOP_SHARE = 0.55;
/** Gleiche Art nicht näher als so viele Zellen. */
export const TOP_NEAR = 14;

/**
 * Plätze auf Fels-Oberseiten (rein). Oberseite = Fels-Zelle, darüber kein Fels. Läufe nebeneinander liegender
 * Oberseiten in derselben Reihe; je Lauf höchstens ein Ding, fest aus dem Ort gewürfelt, Abstand ≥ 3 Zellen,
 * gleiche Art nie in der Nähe. `gx0/gy0` = globale Lage der Zelle (0,0).
 */
export function planTops(mask: Uint8Array, cols: number, rows: number, gx0: number, gy0: number,
  stilAt: (x: number, y: number) => FelsStil, famAt?: (x: number, y: number) => Family, caveAt?: (x: number, y: number) => string): Top[] {
  const out: Top[] = [];
  const isTop = (x: number, y: number) => y > 0 && x >= 0 && x < cols && mask[y * cols + x] === 1 && mask[(y - 1) * cols + x] === 0;
  for (let y = 1; y < rows; y++) {
    let x = 0;
    while (x < cols) {
      if (!isTop(x, y)) { x++; continue; }
      let x1 = x;
      while (x1 + 1 < cols && isTop(x1 + 1, y)) x1++;
      const len = x1 - x + 1, gx = gx0 + x, gy = gy0 + y;
      // Runde 35: nur Dinge, die zum Deko-Thema darüber passen; stille Bereiche bleiben meist leer
      const fam = famAt?.(x, y);
      const ar = famAt ? AREAL_SCENES[caveAt?.(x, y) ?? ''] : undefined;
      const fl = fam ? SCENES[fam] : undefined;
      const sc = ar ?? (fl ? fl[Math.floor(hh2(gx >> 3, gy, 89) * fl.length)] : undefined);
      if (sc && len >= TOP_W[sc.id] + SCENE_PAD && hh2(gx, gy, 86) < (ar ? AREAL_SCENE_SHARE : SCENE_SHARE)) {
        const st = stilAt(x, y), w = TOP_W[sc.id], near = ar ? AREAL_SCENE_NEAR : SCENE_NEAR;
        const px = x + 1 + Math.floor(hh2(gx, gy, 87) * (len - w - 1));
        const far = out.every(o => !isScene(o.id) || Math.max(Math.abs(o.x - px), Math.abs(o.y - y) * 2) >= (o.id === sc.id ? Math.max(near, SCENE_NEAR) : near));
        if ((!sc.stil || sc.stil.includes(st)) && far) {
          out.push({ id: sc.id, x: px, y, w, stil: st, flip: hh2(gx, gy, 88) < 0.5 });
          x = x1 + 1;
          continue;
        }
      }
      if (hh2(gx, gy, 81) < TOP_SHARE * (fam === 'still' ? STILL_TOPS : 1)) {
        const st = stilAt(x, y), allowed = fam ? FAMILY_TOPS[fam] : null;
        let list = topsFor(st).filter(id => TOP_W[id] <= len && (!allowed || allowed.includes(id)));
        if (!list.length && allowed) list = topsFor(st).filter(id => id === 'steinmann' && TOP_W[id] <= len);
        // Reihenfolge fest gemischt, erste passende Art ohne gleiche in der Nähe
        const order = list.map((id, k) => [hh2(gx * 31 + k, gy, 82), id] as const).sort((a, b) => a[0] - b[0]);
        // breite Szenen bevorzugen, wenn Platz ist (sonst kommen sie fast nie)
        if (len >= 3 && hh2(gx, gy, 83) < 0.35) order.sort((a, b) => TOP_W[b[1]] - TOP_W[a[1]]);
        for (const [, id] of order) {
          const w = TOP_W[id];
          const px = x + Math.floor(hh2(gx, gy, 84) * (len - w + 1));
          const near = out.some(o => (o.id === id && Math.max(Math.abs(o.x - px), Math.abs(o.y - y)) < TOP_NEAR)
            || (Math.abs(o.y - y) <= 2 && px < o.x + o.w + 2 && o.x < px + w + 2));
          if (near) continue;
          out.push({ id, x: px, y, w, stil: st, flip: hh2(gx, gy, 85) < 0.5 });
          break;
        }
      }
      x = x1 + 1;
    }
  }
  return out;
}

/**
 * Runde 36 (nur Optik): Plätze für Krümel in Pausen an den Szenen. x = Bild-Pixel von links (ungespiegelt), wo der
 * Krümel steht, face = wohin er schaut, act = was er dort tut, lift = Pixel nach oben (auf dem Baumstamm sitzen).
 */
export type SceneAct = 'sit' | 'warm' | 'hammer' | 'dig' | 'look' | 'snack';
export interface SceneSlot { x: number; face: number; act: SceneAct; lift?: number }
export const SCENE_SLOTS: Partial<Record<TopId, SceneSlot[]>> = {
  rastplatz: [{ x: 53, face: 38, act: 'sit', lift: 3 }, { x: 60, face: 38, act: 'warm', lift: 3 }, { x: 27, face: 38, act: 'warm' }],
  esse: [{ x: 47, face: 36, act: 'hammer' }, { x: 27, face: 14, act: 'warm' }],
  grabung: [{ x: 37, face: 18, act: 'dig' }, { x: 67, face: 74, act: 'look' }],
  kristallgarten: [{ x: 27, face: 12, act: 'look' }, { x: 49, face: 56, act: 'look' }],
  pilzhain: [{ x: 26, face: 19, act: 'snack' }, { x: 11, face: 19, act: 'sit' }],
  // Runde 36b
  vorrat: [{ x: 30, face: 38, act: 'look' }, { x: 46, face: 52, act: 'look' }],
  werkbank: [{ x: 16, face: 14, act: 'hammer' }, { x: 53, face: 42, act: 'look' }],
  gedenkplatz: [{ x: 40, face: 33, act: 'look' }, { x: 26, face: 13, act: 'look' }],
  schleiferei: [{ x: 24, face: 14, act: 'hammer' }, { x: 52, face: 40, act: 'look' }],
  tuempel: [{ x: 52, face: 30, act: 'sit' }, { x: 58, face: 37, act: 'look' }],
  schmelze: [{ x: 26, face: 14, act: 'hammer' }, { x: 50, face: 38, act: 'look' }],
  moosgarten: [{ x: 34, face: 20, act: 'dig' }, { x: 16, face: 22, act: 'look' }],
  muenzberg: [{ x: 26, face: 15, act: 'look' }, { x: 42, face: 34, act: 'look' }],
  jadeschrein: [{ x: 13, face: 32, act: 'look' }, { x: 50, face: 32, act: 'look' }],
  harzzapfer: [{ x: 23, face: 16, act: 'look' }, { x: 49, face: 44, act: 'look' }],
  kerzenaltar: [{ x: 36, face: 32, act: 'look' }, { x: 16, face: 8, act: 'warm' }],
  perlenbank: [{ x: 21, face: 30, act: 'look' }, { x: 54, face: 50, act: 'look' }],
  wohnecke: [{ x: 13, face: 28, act: 'sit', lift: 5 }, { x: 33, face: 43, act: 'look' }],
  zahnradlager: [{ x: 20, face: 11, act: 'hammer' }, { x: 47, face: 52, act: 'look' }],
  spukecke: [{ x: 20, face: 28, act: 'look' }, { x: 37, face: 44, act: 'look' }],
};
/** Bild-Pixel einer Szene → Welt-x (linke Kante `L`), mit Spiegelung. */
export const sceneX = (t: Top, px: number, L: number) => L + (t.flip ? t.w * 16 - 1 - px : px);

/** Licht eines Dings (Mitte relativ zur linken unteren Ecke, nicht gespiegelt): x, y nach oben, rgb, Radius, Stärke, warm. */
export function topLight(t: Top): [number, number, string, number, number, boolean] | null {
  const acc = FELS_PAL[t.stil][5];
  const rgb = `${parseInt(acc.slice(1, 3), 16)},${parseInt(acc.slice(3, 5), 16)},${parseInt(acc.slice(5, 7), 16)}`;
  switch (t.id) {
    case 'laterne': return [9, 19, '255,190,110', 16, 0.5, true];
    case 'zelt': return [24, 6, '255,190,110', 12, 0.4, true];
    case 'pilze': return [8, 8, '122,224,255', 10, 0.3, false];
    case 'kristalle': return [8, 9, rgb, 12, 0.35, false];
    case 'glut': return [8, 9, '255,140,70', 14, 0.45, true];
    case 'rastplatz': return [38, 5, '255,170,90', 22, 0.5, true];
    case 'grabung': return [62, 3, '255,190,110', 16, 0.45, true];
    case 'kristallgarten': return [10, 9, rgb, 16, 0.35, false];
    case 'pilzhain': return [19, 18, '122,224,255', 16, 0.3, false];
    case 'esse': return [14, 5, '255,140,70', 18, 0.45, true];
    case 'schmelze': return [14, 4, '255,140,70', 16, 0.4, true];
    case 'gedenkplatz': return [32, 5, '255,190,110', 12, 0.3, true];
    case 'kerzenaltar': return [32, 14, '255,190,110', 18, 0.4, true];
    case 'jadeschrein': return [32, 6, rgb, 16, 0.4, false];
    case 'schleiferei': return [40, 11, rgb, 12, 0.3, false];
    case 'spukecke': return [44, 10, '150,230,200', 14, 0.3, false];
    case 'muenzberg': return [16, 6, '255,210,120', 14, 0.25, true];
    default: return null;
  }
}

// ---------------------------------------------------------------- Malen

type Px = (x: number, y: number, c: string) => void;
const cache = new Map<string, HTMLCanvasElement>();

/** Bild eines Dings (einmal gemalt), unten = Fels-Oberkante. */
export function topSprite(t: Top): HTMLCanvasElement | null {
  const key = `${t.id}|${t.stil}|${t.flip ? 1 : 0}|${motifArt.on ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;
  const W = t.w * 16, H = TOP_H;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;
  const p: Px = (x, y, c) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    ctx.fillStyle = c; ctx.fillRect(t.flip ? W - 1 - x : x, H - 1 - y, 1, 1);
  };
  paintTop(t, p);
  cache.set(key, cv);
  return cv;
}

/** Feste Farben der gemalten Bilder (Runde 30), gleiche Zeichen wie die Fels-Motive. */
const TOP_FIX: Record<string, string> = {
  B: '#efe4c8', b: '#cbbb96', c: '#8f8066', W: '#a06a44', w: '#74482f', v: '#4a2c1e', Y: '#fff0b8', y: '#ffcf7a',
  G: '#86b452', g: '#507c36', h: '#365a2a', m: '#b4b8c4', M: '#5c6070', P: '#c87a48', p: '#a0563a', n: '#c89a4a', N: '#8a6430', u: '#ecc878', s: '#9a8a74',
};
const mixHex = (a: string, b: string, k: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - k) + ((B >> s) & 255) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};

/** Gemaltes Bild (Runde 30): unterste Zeile = Fels-Oberkante. */
function paintTopArt(t: Top, p: Px): boolean {
  const art = TOP_ART[t.id];
  if (!art || !motifArt.on) return false;
  const P = FELS_PAL[t.stil];
  const col: Record<string, string> = { ...TOP_FIX, O: P[0], 1: P[1], 2: P[2], 3: P[3], 4: P[4], a: P[5], A: mixHex(P[5], '#ffffff', 0.45), q: mixHex(P[5], P[1], 0.5) };
  const h = art.length;
  for (let j = 0; j < h; j++) for (let x = 0; x < art[j].length; x++) {
    const c = col[art[j][x]];
    if (c) p(x, h - 1 - j, c);
  }
  return true;
}

/** y zählt von unten (0 = Fels-Oberkante). */
function paintTop(t: Top, p: Px) {
  if (paintTopArt(t, p)) return;
  const P = FELS_PAL[t.stil];
  const r = (x: number, y: number, w: number, h: number, c: string) => { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) p(xx, yy, c); };
  const OUT = '#1a1216';
  switch (t.id) {
    case 'skelett': {
      // großes liegendes Tier-Skelett: Schädel links, Wirbelsäule im Bogen, Rippen, Beine, Schwanz nach rechts
      const B = '#e8dcc0', M = '#c4b494', S = '#8a7a62';
      // Schädel
      r(2, 1, 9, 5, M); r(3, 2, 8, 4, B); r(1, 1, 2, 2, M); r(10, 2, 3, 3, M); r(11, 3, 2, 2, B);
      r(5, 3, 2, 2, OUT); p(6, 4, S); // Augenhöhle
      for (let k = 1; k < 9; k += 2) p(k + 1, 0, B); // Zähne
      r(2, 1, 8, 1, S);
      p(1, 3, OUT); p(2, 6, OUT); p(9, 6, OUT); r(3, 6, 6, 1, OUT);
      // Wirbelsäule (Bogen) mit Rippen
      const spine = (x: number) => Math.round(9 + Math.sin((x - 12) / 26 * Math.PI) * 4);
      for (let x = 12; x <= 44; x++) {
        const y = x < 38 ? spine(x) : Math.max(1, spine(38) - Math.round((x - 38) * 1.2));
        p(x, y, x % 2 ? B : M); p(x, y - 1, S);
        if (x % 3 === 0 && x < 38) p(x, y + 1, B);
        // Rippen: hängen in Bögen bis fast auf den Boden
        if (x >= 15 && x <= 31 && x % 3 === 0) {
          for (let d = 1; d < y - 1; d++) { const xx = x + Math.round(Math.sin(d / (y - 1) * Math.PI) * 2); p(xx, y - 1 - d, d % 3 === 0 ? M : B); }
        }
      }
      // Beine (vorne, hinten) liegen flach
      r(14, 0, 1, 3, M); r(13, 0, 4, 1, B); r(33, 0, 1, 4, M); r(34, 0, 4, 1, B); r(35, 1, 1, 1, S);
      // ein paar lose Knochen
      r(41, 0, 4, 1, M); p(40, 0, B); p(45, 0, B);
      break;
    }
    case 'steinmann': {
      const st = [[3, 0, 10, 3, 2], [4, 3, 8, 3, 3], [5, 6, 6, 3, 2], [6, 9, 4, 3, 3], [7, 12, 2, 2, 4]];
      for (const [x, y, w, h, tone] of st) {
        r(x, y, w, h, P[tone]); r(x, y + h - 1, w, 1, P[Math.min(4, tone + 1)]); r(x, y, w, 1, P[1]);
        p(x - 1, y + 1, P[0]); p(x + w, y + 1, P[0]);
      }
      break;
    }
    case 'zelt': {
      const C1 = '#a8544a', C2 = '#d07a5a', C3 = '#f0a878';
      for (let y = 0; y < 14; y++) {
        const half = Math.round((14 - y) * 0.95);
        for (let x = 16 - half; x <= 15 + half; x++) p(x, y, x < 16 ? (x === 16 - half ? OUT : C1) : (x === 15 + half ? OUT : (x - 16) % 4 === 0 ? C3 : C2));
      }
      r(13, 0, 6, 7, '#2a1a1a'); r(14, 0, 4, 5, '#ffcf7a'); p(15, 4, '#fff0b8'); p(16, 1, '#fff0b8'); // offener Eingang mit Licht
      r(15, 14, 2, 3, '#6e4230'); p(17, 16, '#ffd25a'); // Stange + Wimpel
      // Laterne am Pfahl daneben
      r(24, 0, 1, 7, '#6e4230'); r(23, 7, 3, 3, '#4a2c1e'); p(24, 8, '#ffd27a');
      break;
    }
    case 'laterne': {
      r(8, 0, 2, 18, '#6e4230'); r(8, 0, 1, 18, '#4a2c1e'); r(9, 18, 4, 1, '#4a2c1e'); p(12, 17, '#4a2c1e');
      r(10, 13, 5, 5, '#3a2a24'); r(11, 14, 3, 3, '#ffd27a'); p(12, 15, '#fff0b8'); r(10, 18, 5, 1, '#3a2a24');
      r(6, 0, 6, 1, P[1]);
      break;
    }
    case 'pilze': {
      const caps = [[4, 7, 4, '#5ab8e0'], [9, 10, 5, '#7ae0ff'], [12, 4, 3, '#4aa0c8']] as const;
      for (const [x, h, w, c] of caps) {
        r(x, 0, 1, h, '#e8dcc8');
        r(x - Math.floor(w / 2), h, w + 1, 2, c); r(x - Math.floor(w / 2) + 1, h + 2, w - 1, 1, c);
        p(x - Math.floor(w / 2) + 1, h + 1, '#d0f6ff'); p(x, h + 2, '#ffffff');
      }
      break;
    }
    case 'kristalle': {
      const A = P[5], D = P[3], L = '#ffffff';
      const prism = (x: number, h: number, lean: number) => {
        for (let y = 0; y < h; y++) {
          const cx = x + Math.round(lean * y / h);
          p(cx - 1, y, D); p(cx, y, A); p(cx + 1, y, y > h - 3 ? A : D);
        }
        p(x + lean, h, L);
      };
      prism(5, 9, -1); prism(9, 14, 0); prism(12, 7, 2); p(9, 6, L); p(10, 10, L);
      break;
    }
    case 'busch': {
      const G1 = '#2e5a2a', G2 = '#4f7a36', G3 = '#7aa84a';
      for (let y = 0; y < 9; y++) for (let x = 2; x < 14; x++) {
        const dx = (x - 8) / 6, dy = (y - 3) / 6;
        if (dx * dx + dy * dy < 1) p(x, y, (x + y) % 3 === 0 ? G3 : y < 3 ? G1 : G2);
      }
      p(5, 7, '#f0d070'); p(10, 6, '#f0a0c0'); p(8, 8, '#ffffff'); p(12, 4, '#f0d070');
      break;
    }
    case 'kiste': {
      r(2, 0, 9, 8, '#6e4230'); r(2, 7, 9, 1, '#9a6440'); r(2, 0, 1, 8, '#4a2c1e'); r(10, 0, 1, 8, '#4a2c1e'); r(2, 3, 9, 1, '#4a2c1e');
      p(6, 5, '#c0a060');
      // Fass daneben
      r(11, 0, 4, 6, '#7a4a30'); r(11, 1, 4, 1, '#3a2a24'); r(11, 4, 4, 1, '#3a2a24'); r(12, 5, 2, 1, '#9a6440');
      break;
    }
    case 'schild': {
      r(7, 0, 2, 16, '#6e4230'); r(7, 0, 1, 16, '#4a2c1e');
      r(2, 10, 12, 5, '#9a6440'); r(2, 10, 12, 1, '#6e4230'); r(13, 11, 2, 3, '#9a6440'); p(15, 12, '#9a6440');
      r(4, 12, 6, 1, '#4a2c1e'); // eingeritzter Pfeil
      p(10, 13, '#4a2c1e'); p(10, 11, '#4a2c1e'); p(11, 12, '#4a2c1e');
      break;
    }
    case 'bank': {
      r(3, 4, 22, 2, '#9a6440'); r(3, 5, 22, 1, '#b88458'); r(4, 0, 2, 4, '#6e4230'); r(22, 0, 2, 4, '#6e4230');
      r(3, 6, 1, 5, '#6e4230'); r(24, 6, 1, 5, '#6e4230'); r(3, 9, 22, 2, '#9a6440');
      // Tasse mit Dampf
      r(16, 6, 3, 3, '#e8dcc8'); p(19, 7, '#e8dcc8'); p(17, 10, 'rgba(255,255,255,0.4)'); p(18, 12, 'rgba(255,255,255,0.3)');
      break;
    }
    case 'nest': {
      const N1 = '#6e5030', N2 = '#9a7448';
      for (let x = 3; x < 13; x++) { p(x, 0, N1); p(x, 1, x % 2 ? N2 : N1); }
      p(2, 2, N1); p(13, 2, N1); p(3, 2, N2); p(12, 2, N2);
      r(5, 2, 2, 2, '#d8e8f0'); r(8, 2, 2, 2, '#c8e0f0'); p(10, 2, '#d8e8f0'); p(6, 3, '#ffffff');
      break;
    }
    case 'statue': {
      r(3, 0, 10, 3, P[2]); r(3, 2, 10, 1, P[4]); r(4, 3, 8, 1, P[1]);
      // sitzender Krümel aus Stein
      for (let y = 4; y < 14; y++) for (let x = 4; x < 12; x++) {
        const dx = (x - 7.5) / 4, dy = (y - 8.5) / 5;
        if (dx * dx + dy * dy < 1) p(x, y, x < 7 ? P[4] : P[3]);
      }
      p(6, 10, P[0]); p(9, 10, P[0]); r(7, 8, 2, 1, P[1]);
      r(5, 14, 6, 1, P[5]); p(7, 15, P[5]); // kleines Krönchen aus Akzent
      break;
    }
    case 'glut': {
      r(4, 0, 8, 2, '#3a2a24'); r(3, 2, 10, 3, '#4a3830'); r(3, 4, 10, 1, '#6a5040');
      r(5, 5, 6, 1, '#ff6a2a'); r(6, 6, 4, 2, '#ffa04a'); p(7, 8, '#ffd27a'); p(8, 9, '#ffe8a0'); p(5, 6, '#c04020'); p(10, 6, '#c04020');
      break;
    }
  }
}
