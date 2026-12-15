# BadgeHub

**Mitarbeiter-, Dienstleister- und Besucherausweise gestalten und drucken – komplett lokal im Browser.**

BadgeHub ist eine kleine Windows-Anwendung für den Ausweisdruck auf dem **Zebra ZC300** (CR80-Karten, 300 dpi, randlos). Sie läuft direkt aus einem Ordner in Edge oder Chrome: ohne Installation, ohne Server, ohne Internet, ohne Anmeldung und ohne Build-Schritt.

## Funktionen

- **Vorlagen-Editor** mit Texten, Platzhaltern (`{Vorname}`, `{Abteilung}`, `{GueltigBis}` …), Bildern, Mitarbeiterfoto, Barcode und QR-Code, Vorder- und Rückseite, Raster, Sicherheitsrand, Mehrfachauswahl und Rückgängig
- **Vorlagenbibliothek** mit Kategorien und Kachelvorschau; einzelne Vorlagen als `.ausweis`-Datei weitergeben
- **Mitarbeiter, Dienstleister und Abteilungen** verwalten, inklusive Foto (Datei, Webcam, Zwischenablage, Zuschnitt), Gültigkeit und Status
- **Drucken**: Ausweis wählen, Person suchen, drucken; Stapeldruck, Besucherausweise mit fortlaufender Nummer, Druckprotokoll und Statistik
- **Druckkalibrierung** mit Kalibrierkarte, mm-Versatz, Skalierung, Wendedruck für einseitige Geräte und Text als Vektorschrift für scharfen Schwarzdruck
- **Gemeinsamer Datenordner** (z. B. auf einem Netzlaufwerk) für mehrere Arbeitsplätze, mit täglicher Sicherung
- **CSV-Import/-Export**, Komplettsicherung als `.badgehub`-Datei
- Heller und dunkler Modus

## Starten

1. Ordner an einen festen Ort kopieren (lokal oder Netzlaufwerk).
2. `BadgeHub.vbs` doppelklicken. Für Druck ohne Druckdialog gibt es `BadgeHub (Direktdruck).vbs`, ohne VBScript `BadgeHub (ohne VBScript).cmd`.
3. Optional mit `Verknuepfung anlegen.vbs` eine Desktop-Verknüpfung erstellen.

Alternativ lässt sich `index.html` direkt in Edge oder Chrome öffnen. Die ausführliche Anleitung steht in [`Anleitung.html`](Anleitung.html).

## Aufbau

| Pfad | Inhalt |
|---|---|
| `index.html` | Einstiegspunkt der App |
| `js/` | Programmlogik (klassische Skripte, keine Module) |
| `css/app.css` | Gestaltung, heller und dunkler Modus |
| `img/` | Programmsymbol |
| `lib/` | Mitgelieferte Bibliotheken |
| `Daten/` | Gemeinsamer Datenordner (wird nicht ins Repository übernommen) |

Alle Beispieldaten und Vorlagen verwenden eine erfundene Firma („Musterwerk GmbH & Co. KG“).

## Voraussetzungen

- Windows 10/11 mit Microsoft Edge oder Google Chrome
- Zebra ZC300 mit Windows-Treiber (andere Kartendrucker mit CR80-Format funktionieren meist ebenfalls)

## Lizenz

MIT – © 2026 Stephan Beier ([stbkde](https://github.com/stbkde)). Siehe [`LICENSE.txt`](LICENSE.txt).

Enthaltene Bibliotheken (ebenfalls MIT):
- [JsBarcode](https://github.com/lindell/JsBarcode) 3.12.3 – © Johan Lindell
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 – © Kazuhiko Arase

Made with ♥ in Fulda.
