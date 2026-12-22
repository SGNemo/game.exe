// Runde 48: was jeder Kernbruch zum Spielen mitbringt (Vorschau im Kernbruch-Fenster). Nur Text und Bild,
// die Regeln stehen an ihrem Ort: Lauf-Themen (boons.ts), Grabwurm (wurm.ts), Tiefbrett (endgame.ts),
// Stollenkarte (stollenkarte.ts), Weltenbruch (welt.ts). Ein Test prüft, dass die Zahlen zusammenpassen.
export interface KernGeschenk { n: number; icon: string; name: string; text: string }
export const KERN_WEG: KernGeschenk[] = [
  { n: 1, icon: 'thema', name: 'Lauf-Themen', text: 'Jeder Lauf bekommt ein Thema, das du wählst.' },
  { n: 2, icon: 'wurm', name: 'Grabwurm', text: 'Er gräbt eigene Gänge. Du fütterst ihn und schickst ihn los.' },
  { n: 3, icon: 'brett', name: 'Tiefbrett', text: 'Ein zweites Nagelbrett unter dem ersten, mit Glocken.' },
  { n: 4, icon: 'karte', name: 'Stollenkarte', text: 'Du wählst den Weg nach unten, jede Gegend spielt sich anders.' },
  { n: 5, icon: 'welt', name: 'Weltenbruch', text: 'Eine ganz neue Welt mit eigener Regel.' },
];
