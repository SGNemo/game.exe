// Automatik im Laden (Runde 9, Wunsch der Person: "Automatisierungs-Upgrades Stück für Stück freischalten,
// ein generelles Upgrade 0/1 fürs Automatisieren und dann Verbesserungen, beides anders markiert").
//
// - Gruppe "Automatik": Schalter-Upgrades (max 1). Einmal gekauft, läuft die Automatik in diesem Lauf;
//   ein Klick auf den gekauften Schalter schaltet sie aus/an (s.autoOff, wie im Kern-Menü).
//   Sie kommen einzeln über das Spieler-Level (SHOP_LEVEL) und brauchen ihre Freischaltung (needUnlock).
// - Gruppe "Automatik-Ausbau": Verbesserungen (gedeckelt), sichtbar erst mit dem passenden Schalter.
// - Dauerhaft bleibt wie bisher: je Kernbruch wird eine Lauf-Automatik geschenkt (data/unlocks.ts AUTOMATIONS).
//   Ist sie dauerhaft da, verschwindet ihr Schalter aus dem Laden (kein Doppel). Stufen Lehrling..Großmeister
//   gibt es weiter nur für dauerhafte Automatiken (Kernsplitter im Kern-Menü).
import { fmt, pct } from '../format';
import type { UpgradeDef } from './upgrades';

/** Kugel-Trichter: Abstand zwischen zwei automatischen Einwürfen (Index = 1 + Trichter-Takt). */
/** Trichter-Tempo in Kugeln pro Sekunde je Stufe (Wunsch der Person: nicht mehr alle auf einmal). */
export const autoDropEvery = (l: number) => [0, 0.5, 0.8, 1.2, 1.8, 2.6, 4][Math.min(6, l)];
/** Flinke Helfer: Takt-Faktor der Kauf-Automatiken und des Pack-Boten je Stufe. */
export const AUTO_TAKT_STEP = 0.12;
export const autoTaktMult = (l: number) => 1 - AUTO_TAKT_STEP * l;

/** Schalter-Upgrade -> Lauf-Automatik (AUTOMATIONS-id). Der Trichter ist eine eigene Automatik (s.autoOff.trichter). */
export const AUTO_SWITCH: Record<string, string> = {
  trichter: 'trichter',
  au_kruemel: 'a_kruemel', au_brett: 'a_brett', au_packs: 'a_packs', au_dorf: 'a_dorf',
  au_feld: 'a_feld', au_wache: 'a_wache', au_verwalter: 'a_verwalter',
};

const sw = (id: string, name: string, text: string, baseCost: number, unlockOre: number, needUnlock?: string): UpgradeDef => ({
  id, name, group: 'Automatik', baseCost, growth: 2, max: 1, unlockOre, depthStep: 0, needUnlock,
  autoOf: AUTO_SWITCH[id], effect: () => text,
});

export const AUTO_UPGRADES: UpgradeDef[] = [
  // Schalter (0/1). Reihenfolge = Reihenfolge im Laden; wann sie kommen, steht in SHOP_LEVEL (data/shop.ts).
  sw('trichter', 'Kugel-Trichter', 'wirft gesammelte Kugeln von selbst ein, Stück für Stück (Tempo: siehe Trichter-Takt)', 180, 100, 'brett'),
  sw('au_kruemel', 'Krümel-Werber', 'kauft Krümel-Upgrades von selbst', 2500, 2000),
  sw('au_brett', 'Brett-Meister', 'baut das Nagelbrett von selbst aus', 3500, 3000, 'brett'),
  sw('au_packs', 'Pack-Bote', 'öffnet Packs von selbst', 3000, 3000, 'packs'),
  sw('au_dorf', 'Bautrupp', 'baut Häuser und Dorf-Gebäude von selbst', 4500, 4000, 'dorf'),
  sw('au_feld', 'Feld-Planer', 'kauft Feld-, Bau- und Expeditions-Upgrades von selbst', 6000, 5000, 'bauen'),
  sw('au_wache', 'Monster-Wache', 'kauft Monster-, Friedhof- und Powerup-Upgrades von selbst', 6000, 5000, 'monster'),
  sw('au_verwalter', 'Verwalter', 'kauft Pack- und Offline-Upgrades von selbst', 8000, 8000, 'offline'),
  // Verbesserungen (gedeckelt)
  { id: 'trichter_takt', name: 'Trichter-Takt', group: 'Automatik-Ausbau', baseCost: 468, growth: 2.6, max: 5, unlockOre: 100, depthStep: 6, needUp: 'trichter',
    effect: l => `Trichter wirft ${fmt(autoDropEvery(1 + l))} Kugeln pro Sekunde ein` },
  { id: 'auto_takt', name: 'Flinke Helfer', group: 'Automatik-Ausbau', baseCost: 6000, growth: 5, max: 4, unlockOre: 3000, depthStep: 0, needAnyAuto: true,
    effect: l => `Kauf-Automatiken und Pack-Bote: Takt ${pct(1 - autoTaktMult(l))} kürzer` },
];
