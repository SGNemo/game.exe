// Runde 47 (Kritiker-Paket 3: „Der Weltenbruch fühlt sich wie ein normaler Lauf an“): jede Welt-Art hat eine eigene
// Regel, die man im Feld sieht, und seit dem ersten Weltenbruch gibt es die Weltenkraft (Knopf neben den Kugeln).
// Zahlen und Texte rein in dieser Datei, Ablauf und Bilder in world/weltregel.ts. Schaden immer als st.dmg × N.
// Ohne Weltenbruch passiert nichts (auch kein Zufallswurf): der Bot in der ersten Welt spielt wie vorher.
import type { WeltState } from './weltfx';

export interface WeltRegel { name: string; text: string; kraft: string; kraftText: string }
export const WELT_REGELN: Record<string, WeltRegel> = {
  amethyst: {
    name: 'Klangkristalle', text: 'In manchen Blöcken stecken Klangkristalle. Bricht einer, erschüttert sein Klang alle Blöcke ringsum, und andere Kristalle klingen mit.',
    kraft: 'Großer Klang', kraftText: 'Viele Klangkristalle im Feld klingen nacheinander.',
  },
  gold: {
    name: 'Gold steckt an', text: 'Bricht ein Goldblock, können seine Nachbarn auch zu Gold werden.',
    kraft: 'Goldene Berührung', kraftText: 'Mehrere freie Blöcke werden zu Gold.',
  },
  tuerkis: {
    name: 'Ebbe und Flut', text: 'Immer wieder steigt das Wasser. Bei Flut schwimmen Krümel schneller, und nasser Stein wird weich.',
    kraft: 'Große Flut', kraftText: 'Das Wasser steigt sofort bis ganz oben und weicht den Stein stärker auf.',
  },
  rosen: {
    name: 'Rosenranken', text: 'Ranken wachsen über die Blöcke und graben von selbst mit. Überwachsene Blöcke geben doppelt so viel Erz.',
    kraft: 'Blütezeit', kraftText: 'Überall wachsen auf einmal neue Ranken.',
  },
  glut: {
    name: 'Schwelbrand', text: 'Bricht ein Block, kann die Glut auf einen Nachbarn überspringen und weiterbrennen.',
    kraft: 'Glutwelle', kraftText: 'Viele freie Blöcke fangen auf einmal Feuer.',
  },
};
/**
 * Runde 48: Weltkarten (eine je Welt, Album-Set „Weltensplitter“). Mit Karte wirkt die Regel ihrer Welt auch in jeder
 * anderen Welt, schwächer (`echo`); in der eigenen Welt wirkt sie stärker. Stärke 1 = Regel wie in ihrer Welt ohne Karte.
 */
export const WELT_CARD: Record<string, string> = { amethyst: 'w_amethyst', gold: 'w_gold', tuerkis: 'w_tuerkis', rosen: 'w_rosen', glut: 'w_glut' };
export const WELT_OF_CARD: Record<string, string> = Object.fromEntries(Object.entries(WELT_CARD).map(([w, c]) => [c, w]));
export const ECHO_BASE = 0.25;
export const ECHO_STEP = 0.03;
export const ECHO_MAX = 0.6;
export const NATIVE_STEP = 0.04;
/** Stärke der Regel in einer anderen Welt bei Karten-Level `lvl` (0 = keine Karte). */
export const echoPow = (lvl: number) => (lvl > 0 ? Math.min(ECHO_MAX, ECHO_BASE + ECHO_STEP * (lvl - 1)) : 0);
/** Stärke der Regel in ihrer eigenen Welt. */
export const nativePow = (lvl: number) => 1 + NATIVE_STEP * Math.max(0, lvl);
/** Stärke der Regel `rule` in der Welt `current` (beide Welt-Ids), `cards` = Karten-Level. */
export function regelPow(rule: string, current: string, cards: Record<string, number>): number {
  const lvl = cards[WELT_CARD[rule]] || 0;
  return rule === current ? nativePow(lvl) : echoPow(lvl);
}
/** Neue Weltkarte im Pack: nach dem Weltenbruch hat jedes Pack diese Chance auf die Karte der aktuellen Welt. */
export const WELT_PULL = 0.15;
/** Weltenkraft: Set „Weltensplitter“ lädt sie schneller, höchstens so viel. */
export const KRAFT_RATE_MAX = 0.6;

export const regelOf = (id: string | undefined): WeltRegel | null => (id && WELT_REGELN[id]) || null;

/** Weltenkraft: lädt so viele Sekunden, danach löst sie auf Klick aus oder nach KRAFT_WAIT s von selbst. */
/** Runde 51: halb so oft, dafür doppelt so stark; selbst ausgelöst noch einmal KRAFT_HAND-mal so viel. */
export const KRAFT_SEC = 480;
export const KRAFT_HAND = 1.7;
export const kraftN = (n: number, hand: boolean, late = 1) => Math.round(n * (hand ? KRAFT_HAND * late : 1));
export const KRAFT_WAIT = 60;

export const KLANG = { share: 0.03, r: 3, dmg: 8, echo: 2.5, kraft: 20 };
export const GOLD = { chance: 0.22, gen: 3, kraft: 12 };
export const FLUT = { every: 80, rise: 5, hold: 8, fall: 5, high: 0.65, soft: 0.3, kraftSoft: 0.7, kraftHand: 0.92, speed: 1.4 };
export const RANKE = { every: 4, max: 18, life: 24, dmg: 1.2, mult: 2, kraft: 24 };
export const GLUT = { chance: 0.14, power: 3, kraft: 24, kraftPower: 6 };

/** Laden der Weltenkraft (in s.welt.kraft, 0 … KRAFT_SEC). Gibt true, wenn sie jetzt von selbst auslöst. */
export function stepKraft(w: WeltState, dt: number, auto: boolean, rate = 0): boolean {
  if (!(w.n > 0)) return false;
  const top = KRAFT_SEC + KRAFT_WAIT;
  w.kraft = Math.min(top, (w.kraft || 0) + dt * (1 + Math.min(KRAFT_RATE_MAX, Math.max(0, rate))));
  return w.kraft >= top || (auto && w.kraft >= KRAFT_SEC);
}
export const kraftReady = (w: WeltState | undefined) => !!w && w.n > 0 && (w.kraft || 0) >= KRAFT_SEC;

/** Wasserstand der Flut 0 … 1 nach `t` Sekunden seit ihrem Beginn (0 = keine Flut). */
export function flutLevel(t: number): number {
  const { rise, hold, fall } = FLUT;
  if (t <= 0 || t >= rise + hold + fall) return 0;
  const q = t < rise ? t / rise : t < rise + hold ? 1 : 1 - (t - rise - hold) / fall;
  return q * q * (3 - 2 * q);
}
