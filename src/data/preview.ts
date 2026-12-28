// Vorfreude (Runde 7): Was bringt das nächste Level, was wird als Nächstes freigeschaltet?
// Nur Anzeige: hier wird nichts gekauft, gezählt oder verändert. Die Anzeige steht in src/ui/preview.ts.
import { plannedCells, PORTAL_MIN_CELLS } from './portals';
import { DEMO, DEMO_DEPTH, demoDone, demoHides } from './demo';
import { SLIM } from './schlank';
import type { GameState } from '../state';
import { canKernbruch, kernDepth } from './progress';
import { KLANG_AB, toKern } from './klang';
import { GEODE_AB } from './geode';
import { levelPacks, POWERS } from './rewards';
import { shopNews } from './shopnews';
import { ALBUM_DEPTH, BAUEN_DEPTH, BAUEN_LEVEL, BRETT_BALLS, DAILY_DEPTH, EXPEDITION_DEPTH, FELD_LAYERS, GAMBLE_DEPTH, KERNBLICK_DEPTH, POWERUPS_DEPTH, RUBBEL_DEPTH, SCHAETZE_DEPTH, SHINY_DEPTH, TIEFKRUEMEL_DEPTH, ZOO_AT, OFFLINE_PLAYSEC, PACKS_DEPTH, DORF_KRUMEL, DORF_LEVEL, ERFOLGE_DEPTH, isUnlocked, nextAutomation, UNLOCKS, type UnlockDef } from './unlocks';
import { SPAETER, spaeterProg, spaeterReif, spaeterText, type SpaeterId } from './spaeter';
import { COSMOS_DEPTH } from './cosmos';
import { SAEGEWERK_DEPTH, STEINBRUCH_DEPTH } from './werkhof';

const depth = (s: GameState) => s.totals.maxDepth || 0;
const lvlOf = (s: GameState) => s.xp?.lvl ?? 1;
/** Runde 51: Dinge, die erst in Lauf 2 bis 5 kommen (data/spaeter.ts), dazu was sonst noch fehlt. */
const later = (id: SpaeterId, more?: (s: GameState) => string | null) => (s: GameState) => {
  const miss = [spaeterReif(s, id) ? null : spaeterText(id), more?.(s) ?? null].filter(Boolean) as string[];
  const left = (s.kern?.count || 0) === SPAETER[id].kern && miss.length === 1 && !spaeterReif(s, id)
    ? ` · noch ${Math.ceil(SPAETER[id].tief - (s.run?.maxDepth || 0))} m` : '';
  return { text: miss.length ? miss.join(' · ') + left : 'gleich!', prog: spaeterProg(s, id) * (more?.(s) ? 0.8 : 1) };
};
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const byDepth = (m: number) => (s: GameState) => ({ text: `ab ${m} m · noch ${Math.max(0, Math.ceil(m - depth(s)))} m`, prog: clamp(depth(s) / m) });

/**
 * Wie weit ist eine Freischaltung noch weg? text = kurzer Satz für die Anzeige, prog = 0..1.
 * Neue Freischaltung in data/unlocks.ts = hier eine Zeile ergänzen (ein Test prüft das).
 * Die Bedingungen spiegeln UnlockDef.when; die Zahlen dort sind maßgeblich.
 */
export const UNLOCK_NEED: Record<string, (s: GameState) => { text: string; prog: number }> = {
  brett: s => ({ text: `nach ${BRETT_BALLS} Kugeln · noch ${Math.max(0, BRETT_BALLS - s.totals.balls)}`, prog: clamp(s.totals.balls / BRETT_BALLS) }),
  feld: s => ({ text: `nach ${FELD_LAYERS} Ebenen · noch ${Math.max(0, FELD_LAYERS - s.totals.layers)}`, prog: clamp(s.totals.layers / FELD_LAYERS) }),
  dorf: s => {
    const k = s.upgrades?.more || 0, l = lvlOf(s);
    const miss: string[] = [];
    if (l < DORF_LEVEL) miss.push(`Level ${DORF_LEVEL}`);
    if (k < DORF_KRUMEL) miss.push(`${DORF_KRUMEL} Krümel (hast ${k})`);
    return { text: miss.length ? 'mit ' + miss.join(' und ') : 'gleich!', prog: clamp((Math.min(l, DORF_LEVEL) / DORF_LEVEL + Math.min(k, DORF_KRUMEL) / DORF_KRUMEL) / 2) };
  },
  bauen: s => {
    const l = lvlOf(s), d = s.totals.maxDepth || 0;
    const miss: string[] = [];
    if (l < BAUEN_LEVEL) miss.push(`Level ${BAUEN_LEVEL}`);
    if (d < BAUEN_DEPTH && (s.mats?.holz || 0) < 15) miss.push(`${BAUEN_DEPTH} m`);
    return { text: miss.length ? 'mit ' + miss.join(' und ') : 'gleich!', prog: clamp((Math.min(l, BAUEN_LEVEL) / BAUEN_LEVEL + Math.min(d, BAUEN_DEPTH) / BAUEN_DEPTH) / 2) };
  },
  packs: byDepth(PACKS_DEPTH),
  monster: () => ({ text: 'irgendwo da unten regt sich etwas …', prog: 0 }),
  schaetze: byDepth(SCHAETZE_DEPTH),
  daily: byDepth(DAILY_DEPTH),
  sterne: byDepth(COSMOS_DEPTH),
  chal: s => ({ text: 'nach dem ersten Kernbruch', prog: Math.min(1, (s.run?.maxDepth || 0) / Math.max(1, kernDepth(s))) }),
  powerups: byDepth(POWERUPS_DEPTH),
  shiny: byDepth(SHINY_DEPTH),
  album: s => {
    const z = Object.values(s.zoneOre || {}).reduce((a, b) => a + (b || 0), 0), d = s.totals.maxDepth || 0;
    const miss: string[] = [];
    if (d < ALBUM_DEPTH) miss.push(`${ALBUM_DEPTH} m`);
    if (z < 10) miss.push(`10 Brocken Zonen-Erz (hast ${z})`);
    return { text: miss.length ? 'mit ' + miss.join(' und ') : 'gleich!', prog: clamp((Math.min(d, ALBUM_DEPTH) / ALBUM_DEPTH + Math.min(z, 10) / 10) / 2) };
  },
  fusion: s => {
    const d = s.totals.maxDepth || 0, p = s.packsOpened;
    const miss: string[] = [];
    if (d < 28) miss.push('28 m');
    if (p < 20) miss.push(`20 geöffneten Packs (hast ${p})`);
    return { text: miss.length ? 'mit ' + miss.join(' und ') : 'gleich!', prog: clamp((Math.min(d, 28) / 28 + Math.min(p, 20) / 20) / 2) };
  },
  erfolge: byDepth(ERFOLGE_DEPTH),
  vitrine: later('vitrine', s => { const n = Object.keys(s.ach || {}).length; return n < 8 ? `noch ${8 - n} Erfolge` : null; }),
  gamble: byDepth(GAMBLE_DEPTH),
  expedition: byDepth(EXPEDITION_DEPTH),
  portal: later('portal', s => { const c = plannedCells(s); return c < PORTAL_MIN_CELLS ? `großes Feld (${c} von ${PORTAL_MIN_CELLS} Blöcken)` : null; }),
  rubbel: byDepth(RUBBEL_DEPTH),
  offline: s => ({ text: `nach ${OFFLINE_PLAYSEC / 60} min Spielzeit · noch ${Math.max(1, Math.ceil((OFFLINE_PLAYSEC - s.totals.playSec) / 60))} min`, prog: clamp(s.totals.playSec / OFFLINE_PLAYSEC) }),
  ultra: byDepth(40),
  lager: s => ({ text: 'wenn das Basislager steht', prog: (s.upgrades?.basislager || 0) > 0 ? 0.7 : clamp((s.totals.maxDepth || 0) / 60) * 0.5 }),
  doppelt: later('doppelt'),
  // Runde 17: Ankündigungen
  tiefkruemel: byDepth(TIEFKRUEMEL_DEPTH),
  gluecksrad: later('gluecksrad', s => (s.upgrades?.tavern || 0) < 3 ? `Taverne Stufe 3 (hast ${s.upgrades?.tavern || 0})` : null),
  steinbruch: byDepth(STEINBRUCH_DEPTH),
  saegewerk: s => {
    const d = depth(s), b = (s.upgrades?.steinbruch || 0) > 0;
    const miss: string[] = [];
    if (d < SAEGEWERK_DEPTH) miss.push(`${SAEGEWERK_DEPTH} m`);
    if (!b) miss.push('Steinbruch gebaut');
    return { text: miss.length ? 'mit ' + miss.join(' und ') : 'gleich!', prog: clamp((Math.min(d, SAEGEWERK_DEPTH) / SAEGEWERK_DEPTH + (b ? 1 : 0)) / 2) };
  },
  wunsch: later('wunsch', s => (s.upgrades?.well || 0) < 4 ? `Brunnen Stufe 4 (hast ${s.upgrades?.well || 0})` : null),
  tiergarten: byDepth(ZOO_AT),
  kernblick: byDepth(KERNBLICK_DEPTH),
  // Runde 50: Tiefe erreicht = die Geode steckt im nächsten Feld (vorher stand dort „noch 0 m“)
  geode: s => depth(s) >= GEODE_AB ? { text: 'steckt bald im Feld · grab weiter', prog: 1 } : byDepth(GEODE_AB)(s),
  klang: s => ({ text: `${KLANG_AB} m über dem Kern · noch ${Math.ceil(Math.max(0, toKern(s) - KLANG_AB))} m`, prog: clamp((s.run?.maxDepth || 0) / Math.max(1, kernDepth(s) - KLANG_AB)) }),
  ruhm: s => ({ text: 'nach dem ersten Kernbruch oder wenn ein Krümel Meister wird (Level 20)', prog: clamp(Math.max(s.run.maxDepth / 140, 0) * 0.9) }),
  // Runde 9: Endgame
  // Runde 48
  grabwurm: s => ({ text: `nach dem 2. Kernbruch · noch ${Math.max(0, 2 - (s.kern?.count || 0))}`, prog: clamp((s.kern?.count || 0) / 2) }),
  stollenkarte: s => ({ text: `nach dem 4. Kernbruch · noch ${Math.max(0, 4 - (s.kern?.count || 0))}`, prog: clamp((s.kern?.count || 0) / 4) }),
  meister: later('meister'),
  tiefkern: s => ({ text: `nach dem 3. Kernbruch · noch ${Math.max(0, 3 - (s.kern?.count || 0))}`, prog: clamp((s.kern?.count || 0) / 3) }),
  denkmal: later('denkmal'),
  kreuz: later('kreuz'),
  knackkugel: later('knackkugel'),
  echo: later('echo'),
};

export interface UnlockSoon { name: string; text: string; prog: number; def?: UnlockDef }

/**
 * Die Freischaltung, die am nächsten dran ist (größter Fortschritt; bei Gleichstand die frühere in der Liste).
 * Sind alle frei: was der nächste Kernbruch an Automatik bringt. Sonst null.
 */
export function unlockSoon(s: GameState): UnlockSoon | null {
  if (SLIM) return null; // steht schon in der Ziel-Leiste (hinter der nächsten Steindecke)
  let best: UnlockSoon | null = null;
  for (const u of UNLOCKS) {
    if (isUnlocked(s, u.id)) continue;
    const need = UNLOCK_NEED[u.id];
    if (!need || demoHides(u.id)) continue;
    const n = need(s);
    if (u.id === 'monster') continue; // Überraschung: das erste Monster wird nicht angekündigt
    if (!best || n.prog > best.prog) best = { name: u.name, text: n.text, prog: n.prog, def: u };
  }
  if (best) return best;
  if (DEMO) return demoDone(s) ? { name: 'Volles Spiel', text: 'Tiergarten, Kernbruch, Weltenbruch', prog: 1 }
    : { name: 'Ziel der Demo', text: `noch ${DEMO_DEPTH - (s.run?.maxDepth || 0)} m`, prog: clamp((s.run?.maxDepth || 0) / DEMO_DEPTH) };
  const a = nextAutomation(s);
  if (!a) return null;
  const kd = kernDepth(s), d = s.run?.maxDepth || 0;
  return {
    name: `${a.name} (Automatik)`,
    text: canKernbruch(s) ? `mit dem nächsten Kernbruch · ${a.text}` : `Kernbruch ab ${kd} m · ${a.text}`,
    prog: clamp(d / kd),
  };
}

export interface LevelPreview {
  /** Level, um das es geht (meist das nächste) */
  lvl: number;
  /** Packs für dieses Level (0, solange Packs noch nicht frei sind) */
  packs: number;
  /** Neu im Laden (Upgrade-Namen, Ausbau-Stufen mit „II“, „III“ …) und neue Powerup-Sorten */
  items: string[];
}

/** Was bringt Level lvl? (shopNews braucht den Stand „auf diesem Level“, darum eine flache Kopie.) */
export function levelBrings(s: GameState, lvl: number): LevelPreview {
  const at = { ...s, xp: { ...s.xp, lvl } } as GameState;
  const items = shopNews(at, lvl);
  if (isUnlocked(s, 'powerups')) {
    const prev = lvl - 1;
    for (const p of POWERS) if (p.minLvl > 0 && p.minLvl <= lvl && p.minLvl > prev) items.push(`Powerup ${p.name}`);
  }
  return { lvl, packs: isUnlocked(s, 'packs') ? levelPacks(lvl) : 0, items };
}

/** Das nächste Level; bringt es nichts Neues im Laden, zusätzlich das nächste Level mit Neuem (bis 8 Level weit). */
export function nextLevelPreview(s: GameState): { next: LevelPreview; later: LevelPreview | null } {
  const cur = lvlOf(s);
  const next = levelBrings(s, cur + 1);
  let later: LevelPreview | null = null;
  if (!next.items.length) {
    for (let l = cur + 2; l <= cur + 8; l++) {
      const p = levelBrings(s, l);
      if (p.items.length) { later = p; break; }
    }
  }
  return { next, later };
}
