# Football Manager Simulator

Nüchterne Desktop-Anwendung für einen faktenorientierten Fußball-Manager mit Fokus auf Deutschland (Version **0.5.2**).

## Features
- **Ligen & Turniere:** 1. Bundesliga, 2. Bundesliga, 3. Liga, alle 5 Regionalligen (ohne blockierende II/U23-Teams), ausgewählte Auslandsligen sowie DFB-Pokal, CL, EL, ECL, Supercups, Klub-WM, WM, EM, Copa América, Afrika-Cup und Asien-Cup. Aufteilung in `Liga`, `Pokale`, `Turniere` und `Ausland`.
- **Karriere & Manager-Rolle:** Start in der Regionalliga, Board-Vertrauen mit Ultimatum-System, Jobbörse für deutsche Vereine, Nationalmannschafts-Option, Postfach, Pressekonferenzen (105+ Fragen) und Save-Logbuch.
- **Kader, Taktik & Spielfeld-Karte:** Einheitliche Spielfeld-Map in Taktik, Kader und direkt am Spieltag (vor Anpfiff & bei Live-Wechseln mit positionsgewichtetem Stat-Vergleich).
- **Jugendakademie & U23:** Eigene Jahrgänge (U16/U17/U19), Förderstufen und wöchentlicher Akademie-Trainingsplan (Einheiten pro Woche, Intensität, Belastung, Anwesenheit, Entwicklungsfortschritt).
- **Staff, Sponsoren & Investoren:** 9 Staff-Rollen mit klaren Kompetenzen und realistischem Arbeitsmarkt; seltene, rotierende Sponsoren-Angebote sowie variierender Investoren-Pool mit unterschiedlichen Laufzeiten und Bedingungen.
- **Auto-Update & Offline-Fähigkeit:** Eingebauter GitHub-Updater (`electron-updater`). Ohne Internet oder im Dev-Modus werden Fehler still abgefangen — die App läuft jederzeit vollständig offline.

## Entwicklung & Build
```bash
npm.cmd install
npm.cmd run dev
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

### Desktop-Icons neu erzeugen (`build/icon.png` 512×512 & `build/icon.ico` 256×256)
```bash
node scripts/generate-icons.mjs
```

### Multi-OS Release bauen (GitHub Actions)
Ein Push auf ein Release-Tag (z. B. `v0.5.2`) oder der manuelle Start von `.github/workflows/build-windows.yml` erzeugt:
- **Windows:** NSIS-Installer (`.exe`), `.blockmap`, `latest.yml`
- **macOS:** `.dmg` und `.zip` (`x64` & `arm64`), `.blockmap`, `latest-mac.yml`
- **Linux:** `.AppImage`, `.deb`, `latest-linux.yml`

## Installation, Deinstallation & Betriebssystem-Hinweise

### Windows (`.exe`, NSIS)
- Der Installer bietet freie Ordnerwahl (`oneClick: false`), Desktop- und Startmenü-Verknüpfung sowie einen regulären Deinstallations-Eintrag.
- **SmartScreen-Hinweis (unsignierter Build):** Bei „Der Computer wurde durch Windows geschützt“ auf **Weitere Informationen → Trotzdem ausführen** klicken.
- **Deinstallation:** Über *Einstellungen → Apps → Football Manager Simulator → Deinstallieren*. Lokale Spielstände bleiben erhalten (`deleteAppDataOnUninstall: false`) unter `%APPDATA%/football-manager-simulator/saves/`.

### macOS (`.dmg` / `.zip`)
- Passende Architektur wählen (`arm64` für Apple Silicon, `x64` für Intel) und die App in `/Applications` ziehen.
- **Gatekeeper-/Quarantäne-Hinweis (ohne Apple-Developer-Signatur):** App per **Rechtsklick → Öffnen** starten oder im Terminal freigeben:
  ```bash
  xattr -cr "/Applications/Football Manager Simulator.app"
  ```
- **Hinweis zu Auto-Updates unter macOS:** Squirrel.Mac (`electron-updater`) verlangt unter macOS für vollautomatische In-App-Updates eine gültige Apple-Developer-Signierung & Notarisierung (`CSC_LINK` / `APPLE_ID`). Unsignierte macOS-Builds informieren über neue Versionen bzw. können manuell über GitHub Releases aktualisiert werden.

### Linux (`.AppImage` / `.deb`)
- **AppImage:** Ausführbar machen und starten (ggf. `libfuse2` installieren):
  ```bash
  chmod +x Football-Manager-Simulator-0.5.2-linux-x64.AppImage
  ./Football-Manager-Simulator-0.5.2-linux-x64.AppImage
  ```
- **Debian/Ubuntu (`.deb`):**
  ```bash
  sudo dpkg -i Football-Manager-Simulator-0.5.2-linux-x64.deb
  ```
