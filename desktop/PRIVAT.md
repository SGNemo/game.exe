# Repo privat stellen, Spiel von der Website nehmen

Stand 23.12.2026. Umstellen darf nur die Person; Claude ändert am Repo nichts.

## Was weiterläuft und was nicht

| Teil | Danach |
|---|---|
| Updates ab 0.10.421 | laufen weiter: Spiel-Paket von Cloudflare, unabhängig von GitHub |
| Updates bis 0.10.420 | tot: sie kennen nur die GitHub-Seite. Deshalb vorher einmal aktualisieren |
| Download-Seite auf GitHub | nur noch für Leute mit Zugang zum Repo |
| Cloudflare-Build | läuft weiter, solange die Cloudflare-App Zugriff auf das Repo behält (kostenlos 3.000 Bau-Minuten im Monat, ein Build braucht rund 35 s) |
| Prüf-Sperre für `develop` | gilt bei privaten Repos nur mit bezahltem Plan (GitHub Pro) |
| GitHub Actions | öffentlich kostenlos, privat 12 $ im Monat frei (Pro: 18 $). Ohne Zahlungsmittel ist danach Schluss |
| Artefakte | privat 500 MB frei; am 23.12. lagen 24,5 GB. Seit 0.10.421 bleiben sie nur 2 Tage, alte vorher löschen |

Verbrauch gemessen: `Pruefung` rund 17 Linux-Minuten je Lauf (0,10 $), Windows-Build rund 4 Minuten (0,04 $).
Am 23.12. liefen bis 7 Uhr schon 72 Prüfungen und 31 Windows-Builds, also gut 8 $: Das freie Guthaben reicht an so einem Tag nicht einmal bis zum nächsten.

## Reihenfolge

1. 0.10.421 ist in `develop` und als Release gebaut.
2. Alle Freunde starten einmal ihre alte Version und spielen das Update ein. Im Hauptmenü muss 0.10.421 oder höher stehen.
3. Die Person legt die aktuelle portable .exe in ihre eigene Cloud und gibt den Link nur Freunden. Das reicht einmal: das Spiel aktualisiert sich danach selbst. Den Link in `ablage.json` als `seite` eintragen, dann führt auch der Knopf „Download-Seite“ dorthin (nur wenn die Person das will, der Link steht dann in jeder Version).
4. Wer im Browser spielt, holt seinen Stand über „Spielstand übertragen“ in die Desktop-Version. Die Abschiedsseite (`umzug.html`) bietet das später auch noch an.
5. Website umstellen: in `wrangler.jsonc` `directory` auf `./dist-ablage`. Dann liegt dort nur noch die Abschiedsseite und das Update-Paket. Im Cloudflare-Dashboard alte Vorschau-Adressen (Preview URLs) des Workers abschalten.
6. Actions sparsam machen: Prüfung und Windows-Build nur von Hand bzw. bei Änderungen in `desktop/`, Claude prüft vor jedem Merge in der eigenen Umgebung. Alte Artefakte löschen.
7. Die Person stellt das Repo privat und prüft, dass Cloudflare- und Claude-App weiter Zugriff haben.
8. Kontrolle: ein kleines Update mergen und in einer Freundes-Version „Nach Updates suchen“ drücken.

Danach möglichst neue Adresse: neuen Zufallspfad in `adresse`, den alten Pfad einmalig mit `weiter` auf den neuen zeigen lassen (die Adresse stand vorher im öffentlichen Repo). Dafür muss `tools/spielpaket.mjs` eine Weile beide Pfade ablegen.

## Grenzen

- Die Adresse ist nur nicht verlinkt. Wer sie aus einer Version ausliest, kann das Spiel laden. Zugangsschlüssel stehen keine darin.
- Was schon öffentlich war (Quelltext, .exe), kann jemand kopiert haben.
- Ändert sich die Hülle (`huelle` in `ablage.json`), brauchen Freunde einmal eine neue .exe über den Link aus Schritt 3.

## Verworfene Wege

- Eigenes öffentliches Repo nur für Builds: kostenlos, aber wieder offen im Netz und braucht einen neuen Zugangsschlüssel in den Actions.
- Cloudflare R2 oder itch.io: neuer Dienst, neuer Schlüssel, bei R2 Zahlungsmittel nötig.
- Freunde ins private Repo einladen: brauchen GitHub-Konten und sehen den ganzen Quelltext.
- Steam-Playtest mit Schlüsseln: der beste Weg auf Dauer, geht aber erst mit Steam-Konto (`STEAM.md`).
