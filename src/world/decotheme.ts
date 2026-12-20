/**
 * Runde 35 „Kontrollierte Zufälligkeit“ (nur Optik, Wunsch der Person: Hintergründe wirken zu zufällig, wie „Slop“;
 * Antwort 7a: kuratierte Themen je Ebene mit wenigen Deko-Arten, die zusammenpassen).
 *
 * Vorher wählte jede 6×6-Region ihr Deko-Thema neu, dazu legten Laternen, Lager und Dinge auf dem Fels
 * unabhängig davon überall etwas hin. Ein Bildschirm zeigte so Mine, Töpferei, Zelt, Skelett und Kristall
 * nebeneinander. Jetzt:
 * - je Höhe (Band von `BAND_H` Reihen) ein Leit-Thema der Höhle, große Bereiche (`AREA_W` × `AREA_H`) nehmen
 *   es meistens (`MAIN_SHARE`), sonst ein Neben-Thema; Grenzen leicht gewellt.
 * - Dichte je Bereich (`AREA_DENS`), darunter Ruhe-Bereiche fast ohne Deko.
 * - jedes Thema gehört zu einer Familie (`THEME_FAMILY`). Die Familie sagt, was die anderen Deko-Arten dort
 *   dürfen: Wandlaternen und Krümel-Lager fast nur, wo jemand wohnt (`lampShare`/`campShare`), Dinge auf dem
 *   Fels nur aus der passenden Liste (`FAMILY_TOPS`).
 * Alles rein und fest aus dem Ort (kein rnd), damit Bot und Spielstände gleich bleiben.
 */

export type Family = 'wild' | 'wohnlich' | 'knochen' | 'glanz' | 'glut' | 'still';

/** Familie je Thema (Name wie in `CAVES`/`SIDE_CAVES` in scenery.ts). Unbekannt = still. */
export const THEME_FAMILY: Record<string, Family> = {
  // Wurzelwerk, Pilzgarten
  'Wurzeln': 'wild', 'Krabbelgang': 'wild', 'Pilznest': 'wild', 'Riesenpilze': 'wild',
  // Lehmgrube
  'Alte Mine': 'wohnlich', 'Töpferhöhle': 'wohnlich', 'Krümel-Rast': 'wohnlich',
  // Knochenbett
  'Knochenfeld': 'knochen', 'Urtier': 'knochen',
  // Tropfsteinhöhle
  'Tropfsteine': 'still', 'Spinnennest': 'knochen', 'Verlassene Mine': 'wohnlich', 'Bergmanns-Lager': 'wohnlich',
  // Glühwurm-See
  'Glühwürmchen-Grotte': 'wild', 'Seeufer': 'wild',
  // Kristallgrotte
  'Kristallnest': 'glanz', 'Geoden': 'glanz', 'Goldader': 'wohnlich',
  // Eishöhle
  'Eiszapfen': 'still', 'Frostnest': 'glanz',
  // Obsidian, Sternenriss
  'Glasspitzen': 'glanz', 'Violette Schlote': 'glut', 'Urzeit': 'knochen', 'Sternsplitter': 'glanz', 'Leere': 'still',
  // Magma, Asche
  'Lavaseen': 'glut', 'Goldschmelze': 'glut', 'Aschehaufen': 'glut', 'Glutreste': 'glut',
  // Kern-Schichten
  'Kernglut': 'glut', 'Herzkammer': 'glut', 'Glutnadeln': 'glut', 'Sternenstaub': 'still', 'Stille': 'still',
  'Schwebende Quallen': 'glanz', 'Sternbilder': 'glanz', 'Goldadern': 'glanz', 'Flammensäulen': 'glut', 'Glutwiese': 'glut',
  'Herzschlag': 'wild', 'Adergeflecht': 'wild', 'Prismen': 'glanz', 'Lichtringe': 'glanz',
  // Seitenhöhlen / Areale
  'Moospolster': 'wild', 'Farnwinkel': 'wild', 'Harztropfen': 'wild', 'Urzeit-Falle': 'knochen',
  'Kerzensaal': 'wohnlich', 'Säulengang': 'still', 'Jadeblüten': 'glanz', 'Grüne Adern': 'glanz',
  'Spukgruft': 'knochen', 'Irrlichter': 'still', 'Gelbe Krusten': 'glut', 'Dampflöcher': 'glut',
  'Münzberge': 'glanz', 'Glücksnest': 'glanz', 'Korallenriff': 'wild', 'Perlenbank': 'glanz',
  'Wohnstube': 'wohnlich', 'Vorratskammer': 'wohnlich', 'Zahnradwerk': 'wohnlich', 'Uhrmacherstube': 'wohnlich',
};

export function familyOf(theme: string): Family { return THEME_FAMILY[theme] ?? 'still'; }

/** Höhe eines Bandes mit gleichem Leit-Thema (Reihen bzw. Meter). */
export const BAND_H = 14;
/** Größe eines Bereichs (Spalten × Reihen), in dem Thema und Dichte gleich bleiben. */
export const AREA_W = 16, AREA_H = 7;
/** Anteil der Bereiche, die das Leit-Thema nehmen. */
export const MAIN_SHARE = 0.8;
/** Dichte je Bereich (Anteil der Plätze mit Deko), gewichtet: Ruhe, sparsam, normal, üppig. */
export const AREA_DENS: [number, number][] = [[0.03, 0.2], [0.1, 0.3], [0.18, 0.32], [0.27, 0.18]];

export function thash(a: number, b: number, c = 0): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0);
}
const u = (a: number, b: number, c: number) => (thash(a, b, c) % 10007) / 10007;

/** Gewellte Bereichs-Koordinaten (keine geraden Kanten zwischen Themen). */
function areaOf(x: number, depth: number): [number, number, number] {
  const wx = x + Math.round((u(Math.floor(depth / 3), 0, 511) - 0.5) * 6);
  const wd = depth + Math.round((u(Math.floor(x / 4), 0, 512) - 0.5) * 4);
  return [Math.floor(wx / AREA_W), Math.floor(wd / AREA_H), Math.floor(wd / BAND_H)];
}

/** Welches der `n` Themen einer Höhle an (x, Tiefe) gilt. `salt` = Höhlen-Art (gleiche Bänder je Art anders). */
export function themeIndex(n: number, x: number, depth: number, salt = 0): number {
  if (n <= 1) return 0;
  const [ax, ay, band] = areaOf(x, depth);
  const main = thash(band, salt, 513) % n;
  const hr = thash(ax, ay, 514 + salt);
  if ((hr % 1000) / 1000 < MAIN_SHARE) return main;
  return (main + 1 + ((hr >>> 10) % (n - 1))) % n;
}

/** Deko-Dichte des Bereichs an (x, Tiefe). */
export function areaDensity(x: number, depth: number): number {
  const [ax, ay] = areaOf(x, depth);
  let p = u(ax, ay, 515);
  for (const [d, w] of AREA_DENS) { if ((p -= w) < 0) return d; }
  return AREA_DENS[AREA_DENS.length - 1][0];
}

/** Anteil der Wandlaternen, die in dieser Familie stehen bleiben (wohnlich = alle). */
export function lampShare(f: Family): number { return f === 'wohnlich' ? 1 : f === 'still' ? 0 : 0.2; }
/** Anteil der Krümel-Lager, die in dieser Familie stehen bleiben. */
export function campShare(f: Family): number { return f === 'wohnlich' ? 1 : f === 'still' ? 0.15 : 0.3; }

/** Dinge auf dem festen Fels je Familie (Ids aus rocktops.ts). */
export const FAMILY_TOPS: Record<Family, string[]> = {
  wild: ['pilze', 'busch', 'nest', 'steinmann'],
  wohnlich: ['zelt', 'laterne', 'kiste', 'schild', 'bank', 'statue', 'steinmann'],
  knochen: ['skelett', 'steinmann', 'schild'],
  glanz: ['kristalle', 'steinmann', 'statue'],
  glut: ['glut', 'steinmann', 'skelett'],
  still: ['steinmann'],
};
/** In stillen Bereichen steht nur auf so viel der Oberseiten etwas (Anteil von TOP_SHARE). */
export const STILL_TOPS = 0.35;

/** Bleibt eine Deko-Stelle (Laterne/Lager) in der Familie stehen? Fest je Ort. */
export function keeps(share: number, x: number, depth: number, salt: number): boolean {
  return share >= 1 || (share > 0 && u(x, depth, 520 + salt) < share);
}
