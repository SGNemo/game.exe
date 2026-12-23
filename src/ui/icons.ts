// Kleine Pixel-Icons für die Upgrade-Leiste: ein Icon pro Art von Upgrade.
// Reihenfolge: feines Sheet "ui_fein" (24x24, Runde 53) > Grafik-Sheet "ui_icons" (12x12) > passendes Spiel-Sprite > eingebaute 8x8-Pixelkarte.
import { hasAnim, hasSheet, sheets, drawSprite, spriteCanvas } from '../assets';
import { WORKERS } from '../data/cards';
import type { UpgradeDef } from '../data/upgrades';

export type IconKind =
  | 'krumel' | 'damage' | 'speed' | 'sleep' | 'crit' | 'luck' | 'house' | 'building' | 'click' | 'ore' | 'field'
  | 'block' | 'aoe' | 'special' | 'light' | 'store' | 'drop' | 'peg' | 'ball' | 'bin' | 'pack' | 'offline' | 'gamble' | 'slot'
  | 'wood' | 'ladder' | 'bridge' | 'trampoline' | 'mark' | 'axe' | 'monster' | 'friedhof' | 'xp' | 'powerup' | 'gear' | 'sword';

/** Größe der Icon-Fläche in CSS-Pixeln (wird mit der UI mitskaliert). */
const BOX = 24;

/** Runde 53: feines Icon (Sheet `ui_fein`, 24x24) als Canvas in etwa `css` px, immer in ganzen Bildschirm-Pixeln je Icon-Pixel. */
export function feinIcon(name: string, css = 24): HTMLCanvasElement | null {
  if (!hasAnim('ui_fein', name)) return null;
  const c = spriteCanvas('ui_fein', name, 1);
  const ui = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1) * (window.devicePixelRatio || 1);
  const px = 24 * Math.max(1, Math.floor(css * ui / 24 + 0.01)) / ui;
  c.style.width = c.style.height = `${px}px`;
  c.style.imageRendering = 'pixelated';
  return c;
}

const BY_ID: Record<string, IconKind> = {
  more: 'krumel', swarm: 'krumel', veteran: 'krumel',
  teeth: 'damage', pick: 'damage', critm: 'damage', wut: 'damage',
  bite: 'speed', wings: 'speed', eifer: 'speed', droprate: 'drop',
  rest: 'sleep', brotzeit: 'sleep', beds: 'house', house: 'house', houselvl: 'house',
  critc: 'crit', combo: 'crit', glueckspilz: 'luck', luck: 'luck',
  hammer: 'click', shock: 'click', auto: 'click', clickdps: 'click',
  veins: 'ore', oreveins: 'ore', newore: 'ore',
  coinblk: 'block', goldblk: 'block', bombblk: 'block', shardblk: 'block',
  field: 'field', boardrows: 'field',
  beben: 'aoe', broeckeln: 'aoe', meteor: 'aoe', sprengmeister: 'block', trichter: 'drop', trichter_takt: 'drop', au_packs: 'pack', au_dorf: 'building', au_kruemel: 'krumel', au_brett: 'peg', au_feld: 'field', au_wache: 'monster', au_verwalter: 'offline', auto_takt: 'speed',
  fackelhell: 'light', lanterns: 'light',
  store: 'store', taschen: 'store',
  extraball: 'ball', giantball: 'ball', rainbowball: 'ball', luckyball: 'ball', schatzball: 'ball', kometball: 'ball',
  bins: 'bin', edge: 'bin', hotbin: 'bin', shardbin: 'bin', jackpot: 'bin', binevent: 'bin',
  packcost: 'pack', bigpack: 'pack', cardshop: 'pack',
  night: 'offline', dreams: 'offline',
  teamgeist: 'krumel', lehrmeister: 'xp', wissbegier: 'xp', puoft: 'powerup', pudauer: 'powerup', pustark: 'powerup', pumega: 'powerup',
  fever: 'gamble', slotpay: 'slot', slotluck: 'slot', slotbau: 'slot',
  jaegerheuer: 'monster', schwert: 'sword', mut: 'monster', kopfgeld: 'ore', glibberbeutel: 'store',
  friedhof: 'friedhof', schutzengel: 'friedhof', wiederkehr: 'speed', grabblumen: 'friedhof',
  lager_werkbank: 'axe', lager_betten: 'sleep',
  axt: 'axe', gaertner: 'wood', leiterbau: 'ladder', brueckenbau: 'bridge', trampolin: 'trampoline', zimmerei: 'wood', markieren: 'mark',
};
const BY_GROUP: Record<string, IconKind> = {
  'Krümel': 'krumel', Dorf: 'building', 'Spezial-Krümel': 'special', Klicken: 'click', Feld: 'block',
  Automatik: 'gear', 'Automatik-Ausbau': 'gear',
  Bauen: 'wood', Nagelbrett: 'peg', Packs: 'pack', Offline: 'offline', 'Glücksspiel': 'gamble', Monster: 'monster', Friedhof: 'friedhof', Powerups: 'powerup', Tiergarten: 'luck', Expedition: 'bridge',
};
/** Ganz eigene Sprites für einzelne Upgrades (Gebäude, Nagel-Sorten). */
const SPRITE_ID: Record<string, [string, string]> = {
  campfire: ['env', 'campfire'], tavern: ['env', 'tavern'], well: ['env', 'well'], smithy: ['env', 'smithy'], stall: ['env', 'stall'],
  storehouse: ['env', 'storehouse'], bakery: ['env', 'bakery'], library: ['env', 'library'], windmill: ['env', 'windmill'],
  bank: ['env', 'bank'], cardshop: ['env', 'cardshop'], observatory: ['env', 'observatory'], belltower: ['env', 'belltower'],
  // Runde 13: Basislager-Ausbau
  basislager: ['expedition2', 'camp_tent'], lager_feuer: ['expedition2', 'camp_fire'], lager_koch: ['cozy', 'mug_steam'], lager_betten: ['expedition2', 'camp_tent'],
  house: ['env', 'house_a'], houselvl: ['env', 'house_b'], lanterns: ['env', 'lamp'],
  peghit: ['peg', 'bonus_lit'], goldpeg: ['peg', 'gold_lit'], splitpeg: ['peg', 'split_lit'], bumperpeg: ['peg', 'bumper_lit'],
  sternpeg: ['peg', 'lucky_lit'], blitzpeg: ['peg', 'multi_lit'], luckypeg: ['peg', 'lucky_lit'], multipeg: ['peg', 'multi_lit'], portalpeg: ['peg', 'portal_lit'],
  kettenpeg: ['peg', 'chain_lit'], drehpeg: ['peg', 'spinner_lit'], glockpeg: ['peg', 'bell_lit'],
};
/** Ersatz-Sprite je Icon-Art aus den vorhandenen Spiel-Grafiken. */
const SPRITE_KIND: Partial<Record<IconKind, [string, string]>> = {
  krumel: ['krumel', 'idle'], sleep: ['zzz', 'float'], crit: ['slot_symbols', 'star'], luck: ['slot_symbols', 'clover'],
  house: ['env', 'house_a'], building: ['env', 'tavern'], ore: ['ore', 'gold'], block: ['block', 'gold_rich'],
  special: ['krumel_bohrer', 'idle'], light: ['torch', 'burn'], drop: ['slot_symbols', 'ball'], peg: ['peg', 'lit'],
  ball: ['slot_symbols', 'ball'], pack: ['pack', 'closed'], gamble: ['slot_symbols', 'seven'], slot: ['slot_symbols', 'seven'], xp: ['xp', 'orb'], powerup: ['powerup', 'xp'],
};

// 8x8-Pixelkarten für Arten ohne passendes Sprite
const PAL: Record<string, string> = {
  w: '#f4eeff', s: '#9aa0c8', g: '#ffd166', b: '#7a4a2a', y: '#ffd166', o: '#ff9a5a', k: '#1a1226', p: '#b56bff',
  m: '#d8d0ff', c: '#5ae0ff', B: '#c08a50', r: '#ff5a7a', G: '#6ee07a',
};
const MAPS: Partial<Record<IconKind, string[]>> = {
  damage: ['......ww', '.....wsw', '....wsw.', '.g.wsw..', '..gsw...', '..bg....', '.b..g...', 'b.......'],
  speed: ['....yy..', '...yy...', '..yy....', '.yyyyyo.', '...yyo..', '..yyo...', '.yo.....', 'yo......'],
  click: ['kk......', 'kwk.....', 'kwwk....', 'kwwwk...', 'kwwwwk..', 'kwwkkk..', 'kkkwk...', '...kk...'],
  field: ['pp....pp', 'p......p', '..pppp..', '..p..p..', '..p..p..', '..pppp..', 'p......p', 'pp....pp'],
  offline: ['..mmm...', '.mm.....', 'mm......', 'mm...y..', 'mm......', 'mm....m.', '.mm..mm.', '..mmmm..'],
  bin: ['c......c', 'c......c', 'c.yyyy.c', 'cyyyyyyc', 'cyyyyyyc', '.cyyyyc.', '..cccc..', '.cccccc.'],
  store: ['...BB...', '..B..B..', '...BB...', '.BBBBBB.', 'BBBggBBB', 'BBBggBBB', 'BBBBBBBB', '.BBBBBB.'],
  drop: ['...cc...', '..cwwc..', '..cccc..', '...cc...', '.y.cc.y.', '..yyyy..', '...yy...', '........'],
  ball: ['..rrrr..', '.rwrrrr.', 'rwrrrrrr', 'rrrrrrrr', 'rrrrrrrr', 'rrrrrrkr', '.rrrrkr.', '..rrrr..'],
  aoe: ['o..o..o.', '.o.o.o..', '..ooo...', 'ooo.ooo.', '..ooo...', '.o.o.o..', 'o..o..o.', '........'],
  monster: ['..GGGG..', '.GGGGGG.', 'GwkGGwkG', 'GwwGGwwG', 'GGGGGGGG', 'GG.GG.GG', '.GGGGGG.', 'G.G..G.G'],
  friedhof: ['..ssss..', '.ssssss.', '.ssksss.', '.skkkss.', '.ssksss.', '.ssksss.', 'GssssssG', 'bbbbbbbb'],
  wood: ['........', '..BBBBB.', '.BbbbbBB', 'BgbBbbBb', 'BbbbbBbb', '.BBBBBbb', '..bbbbb.', '........'],
  ladder: ['b....b..', 'bbbbbb..', 'b....b..', 'b....b..', 'bbbbbb..', 'b....b..', 'b....b..', 'bbbbbb..'],
  bridge: ['........', 'w......w', '.w....w.', '..wwww..', 'BbBbBbBb', 'b......b', 'b......b', '........'],
  trampoline: ['........', '...y....', '..yyy...', '...y....', 'GGGGGGGG', 'b.GGGG.b', 'b......b', 'b......b'],
  mark: ['.r......', '.rrrr...', '.rrrrrr.', '.rrrr...', '.r......', '.r......', '.r......', 'kkk.....'],
  axe: ['..ss....', '.ssss...', '.sssB...', '..s.B...', '....B...', '.....B..', '......B.', '.......B'],
  gear: ['.c.cc.c.', '..cccc..', 'cccwwccc', '.cw..wc.', '.cw..wc.', 'cccwwccc', '..cccc..', '.c.cc.c.'],
  gamble: ['wwwwwwww', 'wkwwwwkw', 'wwwwwwww', 'wwwkkwww', 'wwwkkwww', 'wwwwwwww', 'wkwwwwkw', 'wwwwwwww'],
};

export function iconKind(def: Pick<UpgradeDef, 'id' | 'group'>): IconKind {
  return BY_ID[def.id] ?? BY_GROUP[def.group] ?? 'krumel';
}

function box(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = BOX;
  c.className = 'ic12';
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  return [c, x];
}

/** Zeichnet ein Sprite möglichst groß, aber in ganzzahliger Vergrößerung, mittig in die Icon-Fläche. */
function spriteInto(x: CanvasRenderingContext2D, sheet: string, anim: string, tint?: string): boolean {
  const sh = sheets[sheet];
  if (!sh || !sh.animations[anim]) return false;
  const m = Math.max(sh.frameW, sh.frameH);
  const sc = m <= BOX ? Math.max(1, Math.floor(BOX / m)) : BOX / m;
  if (sc < 1) x.imageSmoothingEnabled = true;
  drawSprite(x, sheet, anim, 0, BOX / 2, BOX / 2, { scale: sc, frame: 0, tint });
  return true;
}

function mapInto(x: CanvasRenderingContext2D, map: string[]) {
  const px = Math.floor(BOX / 8), off = (BOX - px * 8) / 2;
  for (let r = 0; r < map.length; r++)
    for (let c = 0; c < map[r].length; c++) {
      const col = PAL[map[r][c]];
      if (!col) continue;
      x.fillStyle = col;
      x.fillRect(off + c * px, off + r * px, px, px);
    }
}

/** Icon für eine Icon-Art (für Kategorie-Köpfe und Reiter). */
export function kindIcon(kind: IconKind): HTMLCanvasElement {
  const [c, x] = box();
  if (hasSheet('ui_fein') && hasAnim('ui_fein', kind)) { spriteInto(x, 'ui_fein', kind); return c; }
  if (hasSheet('ui_icons') && hasAnim('ui_icons', kind)) { spriteInto(x, 'ui_icons', kind); return c; }
  const m = MAPS[kind];
  const sp = SPRITE_KIND[kind];
  if (sp && spriteInto(x, sp[0], sp[1])) return c;
  if (m) mapInto(x, m);
  return c;
}

/** Icon für ein bestimmtes Upgrade: eigenes Sprite (Gebäude, Nagel, Arbeiter-Art) oder das der Art. */
export function upgradeIcon(def: Pick<UpgradeDef, 'id' | 'group' | 'needCard'>): HTMLCanvasElement {
  const kind = iconKind(def);
  if (hasSheet('ui_icons') && hasAnim('ui_icons', 'up_' + def.id)) { const [c, x] = box(); spriteInto(x, 'ui_icons', 'up_' + def.id); return c; }
  const sp = SPRITE_ID[def.id];
  if (sp) { const [c, x] = box(); if (spriteInto(x, sp[0], sp[1])) return c; }
  if (def.needCard && WORKERS[def.needCard]) {
    const [c, x] = box();
    if (spriteInto(x, WORKERS[def.needCard].sheet, 'idle')) return c;
  }
  return kindIcon(kind);
}

/**
 * Runde 52 (Wunsch der Person: Steinbruch, Glücksrad und Sägewerk hatten kein Bild in der Gebäude-Reihe):
 * Gebäude-Bild 48×40 für die Chips oben im Reiter „Gebäude“, wo es kein `env_detail`/`env`-Bild gibt.
 * Steinbruch und Sägewerk: Ausschnitt aus dem großen Bild (`env_grand`, 64×56, ganze Pixel, nichts verkleinert),
 * Glücksrad: das echte Rad in klein (`paintWheel`) auf seinem Holzständer.
 */
const CHIP_CROP: Record<string, [number, number]> = { steinbruch: [6, 16], saegewerk: [12, 16] };
export const CHIP_W = 48, CHIP_H = 40;
export function bldChipCanvas(k: string, wheel?: (ctx: CanvasRenderingContext2D, R: number) => void): HTMLCanvasElement | null {
  const crop = CHIP_CROP[k];
  if (crop) {
    const sh = sheets.env_grand, a = sh?.animations[k];
    if (!sh || !a) return null;
    const c = document.createElement('canvas');
    c.width = CHIP_W; c.height = CHIP_H;
    const x = c.getContext('2d')!;
    x.imageSmoothingEnabled = false;
    const f = a.frames[0], res = sh.res ?? 1;
    const fx = (f % sh.cols) * sh.frameW, fy = Math.floor(f / sh.cols) * sh.frameH;
    x.drawImage(sh.img as CanvasImageSource, (fx + crop[0]) * res, (fy + crop[1]) * res, CHIP_W * res, CHIP_H * res, 0, 0, CHIP_W, CHIP_H);
    return c;
  }
  if (k === 'gluecksrad' && wheel) {
    const c = document.createElement('canvas');
    c.width = CHIP_W; c.height = CHIP_H;
    const x = c.getContext('2d')!;
    x.imageSmoothingEnabled = false;
    const R = 15, cx = CHIP_W / 2, cy = 18;
    // Holzständer mit Fuß, darüber das Rad und der rote Zeiger
    x.fillStyle = '#2a1a30'; x.fillRect(cx - 3, cy, 6, CHIP_H - cy - 3); x.fillRect(cx - 14, CHIP_H - 5, 28, 5);
    x.fillStyle = '#8a5a3a'; x.fillRect(cx - 2, cy, 4, CHIP_H - cy - 4); x.fillRect(cx - 13, CHIP_H - 4, 26, 3);
    x.fillStyle = '#b07a4a'; x.fillRect(cx - 2, cy, 1, CHIP_H - cy - 4); x.fillRect(cx - 13, CHIP_H - 4, 26, 1);
    const w = document.createElement('canvas');
    w.width = w.height = R * 2;
    wheel(w.getContext('2d')!, R);
    x.drawImage(w, cx - R, cy - R);
    const py = cy - R - 3;
    x.fillStyle = '#2a1a30'; x.fillRect(cx - 3, py - 1, 6, 3); x.fillRect(cx - 2, py + 2, 4, 2); x.fillRect(cx - 1, py + 4, 2, 1);
    x.fillStyle = '#ff5f6d'; x.fillRect(cx - 2, py, 4, 2); x.fillRect(cx - 1, py + 2, 2, 2);
    x.fillStyle = '#ffc0c8'; x.fillRect(cx - 2, py, 1, 1);
    return c;
  }
  return null;
}
