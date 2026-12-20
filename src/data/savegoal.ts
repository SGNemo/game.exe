// Runde 33 (Wunsch der Person: „Shop zu verwirrend, ich tippe viel an und dann fehlt Geld für Wichtiges“).
// Welche Upgrades die Leiste als wichtig markiert, und was sie als Spar-Ziel vorschlägt. Nur Anzeige:
// das Zurücklegen selbst steht in data/upgrades.ts (goalDef, spendableOre, canSpend).
import type { GameState } from '../state';
import { rankUpgrades, totalScore, type Advice } from './advisor';
import { FUNCTION_BUILDINGS } from './places';
import { hardMax, isVisible, UPGRADES } from './upgrades';

/** So viele Upgrades bekommen das Abzeichen „lohnt sich“ (mehr wäre wieder unübersichtlich). */
export const TOP_PICKS = 2;
/** Nur Upgrades, die mindestens so viel mehr Erz/s bringen, gelten als „lohnt sich“ (kleine Schritte zählen nicht). */
export const TOP_MIN_GAIN = 0.02;

/** Upgrades, die andere voraussetzen (needUp): wer die Grundstufe kauft, schaltet Neues frei. */
const PARENTS = new Set(UPGRADES.map(u => u.needUp).filter((x): x is string => !!x));

export interface KeyMarks {
  /** bestes Verhältnis Fortschritt zu Preis */
  top: Set<string>;
  /** Schlüssel: erste Stufe öffnet ein Gebäude oder neue Upgrades */
  opens: Set<string>;
  /** Vorschlag fürs Spar-Ziel (lohnt sich, aber gerade zu teuer), oder null */
  suggest: Advice | null;
}

/** Wichtige Upgrades für die Markierung. Rechnet mit dem Berater (alle sichtbaren Upgrades einmal durch). */
export function keyMarks(s: GameState, ranked: Advice[] = rankUpgrades(s, totalScore)): KeyMarks {
  const top = new Set<string>();
  for (const a of ranked) {
    if (top.size >= TOP_PICKS) break;
    if (a.gain < TOP_MIN_GAIN || a.u.autoOf) continue;
    top.add(a.u.id);
  }
  const opens = new Set<string>();
  for (const u of UPGRADES) {
    if ((s.upgrades[u.id] || 0) > 0 || !isVisible(s, u) || hardMax(s, u) <= 0) continue;
    if (FUNCTION_BUILDINGS.includes(u.id) || PARENTS.has(u.id)) opens.add(u.id);
  }
  // Vorschlag: das Upgrade mit dem größten Sprung unter denen, die man sich noch nicht leisten kann (bis ~30 min Einkommen)
  const far = Math.max(1, s.oreRate) * 1800;
  let suggest: Advice | null = null;
  for (const a of ranked) {
    if (a.gain < TOP_MIN_GAIN || a.u.autoOf || a.cost <= s.ore || a.cost > s.ore + far) continue;
    if (!suggest || a.gain > suggest.gain) suggest = a;
  }
  return { top, opens, suggest };
}

/** Wie lange (Sekunden) das Sparen bei diesem Einkommen noch dauert; Infinity ohne Einkommen. */
export function goalEta(missing: number, rate: number): number {
  if (missing <= 0) return 0;
  return rate > 0 ? missing / rate : Infinity;
}

/** „~3 min“, „~2 h“ für die Spar-Anzeige. */
export function etaText(sec: number): string {
  if (sec <= 0) return 'bereit';
  if (!Number.isFinite(sec)) return '';
  if (sec < 60) return `~${Math.ceil(sec)} s`;
  if (sec < 3600) return `~${Math.ceil(sec / 60)} min`;
  const h = sec / 3600;
  return h < 10 ? `~${h.toFixed(1).replace('.', ',')} h` : `~${Math.round(h)} h`;
}
