// Runde 48: was jeder Kernbruch zum Spielen mitbringt (Vorschau im Kernbruch-Fenster). Nur Text und Bild,
// die Regeln stehen an ihrem Ort: Lauf-Themen (boons.ts), Grabwurm (wurm.ts), Tiefbrett (endgame.ts),
// Stollenkarte (stollenkarte.ts), Weltenbruch (welt.ts). Ein Test prüft, dass die Zahlen zusammenpassen.
import type { SpaeterId } from './spaeter';

export interface KernGeschenk { n: number; icon: string; name: string; text: string }
export const KERN_WEG: KernGeschenk[] = [
  { n: 1, icon: 'thema', name: 'Lauf-Themen', text: 'Jeder Lauf bekommt ein Thema, das du wählst.' },
  { n: 2, icon: 'wurm', name: 'Grabwurm', text: 'Er gräbt eigene Gänge. Du fütterst ihn und schickst ihn los.' },
  { n: 3, icon: 'brett', name: 'Tiefbrett', text: 'Ein zweites Nagelbrett unter dem ersten, mit Glocken.' },
  { n: 4, icon: 'karte', name: 'Stollenkarte', text: 'Du wählst den Weg nach unten, jede Gegend spielt sich anders.' },
  { n: 5, icon: 'welt', name: 'Weltenbruch', text: 'Eine ganz neue Welt mit eigener Regel.' },
];

/** Runde 54: was unterwegs in einem Lauf dazukommt (Kernbruch-Fenster; Regeln in spaeter.ts). Bild = [Sheet, Animation, Größe], Name aus der Freischaltung. */
export const UNTERWEGS: Record<SpaeterId, { icon: [string, string, number]; text: string }> = {
  portal: { icon: ['portal', 'ring', 2], text: 'Krümel springen quer durchs Feld.' },
  gluecksrad: { icon: ['ui_icons', 'gamble', 4], text: 'Ein Dreh bringt Erz, Kugeln oder Packs.' },
  doppelt: { icon: ['ui_icons', 'double', 4], text: 'Gewinne mit etwas Glück verdoppeln.' },
  wunsch: { icon: ['ui_icons', 'coin', 4], text: 'Wirf eine Münze und wünsch dir etwas.' },
  meister: { icon: ['ui_icons', 'shiny', 4], text: 'Lange Ziele, die Kernsplitter bringen.' },
  vitrine: { icon: ['ui_icons', 'album', 4], text: 'Deine Erfolge zum Ausstellen.' },
  denkmal: { icon: ['ui_icons', 'relic', 4], text: 'Acht Denkmäler wachsen mit dir.' },
  kreuz: { icon: ['gast_icon', 'kreuz', 2], text: 'Kreuze im Fels, darunter eine Kiste.' },
  knackkugel: { icon: ['gast_icon', 'knack', 2], text: 'Dicke Steinkugel mit goldenem Kern.' },
  echo: { icon: ['gast_icon', 'echo', 2], text: 'Krümel aus alten Läufen graben mit.' },
};
