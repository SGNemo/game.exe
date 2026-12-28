// Runde 15 „Leben & Glück“: feste Zahlen der Pilz-, Imker- und Spiegel-Krümel (rein, ohne Spiel-Importe).
// Was Upgrades verändern, steht in stats.ts (pilz*, bee*, mirror*). Verhalten: world/lifekinds.ts.

/** Höchstens so viele Pilze gleichzeitig im Feld. */
export const MAX_SHROOMS = 50;
/** Höchstens so viele Bienen gleichzeitig (über alle Imker). */
export const MAX_BEES = 48;
/** So viele Pilze pflanzt ein Pilz-Krümel auf einmal. */
export const PLANT_N = 2;
/** So oft keimt ein Pilz aus einem geplatzten Pilz nach (Generationen). */
export const SHROOM_GENS = 2;
/** Biene: Takt zwischen zwei Stichen (s), Stiche je Ziel, Fluggeschwindigkeit (px/s), Suchradius (Zellen). */
export const BEE_EVERY = 0.9, BEE_STINGS = 4, BEE_SPEED = 70, BEE_R = 3;
/** Bienen fliegen schon voraus, wenn der Imker höchstens so weit (px) von seinem Ziel-Block weg ist. */
export const BEE_REACH = 160;
/** Fähigkeiten, die der Spiegel-Krümel nachmachen kann (nie Spiegel selbst, sonst Endlos-Kette). */
export const MIRRORABLE = ['spreng', 'magier', 'hammer', 'dicker', 'kristall', 'lanze', 'stern', 'schatten', 'glut', 'frost', 'pilz', 'flausch', 'mond', 'igel', 'wolke', 'laterne', 'golem'] as const;

// Flausch-Krümel (flauschiger Schnee-Krümel): wirft Schneebälle im Bogen auf Blöcke in der Nähe.
/** Flugzeit eines Schneeballs (s), Suchradius um den eigenen Block (Zellen), Abstand zwischen zwei Würfen einer Salve (s). */
export const SNOW_FLIGHT = 0.55, SNOW_R = 4, SNOW_GAP = 0.18;
/** Höchstens so viele Schneebälle gleichzeitig in der Luft (über alle Flausch-Krümel). */
export const MAX_SNOWBALLS = 40;
/** Schaden auf die Nachbarn beim Aufprall (Anteil vom Treffer). */
export const SNOW_SPLASH = 0.35;
