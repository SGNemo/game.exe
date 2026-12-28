# Roadmap

Nur was offen ist oder als Nächstes kommt, **unter 6 KB halten**. Fertiges steht im Changelog (`changelog/`), alte Ideen in [docs/ideen.md](docs/ideen.md), Regeln in [CLAUDE.md](CLAUDE.md).

## Stand (0.10.430)

- Hauptspiel ist die schlanke Fassung, das große Spiel bleibt als alte Fassung im Hauptmenü. Alte Spielstände beider Fassungen bleiben.
- Nach dem 1. Kernbruch zurück im Hauptspiel: Kuriositäten, Helden, Sternenhimmel, Grabwurm. Weiter draußen: Glücksrad, Rubbellose, Reisen, Stollenkarte, Weltenbruch, Boni-Wahl.

## Offen im Hauptspiel

- Spielurteil der Person zu Early, Mid und Late (Knopf „Early / Mid / Late testen“).
- Lauf 2 schafft die ersten zwei Decken in etwa 5 min; die Zeit nach dem 4. Kernbruch ist kaum gemessen.
- Vor den Häusern ruhen etwa 40 % der Krümel und laufen für jede Pause ins Dorf, das wirkt träge.
- Erfolge später ergänzen: alle Helden, volles Sternenbild, fünf Kuriositäten, ausgewachsener Grabwurm.
- Test auf einer echten Grafikkarte und Klang mit den Ohren prüfen.

## Weg zu Demo und Steam

- Demo (bis 45 m) auf das neue Hauptspiel umbauen, sie zeigt noch das große Spiel. Das volle Spiel aus den Demo-Dateien nehmen. Ziel Frühjahr, Next Fest 14. bis 21.6.2027 (Anmeldung bis 25.4.).
- Englisch fertig (Stand `npm run texte`, etwa ein Drittel).
- Steuerung mit Controller (wichtigster Punkt fürs Steam Deck), Lizenz-Seite im Spiel, Bilder für die Steam-Erfolge.
- Windows-Start der Desktop- und der Steam-Fassung wirklich testen.
- Repo privat stellen: Reihenfolge in `desktop/PRIVAT.md`. Steam-Schritte: `desktop/STEAM.md`, nichts ohne „los“ der Person.

## Dauerthemen

- **Leistung / flüssig**: jede Runde messen. Offene Brocken: sehr viele Kugeln (je eine Bild-Kopie), Dorf-Kleinkram, viele Lichtpunkte in der Licht-Ebene, Fächer am Nagelbrett, Schwebe-Zahlen als fertige Bildchen, Kachel-Neubau beim Kamera-Sprung.
- **Grafik**: schwächste Bilder zuerst. Kandidaten: Seil-Schächte im Erdreich, Karten der Ultra-Läden, Pfützen, Zaun und Schild am Tiergarten.
- **Klarheit und Wucht**: weniger gleichzeitig, dafür stärker belohnen.
- Musik: nach und nach nur noch eigene Songs in guter Qualität.
- Kuriositäten: selten, eher Mid und Late (Liste und Ideen in `docs/technik/kuriositaeten.md`).

## Ideen für später

- Lauf 9 und 10 mit etwas Eigenem, mehr Helden fürs Late Game, weitere Jahreszeiten-Feste (Frühling, Sommer, Kürbisfest).
- Relief-Licht auch für Krümel und Bauten, eigener Farbverlauf je Welt.
- Neue Ideen kommen hierher, höchstens zehn Zeilen. Was länger liegt, wandert nach `docs/ideen.md`.
