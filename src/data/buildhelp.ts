// Runde 30 (Wunsch der Person): beim Bau wichtiger Gebäude kurz erklären, was sie bringen und wo man sie nutzt.
// Rein (keine Importe), damit Tutorial, Upgrade-Leiste und Info-Blase dieselben Texte nutzen. Kurze Texte!

export interface BuildHelp {
  /** Was bringt das Gebäude? Ein kurzer Satz. */
  bringt: string;
  /** Wo bzw. wie nutzt man es? Ein kurzer Satz. */
  nutzen: string;
  /** Wichtig genug für einen eigenen Tipp beim ersten Bau (sonst nur Leiste + Info-Blase). */
  tip?: boolean;
}

export const BUILD_HELP: Record<string, BuildHelp> = {
  campfire: { bringt: 'Ausgeschlafene Krümel sind eine Weile schneller.', nutzen: 'Ab 4 Häusern gibt es hier Feste.', tip: true },
  tavern: { bringt: 'Ausgeschlafene Krümel hauen fester zu.', nutzen: 'Wirkt von allein.' },
  well: { bringt: 'Krümel schlafen schneller aus.', nutzen: 'Wirkt von allein.' },
  bakery: { bringt: 'Ab und zu Kuchen-Rausch: alle doppelt so schnell.', nutzen: 'Klick drauf zeigt, wann er kommt.', tip: true },
  smithy: { bringt: 'Mehr Schaden, härtere Blöcke.', nutzen: 'Klick drauf: hier gibt es Werkzeug für Eisen, Panzer, Glut.', tip: true },
  stall: { bringt: 'Alles Erz ist mehr wert.', nutzen: 'Wirkt von allein.' },
  storehouse: { bringt: 'Mehr Kugel-Platz, mehr Arbeit, wenn du weg bist.', nutzen: 'Klick drauf: hier gibt es Nachtschicht.', tip: true },
  belltower: { bringt: 'Ab und zu ein Weckruf: alle wach, kurz mehr Schaden.', nutzen: 'Klick drauf zeigt, wann er läutet.', tip: true },
  library: { bringt: 'Fundstücke kommen öfter.', nutzen: 'Klick drauf: hier gibt es Höhlenkunde und Geschichten.', tip: true },
  windmill: { bringt: 'Mehr Erz für jedes Haus im Dorf.', nutzen: 'Wirkt von allein, mehr Häuser = mehr.' },
  bank: { bringt: 'Alle 60 s Zinsen auf dein Erz.', nutzen: 'Wirkt von allein. Klick drauf zeigt die nächsten Zinsen.', tip: true },
  cardshop: { bringt: 'Ab und zu ein Gratis-Pack.', nutzen: 'Klick drauf: hier gibt es alle Pack-Upgrades.', tip: true },
  observatory: { bringt: 'Shiny-Krümel kommen öfter.', nutzen: 'Klick drauf: hier gibt es die Sternschnuppen.', tip: true },
  greenhouse: { bringt: 'Dorffeste sind stärker und kommen öfter.', nutzen: 'Klick drauf: hier gibt es den Höhlen-Gärtner.', tip: true },
  wishwell: { bringt: 'Erfüllt Wünsche: Erz, Kugeln, Splitter oder Tempo.', nutzen: 'Du wünschst, der Brunnen erfüllt.', tip: true },
  townhall: { bringt: 'Bäckerei, Glocke, Zinsen, Packs, Brunnen und Rad kommen öfter.', nutzen: 'Wirkt von allein.', tip: true },
  gluecksrad: { bringt: 'Ein Dreh bringt Erz, Kugeln oder Packs.', nutzen: 'Klick aufs Rad zum Drehen.', tip: true },
  steinbruch: { bringt: 'Macht von selbst Stein, auch wenn du weg bist.', nutzen: 'Klick drauf: ausbauen, Steinmetz, anhalten.', tip: true },
  saegewerk: { bringt: 'Macht von selbst Holz, auch wenn du weg bist.', nutzen: 'Klick drauf: ausbauen, Förster, anhalten.', tip: true },
};

/** Beide Sätze zusammen (für Tipp und Meldung). */
export function buildHelpText(id: string): string {
  const h = BUILD_HELP[id];
  return h ? `${h.bringt} ${h.nutzen}` : '';
}
