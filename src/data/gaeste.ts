// Runde 54: Lauf 6, 7 und 8 bringen je eine kleine Sache mit (vorher hatten diese Läufe nichts Eigenes).
// - Schatzkreuz (Lauf 6): ein Kreidekreuz auf einem Block. Bricht er, kommt eine Kiste heraus.
// - Knackkugel (Lauf 7): dicke Steinkugel am Nagelbrett, Nägel und Klicks knacken die Schale, innen steckt Gold.
// - Echo (Lauf 8): Krümel aus einem früheren Lauf kommen kurz zurück und graben mit.
// Alles läuft von selbst und bringt dann wenig, ein Klick bringt mindestens das Doppelte. Kein eigener Zufallswurf.
// Nur Zahlen und reine Hilfen, Welt-Teil: world/gaeste.ts (game.gaeste). Wann sie kommen, steht in spaeter.ts.

/** every = Pause in s, wait = so lange steht die Kiste offen herum, sec/hand = Sekunden Einkommen. */
export const KREUZ = { every: 240, wait: 25, sec: 15, hand: 45 };
/** hits = Nägel je Riss, risse = so viele bis die Schale offen ist, je Klick auf die Schale `klick` Sekunden mehr. */
/** frei = nach so vielen Treffern rollt sie einfach durch (sonst könnte sie sich zwischen zwei Nägeln festklemmen). */
export const KNACK = { every: 180, hits: 14, risse: 3, sec: 10, klick: 8, grav: 130, vmax: 90, r: 4, frei: 90 };
/** n = Krümel, dur = Sekunden, dps = Sekunden Teamschaden insgesamt (gleichmäßig verteilt), hand = nach dem Anfeuern so viel mal. */
export const ECHO = { every: 240, n: 5, dur: 16, dps: 8, hand: 3, hieb: 0.8 };

/** Zeit seit dem letzten Mal je Sache (`s.run.gast`). */
export interface GastState { k: number; n: number; e: number }
export const newGast = (): GastState => ({ k: 0, n: 0, e: 0 });
export function fixGast(v: unknown): GastState | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>, z = (q: unknown, max: number) => (typeof q === 'number' && Number.isFinite(q) ? Math.min(max, Math.max(0, q)) : 0);
  return { k: z(o.k, KREUZ.every), n: z(o.n, KNACK.every), e: z(o.e, ECHO.every) };
}

/** Lohn der Knackkugel in Sekunden Einkommen; `klicks` = von Hand geknackte Risse. */
export const knackSec = (klicks: number) => KNACK.sec + KNACK.klick * Math.min(KNACK.risse, Math.max(0, klicks));
/** Schaden eines Hiebs eines Echo-Krümels. */
export const echoHieb = (dps: number, hand: boolean) => dps * ECHO.dps * (hand ? ECHO.hand : 1) * ECHO.hieb / (ECHO.dur * ECHO.n);
/** Aus welchem Lauf das Echo kommt: der Reihe nach alle früheren (laufend = Kernbrüche + 1). */
export const echoLauf = (kerne: number, wieOft: number) => 1 + (wieOft % Math.max(1, kerne));
