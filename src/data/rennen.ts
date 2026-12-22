// Runde 50 (Wunsch der Person: neues Glücksspiel für die Spielstube): Krümel-Rennen.
// Eine Rennbahn wie auf dem Jahrmarkt hängt an der Wand der Spielstube. Vier kleine Krümel laufen um die Wette,
// du tippst vorher auf einen und fieberst mit. Man verliert nie etwas: jeder Lauf bringt etwas, Nieten füllen den
// Jackpot-Topf. Ohne freien Lauf geht ein Goldlauf mit Gems (doppelter Gewinn).
// Rein (ohne Welt), damit es getestet werden kann. Welt: src/world/rennen.ts.

/** Minuten, bis sich ein Lauf auflädt. */
export const RACE_MIN = 12;
/** So viele Läufe passen in den Speicher; voll = ein Gast tippt (nur wenn du weg bist, siehe gamblehand.ts). */
export const RACE_CAP = 2;
/** So viele Läufe lässt der Gast für dich liegen. */
export const LEAVE_RACE = 1;
/** Ab dieser Rekordtiefe (oder nach dem 1. Kernbruch) steht die Rennbahn in der Stube. */
export const RACE_DEPTH = 45;
/** Gewinn-Einheit in Sekunden Einkommen: Sieg = Quote × Einheit. */
export const RACE_SECS = 45;
/** Zweiter Platz deines Krümels: so viele Einheiten. */
export const RACE_SECOND = 0.5;
/** Dein Krümel dahinter: kleiner Trost (nichts geht verloren), dazu ein paar Sekunden in den Jackpot-Topf. */
export const RACE_TROST = 0.2;
export const RACE_POT = 12;
/** Goldlauf ohne freien Lauf: kostet Gems, zahlt doppelt. */
export const RACE_GEMS = 25;
export const GOLD_MULT = 2;
/** Quoten der vier Läufer (werden je Lauf neu verteilt). Je höher, desto seltener der Sieg. */
export const RACE_ODDS = [2, 3, 4, 6] as const;
/** Sieg mit der höchsten Quote (Außenseiter) bringt zusätzlich ein Rubbellos. */
export const LONGSHOT_TICKETS = 1;
/** Dauer: Startglocke, Lauf (Sieger-Zeit), Pause nach dem Ziel (Sekunden). */
export const RACE_READY = 1.6;
export const RACE_RUN = 7;
export const RACE_AFTER = 4.5;
/** Unter diesem Abstand im Ziel (Sekunden) ist es ein Fotofinish (Herzschlag, Kamera). */
export const PHOTO_GAP = 0.18;

/** Die vier Läufer (Sheet = Krümel-Art, Name auf der Bahn). */
export const RUNNERS = [
  { name: 'Flitz', sheet: 'krumel_flitzer', col: '#ffb070' },
  { name: 'Knirps', sheet: 'krumel_knirps', col: '#7df0e0' },
  { name: 'Stachel', sheet: 'krumel_igel', col: '#c99bff' },
  { name: 'Wuschel', sheet: 'krumel_flausch', col: '#ff8fd0' },
] as const;

/** Sieg-Wahrscheinlichkeit je Quote: fair, also Quote × Chance gleich für alle (keiner ist „besser“). */
export function raceProbs(odds: readonly number[]): number[] {
  const inv = odds.map(o => 1 / o), sum = inv.reduce((a, b) => a + b, 0);
  return inv.map(v => v / sum);
}

/** Einlaufreihenfolge (Läufer-Nummern, erster = Sieger): nacheinander nach Chance gezogen. */
export function pickOrder(odds: readonly number[], r: () => number): number[] {
  const left = odds.map((_, i) => i), out: number[] = [];
  const p = raceProbs(odds);
  while (left.length) {
    const sum = left.reduce((a, i) => a + p[i], 0);
    let x = r() * sum, k = 0;
    for (; k < left.length - 1; k++) { x -= p[left[k]]; if (x < 0) break; }
    out.push(left[k]); left.splice(k, 1);
  }
  return out;
}

/** Quoten neu verteilen (Läufer-Nummer → Quote). */
export function shuffleOdds(r: () => number): number[] {
  const o = [...RACE_ODDS];
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
}

export interface RacePrize { place: number; units: number; tickets: number; pot: number; name: string }

/** Was dein Tipp bringt: Platz (1 = Sieg) deines Krümels, seine Quote, Goldlauf. Immer etwas. */
export function racePrize(place: number, odds: number, gold = false): RacePrize {
  const m = gold ? GOLD_MULT : 1;
  if (place === 1) {
    const long = odds >= Math.max(...RACE_ODDS);
    return { place, units: odds * m, tickets: long ? LONGSHOT_TICKETS : 0, pot: 0, name: long ? 'Außenseiter-Sieg!' : 'Sieg!' };
  }
  if (place === 2) return { place, units: RACE_SECOND * m, tickets: 0, pot: 0, name: 'Zweiter Platz' };
  return { place, units: RACE_TROST * m, tickets: 0, pot: RACE_POT, name: `${place}. Platz` };
}

/** Erwartung in Einheiten, wenn man auf Läufer `i` tippt (für Test und Balancing). */
export function raceExpect(odds: readonly number[], i: number): number {
  // Platz-Chancen über alle Reihenfolgen (4! = 24) genau ausgerechnet
  const p = raceProbs(odds), n = odds.length;
  let e = 0;
  const rec = (left: number[], prob: number, place: number) => {
    if (!left.length) return;
    const sum = left.reduce((a, k) => a + p[k], 0);
    for (const k of left) {
      const q = prob * p[k] / sum;
      if (k === i) { e += q * racePrize(place, odds[i]).units; continue; }
      rec(left.filter(v => v !== k), q, place + 1);
    }
  };
  rec([...Array(n).keys()], 1, 1);
  return e;
}

/** Läufe, die sich in `sec` Sekunden aufladen (Rest bleibt, voll = Zeitgeber wartet). */
export function raceOffline(raceT: number, raceN: number, sec: number): { raceT: number; raceN: number } {
  const every = RACE_MIN * 60;
  let t = raceT + Math.max(0, sec), n = raceN;
  const add = Math.min(Math.max(0, RACE_CAP - n), Math.floor(t / every));
  n += add; t -= add * every;
  if (n >= RACE_CAP) t = Math.min(t, every);
  return { raceT: t, raceN: n };
}

/** Ziel-Zeiten (Sekunden ab Start) je Läufer aus der Reihenfolge; `photo` = Sieger knapp vorn. */
export function finishTimes(order: readonly number[], r: () => number): { times: number[]; photo: boolean } {
  const times = new Array(order.length).fill(0);
  const photo = r() < 0.35;
  let t = RACE_RUN;
  order.forEach((k, j) => {
    if (j > 0) t += j === 1 ? (photo ? 0.05 + r() * 0.1 : 0.25 + r() * 0.45) : 0.15 + r() * 0.5;
    times[k] = t;
  });
  return { times, photo: times[order[1]] - times[order[0]] < PHOTO_GAP };
}

/** Weg eines Läufers: Anteil der Strecke (0…1) zu gleichmäßigen Zeitpunkten bis zum Ziel. */
export function runnerPath(r: () => number, segs = 7, comeback = false): number[] {
  const w: number[] = [];
  for (let j = 0; j < segs; j++) {
    let v = 0.55 + r() * 0.9;
    // Aufholjagd: langsam los, hinten raus schneller (Spannung)
    if (comeback) v *= j < segs / 2 ? 0.75 : 1.3;
    w.push(v);
  }
  const sum = w.reduce((a, b) => a + b, 0);
  const out = [0];
  let acc = 0;
  for (const v of w) { acc += v / sum; out.push(acc); }
  out[out.length - 1] = 1;
  return out;
}

/** Stelle auf der Strecke (0…1) zur Zeit `t` bei Ziel-Zeit `finish`. Sanft zwischen den Punkten. */
export function posAt(path: readonly number[], finish: number, t: number): number {
  if (t <= 0) return 0;
  if (t >= finish) return 1;
  const segs = path.length - 1, f = (t / finish) * segs, j = Math.floor(f), k = f - j;
  // weiche Kurve (gleiche Steigung an den Punkten wäre Spline; hier reicht eine Mischung aus linear und weich)
  const s = k * k * (3 - 2 * k);
  return path[j] + (path[j + 1] - path[j]) * (0.6 * k + 0.4 * s);
}
