# BadgeHub

**Mitarbeiter-, Dienstleister- und Besucherausweise gestalten und drucken – komplett lokal im Browser.**

BadgeHub ist eine kleine Windows-Anwendung für den Ausweisdruck auf **Kartendruckern** (Scheckkartenformat CR80, 300 dpi, randlos). Sie läuft direkt aus einem Ordner im Browser (z. B. Google Chrome oder Chromium): ohne Installation, ohne Server, ohne Internet, ohne Anmeldung und ohne Build-Schritt.

<p align="center">
  <a href="docs/app-tour.mp4"><img src="docs/app-tour.gif" alt="Kurze Tour durch BadgeHub: Ausweis wählen, Person drucken, Verwaltung, Vorlagen-Editor, dunkler Modus" width="100%"></a>
</p>

<p align="center">
  <a href="https://stbkde.github.io/BadgeHub/"><b>🌐 Webseite</b></a> ·
  <a href="https://stbkde.github.io/BadgeHub/app/"><b>▶ Im Browser starten</b></a> ·
  <a href="https://stbkde.github.io/BadgeHub/app/Anleitung.html"><b>📖 Anleitung</b></a> ·
  <a href="https://github.com/stbkde/BadgeHub/releases/latest"><b>⬇ Aktuelle Version herunterladen</b></a> ·
  <a href="docs/app-tour.mp4">Video in hoher Auflösung (MP4)</a> ·
  <a href="#screenshots">Screenshots</a>
</p>

## Funktionen

- **Vorlagen-Editor** mit Texten, Platzhaltern (`{Vorname}`, `{Abteilung}`, `{GueltigBis}` …), Bildern, Mitarbeiterfoto, Barcode und QR-Code, Vorder- und Rückseite, Raster, Sicherheitsrand, Mehrfachauswahl und Rückgängig
- **Vorlagenbibliothek** mit Kategorien und Kachelvorschau; einzelne Vorlagen als `.ausweis`-Datei weitergeben
- **Vorlagengalerie** mit 30 fertigen, schreibgeschützten Vorlagen (Mitarbeiter, Dienstleister, Besucher, Ausbildung, Veranstaltung, Ersthelfer & Co., Parken, Verein & Schule) zum Übernehmen und Anpassen
- **Mehrere Firmen** (Hauptfirma, Unterfirmen, Partnerfirmen) mit Anschrift und Logo; die richtige Firma kommt je nach Vorlage, Person oder Abteilung automatisch auf den Ausweis
- **Mitarbeiter, Dienstleister und Abteilungen** verwalten, inklusive Foto (Datei, Webcam, Zwischenablage, Zuschnitt), Gültigkeit und Status
- **Drucken**: Ausweis wählen, Person suchen, drucken; Stapeldruck, Besucherausweise mit fortlaufender Nummer, Druckprotokoll und Statistik
- **Druckkalibrierung** mit Kalibrierkarte, mm-Versatz, Skalierung, Wendedruck für einseitige Geräte und Text als Vektorschrift für scharfen Schwarzdruck
- **Gemeinsamer Datenordner** (z. B. auf einem Netzlaufwerk) für mehrere Arbeitsplätze, mit täglicher Sicherung
- **CSV-Import/-Export**, Komplettsicherung als `.badgehub`-Datei
- Heller und dunkler Modus

## Screenshots

| Ausweis wählen | Person wählen und drucken |
|---|---|
| ![Ausweis wählen](docs/screenshots/02-drucken-ausweis-waehlen.png) | ![Person drucken](docs/screenshots/03-drucken-person.png) |
| **Mitarbeiter** | **Dienstleister** |
| ![Mitarbeiter](docs/screenshots/05-mitarbeiter.png) | ![Dienstleister](docs/screenshots/06-dienstleister.png) |
| **Abteilungen mit Handlungsbedarf** | **Vorlagenbibliothek** |
| ![Abteilungen](docs/screenshots/07-abteilungen.png) | ![Vorlagen](docs/screenshots/08-vorlagen.png) |
| **Vorlagengalerie** | **Firmen** |
| ![Vorlagengalerie](docs/screenshots/16-vorlagengalerie.png) | ![Firmen](docs/screenshots/17-firmen.png) |
| **Vorlagen-Editor** | **Drucker & Kalibrierung** |
| ![Editor](docs/screenshots/09-editor.png) | ![Kalibrierung](docs/screenshots/04-kalibrierung.png) |
| **Dunkler Modus** | **Willkommen beim ersten Start** |
| ![Dunkler Modus](docs/screenshots/11-dunkel-drucken.png) | ![Willkommen](docs/screenshots/01-willkommen.png) |

## Starten

1. Unter [Releases](https://github.com/stbkde/BadgeHub/releases/latest) `BadgeHub.zip` herunterladen, entpacken und den Ordner an einen festen Ort kopieren (lokal oder Netzlaufwerk).
2. `BadgeHub.vbs` doppelklicken. Für Druck ohne Druckdialog gibt es `BadgeHub (Direktdruck).vbs`, ohne VBScript `BadgeHub (ohne VBScript).cmd`.
3. Optional mit `Verknuepfung anlegen.vbs` eine Desktop-Verknüpfung erstellen.

**Linux:** `chmod +x BadgeHub-Linux.sh` und `./BadgeHub-Linux.sh --install` legen einen Eintrag im Anwendungsmenü an. BadgeHub startet dann in Chromium oder Chrome im eigenen Fenster (`--direktdruck` für Druck ohne Dialog, `--online` für die Online-Version, `--entfernen` zum Aufräumen).

Alternativ lässt sich `index.html` direkt im Browser öffnen. Die ausführliche Anleitung mit Bildern und Suche steht in [`Anleitung.html`](Anleitung.html) (in der App über **?** oder **F1**) und [online](https://stbkde.github.io/BadgeHub/app/Anleitung.html).

## Webseite und Online-Version

Unter **[stbkde.github.io/BadgeHub](https://stbkde.github.io/BadgeHub/)** gibt es eine Webseite mit Video, Funktionen und Download. Unter [`/app/`](https://stbkde.github.io/BadgeHub/app/) läuft die komplette App direkt im Browser, ohne Download und immer auf dem neuesten Stand. Daten bleiben im Browser des Nutzers oder im eigenen Datenordner. Das Skript [`BadgeHub-Online-Verknuepfung.cmd`](https://stbkde.github.io/BadgeHub/BadgeHub-Online-Verknuepfung.cmd) legt eine Verknüpfung an, die die Online-Version wie ein eigenes Programm öffnet und den Windows-Anmeldenamen übergibt. Unter Linux macht das [`BadgeHub-Linux.sh`](https://stbkde.github.io/BadgeHub/app/BadgeHub-Linux.sh): einzeln heruntergeladen startet es automatisch die Online-Version.

Die Seite wird bei jedem Push auf `main` von [`.github/workflows/pages.yml`](.github/workflows/pages.yml) gebaut: `website/` wird zur Startseite, die App landet unter `/app/`.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `index.html` | Einstiegspunkt der App |
| `js/` | Programmlogik (klassische Skripte, keine Module) |
| `css/app.css` | Gestaltung, heller und dunkler Modus |
| `img/` | Programmsymbol, `img/anleitung/` Bilder der Anleitung |
| `Anleitung.html` | Anleitung mit Suche (auch online) |
| `website/` | Startseite für GitHub Pages (nicht Teil der App) |
| `docs/` | Screenshots und Video für dieses README (nicht Teil der App) |
| `lib/` | Mitgelieferte Bibliotheken |
| `Daten/` | Gemeinsamer Datenordner (wird nicht ins Repository übernommen) |

Alle Beispieldaten und Vorlagen verwenden eine erfundene Firma („Musterwerk GmbH & Co. KG“).

## Voraussetzungen

- Windows 10/11 oder Linux mit einem aktuellen Chromium-Browser (z. B. Google Chrome oder Chromium)
- Ein Kartendrucker mit Treiber (Windows, unter Linux CUPS) für das Format CR80 (85,6 × 54 mm), ein- oder beidseitig

## Lizenz

MIT – © 2026 Stephan Beier ([stbkde](https://github.com/stbkde)). Siehe [`LICENSE.txt`](LICENSE.txt).

**Haftungsausschluss:** BadgeHub wird kostenlos und ohne Gewähr bereitgestellt. Die Nutzung erfolgt auf eigene Gefahr. Für Fehler der Software und deren Folgen, etwa Fehldrucke oder Datenverlust, wird keine Haftung übernommen, soweit das gesetzlich zulässig ist. Gedruckte Ausweise bitte prüfen und Daten regelmäßig sichern.

[Datenschutzerklärung](https://stbkde.github.io/BadgeHub/datenschutz.html): keine Cookies, kein Tracking, eingegebene Daten bleiben im Browser oder im eigenen Datenordner.

Enthaltene Bibliotheken (ebenfalls MIT):
- [JsBarcode](https://github.com/lindell/JsBarcode) 3.12.3 – © Johan Lindell
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 – © Kazuhiko Arase

Made with ♥ in Fulda.
