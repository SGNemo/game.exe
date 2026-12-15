// Schwebe-Texte: feste Farben je Art.
/** Feste Farben der Schwebe-Texte je Art (überall dieselbe Farbe für dieselbe Sache). */
export const FC = {
  ore: '#ffd166',      // Erz-Gewinn
  dmg: '#ffffff',      // eigener Klick-Schaden
  dmgAuto: '#a8c8e8',  // Schaden von selbst
  crit: '#ff8a3c',     // Volltreffer
  combo: '#7af0ff',    // Combo
  mult: '#ff9af0',     // Multiplikatoren (×3, GIGA, DICK, GOLD)
  xp: '#8cf05a',       // Erfahrung
  wood: '#e0b070',     // Holz und Material
  zone: '#d7a6ff',     // Zonen-Erz und Ereignisse
  bad: '#ff7a9a',      // Pech, zu hart
  talk: '#b9a7e8',     // Krümel-Gemurmel (z, ♪, …)
  shout: '#ffb36a',    // Krümel-Rufe (EIFER!, WIRBEL!)
} as const;
