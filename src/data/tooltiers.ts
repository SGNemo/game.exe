// Runde 16 (nur Optik): Werkzeug der Krümel in sichtbaren Stufen, je nach Ausbau der Schmiede.
// Rein (ohne Welt), damit es getestet werden kann. Ändert keine Spielwerte.

export interface ToolTier {
  /** Name der Animation im Sheet `ktool`. */
  id: string;
  /** Anzeige-Name für die Meldung. */
  name: string;
  /** Farben der Funken beim Aufschlag. */
  sparks: string[];
  /** Art der Funken: Späne fallen, Funken spritzen, Glut steigt, Sterne glitzern. */
  fx: 'chips' | 'sparks' | 'shards' | 'embers' | 'stars';
}

export const TOOL_TIERS: ToolTier[] = [
  { id: 'holz', name: 'Holz-Hacken', sparks: ['#c89a64', '#8c6038'], fx: 'chips' },
  { id: 'stein', name: 'Stein-Hacken', sparks: ['#d4d4dc', '#9a9aa8'], fx: 'chips' },
  { id: 'eisen', name: 'Eisen-Hacken', sparks: ['#fff2c8', '#ffb45a'], fx: 'sparks' },
  { id: 'gold', name: 'Gold-Hacken', sparks: ['#fff4b0', '#f2c04a'], fx: 'sparks' },
  { id: 'kristall', name: 'Kristall-Hacken', sparks: ['#eaffff', '#6ae4ff'], fx: 'shards' },
  { id: 'glut', name: 'Glut-Hacken', sparks: ['#ffe27a', '#ff7a2a', '#ff4a2a'], fx: 'embers' },
  { id: 'stern', name: 'Stern-Hacken', sparks: ['#ffffff', '#e6d2ff', '#fff0a8'], fx: 'stars' },
];

/**
 * Welche Werkzeug-Stufe die Krümel tragen. `lv(id)` = Upgrade-Stufe.
 * Schmiede gebaut = Stein, Stahlspitzen = Eisen, Schmiede 5 = Gold, Diamantbohrer = Kristall,
 * Kühlmantel = Glut, Kühlmantel + volle Schmiede = Stern. Es zählt die höchste erreichte Stufe.
 */
export function toolTier(lv: (id: string) => number): number {
  const sm = lv('smithy');
  let t = 0;
  if (sm >= 1) t = 1;
  if (lv('tool_eisen') > 0) t = 2;
  if (sm >= 5) t = Math.max(t, 3);
  if (lv('tool_panzer') > 0) t = Math.max(t, 4);
  if (lv('tool_glut') > 0) t = Math.max(t, 5);
  if (lv('tool_glut') > 0 && sm >= 10) t = 6;
  return t;
}

/**
 * Bild der Schwung-Pose (0 = ausgeholt … 4 = Aufschlag) aus der Zeit seit dem letzten Biss.
 * Der Aufschlag kommt schlagartig, danach hebt der Krümel das Werkzeug langsam wieder an.
 */
export function swingFrame(since: number): number {
  if (since < 0.06) return 4;
  if (since < 0.12) return 3;
  if (since < 0.2) return 2;
  if (since < 0.3) return 1;
  return 0;
}

/** Arten, die beim Abbauen eine Spitzhacke schwingen (die anderen haben eigenes Werkzeug oder beißen). */
export const TOOL_KINDS = new Set(['normal', 'flitzer', 'knirps', 'riese', 'sucher']);
