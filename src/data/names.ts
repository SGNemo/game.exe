// Runde 8: Krümel-Namen. Jeder Krümel heißt fest nach Art und Platz im Schwarm (wie seine Erfahrung in s.crew),
// gemischt mit einem Zufalls-Samen je Spielstand: so hat jede Spielerin andere Krümel, und ein Name bleibt für immer.

const FRONT = [
  'Brö', 'Krü', 'Mam', 'Pim', 'Bol', 'Fu', 'Schnu', 'Tü', 'Wu', 'Ka', 'Lo', 'Mi', 'Ru', 'Zip', 'Hu', 'Gri', 'Plu', 'Fli', 'Kno', 'Bu',
  'Tri', 'Mö', 'Sti', 'Pa', 'Ko', 'Fi', 'Nu', 'Bri', 'Gu', 'Wi', 'Dö', 'Schmu',
];
const BACK = [
  'sel', 'mel', 'pel', 'ki', 'ckel', 'bert', 'linde', 'fried', 'mo', 'na', 'li', 'x', 'to', 'bold', 'hilde', 'wig',
  'chen', 'rich', 'la', 'zel', 'bine', 'mut', 'tje', 'rik', 'ndel', 'pse', 'ffi', 'gund',
];

/** FNV-1a über einen Text: kleiner, stabiler Hash. */
function hash(t: string): number {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Name eines Krümels (Art + Platz im Schwarm). Mehr als FRONT×BACK Krümel einer Art bekommen eine Zahl dazu. */
export function krumelName(seed: number, kind: string, slot: number): string {
  const h = hash(`${seed}|${kind}|${slot}`);
  const a = FRONT[h % FRONT.length];
  const b = BACK[Math.floor(h / FRONT.length) % BACK.length];
  // erste Silbe groß, zweite angehängt; Dopplungen wie "Brö" + "sel" -> "Brösel"
  const n = a + b;
  return slot >= FRONT.length * BACK.length ? `${n} ${Math.floor(slot / (FRONT.length * BACK.length)) + 1}` : n;
}

/** Neuer Zufalls-Samen für einen Spielstand. */
export function newNameSeed(): number { return Math.floor(Math.random() * 1e9); }
