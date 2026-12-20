// Runde 40 (Dauerthema Glücksspiel): Würfelbecher am Spieltisch der Spielstube.
// Alle paar Minuten lädt sich ein Wurf auf; ist der Becher-Speicher voll, würfelt ein Gast von selbst
// (nichts geht verloren, auch beim Weggehen). Klick auf den Tisch = selbst würfeln.
// Drei Würfel; jeder Wurf bringt etwas (Augen-Summe als kleines Trostgeld), Pasch/Straße/Drilling mehr.
// Gewinne sind klein und sofort: Erz als Sekunden-Einkommen (Bonus-Erz), Kugeln zum Kugel-Schnitt, selten ein Los.
// Rein (ohne Welt), damit es getestet werden kann. Welt: src/world/wuerfel.ts, Tisch: src/world/spielstube.ts.

/** Minuten, bis sich ein Wurf auflädt. */
export const WURF_MIN = 9;
/** So viele Würfe passen in den Becher-Speicher; voll = ein Gast würfelt selbst. */
export const WURF_CAP = 3;
/** Dauer eines Wurfs mit Grafik (Becher schütteln, Würfel rollen, liegen bleiben) in Sekunden. */
export const WURF_SECS = 2.2;

export type DiceKind = 'sechser' | 'drilling' | 'strasse' | 'pasch' | 'summe';

export interface DicePrize { kind: DiceKind; name: string; oreSec?: number; balls?: number; tickets?: number; packs?: number }

/** Farbe je Ergebnis (Schwebe-Text, Meldung). Nie Weiß. */
export const DICE_COLOR: Record<DiceKind, string> = {
  sechser: '#ffd166', drilling: '#ffb070', strasse: '#6ab8ff', pasch: '#7df0e0', summe: '#e0c8a0',
};

/** Wertet drei Würfel aus (Reihenfolge egal). */
export function dicePrize(d: readonly number[]): DicePrize {
  const s = [...d].sort((a, b) => a - b);
  const sum = s[0] + s[1] + s[2];
  if (s[0] === s[2]) {
    if (s[0] === 6) return { kind: 'sechser', name: 'Drei Sechsen!', oreSec: 200, tickets: 1, packs: 1 };
    return { kind: 'drilling', name: 'Drilling!', oreSec: 150, tickets: 1 };
  }
  if (s[1] === s[0] + 1 && s[2] === s[1] + 1) return { kind: 'strasse', name: 'Straße', balls: 20 };
  if (s[0] === s[1] || s[1] === s[2]) return { kind: 'pasch', name: 'Pasch', oreSec: 40 };
  return { kind: 'summe', name: `${sum} Augen`, oreSec: sum };
}

/** Würfe, die sich in `sec` Sekunden aufladen (Rest bleibt im Zeitgeber, voll = Zeitgeber wartet). */
export function diceOffline(diceT: number, diceN: number, sec: number): { diceT: number; diceN: number } {
  const every = WURF_MIN * 60;
  let t = diceT + Math.max(0, sec), n = diceN;
  const add = Math.min(Math.max(0, WURF_CAP - n), Math.floor(t / every));
  n += add; t -= add * every;
  if (n >= WURF_CAP) t = Math.min(t, every);
  return { diceT: t, diceN: n };
}

/** Drei Würfel aus einer Zufallsquelle (0..1). */
export function rollDice(r: () => number): [number, number, number] {
  const one = () => 1 + Math.min(5, Math.floor(r() * 6));
  return [one(), one(), one()];
}

/** Erwartung je Wurf über alle 216 Würfe (für Test und Balancing). */
export function diceExpect(): { oreSec: number; balls: number; tickets: number; packs: number } {
  const e = { oreSec: 0, balls: 0, tickets: 0, packs: 0 };
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) {
    const p = dicePrize([a, b, c]);
    e.oreSec += (p.oreSec ?? 0) / 216; e.balls += (p.balls ?? 0) / 216;
    e.tickets += (p.tickets ?? 0) / 216; e.packs += (p.packs ?? 0) / 216;
  }
  return e;
}

/** Würfel-Augen als 3x3-Raster (Zeilen oben→unten), 1 = Punkt. */
export function pipGrid(n: number): number[] {
  switch (n) {
    case 1: return [0, 0, 0, 0, 1, 0, 0, 0, 0];
    case 2: return [0, 0, 1, 0, 0, 0, 1, 0, 0];
    case 3: return [0, 0, 1, 0, 1, 0, 1, 0, 0];
    case 4: return [1, 0, 1, 0, 0, 0, 1, 0, 1];
    case 5: return [1, 0, 1, 0, 1, 0, 1, 0, 1];
    default: return [1, 0, 1, 1, 0, 1, 1, 0, 1];
  }
}
