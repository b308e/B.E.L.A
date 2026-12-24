# Spesen Mobil 1.0.0 · Übergabe zur internen Abnahme

**Die Handy-PWA ist als privates Komplettpaket verfügbar.** Sie verarbeitet Belege lokal, arbeitet nach abgeschlossener Einrichtung offline und verwendet die bisherigen Ausgaben. Die Freigabe für echte Abrechnungen steht noch aus. Es gab keinen Upload, keinen Push und keine Veröffentlichung.

[Schnellstart](../START-HIER.md) · [Build und Testbefehle](../README.md) · [Datenschutz und Auslieferung](../SECURITY.md) · [Drittkomponenten](../THIRD_PARTY_NOTICES.md)

## Lieferung und Start

| Datei im Übergabeordner | Inhalt |
| --- | --- |
| `Spesen-Mobil-1.0.0-privat.zip` | Vollständiges Quellprojekt mit Originalmaske, fertiger PWA in `dist/`, OCR-Kern und deutschem Modell, Firmenlogo, beiden Vorlagen, Lizenztexten, Anleitung und Testbon. Vertraulich aufbewahren. |
| `Spesen-Mobil-1.0.0-Quellcode.zip` | Quellstand für ein privates Repository, einschließlich Lockfile, Tests und CI. Die Originaldatei muss für den regulären Neubau separat ergänzt werden. Unternehmensbezeichnungen sind weiter enthalten. |
| `Spesen-Mobil-1.0.0-SHA256SUMS.txt` | Prüfsummen beider ZIPs. Bei erneuter Erstellung mit `npm run package` liegen die Archive und `SHA256SUMS.txt` unter `release/`. |

Nach dem Entpacken des Komplettpakets im Ordner `spesen-pwa` mit `python3 tools/release.py --check` die Einzeldateien prüfen. Mit `python3 tools/serve.py` lokal starten und [die App](http://127.0.0.1:3000/) auf demselben Gerät öffnen. Dafür ist kein Paketdownload nötig. Für das Handy nur den Inhalt von `dist/` über einen eigenen, geschützten HTTPS-Ursprung ausliefern. Die Anleitung unter `Handbuch/Spesen-Mobil-Anleitung.pdf` führt durch Installation und ersten Offline-Test.

## Ausgangslage und Änderungen

Die [ursprüngliche Einzeldatei](phase-1.md) enthielt Logo und zwei Excel-Vorlagen. Sie bezog Skripte von externen Anbietern und speicherte einzelne Angaben im Browser. Die Originaldatei wurde bytegenau erhalten. Die PWA behält die manuelle Eingabe, Sprachwahl, Berechnungen, Validierung, Unterschrift, Vorschau, HTML, PDF, beide Excel-Wege und die Mailfunktion bei. Für die Sicherheitsänderungen an HTML, PDF, Excel und Mail gelten die [Prüfergebnisse aus Phase 7](phase-7.md).

- [Kamera und Bildimport](phase-4.md) bieten automatische oder manuelle Aufnahme, Eckenkorrektur, Drehung und Perspektivkorrektur. Die [lokale Texterkennung](phase-5.md) prüft unter anderem Beträge in Cent, Rabatte, Pfand und Duplikate. Die Übernahme erfordert eine Bestätigung. Artikel und Steuern helfen bei der Prüfung. Sie werden nicht zusätzlich gebucht.
- [Entwürfe](phase-3.md) verwenden IndexedDB und versionierte JSON-Sicherungen. Die bisherigen Einstellungen lassen sich im selben Browserprofil am selben Ursprung übernehmen. Bei einem Wechsel von einer lokalen HTML-Datei auf HTTPS müssen alte Stammdaten manuell übertragen werden.
- [Installation und Updates](phase-6.md) nutzen Manifest, eigene Symbole und einen Service Worker. Der Offline-Stand `4936d725dbfc9a4f874d88a1` umfasst 54 Dateien und 6.067.173 Byte. Version 1.0.0 ändert gegenüber 0.7.0 weder die Fachlogik noch das Speicherformat.
- Die [Modulaufteilung](../README.md#architektur-und-änderungen) trennt Kamera, OCR, Formular, Rechenregeln, Speicherung und Ausgaben. Stabile IDs, Zeitstempel und eine optionale Teilnehmerkennung bereiten spätere Adapter vor. Native Apps, Benutzerkonten, Synchronisierung und ein zentraler Anwendungsserver gehören nicht zu dieser Lieferung.

## Nachweise

| Prüfung | Ergebnis |
| --- | --- |
| [JavaScript](tests-logik.txt) | 29 bestanden |
| [Chromium mit den eingebetteten Originalvorlagen](tests-module.txt) | 49 bestanden |
| [Firefox 153.0 und WebKit 26.5](tests-engines.txt) | Je ein Offline-Ablauf mit Texterkennung, Entwurf, Unterschrift und vier Ausgaben bestanden |
| [Originalmaske](tests-original.txt) | 11 Referenztests bestanden |
| [Lokaler CI-Lauf](tests-ci.txt) | 41 Prüfungen mit künstlichen Vorlagen bestanden |
| Build und Abhängigkeiten | Linting und Lizenzprüfung bestanden. Neuaufbau mit leerem Projektverzeichnis und lokalem npm-Cache bytegleich. [npm audit](npm-audit-1.0.json) meldete keine bekannten Schwachstellen. Die [CycloneDX-Stückliste](../licenses/sbom.cdx.json) mit 161 Komponenten bestand die Schemaprüfung. |

Die **80 PWA-Prüfungen** sind die Summe der ersten drei Zeilen. Referenz- und CI-Läufe werden separat ausgewiesen. Verwendet wurden Linux, Chromium 156, Playwright und simulierte Touch-Eingaben. In Firefox und WebKit wurde die Erzeugung nichtleerer Dateien geprüft. Die Inhaltsvergleiche liefen in Chromium. Die lokalen WebKit-Bibliotheken sind im [Prüfbericht](phase-7.md#tatsächliche-ergebnisse) erläutert. Der GitHub-Workflow wurde nur lokal nachgestellt.

**Zusätzliche Übergabeprüfungen.** Beim Wechsel vom privaten 0.7.0-Build auf 1.0.0 in Chromium blieb der Entwurf einschließlich eines nach dem Update-Hinweis ergänzten Kommentars erhalten. Nach Schließen und erneutem Öffnen ohne Netz war der alte Cache entfernt und die Unterschrift leer. Mit dem künstlichen Testbon erkannte der lokale OCR-Kern nach Abschalten des Prüfservers TESTMARKT, den 14.12.2026 und 5,70 €. Die bestätigte Zeile blieb nach dem Neuladen erhalten. Das ist ein einzelner Testfall ohne Aussage über die Erkennungsquote bei echten Belegen.

**[Exportvergleich](vergleich.txt).** Die entpackten Inhalte beider Excel-Ausgaben stimmten bis auf die separat gezeichnete Unterschrift mit den Ausgaben der bereitgestellten Maske überein. Im HTML unterscheiden sich Signatur und zusätzliche Sicherheitsrichtlinie. Das PDF hatte dieselbe Seitenzahl und Seitengröße. Die mittlere absolute Farbabweichung betrug 0,32 je Kanal auf einer Skala bis 255. Eine separate Buchhaltungsvorlage und unabhängige Referenzexporte lagen nicht vor.

## Bibliotheken und Grenzen

Tesseract.js-Core 7.0.0 und das deutsche Modell aus tessdata_fast 4.1.0 verwenden Apache-2.0. Signature Pad 4.1.7, JSZip 3.10.1 mit MIT-Option und html2pdf.js 0.14.0 nutzen MIT. Das lokal gebaute PDF-Modul enthält unter anderem jsPDF 4.2.1 und DOMPurify 3.5.1 mit Apache-2.0-Option für DOMPurify. Der [Lizenznachweis](../THIRD_PARTY_NOTICES.md) umfasst die [npm-Pakete](../licenses/npm.md), OCR-Unterprojekte und das Handbuch. Für das reine Build-Hilfspaket `dlv` 1.1.3 fehlt der eigenständige Originalvermerk. Vor separater Weitergabe dieses Pakets beim Urheber klären. Der Build meldet veraltete Browserslist-Daten. Aktualisierungen erfordern erneute Prüfung.

**Vor realer Nutzung zu klären**

1. Android mit Chrome und iPhone mit Safari über die interne HTTPS-Adresse installieren. Kamera, verweigerte Berechtigung, Import, Flugmodus, Neustart, Update, Datensicherung und Rücksicherung auf echten Geräten prüfen. Reale Kameras, echte Kassenzettel, Safari unter iOS und eigenständige Chrome- oder Edge-Installationen wurden hier nicht getestet.
2. Beide Vorlagen in der eingesetzten Microsoft-Excel-Version mit der Buchhaltung prüfen. Excel Legacy erlaubt 14 Spesen und 11 Fahrten, die neuere Vorlage 20 und 14. Führende Nullen können verloren gehen. Unvollständige Zeilen können die Live-Summe erhöhen und in der Ausgabe fehlen. Darum alle Zeilen vervollständigen und die Vorschau prüfen. Teilen und Mailentwurf mit den verwendeten Programmen ohne echte Empfängerdaten testen.
3. Gerätezugriff, Datensicherung und Löschfristen intern regeln. Browserdaten und JSON-Dateien enthalten unter anderem die IBAN und sind auf Anwendungsebene unverschlüsselt. Belegbilder separat sichern und nach Neustart erneut unterschreiben. Die App ist eine Eingabehilfe ohne Zertifizierung als Belegarchiv. Eine verbindliche DSGVO-, GoBD- oder Lizenzfreigabe liegt nicht vor.
