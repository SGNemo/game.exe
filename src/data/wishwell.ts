// Runde 47: Wunschbrunnen zum Selberwünschen (vorher: alle 20 min fiel still ein kleiner Zufallsgewinn an).
// Der Brunnen lädt Wünsche auf (Speicher WISH_CAP). Klick auf den Brunnen = selbst eine von vier Sachen wünschen,
// das zählt voll. Ist der Speicher voll und niemand klickt, wirft ein Bewohner die Münze: er wünscht sich dasselbe
// wie die Person beim letzten Mal, bekommt aber nur WISH_IDLE davon. Nichts geht verloren, man kann nie verlieren.
//
// Balancing: Erz ist Bonus-Erz in Sekunden Einkommen, Kugeln zum Kugel-Schnitt, Splitter ein Anteil am Pack-Preis.
// Rein (ohne DOM), Welt und Aussehen: world/wishwell.ts.
export type WishKind = 'erz' | 'kugeln' | 'splitter' | 'tempo';
export const WISHES: { id: WishKind; name: string; color: string }[] = [
  { id: 'erz', name: 'Erz', color: '#ffd166' },
  { id: 'kugeln', name: 'Kugeln', color: '#8ad0ff' },
  { id: 'splitter', name: 'Splitter', color: '#ff8fd0' },
  { id: 'tempo', name: 'Tempo', color: '#ffcf7a' },
];
export const isWish = (x: unknown): x is WishKind => WISHES.some(w => w.id === x);

/** Minuten, bis ein neuer Wunsch bereit ist. */
export const wishMin = (l: number) => Math.max(7, 14 - (l - 1));
/** So viele Wünsche passen in den Brunnen. */
export const WISH_CAP = 2;
/** Anteil, den ein Bewohner-Wunsch bringt. */
export const WISH_IDLE = 0.5;
/** Chance auf einen goldenen Wunsch und sein Faktor (nur nach oben). */
export const GOLD_WISH = 0.12, GOLD_MULT = 3;

export interface WishPrize { oreSec?: number; balls?: number; packFrac?: number; rushSec?: number }
export function wishPrize(k: WishKind, l: number, manual: boolean, gold = false): WishPrize {
  const m = (manual ? 1 : WISH_IDLE) * (gold ? GOLD_MULT : 1);
  switch (k) {
    case 'erz': return { oreSec: (100 + 12 * l) * m };
    case 'kugeln': return { balls: Math.round((36 + 6 * l) * m) };
    case 'splitter': return { packFrac: (0.25 + 0.02 * l) * m };
    case 'tempo': return { rushSec: Math.round((30 + 5 * l) * m) };
  }
}
/** Was sich ein Bewohner wünscht: der letzte eigene Wunsch, sonst reihum. */
export const idleWish = (last: unknown, n: number): WishKind => isWish(last) ? last : WISHES[n % WISHES.length].id;
