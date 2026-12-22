// Wände klar erklären (Wunsch der Person 21.12., Vorbild „It's Fine“, Antwort 5c):
// 1) Steht man am offenen Kern fest, sagt das Spiel, was ein Kernbruch jetzt bringt („danach ×N stärker“).
// 2) Steht man an einer Wand, zeigt es, wann der Wand-Brecher sie bricht.
// Rein und testbar. Anzeige: ui/hint.ts (Kasten „Warum geht's nicht weiter?“) und Tipps in data/tutorial.ts.
import type { GameState } from '../state';
import { fmt } from '../format';
import { adaptFrom, BREAKER_STEPS, BREAKER_WAIT, type Breaker } from './breaker';
import { canKernbruch, kernGain, kernUpOpen, KERN_UPS } from './progress';

/** Ab so vielen Sekunden Stillstand am offenen Kern zählt es als „Kern-Wand“ (wie der Kern-Tipp in hints.ts). */
export const KERN_WALL_SEC = 300;

export interface KernPayoff {
  /** Kernsplitter, die der Kernbruch jetzt bringt */
  gain: number;
  /** so viel stärker graben die Krümel danach (nur Kern-Kraft, ohne Rückenwind) */
  dmg: number;
  /** so viel mehr Erz danach (Kern-Glanz) */
  ore: number;
}

/** Diese Kern-Upgrades zählen für die Schätzung (die mit klarer Kraft-/Erz-Wirkung). */
const PAYOFF_UPS = ['k_power', 'k_value'];

/**
 * Was bringt ein Kernbruch jetzt? Kauft gedanklich mit allen Kernsplittern (vorhandene + neue) der Reihe nach
 * das jeweils billigste von Kern-Kraft und Kern-Glanz. Eine grobe, ehrliche Schätzung für den Tipp.
 */
export function kernPayoff(s: GameState): KernPayoff | null {
  if (!canKernbruch(s)) return null;
  const gain = kernGain(s);
  if (gain <= 0) return null;
  let shards = (s.kern?.shards || 0) + gain;
  const lv: Record<string, number> = {};
  const base: Record<string, number> = {};
  for (const id of PAYOFF_UPS) base[id] = lv[id] = s.kern?.ups?.[id] || 0;
  const ups = KERN_UPS.filter(u => PAYOFF_UPS.includes(u.id) && kernUpOpen(s, u));
  for (let n = 0; n < 200; n++) {
    let best: (typeof ups)[number] | null = null, bc = Infinity;
    for (const u of ups) {
      if (u.max !== undefined && lv[u.id] >= u.max) continue;
      const c = u.cost(lv[u.id]);
      if (c < bc) { bc = c; best = u; }
    }
    if (!best || bc > shards) break;
    shards -= bc; lv[best.id]++;
  }
  return {
    gain,
    dmg: Math.pow(1.6, lv.k_power - base.k_power),
    ore: Math.pow(1.5, lv.k_value - base.k_value),
  };
}

/** Kurzer Text für den Tipp-Kasten, wenn ein Kernbruch sich jetzt lohnt. */
export function kernPayoffText(p: KernPayoff, shardTxt: string): string {
  const parts: string[] = [];
  if (p.dmg >= 1.05) parts.push(`Krümel ×${num(p.dmg)} stärker`);
  if (p.ore >= 1.05) parts.push(`×${num(p.ore)} Erz`);
  const then = parts.length ? `danach ${parts.join(' und ')}` : 'danach geht es mit Rückenwind schnell wieder runter';
  return `Hier ist eine Wand, aber der Kern ist offen: Ein Kernbruch bringt jetzt ${shardTxt}, ${then}.`;
}

export interface BreakerState {
  /** lädt gerade (Wand erkannt) */
  charging: boolean;
  /** Sekunden bis zum nächsten Schub (0, wenn er gerade wirkt) */
  left: number;
  /** Faktor des nächsten (bzw. laufenden) Schubs */
  mult: number;
  /** wirkt gerade */
  active: boolean;
  /** Sekunden, die der laufende Schub noch wirkt */
  boostLeft: number;
  /** Runde 43: der nächste Schub misst die Wand und kann stärker werden */
  adapt?: boolean;
}

/** Wo steht der Wand-Brecher? null = keine Wand. */
export function breakerState(b: Breaker, stallSec: number, kerns = 0): BreakerState | null {
  if (b.boost > 0) return { charging: false, left: 0, mult: b.mult, active: true, boostLeft: b.boost };
  if (stallSec < BREAKER_WAIT) return null;
  const step = BREAKER_STEPS[Math.min(b.lvl, BREAKER_STEPS.length - 1)];
  return { charging: true, left: Math.max(0, step.charge - b.charge), mult: step.mult, active: false, boostLeft: 0, adapt: b.lvl + 1 >= adaptFrom(kerns) };
}

/** Eine Zeile zum Wand-Brecher für den Tipp-Kasten. */
export function breakerLine(st: BreakerState): string {
  if (st.active) return `Wand-Brecher wirkt: Krümel ×${fmt(st.mult)} stark, noch ${clock(st.boostLeft)}.`;
  return `Wand-Brecher lädt: in ${clock(st.left)} sind deine Krümel ${st.adapt ? 'mindestens ' : ''}×${st.mult} so stark${st.adapt ? ' (so stark, wie die Wand es braucht)' : ''}.`;
}

export function clock(sec: number): string {
  const t = Math.max(0, Math.ceil(sec));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

function num(v: number): string {
  return v >= 10 ? String(Math.round(v)) : v.toFixed(1).replace('.', ',').replace(/,0$/, '');
}
