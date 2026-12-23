// Runde 9 (Wunsch der Person: "AFK-Zeit weniger wert als aktive Zeit").
// Weggehen bleibt belohnt (Offline-Erz, Willkommens-Regen), aber wer zuschaut und ab und zu reinklickt,
// kommt schneller voran. Das Spiel läuft weiter, nur die Krümel trödeln, solange niemand hinschaut.

/** Nach so vielen Sekunden ohne Eingabe (Maus, Taste, Klick) gilt man als weg. */
// Runde 53 (Wunsch der Person: aktiv etwas schneller als nebenbei, nur wer fast nie da ist, deutlich langsamer):
// 20 statt 10 min, danach 50 % statt 60 %.
export const AFK_AFTER = 1200;
/** Krümel-Kraft, solange man weg ist (das Spiel ist offen, aber niemand schaut zu). */
export const AFK_MULT = 0.5;
/** Offline (Spiel zu): Grund-Tempo und Plus je Stufe „Nachtschicht“. Vorher 50 % + 10 %. */
export const OFFLINE_BASE = 0.3;
export const OFFLINE_PER_NIGHT = 0.07;
/** Runde 10: Offline nie schneller als aktiv (Nachteule-Karte war ungedeckelt, Test zeigte 108 %). */
export const OFFLINE_MAX = 0.8;

/** Krümel-Kraft-Faktor nach Sekunden ohne Eingabe. */
export function afkMult(idleSec: number): number {
  return idleSec >= AFK_AFTER ? AFK_MULT : 1;
}
