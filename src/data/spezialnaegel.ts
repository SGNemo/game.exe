// Runde 16 „Feste & Klang“: neue Spezial-Nägel fürs Nagelbrett (Ketten-, Dreh- und Glocken-Nägel).
// Nur Zahlen und reine Hilfen (ohne Grafik, testbar). Welt-Teil: world/spezialnaegel.ts (game.px.spec).
//
// Balancing: alles gedeckelt. Eine Kugel bekommt aus diesen Nägeln höchstens ×SPEC_MAX_PER_BALL, das Glocken-Fach
// ist ein zeitlich begrenztes ×2-Fach mit Pause je Glocke. Alles läuft zusätzlich durch den Plinko-Deckel (capPlinko).

// ---------------- Ketten-Nägel ----------------
/** So viele Ketten liegen im Brett (je Stufe eine). */
export const chainCount = (l: number) => Math.max(0, Math.min(4, l));
/** Nägel je Kette (schräg untereinander, Reihe für Reihe). */
export const CHAIN_LEN = 3;
/** Jeder Ketten-Nagel, den eine Kugel trifft: Wert ×CHAIN_STEP (höchstens CHAIN_MAX_HITS-mal je Kugel). */
export const CHAIN_STEP = 1.15;
export const CHAIN_MAX_HITS = 3;
/** Alle Glieder einer Kette getroffen: noch einmal ×CHAIN_FULL. */
export const CHAIN_FULL = 1.3;

/** Wert-Faktor einer Kugel nach n Ketten-Treffern (voll = ganze Kette geschafft). */
export function chainMult(n: number, full: boolean): number {
  const k = Math.max(0, Math.min(CHAIN_MAX_HITS, n));
  return Math.pow(CHAIN_STEP, k) * (full ? CHAIN_FULL : 1);
}

/**
 * Ketten im Brett finden: start = Nägel (Reihe, Spalte) in fester Zufallsreihenfolge. Eine Kette läuft von einem
 * Start-Nagel aus Reihe für Reihe nach unten, immer zum nächsten Nagel daneben (abwechselnd links/rechts).
 * rows[r] = x-Lagen der Nägel in Reihe r. `taken(r, c)` = Nagel schon belegt.
 */
export function findChains(rows: number[][], order: [number, number][], n: number, taken: (r: number, c: number) => boolean): [number, number][][] {
  const out: [number, number][][] = [];
  const used = new Set<string>();
  const free = (r: number, c: number) => !taken(r, c) && !used.has(r + ':' + c);
  for (const [r0, c0] of order) {
    if (out.length >= n) break;
    if (r0 < 1 || r0 + CHAIN_LEN > rows.length - 1 || !free(r0, c0)) continue;
    const chain: [number, number][] = [[r0, c0]];
    let dir = (r0 + c0) % 2 ? 1 : -1;
    for (let r = r0 + 1; chain.length < CHAIN_LEN && r < rows.length; r++) {
      const [pr, pc] = chain[chain.length - 1];
      const x = rows[pr][pc];
      // Nachbar in der nächsten Reihe in Richtung dir (halber Nagel-Abstand daneben)
      let best = -1, bd = Infinity;
      rows[r].forEach((nx, c) => { const d = (nx - x) * dir; if (d > 0 && d < bd) { bd = d; best = c; } });
      if (best < 0) { dir = -dir; rows[r].forEach((nx, c) => { const d = (nx - x) * dir; if (d > 0 && d < bd) { bd = d; best = c; } }); }
      if (best < 0 || !free(r, best)) break;
      chain.push([r, best]);
      dir = -dir;
    }
    if (chain.length < CHAIN_LEN) continue;
    for (const [r, c] of chain) used.add(r + ':' + c);
    out.push(chain);
  }
  return out;
}

// ---------------- Dreh-Nägel ----------------
export const spinnerCount = (l: number) => Math.max(0, Math.min(4, l));
/** Einmal je Kugel: Wert ×SPIN_MULT und ein kräftiger Schubs zur Seite. */
export const SPIN_MULT = 1.25;
/** Schubs zur Seite (px/s) beim Treffer. */
export const SPIN_KICK = 130;

// ---------------- Glocken-Nägel ----------------
export const bellCount = (l: number) => Math.max(0, Math.min(4, l));
/** Glocke läutet: das Fach darunter wird so lange golden (Wert ×BELL_MULT). */
export const BELL_RING = 6;
export const BELL_MULT = 2;
/** Pause einer Glocke nach dem Läuten (Sekunden). Mehr Stufen = kürzere Pause, nie unter 12 s. */
export const bellPause = (l: number) => Math.max(12, 22 - 2.5 * l);

/** Höchster Wert-Faktor, den eine Kugel aus Ketten und Drehkreuz zusammen bekommt. */
export const SPEC_MAX_PER_BALL = chainMult(CHAIN_MAX_HITS, true) * SPIN_MULT;

// ---------------- Meilenstein-Sterne am Brett ----------------
/** Farbe der Glanz-Sterne am Brett-Rahmen (wie bei den Gebäuden): Bronze, Silber, Gold, Kristall. */
export function glanzColor(n: number): string {
  return n >= 5 ? '#7ef0ff' : n >= 4 ? '#ffd166' : n >= 3 ? '#d4dcf0' : '#e09a5a';
}
