// Spielstand: alles, was gespeichert wird. Laufzeit-Objekte (Krümel, Kugeln) stehen in world/.

export const SAVE_KEY = 'kruemelbruch-save';
export const SAVE_VERSION = 1;

export interface CubeSave {
  index: number;      // wievielter Würfel (0 = erster)
  hp: number[];       // Rest-HP je Block, -1 = abgebaut
  special: string[];  // '' | 'gold' | 'bomb' | 'shard'
}

export interface GameState {
  version: number;
  ore: number;
  shards: number;
  packs: number;
  packsOpened: number;
  upgrades: Record<string, number>;
  cards: Record<string, number>;
  cube: CubeSave | null;
  totals: { ore: number; blocks: number; cubes: number; clicks: number; balls: number; playSec: number };
  oreRate: number;    // Erz pro Sekunde (gleitender Schnitt), für Offline-Fortschritt
  shardRate: number;  // Splitter pro Sekunde
  lastSave: number;   // Date.now()
  buyMode: number;    // 1, 10 oder 0 (=max)
}

export function newState(): GameState {
  return {
    version: SAVE_VERSION,
    ore: 0,
    shards: 0,
    packs: 1, // Willkommens-Pack
    packsOpened: 0,
    upgrades: {},
    cards: {},
    cube: null,
    totals: { ore: 0, blocks: 0, cubes: 0, clicks: 0, balls: 0, playSec: 0 },
    oreRate: 0,
    shardRate: 0,
    lastSave: Date.now(),
    buyMode: 1,
  };
}

export function serialize(s: GameState): string {
  return JSON.stringify(s);
}

/** Liest einen Spielstand; fehlende Felder (ältere Versionen) werden mit Standardwerten ergänzt. */
export function deserialize(raw: string): GameState | null {
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;
    const base = newState();
    const s: GameState = { ...base, ...data, totals: { ...base.totals, ...(data.totals || {}) } };
    s.upgrades = { ...(data.upgrades || {}) };
    s.cards = { ...(data.cards || {}) };
    for (const k of ['ore', 'shards', 'packs', 'packsOpened', 'oreRate', 'shardRate', 'lastSave'] as const) {
      if (typeof s[k] !== 'number' || !isFinite(s[k])) s[k] = base[k];
    }
    s.version = SAVE_VERSION;
    return s;
  } catch {
    return null;
  }
}

export function loadLocal(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? deserialize(raw) : null;
  } catch {
    return null;
  }
}

export function saveLocal(s: GameState): void {
  s.lastSave = Date.now();
  try {
    localStorage.setItem(SAVE_KEY, serialize(s));
  } catch {
    /* Speicher nicht verfügbar: Spiel läuft trotzdem */
  }
}

export function exportSave(s: GameState): string {
  return btoa(unescape(encodeURIComponent(serialize(s))));
}

export function importSave(code: string): GameState | null {
  try {
    return deserialize(decodeURIComponent(escape(atob(code.trim()))));
  } catch {
    return null;
  }
}

export interface OfflineResult {
  seconds: number;    // tatsächlich gewertete Zeit
  away: number;       // echte Abwesenheit
  ore: number;
  shards: number;
  giftPacks: number;
}

/** Offline-Fortschritt: Erz und Splitter nach letztem Tempo, gekappt und mit Effizienz. */
export function computeOffline(s: GameState, now: number, capHours: number, efficiency: number): OfflineResult {
  const away = Math.max(0, (now - s.lastSave) / 1000);
  const seconds = Math.min(away, capHours * 3600);
  return {
    away,
    seconds,
    ore: s.oreRate * seconds * efficiency,
    shards: s.shardRate * seconds * efficiency,
    giftPacks: Math.min(3, Math.floor(seconds / 3600)),
  };
}
