# Archiv alter Spielstände

Echte Spielstände aus alten Versionen (Dateiname = Version, dahinter manchmal, wie weit der Stand ist). `tests/altstaende.test.ts` lädt jeden mit dem aktuellen Code,
prüft, dass nichts verloren geht, was für immer bleiben soll, und lässt den Bot ein Stück weiterspielen.

- **Dateien hier nie neu erzeugen oder „reparieren“.** Schlägt der Test an, muss `deserialize` in `src/state.ts` angepasst werden.
- Neuer Eintrag, etwa alle 30 bis 50 Versionen oder nach einem neuen Bereich im Spielstand:
  `SAVEEND=/tmp/stand.json npm run bot -- --strat=klug --hours=6 --dt=0.2 --quiet`, dann
  `gzip -9nc /tmp/stand.json > tools/altstaende/<version>.json.gz`.
