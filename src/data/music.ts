// Lo-Fi-Stücke (Runde 10): Noten, Klangfarben und wozu ein Stück passt (Ort, Höhle, Biom, Tageszeit, Wetter).
// Reine Daten und Auswahl-Regeln ohne Ton, damit Tests sie prüfen können. Abgespielt wird in src/music.ts.
// Neues Stück = Eintrag in TRACKS mit passenden Schildchen in `tags` (Höhlen-Ids aus world/scenery.ts CAVES,
// Biom-Ids aus data/surface.ts, Wetter-Ids aus data/stories.ts, dazu dorf/hoehle, tag/abend/nacht, tief).

/** Ein Stück der Musik-Box: aus Noten live erzeugt oder ein fertiger Song der Person. */
export type Track = NoteTrack | SongTrack;

/** Fertiger Song als Datei in src/songs (abgemischt mit tools/song-mischen.mjs). */
export interface SongTrack {
  name: string;
  /** Dateiname in src/songs ohne Endung */
  song: string;
  /** Wo er hingehört (songFits); die Schildchen sind für Anzeige und den Vergleich mit den erzeugten Stücken */
  ort: 'dorf-tag' | 'dorf-nacht' | 'hoehle' | 'stube' | 'tiergarten';
  /** läuft an seinem Ort so viel öfter als die anderen Songs (Standard 1) */
  oft?: number;
  tags: string[];
  need?: TrackNeed;
}
export const isSong = (t: Track): t is SongTrack => 'song' in t;

export interface NoteTrack {
  name: string;
  bpm: number;
  /** ein Akkord pro Takt (MIDI-Noten, tiefste zuerst), C4 = 60 */
  chords: number[][];
  /** Tonleiter für Melodie und Arpeggios */
  scale: number[];
  /** Klangfarbe der Flächen */
  pad: 'warm' | 'keys' | 'bell' | 'pluck' | 'glass' | 'organ' | 'choir' | 'kalimba';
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
  /** Runde 13: Schallplatte, die erst der Fortschritt freischaltet (vorher läuft sie nie) */
  need?: TrackNeed;
}

/** Runde 13: Bedingung für eine Sonder-Platte (Rekordtiefe, Kernbrüche). */
export interface TrackNeed { depth?: number; kern?: number; text: string }
/** Was die Musik vom Fortschritt wissen muss. */
export interface MusicProgress { depth: number; kern: number }


const SONG_OBEN = ['hoehle', 'dirt', 'pilz', 'loam', 'knochen', 'stone', 'see', 'moos', 'stube'];
const SONG_EIS = ['hoehle', 'hardstone', 'eis', 'jade'];
const SONG_TIEF = ['hoehle', 'tief', 'obsidian', 'riss', 'magma', 'asche', 'kern', 'stern', 'leere', 'urfeuer', 'herz', 'jenseits'];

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
    tags: ['tief', 'obsidian', 'knochen', 'stone', 'uhr'] },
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
  // ---- Runde 13: Sonder-Platten für die Musik-Box, erst über den Fortschritt ----
  { name: 'Nachtschicht', bpm: 70, chords: [[45, 52, 55, 60, 64], [41, 48, 52, 57, 60], [43, 50, 53, 57, 62], [40, 47, 50, 55, 59]],
    scale: [57, 60, 62, 64, 67, 69, 72, 74], pad: 'keys', lead: 'motif', drums: 'half', swing: 0.16, tone: 1500,
    tags: ['hoehle', 'tief', 'nacht', 'stone', 'dorf'], need: { depth: 100, text: 'ab 100 m Rekordtiefe' } },
  { name: 'Kernklang', bpm: 66, chords: [[48, 55, 59, 62, 64], [53, 57, 60, 64, 67], [45, 52, 55, 59, 62], [50, 53, 57, 60, 65]],
    scale: [60, 62, 64, 67, 69, 71, 72, 76], pad: 'bell', lead: 'arp', drums: 'brush', swing: 0.1, tone: 1900,
    tags: ['dorf', 'abend', 'kern', 'tief', 'hoehle'], need: { kern: 1, text: 'nach dem ersten Kernbruch' } },
  // ---- Runde 16: drei neue Sonder-Platten (Stollen, ganz tief, nach mehreren Kernbrüchen) ----
  { name: 'Grubenlampe', bpm: 84, chords: [[53, 57, 60, 64], [48, 52, 55, 60, 62], [50, 53, 57, 60, 64], [46, 50, 53, 57, 60]],
    scale: [65, 67, 69, 72, 74, 77, 79, 81], pad: 'pluck', lead: 'motif', drums: 'shuffle', swing: 0.2, tone: 2100,
    tags: ['hoehle', 'abend', 'loam', 'stube', 'dirt'], need: { depth: 40, text: 'ab 40 m Rekordtiefe' } },
  { name: 'Sternenwiege', bpm: 60, chords: [[52, 59, 62, 66], [48, 55, 59, 64], [50, 57, 60, 64], [47, 54, 57, 62]],
    scale: [64, 67, 69, 71, 74, 76, 79, 83], pad: 'kalimba', lead: 'bell', drums: 'none', swing: 0.05, tone: 2300,
    tags: ['hoehle', 'tief', 'stern', 'leere', 'jenseits', 'nacht', 'sterne'], need: { depth: 200, text: 'ab 200 m Rekordtiefe' } },
  { name: 'Zweiter Frühling', bpm: 76, chords: [[55, 59, 62, 66], [52, 55, 59, 64], [48, 52, 55, 59], [50, 54, 57, 62]],
    scale: [62, 64, 67, 69, 71, 74, 76, 79], pad: 'kalimba', lead: 'flute', drums: 'brush', swing: 0.14, tone: 2000,
    tags: ['dorf', 'tag', 'tal', 'herbst', 'klar', 'regenbogen'], need: { kern: 3, text: 'nach dem dritten Kernbruch' } },
  // ---- Runde 16: Festmusik (läuft fast nur, wenn im Dorf gefeiert wird) ----
  { name: 'Krümel-Kirmes', bpm: 94, chords: [[48, 55, 60, 64], [53, 57, 60, 65], [55, 59, 62, 67], [48, 52, 55, 60]],
    scale: [60, 62, 64, 67, 69, 72, 74, 76], pad: 'pluck', lead: 'flute', drums: 'shuffle', swing: 0.2, tone: 2400,
    tags: ['fest', 'dorf', 'tag'] },
  { name: 'Laternenreigen', bpm: 92, chords: [[50, 57, 62, 66], [55, 59, 62, 67], [47, 54, 59, 62], [52, 55, 59, 64]],
    scale: [62, 64, 66, 69, 71, 74, 76, 78], pad: 'bell', lead: 'motif', drums: 'brush', swing: 0.14, tone: 2100,
    tags: ['fest', 'dorf', 'nacht'] },
  // ---- Runde 25: Spielstube (läuft, solange man in die Halle beim Nagelbrett schaut) ----
  { name: 'Spielstube', bpm: 84, chords: [[50, 53, 57, 60, 64], [43, 53, 57, 59, 64], [48, 52, 55, 59, 62], [45, 49, 55, 58, 61]],
    scale: [60, 62, 64, 67, 69, 72, 74, 76], pad: 'keys', lead: 'motif', drums: 'shuffle', swing: 0.22, tone: 1900,
    tags: ['spielstube'] },
  { name: 'Glückspfennig', bpm: 78, chords: [[53, 57, 60, 64], [52, 56, 59, 62], [45, 52, 55, 60], [50, 54, 57, 60, 64]],
    scale: [57, 60, 62, 64, 67, 69, 72, 74], pad: 'pluck', lead: 'sparse', drums: 'brush', swing: 0.18, tone: 1700,
    tags: ['spielstube'] },
  { name: 'Würfelwalzer', bpm: 72, chords: [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57, 62], [43, 50, 55, 59, 65]],
    scale: [60, 62, 64, 65, 67, 69, 72, 76], pad: 'warm', lead: 'bell', drums: 'half', swing: 0.12, tone: 1600,
    tags: ['spielstube'] },
  // ---- Runde 38: tiefe Zonen, Tiergarten-Gebiet, Spielstube (ruhig, gemütlich) ----
  { name: 'Basaltwiege', bpm: 62, chords: [[50, 53, 57, 60, 64], [46, 50, 53, 57], [43, 50, 53, 58], [45, 52, 55, 57]],
    scale: [62, 64, 65, 67, 69, 72, 74, 76], pad: 'warm', lead: 'sparse', drums: 'half', swing: 0.1, tone: 1200,
    tags: ['tief', 'obsidian', 'asche', 'schwefel', 'nacht'] },
  { name: 'Herzschlummer', bpm: 60, chords: [[45, 52, 55, 60], [41, 48, 52, 57], [48, 52, 55, 59], [40, 47, 50, 55]],
    scale: [57, 60, 62, 64, 67, 69, 72, 74], pad: 'organ', lead: 'bell', drums: 'none', swing: 0.06, tone: 1300,
    tags: ['tief', 'herz', 'urfeuer', 'kern', 'magma'] },
  { name: 'Sternenader-Lied', bpm: 66, chords: [[52, 56, 59, 63], [49, 52, 56, 59], [45, 52, 56, 61], [47, 51, 54, 56]],
    scale: [64, 66, 68, 71, 73, 76, 78, 80], pad: 'kalimba', lead: 'arp', drums: 'soft', swing: 0.1, tone: 1900,
    tags: ['tief', 'stern', 'riss', 'jenseits', 'leere', 'sterne'] },
  { name: 'Tiergarten bei Nacht', bpm: 68, chords: [[53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 52, 55, 57]],
    scale: [60, 62, 65, 67, 69, 72, 74, 77], pad: 'kalimba', lead: 'flute', drums: 'brush', swing: 0.14, tone: 1600,
    tags: ['tiergarten', 'nacht', 'dorf'] },
  { name: 'Pfötchen', bpm: 74, chords: [[55, 59, 62, 66], [52, 55, 59, 62], [48, 52, 55, 59], [50, 54, 57, 59]],
    scale: [62, 64, 67, 69, 71, 74, 76, 79], pad: 'pluck', lead: 'motif', drums: 'soft', swing: 0.15, tone: 1700,
    tags: ['tiergarten', 'abend', 'dorf'] },
  { name: 'Kartenhaus', bpm: 80, chords: [[46, 50, 53, 57], [43, 50, 53, 58], [51, 55, 58, 62], [41, 48, 51, 57]],
    scale: [58, 60, 62, 65, 67, 70, 72, 74], pad: 'keys', lead: 'motif', drums: 'shuffle', swing: 0.2, tone: 1500,
    tags: ['spielstube'] },

  // ---- Runde 48: eine Stimmung je Welt nach dem Weltenbruch, dazu ein Stück fürs Winterfest ----
  { name: 'Klangschalen', bpm: 58, chords: [[51, 55, 58, 62], [48, 55, 58, 63], [44, 51, 55, 60], [46, 53, 56, 60]],
    scale: [63, 65, 67, 70, 72, 75, 77, 79], pad: 'glass', lead: 'bell', drums: 'none', swing: 0.06, tone: 1900,
    tags: ['welt_amethyst', 'nacht'] },
  { name: 'Goldene Stunde', bpm: 72, chords: [[53, 57, 60, 64], [50, 57, 60, 65], [46, 53, 57, 62], [48, 55, 58, 64]],
    scale: [60, 62, 64, 65, 67, 69, 72, 74], pad: 'keys', lead: 'motif', drums: 'brush', swing: 0.16, tone: 1600,
    tags: ['welt_gold', 'abend'] },
  { name: 'Gezeitenlied', bpm: 64, chords: [[50, 54, 57, 61], [47, 54, 57, 62], [43, 50, 54, 59], [45, 52, 54, 57]],
    scale: [62, 64, 66, 69, 71, 74, 76, 78], pad: 'kalimba', lead: 'flute', drums: 'soft', swing: 0.1, tone: 1700, waves: true,
    tags: ['welt_tuerkis', 'nacht'] },
  { name: 'Rosenlaube', bpm: 70, chords: [[55, 59, 62, 66], [52, 59, 62, 67], [48, 55, 59, 64], [50, 57, 60, 62]],
    scale: [62, 64, 67, 69, 71, 74, 76, 79], pad: 'pluck', lead: 'flute', drums: 'brush', swing: 0.14, tone: 1600,
    tags: ['welt_rosen', 'abend'] },
  { name: 'Glutnest', bpm: 58, chords: [[45, 52, 55, 60], [41, 48, 53, 57], [43, 50, 55, 59], [40, 47, 52, 55]],
    scale: [57, 60, 62, 64, 67, 69, 72, 74], pad: 'warm', lead: 'sparse', drums: 'half', swing: 0.08, tone: 1150,
    tags: ['welt_glut', 'nacht'] },
  { name: 'Kerzenschein', bpm: 60, chords: [[48, 52, 55, 59], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 53, 59]],
    scale: [60, 62, 64, 67, 69, 72, 74, 76], pad: 'choir', lead: 'bell', drums: 'none', swing: 0.05, tone: 1700,
    tags: ['winterfest', 'dorf', 'nacht', 'schnee'] },

  // ---- fertige Songs der Person (Dateien in src/songs), laufen an ihren Orten bevorzugt (SONG_WEIGHT).
  // `oft: 2` = Songs, die von Haus aus lo-fi klingen; die ersten sechs sind mit tools/song-mischen.mjs nachgemischt.
  { name: 'Village Dawn', song: 'village-dawn', ort: 'dorf-tag', tags: ['dorf', 'tag', 'tal', 'klar'] },
  { name: 'Tiny Village Morning', song: 'tiny-village-morning', ort: 'dorf-tag', oft: 2, tags: ['dorf', 'tag', 'tal', 'klar'] },
  { name: 'Warm Crust', song: 'warm-crust', ort: 'dorf-tag', oft: 2, tags: ['dorf', 'tag', 'abend', 'klar'] },
  { name: 'Nightfall Over Town', song: 'nightfall-over-town', ort: 'dorf-nacht', tags: ['dorf', 'nacht', 'abend', 'sterne'] },
  { name: 'Last Window', song: 'last-window', ort: 'dorf-nacht', oft: 2, tags: ['dorf', 'nacht', 'abend', 'sterne'] },
  { name: 'Starlit Slumber', song: 'starlit-slumber', ort: 'dorf-nacht', oft: 2, tags: ['dorf', 'nacht', 'abend', 'sterne'] },
  { name: 'Torchlight Hollow', song: 'torchlight-hollow', ort: 'hoehle', tags: SONG_OBEN },
  { name: 'Dusty Cassette', song: 'dusty-cassette', ort: 'hoehle', oft: 2, tags: SONG_OBEN },
  { name: 'Lantern Dig', song: 'lantern-dig', ort: 'hoehle', oft: 2, tags: SONG_OBEN },
  { name: 'Crystal Caverns', song: 'crystal-caverns', ort: 'hoehle', tags: SONG_EIS },
  { name: 'Crystal Wonder', song: 'crystal-wonder', ort: 'hoehle', oft: 2, tags: SONG_EIS },
  { name: 'Frosty Cave', song: 'frosty-cave', ort: 'hoehle', oft: 2, tags: SONG_EIS },
  { name: 'Abyssal Hearth', song: 'abyssal-hearth', ort: 'hoehle', tags: SONG_TIEF },
  { name: 'Glowing Embers', song: 'glowing-embers', ort: 'hoehle', oft: 2, tags: SONG_TIEF },
  { name: 'Earth Chamber', song: 'earth-chamber', ort: 'hoehle', oft: 2, tags: SONG_TIEF },
  { name: 'Tiny Tavern', song: 'tiny-tavern', ort: 'stube', tags: ['spielstube'] },
  { name: 'Tiny Tavern 2', song: 'tiny-tavern-2', ort: 'stube', oft: 2, tags: ['spielstube'] },
  { name: 'Royal Flush', song: 'royal-flush', ort: 'stube', oft: 2, tags: ['spielstube'] },
  { name: 'Cozy Burrow', song: 'cozy-burrow', ort: 'tiergarten', oft: 2, tags: ['tiergarten'] },
];

/** Runde 13: Ist ein Stück schon freigeschaltet? (Ohne `need` immer.) */
export function trackOpen(tr: Track, p: MusicProgress): boolean {
  const n = tr.need;
  if (!n) return true;
  return (n.depth === undefined || p.depth >= n.depth) && (n.kern === undefined || p.kern >= n.kern);
}

/** Runde 13: Wo man ein noch nicht gehörtes Stück findet (für die Musik-Box, kurz). */
const PLACE_HINT: Record<string, string> = {
  dirt: 'Wurzelwerk', pilz: 'Pilzgarten', loam: 'Lehmgrube', knochen: 'Knochenbett', stone: 'Tropfsteinhöhle', see: 'Glühwurm-See',
  hardstone: 'Kristallgrotte', eis: 'Eishöhle', obsidian: 'Obsidian-Tiefen', riss: 'Sternenriss', magma: 'Magmakammer', asche: 'Aschefeld',
  kern: 'Glutmantel', leere: 'Die Leere', stern: 'Sternenader', urfeuer: 'Urfeuer', herz: 'Weltenherz', jenseits: 'Jenseits',
  moos: 'Moosgrotte', bernstein: 'Bernsteinhöhle', halle: 'Flüsterhalle', jade: 'Jadegarten', geist: 'Geisterhöhle', schwefel: 'Schwefelquellen',
  schatz: 'Schatzgrotte', spielstube: 'Spielstube', tiergarten: 'Tiergarten-Gebiet', koralle: 'Korallengrotte', stube: 'Wurzelstube', uhr: 'Uhrwerkhalle',
  welt_amethyst: 'Amethystwelt', welt_gold: 'Goldwelt', welt_tuerkis: 'Türkiswelt', welt_rosen: 'Rosenwelt', welt_glut: 'Glutwelt', winterfest: 'Winterfest',
  tal: 'Lila Tal', herbst: 'Herbstwald', winter: 'Schneeberge', wueste: 'Rote Wüste', kueste: 'Sternenküste', kristall: 'Kristalltal',
};
const WHEN_HINT: Record<string, string> = {
  regen: 'bei Regen', schnee: 'bei Schnee', gewitter: 'bei Gewitter', nebel: 'bei Nebel', sturm: 'bei Sturm', sterne: 'bei Sternschnuppen',
  regenbogen: 'beim Regenbogen', fest: 'bei Dorffesten', nacht: 'nachts', abend: 'abends', tag: 'am Tag', tief: 'in der Tiefe', dorf: 'im Dorf', hoehle: 'in Höhlen',
};
export function trackHint(tr: Track): string {
  if (tr.need) return tr.need.text;
  const where = tr.tags.map(t => PLACE_HINT[t]).find(Boolean);
  const when = tr.tags.map(t => WHEN_HINT[t]).filter(Boolean).filter(w => !where || (w !== 'im Dorf' && w !== 'in Höhlen'))[0];
  return [where ? 'Ort: ' + where : '', when ?? ''].filter(Boolean).join(', ') || 'irgendwo unterwegs';
}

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
  /** Runde 16: im Dorf läuft gerade ein Fest */
  fest?: boolean;
  /** Runde 25: Kamera schaut in die Spielstube beim Nagelbrett */
  hall?: boolean;
  /** Runde 38: das Tiergarten-Gebiet ist offen */
  park?: boolean;
  /** Runde 48: Welt-Art nach dem Weltenbruch (amethyst, gold …) */
  welt?: string;
  /** Runde 48: das Winterfest läuft */
  winter?: boolean;
}

export const MOOD_DEFAULT: MusicMood = { place: 'dorf', biome: 'tal', night: 0, dusk: 0, weather: 'klar', depth: 0 };

/** Runde 48: Gewicht des Welt-Schildchens unter der Erde und im Dorf, Winterfest im Dorf, Faktor außerhalb. */
export const WELT_TAG = 7;
export const WELT_TAG_DORF = 2.5;
export const WINTER_TAG = 5;
export const OFF_PLACE = 0.15;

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
  // Runde 16: beim Dorffest spielt oben Festmusik
  if (m.fest && dorf) t.set('fest', 8);
  // Runde 25: in der Spielstube läuft ihre eigene Musik
  if (m.hall && !dorf) t.set('spielstube', 12);
  // Runde 38: im Tiergarten-Gebiet eigene ruhige Stücke
  if (m.park) t.set('tiergarten', 12);
  // Runde 48: jede Welt hat ihr Stück, unten deutlich, oben im Dorf nur ab und zu; Winterfest-Stück im Dorf
  if (m.welt) t.set('welt_' + m.welt, dorf ? WELT_TAG_DORF : WELT_TAG);
  if (m.winter && dorf) t.set('winterfest', WINTER_TAG);
  return t;
}

/** Wie gut ein Stück gerade passt (ab 1; Stücke für den anderen Ort zählen weniger). */
export function trackScore(tr: Track, m: MusicMood): number {
  const tags = moodTags(m);
  let s = 1;
  for (const tag of tr.tags) s += tags.get(tag) ?? 0;
  const other = m.place === 'dorf' ? 'hoehle' : 'dorf';
  if (tr.tags.includes(other) && !tr.tags.includes(m.place)) s *= 0.35;
  // Stuben-Musik nur in der Stube
  if (tr.tags.includes('spielstube') && !m.hall) s *= 0.25;
  if (tr.tags.includes('tiergarten') && !m.park) s *= 0.5;
  // Runde 48: Welt-Stücke nur in ihrer Welt, Winterfest-Stück nur in der Festzeit (sonst ganz selten)
  const wt = tr.tags.find(x => x.startsWith('welt_'));
  if (wt && wt !== 'welt_' + (m.welt ?? '')) s *= OFF_PLACE;
  if (tr.tags.includes('winterfest') && !m.winter) s *= OFF_PLACE;
  return s;
}

/** Fertige Songs an ihrem Ort: Gewicht gegenüber dem best passenden erzeugten Stück … */
export const SONG_WEIGHT = 2;
/** … und sie dürfen schon nach so vielen anderen Stücken wiederkommen (sonst nach 6). */
export const SONG_GAP = 2;

/** Gehört der Song gerade hierher? `zeit` = auch Tag und Nacht prüfen (ein laufender Song darf in den Abend hineinspielen). */
export function songFits(t: SongTrack, m: MusicMood, zeit = true): boolean {
  if (m.park || t.ort === 'tiergarten') return !!m.park && t.ort === 'tiergarten';
  if (t.ort === 'stube') return m.place === 'hoehle' && !!m.hall;
  if (t.ort === 'hoehle') return m.place === 'hoehle' && !m.hall && ((!!m.cave && t.tags.includes(m.cave)) || (t.tags.includes('tief') && m.depth >= DEEP_M));
  if (m.place !== 'dorf' || m.fest) return false;
  return !zeit || (t.ort === 'dorf-tag' ? m.night <= 0.6 : m.night >= 0.3 || m.dusk > 0.5);
}

/** Gewicht eines Stücks bei der Wahl nach Ort. Songs zählen an ihrem Ort immer mehr als das beste erzeugte Stück, woanders kaum. */
function weightAt(tr: Track, m: MusicMood, best: number): number {
  if (!isSong(tr)) return Math.pow(trackScore(tr, m), 3);
  return songFits(tr, m) ? Math.pow(best, 3) * SONG_WEIGHT * (tr.oft ?? 1) : 0.05 * Math.pow(trackScore(tr, m), 3);
}

/** Passt das laufende Stück noch zum Ort (`share` = Anteil am besten Stück)? */
export function stillFits(tr: Track, m: MusicMood, share: number): boolean {
  return isSong(tr) ? songFits(tr, m, false) : trackScore(tr, m) >= bestScore(m) * share;
}

/** Runde 13: Lieblingsstücke kommen so viel öfter. */
export const FAV_WEIGHT = 3;
/** Runde 13: nur diese Stücke (frei und nicht gesperrt), Lieblingsstücke öfter. */
export interface PickOpts { allowed?: boolean[]; fav?: boolean[] }

/**
 * Nächstes Stück: gewichteter Zufall nach Passung, die zuletzt gespielten bleiben außen vor.
 * `follow` = Musik folgt dem Ort; sonst einfach bunt gemischt.
 */
export function pickTrack(m: MusicMood, recent: number[], follow: boolean, r: () => number = Math.random, opt: PickOpts = {}): number {
  const ok = TRACKS.map((_, i) => !opt.allowed || opt.allowed[i]);
  const n = ok.filter(Boolean).length;
  if (n === 0) return 0;
  const keep = Math.min(6, Math.max(0, n - 2));
  const block = new Set(keep > 0 ? recent.slice(-keep) : []);
  const near = new Set(keep > 0 ? recent.slice(-Math.min(keep, SONG_GAP)) : []);
  const best = follow ? bestScore(m) : 0;
  const w = TRACKS.map((tr, i) => !ok[i] || (isSong(tr) ? near : block).has(i) ? 0 : (follow ? weightAt(tr, m, best) : 1) * (opt.fav?.[i] ? FAV_WEIGHT : 1));
  const sum = w.reduce((a, b) => a + b, 0);
  let x = r() * sum;
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (w[i] > 0 && x <= 0) return i; }
  return w.findIndex(v => v > 0);
}

/** Ein Schlüssel für den Ort: ändert er sich für eine Weile, darf die Musik früher wechseln. */
export function moodKey(m: MusicMood): string {
  const w = m.welt ? ':' + m.welt : '';
  return m.park ? 'tiergarten' : m.place === 'dorf' ? `dorf:${m.biome ?? ''}:${m.weather ?? ''}${m.fest ? ':fest' : ''}${m.winter ? ':winter' : ''}` : `hoehle:${m.hall ? 'spielstube' : m.cave ?? ''}${w}`;
}

/** Bestes Stück für den Ort (für die Anzeige „passt gerade“). */
export function bestScore(m: MusicMood): number {
  return Math.max(...TRACKS.map(t => trackScore(t, m)));
}
