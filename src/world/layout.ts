// Logische Spielfläche in Pixeln (wird ganzzahlig hochskaliert).
export const W = 320;
export const H = 440;

export const BLOCK = 16;
export const CUBE_CX = 160;
export const CUBE_CY = 128;
/** Bereich des Würfels oben (wird beim Zoomen abgeschnitten). */
export const CUBE_AREA_BOTTOM = 252;

export const BOARD_TOP = 262;
export const BOARD_LEFT = 8;
export const BOARD_RIGHT = 312;
export const PEG_ROWS = 8;
export const PEG_Y0 = 270;
export const PEG_DY = 17;
export const PEG_DX = 26;
export const PEG_R = 3;
export const BALL_R = 3.5;
export const BIN_TOP = 410;
export const BIN_BOTTOM = 436;
export const BIN_COUNT = 11;
export const BIN_W = (BOARD_RIGHT - BOARD_LEFT) / BIN_COUNT;

/** Grund-Multiplikatoren der Fächer, außen hoch, Mitte niedrig. */
export const BIN_BASE = [8, 3, 1.5, 1, 0.5, 0.3, 0.5, 1, 1.5, 3, 8];
/** Fächer mit Stern geben manchmal (8 %) zusätzlich Pack-Splitter. */
export const SHARD_BINS = new Set([1, 9]);

/** Wo die Erz-Anzeige sitzt (Ziel für fliegende Erz-Krümel). */
export const HUD_ORE = { x: 22, y: 14 };
export const HUD_SHARD = { x: 22, y: 34 };
