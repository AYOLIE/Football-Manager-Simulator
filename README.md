# Football Manager Simulator

Windows-Desktop-App für einen schlichten, faktenorientierten Fußball-Manager mit Fokus auf Deutschland.

## Features
- **Ligen & Turniere:** 1. Bundesliga, 2. Bundesliga, 3. Liga, alle 5 Regionalligen (ohne blockierende II/U23-Teams), ausgewählte Auslandsligen sowie DFB-Pokal, CL, EL, ECL, Supercups, Klub-WM, WM, EM, Copa América, Afrika-Cup und Asien-Cup.
- **Karriere & Manager-Rolle:** Start in der Regionalliga, Board-Vertrauen mit Ultimatum-System, Jobbörse für deutsche Vereine, Nationalmannschafts-Option und Save-Logbuch.
- **Kader, Taktik, Staff & Training:** Klare Trennung in Startelf (11), Bank (max. 7) und restlichen Kader; 9 Staff-Rollen (inkl. `Trainer`) mit 4 Unterwerten (`Taktik`, `Jugend`, `Fitness`, `Kommunikation`); Wochen-Stundenplan (Mo–Fr) mit Stundenblöcken und `Frei`.
- **Transfers & Import:** Verhandlungen mit Begründungen, Weiterverkaufsbeteiligung, Ratenzahlung, Leihen sowie KI-Angebote; Import von Vereinen, Spielern und Wappen-Zuordnungen per **Excel (`.xlsx`/`.xls`)**, **CSV** oder **JSON** (siehe [public/badges/README.md](./public/badges/README.md)).
- **Tabellen, Kalender, Live-Ticker & Trophäenraum:** Kompakte Tabellen mit Zonen-Randstreifen und Top-3-Karten, Monatskalender mit Ergebnis-Farben und Leih-/Vertragsmarkern, zweispaltiger Live-Ticker mit großer Spieluhr sowie Trophäenraum mit Standard-Pokalen und editierbaren Plaketten.

## Entwicklung & Build
```bash
npm.cmd install
npm.cmd run dev
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

### Desktop-Icons neu erzeugen
```bash
node scripts/generate-icons.mjs
```

### Windows-Installer bauen (GitHub Actions)
Push eines Tags (z. B. `v0.1.0`) oder manueller Start von `.github/workflows/build-windows.yml` erzeugt den NSIS-Installer unter `release/` und hängt die `.exe` bei Tags automatisch an das GitHub Release an.
