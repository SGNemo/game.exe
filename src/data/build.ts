// Holz und Bauen: Bäume in Höhlen fällen, Leitern, Brücken und Trampoline bauen, Blöcke markieren.
// Alle Upgrades mit Höchststufe (Balancing-Regel: keine unbegrenzten Multiplikatoren).
import { fmt, pct } from '../format';
import { HAND_LATE, HAND_LATE_AB } from './hand';
import type { UpgradeDef } from './upgrades';

export const BUILD_UPGRADES: UpgradeDef[] = [
  { id: 'axt', name: 'Holzfäller-Axt', group: 'Bauen', baseCost: 80, growth: 2.2, max: 10, unlockOre: 40,
    effect: l => `${fmt(woodPerTree(l))} Holz je Baum · Bäume ${pct(1 - treeHpMult(l))} schneller gefällt` },
  { id: 'gaertner', name: 'Höhlen-Gärtner', group: 'Bauen', baseCost: 500, growth: 2.6, max: 6, unlockOre: 250,
    effect: l => `${caveCount(l, 1)} Höhlen je Ebene (volle Größe) · bis ${treesPerCave(l)} Bäume je Höhle` },
  { id: 'leiterbau', name: 'Leiterbau', group: 'Bauen', baseCost: 150, growth: 2.4, max: 8, unlockOre: 60,
    effect: l => l ? `Krümel bauen Leitern (${LADDER_COST} Holz): Klettern darauf ${'×' + fmt(ladderMult(l))}` : 'Krümel bauen Leitern in senkrechte Gänge' },
  { id: 'brueckenbau', name: 'Brückenbau', group: 'Bauen', baseCost: 450, growth: 2.5, max: 8, unlockOre: 250,
    effect: l => l ? `Krümel bauen Brücken über Löcher (${BRIDGE_COST} Holz): darauf ${'×' + fmt(bridgeMult(l))} Tempo` : 'Krümel bauen Brücken über Löcher' },
  { id: 'trampolin', name: 'Glibber-Trampolin', group: 'Bauen', baseCost: 3000, growth: 3, max: 6, unlockOre: 1500,
    effect: l => l ? `Trampoline unten in hohen Schächten (${TRAMP_WOOD} Holz + ${TRAMP_GLIBBER} Glibber): ${'×' + fmt(trampMult(l))} Tempo nach oben` : 'Trampoline aus Holz und Monster-Glibber schleudern Krümel nach oben' },
  { id: 'zimmerei', name: 'Zimmerei', group: 'Bauen', baseCost: 900, growth: 2.6, max: 8, unlockOre: 400,
    effect: l => `Krümel bauen ${'×' + fmt(buildRate(l))} so oft und ${pct(1 - buildTimeMult(l))} schneller` },
  { id: 'markieren', name: 'Markier-Fähnchen', group: 'Bauen', baseCost: 300, growth: 3, max: 5, unlockOre: 150,
    effect: l => `Klick markiert bis zu ${markCount(l)} Blöcke: ${pct(markShare(l))} der Krümel graben dorthin, sie brechen ×${fmt(MARK_DMG)} so schnell (ab dem ${HAND_LATE_AB}. Kernbruch ×${fmt(MARK_DMG * HAND_LATE)}) und geben Loot ×${fmt(markLoot(l))}` },
];

export const LADDER_COST = 1;
export const BRIDGE_COST = 1;
export const TRAMP_WOOD = 4;
export const TRAMP_GLIBBER = 2;

/** Holz, das nie ausgeht (Feedback: Brücken kaufbar, aber kein Holz mehr):
 *  Baumstümpfe treiben nach so vielen Sekunden (±20 %) neu aus, ein nachgewachsener Baum zählt nicht für „Ebene geschafft“. */
export const TREE_REGROW_SEC = 150;
/** Holz-Grundstock, sobald Hängebrücken gebaut werden (Expedition frei) und nach jedem Kernbruch: reicht für ein paar Brücken. */
export const EXP_START_WOOD = 40;
/** Holz je Stamm, den ein Holzfäller im Dorf zum Holzplatz trägt. */
export const VILLAGE_LOG_WOOD = 1;
export const woodPerTree = (l: number) => Math.round(3 * (1 + 0.5 * l));
export const treeHpMult = (l: number) => Math.pow(0.88, l);
export const caveCount = (l: number, layers: number) => (layers <= 0 ? 1 : 2 + l);
export const treesPerCave = (l: number) => 1 + Math.floor((l + 1) / 2);
export const ladderMult = (l: number) => 1.8 + 0.25 * l;
export const bridgeMult = (l: number) => 1.4 + 0.15 * l;
export const trampMult = (l: number) => 3 + 0.5 * l;
export const buildRate = (l: number) => 1 + 0.3 * l;
export const buildTimeMult = (l: number) => Math.pow(0.9, l);
// Runde 5: Klicken markiert nur noch. Eine Markierung geht immer, das Upgrade bringt mehr davon.
export const markCount = (l: number) => 1 + l;
export const markShare = (l: number) => Math.min(0.85, 0.3 + 0.1 * l);
/** Runde 53: markierte Blöcke brechen schneller (Schaden ×), damit sich eigenes Hinschauen auch im Tempo lohnt. */
export const MARK_DMG = 1.8;
export const markLoot = (l: number, goldhammer = 0) => (1.5 + l) * (1 + 0.25 * goldhammer);

export interface BuildStats {
  woodPerTree: number;
  treeHpMult: number;
  ladder: number;    // 0 = aus, sonst Tempo-Faktor beim Klettern auf Leitern
  bridge: number;    // 0 = aus, sonst Tempo-Faktor auf Brücken
  tramp: number;     // 0 = aus, sonst Tempo-Faktor nach oben
  buildRate: number; // Bau-Chancen pro Sekunde (Faktor)
  buildTime: number; // Dauer einer Bau-Aktion in s
  marks: number;     // so viele Markierungen gleichzeitig
  markShare: number; // Anteil der Krümel, die zu Markierungen graben
  markLoot: number;  // Loot-Faktor eines markierten Blocks
  /** Feld-Struktur: Fels (ab Ebene 2), Höhlen je Ebene, Bäume je Höhle */
  rock: boolean; caves: number; trees: number;
}

export function buildStats(L: (id: string) => number, layers: number, goldhammer = 0): BuildStats {
  return {
    woodPerTree: woodPerTree(L('axt')),
    treeHpMult: treeHpMult(L('axt')),
    ladder: L('leiterbau') ? ladderMult(L('leiterbau')) : 0,
    bridge: L('brueckenbau') ? bridgeMult(L('brueckenbau')) : 0,
    tramp: L('trampolin') ? trampMult(L('trampolin')) : 0,
    buildRate: buildRate(L('zimmerei')),
    buildTime: 1.1 * buildTimeMult(L('zimmerei')),
    marks: markCount(L('markieren')),
    markShare: markShare(L('markieren')),
    markLoot: markLoot(L('markieren'), goldhammer),
    // erste Ebene: nur eine kleine Höhle, kein Fels (angenehmer Einstieg)
    rock: layers > 0, caves: caveCount(L('gaertner'), layers), trees: treesPerCave(L('gaertner')),
  };
}
