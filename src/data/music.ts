// Lo-Fi-Stücke (Runde 10): Noten, Klangfarben und wozu ein Stück passt (Ort, Höhle, Biom, Tageszeit, Wetter).
// Reine Daten und Auswahl-Regeln ohne Ton, damit Tests sie prüfen können. Abgespielt wird in src/music.ts.
// Neues Stück = Eintrag in TRACKS mit passenden Schildchen in `tags` (Höhlen-Ids aus world/scenery.ts CAVES,
// Biom-Ids aus data/surface.ts, Wetter-Ids aus data/stories.ts, dazu dorf/hoehle, tag/abend/nacht, tief).

export interface Track {
  name: string;
  bpm: number;
  /** ein Akkord pro Takt (MIDI-Noten, tiefste zuerst), C4 = 60 */
  chords: number[][];
  /** Tonleiter für Melodie und Arpeggios */
  scale: number[];
  /** Klangfarbe der Flächen */
  pad: 'warm' | 'keys' | 'bell' | 'pluck' | 'glass' | 'organ' | 'choir';
  /** Art der Melodie */
  lead: 'sparse' | 'arp' | 'motif' | 'bell' | 'flute';
  drums: 'boom' | 'soft' | 'shuffle' | 'brush' | 'half' | 'none';
  swing: number;
  /** Höhen-Filter in Hz: tiefer = dumpfer */
  tone: number;
  rain?: boolean;
  /** leise Meereswellen unter dem Stück */
  waves?: boolean;
  /** wozu das Stück passt */
  tags: string[];
}

export const TRACKS: Track[] = [
  // ---- die ersten sieben Stücke (Runde 3) ----
  { name: 'Krümel-Kaffee', bpm: 72, chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]],
    scale: [60, 62, 64, 67, 69, 72, 74, 76], pad: 'warm', lead: 'sparse', drums: 'boom', swing: 0.12, tone: 1800,
    tags: ['dorf', 'tag', 'tal', 'klar', 'dirt'] },
  { name: 'Stollen-Regen', bpm: 68, chords: [[57, 60, 64, 67, 71], [53, 57, 60, 64], [48, 52, 55, 59, 62], [55, 59, 62, 64]],
    scale: [57, 60, 62, 64, 67, 69, 72, 76], pad: 'keys', lead: 'motif', drums: 'soft', swing: 0.15, tone: 1500, rain: true,
    tags: ['hoehle', 'regen', 'stone', 'see', 'gewitter'] },
  { name: 'Fackelschein', bpm: 80, chords: [[50, 53, 57, 60, 64], [55, 59, 64, 65], [48, 52, 55, 59, 62], [57, 61, 64, 67, 70]],
    scale: [62, 64, 65, 67, 69, 72, 74, 77], pad: 'keys', lead: 'arp', drums: 'shuffle', swing: 0.18, tone: 2000,
    tags: ['hoehle', 'dirt', 'loam', 'stube', 'abend'] },
  { name: 'Kristallhöhle', bpm: 64, chords: [[51, 55, 58, 62], [48, 51, 55, 58], [44, 48, 51, 55], [46, 50, 53, 55]],
    scale: [63, 65, 67, 70, 72, 75, 77, 79], pad: 'glass', lead: 'bell', drums: 'half', swing: 0.08, tone: 2400,
    tags: ['hoehle', 'hardstone', 'eis', 'jade', 'kristall'] },
  { name: 'Dorfabend', bpm: 76, chords: [[55, 59, 62, 66], [59, 62, 66, 69], [48, 52, 55, 59], [48, 51, 55, 57]],
    scale: [62, 64, 66, 67, 69, 71, 74, 76], pad: 'pluck', lead: 'motif', drums: 'brush', swing: 0.14, tone: 1700,
    tags: ['dorf', 'abend', 'tal', 'herbst'] },
  { name: 'Tiefe Schächte', bpm: 70, chords: [[52, 55, 59, 62, 66], [48, 52, 55, 59], [45, 48, 52, 55, 59], [47, 51, 54, 57]],
    scale: [59, 62, 64, 66, 67, 71, 74, 76], pad: 'warm', lead: 'sparse', drums: 'half', swing: 0.1, tone: 1300,
    tags: ['hoehle', 'tief', 'obsidian', 'knochen', 'stone', 'uhr'] },
  { name: 'Sternenstaub', bpm: 74, chords: [[53, 57, 60, 64, 67], [55, 58, 62, 65], [50, 53, 57, 60], [52, 55, 58, 62]],
    scale: [60, 62, 65, 67, 69, 72, 74, 77], pad: 'glass', lead: 'arp', drums: 'soft', swing: 0.12, tone: 2200,
    tags: ['nacht', 'sterne', 'riss', 'kueste', 'kristall'] },

  // ---- Runde 10: Oberwelt-Biome ----
  { name: 'Laubrascheln', bpm: 78, chords: [[53, 57, 60, 64, 67], [50, 53, 57, 60, 64], [46, 50, 53, 57, 60], [48, 52, 55, 58, 62]],
    scale: [60, 62, 65, 67, 69, 72, 74, 77], pad: 'pluck', lead: 'motif', drums: 'brush', swing: 0.16, tone: 1900,
    tags: ['dorf', 'herbst', 'tag', 'abend', 'bernstein'] },
  { name: 'Schneeflocken', bpm: 62, chords: [[52, 55, 59, 62, 66], [48, 52, 55, 59, 62], [43, 47, 50, 54, 57], [45, 48, 52, 55, 59]],
    scale: [64, 66, 67, 71, 74, 76, 78, 79], pad: 'bell', lead: 'bell', drums: 'half', swing: 0.06, tone: 2600,
    tags: ['dorf', 'winter', 'schnee', 'eis', 'nacht'] },
  { name: 'Teestube', bpm: 70, chords: [[50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59], [45, 48, 52, 55]],
    scale: [60, 62, 64, 65, 67, 69, 72, 74], pad: 'keys', lead: 'motif', drums: 'brush', swing: 0.15, tone: 1600,
    tags: ['dorf', 'winter', 'nacht', 'stube', 'schnee'] },
  { name: 'Wüstenwind', bpm: 76, chords: [[50, 57, 60, 65], [49, 56, 60, 63], [46, 53, 58, 62], [48, 55, 58, 64]],
    scale: [62, 63, 66, 67, 69, 70, 74, 75], pad: 'pluck', lead: 'flute', drums: 'shuffle', swing: 0.2, tone: 1800,
    tags: ['dorf', 'wueste', 'tag', 'sturm', 'schwefel'] },
  { name: 'Karawanenstern', bpm: 64, chords: [[45, 52, 57, 60], [46, 53, 57, 62], [43, 50, 55, 58], [45, 52, 56, 59]],
    scale: [57, 58, 61, 62, 64, 65, 68, 69], pad: 'warm', lead: 'flute', drums: 'half', swing: 0.12, tone: 1500,
    tags: ['dorf', 'wueste', 'nacht', 'sterne', 'asche'] },
  { name: 'Leuchtturm', bpm: 66, chords: [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 55, 59]],
    scale: [60, 62, 64, 67, 69, 71, 72, 76], pad: 'warm', lead: 'flute', drums: 'soft', swing: 0.1, tone: 1700, waves: true,
    tags: ['dorf', 'kueste', 'nacht', 'nebel', 'koralle'] },
  { name: 'Kristalltal', bpm: 68, chords: [[54, 58, 61, 65], [51, 54, 58, 61], [49, 53, 56, 60], [47, 51, 54, 58]],
    scale: [61, 63, 65, 66, 68, 70, 73, 75], pad: 'glass', lead: 'bell', drums: 'soft', swing: 0.08, tone: 2500,
    tags: ['dorf', 'kristall', 'nacht', 'sterne', 'hardstone'] },
  { name: 'Morgentau', bpm: 74, chords: [[55, 59, 62, 64], [52, 55, 59, 62], [48, 52, 55, 62], [50, 54, 57, 60]],
    scale: [62, 64, 67, 69, 71, 74, 76, 79], pad: 'pluck', lead: 'flute', drums: 'soft', swing: 0.12, tone: 2100,
    tags: ['dorf', 'tag', 'tal', 'regenbogen', 'klar'] },
  { name: 'Gewitterpause', bpm: 64, chords: [[45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 53, 58], [40, 47, 52, 55]],
    scale: [57, 60, 62, 64, 67, 69, 72, 74], pad: 'warm', lead: 'sparse', drums: 'half', swing: 0.1, tone: 1300, rain: true,
    tags: ['dorf', 'gewitter', 'sturm', 'regen', 'nebel'] },

  // ---- Runde 10: Höhlen-Arten ----
  { name: 'Pilzgeflüster', bpm: 66, chords: [[51, 55, 58, 62], [49, 53, 56, 60], [48, 51, 55, 58], [46, 50, 53, 56]],
    scale: [63, 65, 67, 68, 70, 72, 75, 77], pad: 'glass', lead: 'motif', drums: 'soft', swing: 0.14, tone: 2000,
    tags: ['hoehle', 'pilz', 'moos', 'jade'] },
  { name: 'Glühwürmchen', bpm: 72, chords: [[52, 56, 59, 63], [49, 52, 56, 59], [45, 49, 52, 56], [47, 51, 54, 57]],
    scale: [64, 66, 68, 71, 73, 76, 78, 80], pad: 'keys', lead: 'arp', drums: 'half', swing: 0.12, tone: 2200,
    tags: ['hoehle', 'see', 'nacht', 'koralle', 'pilz'] },
  { name: 'Lehm und Laternen', bpm: 82, chords: [[48, 52, 55, 58, 62], [53, 57, 60, 64], [50, 53, 57, 60, 64], [55, 59, 62, 65]],
    scale: [60, 62, 64, 65, 67, 70, 72, 74], pad: 'keys', lead: 'motif', drums: 'boom', swing: 0.16, tone: 1800,
    tags: ['hoehle', 'loam', 'stube', 'schatz', 'dirt'] },
  { name: 'Bernsteinstunde', bpm: 68, chords: [[49, 53, 56, 60], [46, 49, 53, 56], [51, 55, 58, 61], [44, 48, 51, 55]],
    scale: [61, 63, 65, 68, 70, 73, 75, 77], pad: 'warm', lead: 'sparse', drums: 'brush', swing: 0.13, tone: 1600,
    tags: ['hoehle', 'bernstein', 'abend', 'herbst', 'schatz'] },
  { name: 'Fossilien', bpm: 76, chords: [[45, 48, 52, 55], [50, 53, 57, 60], [43, 47, 50, 53], [48, 52, 55, 59]],
    scale: [57, 60, 62, 64, 67, 69, 72, 74], pad: 'keys', lead: 'motif', drums: 'shuffle', swing: 0.17, tone: 1500,
    tags: ['hoehle', 'knochen', 'dirt', 'loam'] },
  { name: 'Flüsterhalle', bpm: 60, chords: [[50, 57, 60, 65], [46, 53, 57, 62], [48, 55, 58, 64], [45, 52, 57, 60]],
    scale: [62, 64, 65, 67, 69, 72, 74, 76], pad: 'choir', lead: 'sparse', drums: 'none', swing: 0.05, tone: 1700,
    tags: ['hoehle', 'halle', 'geist', 'nebel', 'leere'] },
  { name: 'Magmaglut', bpm: 70, chords: [[45, 52, 55, 60], [46, 53, 56, 60], [43, 50, 55, 58], [44, 51, 55, 58]],
    scale: [57, 58, 60, 62, 64, 65, 69, 70], pad: 'organ', lead: 'sparse', drums: 'half', swing: 0.08, tone: 1100,
    tags: ['hoehle', 'magma', 'asche', 'schwefel', 'tief'] },
  { name: 'Glutherz', bpm: 78, chords: [[40, 47, 52, 55, 59], [41, 48, 52, 57], [43, 50, 55, 59], [38, 45, 50, 53, 57]],
    scale: [64, 66, 67, 69, 71, 74, 76, 79], pad: 'organ', lead: 'arp', drums: 'boom', swing: 0.1, tone: 1300,
    tags: ['hoehle', 'kern', 'magma', 'tief', 'obsidian', 'urfeuer', 'herz'] },
  { name: 'Die Leere', bpm: 58, chords: [[48, 55, 62, 64], [44, 51, 58, 60], [46, 53, 60, 62], [43, 50, 57, 59]],
    scale: [60, 62, 67, 69, 71, 74, 76, 79], pad: 'choir', lead: 'bell', drums: 'none', swing: 0.04, tone: 1900,
    tags: ['hoehle', 'leere', 'riss', 'tief', 'sterne', 'stern', 'jenseits'] },
  { name: 'Eiszapfen', bpm: 66, chords: [[57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [55, 59, 62, 66], [52, 55, 59, 62]],
    scale: [64, 67, 69, 71, 72, 76, 79, 81], pad: 'bell', lead: 'arp', drums: 'soft', swing: 0.07, tone: 2700,
    tags: ['hoehle', 'eis', 'winter', 'schnee', 'hardstone'] },
  { name: 'Moosbett', bpm: 70, chords: [[55, 59, 62, 66], [52, 55, 59, 62], [50, 54, 57, 60], [48, 52, 55, 59, 62]],
    scale: [62, 64, 66, 67, 69, 71, 74, 76], pad: 'warm', lead: 'flute', drums: 'brush', swing: 0.14, tone: 1700,
    tags: ['hoehle', 'moos', 'jade', 'pilz', 'tag'] },
  { name: 'Geisterlicht', bpm: 62, chords: [[52, 55, 59, 62], [53, 57, 60, 64], [48, 52, 55, 59], [47, 50, 54, 57]],
    scale: [59, 62, 64, 66, 67, 71, 74, 76], pad: 'choir', lead: 'bell', drums: 'half', swing: 0.06, tone: 1500,
    tags: ['hoehle', 'geist', 'nacht', 'nebel', 'halle'] },
  { name: 'Schatzkiste', bpm: 84, chords: [[50, 53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62], [57, 61, 64, 67]],
    scale: [62, 64, 65, 67, 69, 72, 74, 77], pad: 'pluck', lead: 'arp', drums: 'shuffle', swing: 0.18, tone: 2100,
    tags: ['hoehle', 'schatz', 'bernstein', 'koralle'] },
];

/** Wo und wann man gerade ist (kommt aus world/ambience.ts) */
export interface MusicMood {
  /** Kamera über der Erde (Dorf) oder im Untergrund */
  place: 'dorf' | 'hoehle';
  /** Höhlen-Art in der Bildmitte */
  cave?: string;
  /** Oberwelt-Biom des Dorfs */
  biome?: string;
  /** 0 = Tag, 1 = tiefe Nacht */
  night: number;
  /** Dämmerung 0..1 */
  dusk: number;
  weather?: string;
  /** Tiefe in Metern an der Bildmitte */
  depth: number;
}

export const MOOD_DEFAULT: MusicMood = { place: 'dorf', biome: 'tal', night: 0, dusk: 0, weather: 'klar', depth: 0 };

/** Ab dieser Tiefe passt alles mit dem Schildchen „tief“. */
export const DEEP_M = 80;

/** Die Schildchen, die gerade gelten, mit Gewicht. */
export function moodTags(m: MusicMood): Map<string, number> {
  const t = new Map<string, number>();
  const dorf = m.place === 'dorf';
  t.set(m.place, 2);
  if (dorf && m.biome) t.set(m.biome, 3);
  if (!dorf && m.cave) t.set(m.cave, 3);
  if (!dorf && m.depth >= DEEP_M) t.set('tief', 1.5);
  // Wetter hört man oben deutlicher als unten
  if (m.weather && m.weather !== 'klar') t.set(m.weather, dorf ? 2 : 0.6);
  else if (dorf) t.set('klar', 0.8);
  const day = m.night > 0.6 ? 'nacht' : m.dusk > 0.5 ? 'abend' : m.night < 0.3 ? 'tag' : '';
  if (day) t.set(day, dorf ? 1.5 : 0.5);
  return t;
}

/** Wie gut ein Stück gerade passt (ab 1; Stücke für den anderen Ort zählen weniger). */
export function trackScore(tr: Track, m: MusicMood): number {
  const tags = moodTags(m);
  let s = 1;
  for (const tag of tr.tags) s += tags.get(tag) ?? 0;
  const other = m.place === 'dorf' ? 'hoehle' : 'dorf';
  if (tr.tags.includes(other) && !tr.tags.includes(m.place)) s *= 0.35;
  return s;
}

/**
 * Nächstes Stück: gewichteter Zufall nach Passung, die zuletzt gespielten bleiben außen vor.
 * `follow` = Musik folgt dem Ort; sonst einfach bunt gemischt.
 */
export function pickTrack(m: MusicMood, recent: number[], follow: boolean, r: () => number = Math.random): number {
  const block = new Set(recent.slice(-Math.min(6, TRACKS.length - 2)));
  const w = TRACKS.map((tr, i) => block.has(i) ? 0 : follow ? Math.pow(trackScore(tr, m), 3) : 1);
  const sum = w.reduce((a, b) => a + b, 0);
  let x = r() * sum;
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (w[i] > 0 && x <= 0) return i; }
  return w.findIndex(v => v > 0);
}

/** Ein Schlüssel für den Ort: ändert er sich für eine Weile, darf die Musik früher wechseln. */
export function moodKey(m: MusicMood): string {
  return m.place === 'dorf' ? `dorf:${m.biome ?? ''}:${m.weather ?? ''}` : `hoehle:${m.cave ?? ''}`;
}

/** Bestes Stück für den Ort (für die Anzeige „passt gerade“). */
export function bestScore(m: MusicMood): number {
  return Math.max(...TRACKS.map(t => trackScore(t, m)));
}
