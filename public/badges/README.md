# Vereinswappen-Packs (`public/badges/`)

In diesem Ordner kannst du eigene Vereinswappen als `.png`, `.svg` oder `.webp` ablegen.

## Verwendung
1. Kopiere deine Wappendateien hierhin, z. B. `bayern-muenchen.png`, `bv-dortmund.svg` oder `fc-nordstadt.png`.
2. Erstelle eine CSV-, Excel- (`.xlsx`/`.xls`) oder JSON-Importdatei mit der Spalte `badgeUrl` bzw. `wappen`.
   - Beispiel für den Wert: `bayern-muenchen.png` oder `./badges/bayern-muenchen.png`
   - Der Importer ergänzt automatisch `./badges/`, falls nur ein Dateiname angegeben wurde.
3. Öffne im Spiel oben rechts **Import** (oder über den Bereich **Transfers**) und wähle die Datei aus.
4. Prüfe die Vorschau (Anzahl erkannter Vereine, Spieler und Wappen-Zuordnungen) und klicke auf **Übernehmen**.

## Beispiel-CSV für Wappen-Zuordnungen
```csv
club,badge
FC München,bayern-muenchen.png
BV Dortmund,bv-dortmund.svg
```

Alternativ kannst du die Dateien auch direkt an `clubId` oder den kurzen Vereinsnamen (`shortName`) koppeln.
