// Ruhige Meldungen ab Lauf 2 der schlanken Fassung (Kritiker 25.12.: rund 30-mal „Ebene geschafft“,
// sehr oft Tier-Wünsche je Lauf). Rein und ohne Importe.
// - Routine (Ebenen, Wetter, Tier-Pflege, Krümel-Ränge, kleine Funde …) landet nur im Verlauf und wird
//   gezählt; alle `BUENDEL_SEC` Spiel-Sekunden kommt dafür EINE kurze Meldung „Unterwegs“.
// - Wichtiges (Decken, Träume, Ur-Krümel, neue Tiere, Bosse, seltene Funde) bekommt `keep` und
//   geht damit nie in der Flut unter.
// Belohnungen ändern sich nicht, nur die Anzeige. Im ersten Lauf und im großen Spiel wirkt nichts davon.

export const BUENDEL_SEC = 600;

/** Routine-Art je Meldung; der Name steht in der Sammel-Meldung (Einzahl, Mehrzahl). */
export const ROUTINE: { art: string; re: RegExp }[] = [
  { art: 'ebene', re: /^Ebene \d+ geschafft|^\d+ Ebenen geschafft/ },
  { art: 'fund', re: /^Fundstück( Level \d+)?!$/ },
  { art: 'tasche', re: /tasche gesichert!$/ },
  { art: 'tier', re: /^Freundschaft mit |^Noch (ein|eine) |^Ein Käfig im Untergrund|^Ein Tier im Bernstein|^Ein scheues Tier im Bau| will (spielen|gebürstet werden|ein Leckerli)!$| ist groß geworden!$|^(SHINY-)?NACHWUCHS!$| hilft jetzt mit!$/ },
  { art: 'rang', re: / ist (Geselle|Meister|Großmeister|Legende)!$|: Ruhmeshalle!$/ },
  { art: 'glueck', re: /^DRILLING!$|^BONUS-RUNDE!$|^Glückssträhne/ },
  { art: 'areal', re: /^Areal offen: |^Neue Höhle: / },
  { art: 'feier', re: / vorbei$|^Dorffest: / },
  { art: 'zahl', re: / (Blöcke abgebaut|Kugeln gerollt|Packs geöffnet)!$|-Sammlung Stufe \d+!$/ },
  { art: 'dorf', re: / sagt danke$|^Dorfkiste geöffnet$|^Bauplan: / },
];

/** Diese Arten setzen die Quelle selbst (Wetter-Wechsel, gewöhnliche Höhlen-Ereignisse). */
export const ART_NAME: Record<string, [string, string]> = {
  ebene: ['Ebene', 'Ebenen'], fund: ['Fundstück', 'Fundstücke'], tasche: ['Tasche', 'Taschen'],
  tier: ['Tier-Moment', 'Tier-Momente'], rang: ['Krümel-Rang', 'Krümel-Ränge'], glueck: ['Glückstreffer', 'Glückstreffer'],
  areal: ['neuer Ort', 'neue Orte'], feier: ['Fest', 'Feste'], zahl: ['Meilenstein', 'Meilensteine'],
  dorf: ['Dorf-Sache', 'Dorf-Sachen'], wetter: ['Wetter-Wechsel', 'Wetter-Wechsel'], ereignis: ['Höhlen-Ereignis', 'Höhlen-Ereignisse'],
};

/** Was immer gezeigt wird, egal wie voll die Spur ist. */
export const WICHTIG: RegExp[] = [
  /Decke/, /Traum|träum/i, /Ur-Krümel/, /^NEUES TIER!$|^SHINY-TIER!$/, /^BOSS BESIEGT/, /^Wunder entdeckt/,
  /^(Episch|Legendär|Mythisch)/, /^(Episches|Legendäres|Mythisches) Fundstück/, /JACKPOT|VIERLING/, /^Kuchen für alle/,
  /goldener Riss/i, /^Kuriosität gefunden/, / schließt sich an!$/, /Geschenk/, /^Neue Karte|^Set komplett/,
];

export function istWichtig(text: string): boolean { return WICHTIG.some(r => r.test(text)); }

export function routineArt(text: string, art?: string): string | null {
  if (art && ART_NAME[art]) return art;
  for (const r of ROUTINE) if (r.re.test(text)) return r.art;
  return null;
}

/** Zählt Routine und sagt, wann die Sammel-Meldung fällig ist. `now` = Spiel-Sekunden. */
export class Buendel {
  n: Record<string, number> = {};
  private since = -1;

  add(art: string, now: number) {
    if (this.since < 0) this.since = now;
    this.n[art] = (this.n[art] || 0) + 1;
  }

  /** Text der Sammel-Meldung, wenn sie fällig ist (danach wird neu gezählt), sonst null. */
  take(now: number, every = BUENDEL_SEC): string | null {
    if (this.since < 0 || now - this.since < every) return null;
    const sub = buendelText(this.n);
    this.n = {}; this.since = -1;
    return sub || null;
  }
}

/** „12 Ebenen · 5 Fundstücke · 3 Tier-Momente“: höchstens vier Arten, die häufigsten zuerst. */
export function buendelText(n: Record<string, number>): string {
  return Object.entries(n).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 4)
    .map(([a, v]) => `${v} ${(ART_NAME[a] ?? [a, a])[v === 1 ? 0 : 1]}`).join(' · ');
}
