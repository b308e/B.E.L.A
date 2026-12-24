# Phase 1 · Bestandsaufnahme für die Smartphone-PWA

Grundlage sind der Projektauftrag und die 219.548 Byte große HTML-Datei. Der lokale Git-Stand in `/workspace/spesen-original-lokal` trägt die Markierung `v0.1-original` (ca67b0f). In der Arbeitskopie liegt die Maske unter `original/` und wird von Git ignoriert. `sha256sum -c original/SHA256SUMS` prüft die Identität. Das Originalarchiv bleibt privat und getrennt. Es wurde nichts veröffentlicht.

## Bedienung und Daten

- Responsive Tailwind-Oberfläche mit blauem Firmenlogo, hell/dunkel/automatisch, Sprachwahl DE/EN/RU, Ansichtsbreiten automatisch, mobil (max. 430 px) und Desktop. Vorschau, Ausdruck und Mailtext sind deutsch. Das bestehende Menü bleibt erhalten. Zielgerät ist das Smartphone.
- Name, IBAN, Standort (Stuttgart, Ludwigsburg, Esslingen), Einreichdatum, Klarname (optional vom Namen übernommen), Unterschrift per Canvas und mindestens eine gültige Position sind für die Ausgabe erforderlich. Der Kommentar ist optional. Vorschau ohne Pflichtprüfung. Die IBAN wird lediglich auf Vorhandensein geprüft.
- Spesen mit Datum und getrimmtem Zweck werden übernommen. Betrag leer ergibt 0. Die editierbare Belegnummer startet bei 1 und folgt dem höchsten mit parseInt gelesenen Zahlenanfang. Fahrten benötigen Datum sowie mindestens Ort, Firma/Veranstaltung oder einen Kilometerwert ungleich 0. Beide Listen sind einzeln nach ISO-Datum sortiert. Zeilen sind hinzufügbar und löschbar.
- Die Anzeige addiert alle eingegebenen Beträge und Kilometer. Export und Vorschau filtern vorher die Zeilen. Fahrten kosten 0,30 €/km. Anzeige mit zwei Nachkommastellen und Komma. Das neuere Excel-Format rundet Fahrtkosten je Zeile, die übrigen Ausgaben multiplizieren die Gesamtkilometer. Das Formular sieht ganze Kilometer vor.
- localStorage nutzt den Präfix `spesen_` und die Schlüssel `name, iban, standort, zwecke_history, lang, theme, view, sbname, sbmail, mailfmt, sendmode`. Vorschau und Export merken sich bis zu 60 unterschiedliche Zwecke. Reset löscht Positionen, Klarname, Kommentar und Signatur, behält Stammdaten, Verlauf und Einstellungen. Entwürfe und Signatur gehen beim Neuladen verloren. Kein allgemeiner Import oder Backup.
- Die Versandart ist wählbar. Automatik bevorzugt auf Touchgeräten mit passender API Web Share, sonst EML. Bei nicht teilbarem Dateityp sind Download mit mailto oder ein EML-Entwurf möglich. Der Teilen-Dialog garantiert keinen vorbelegten Empfänger. Kein automatischer Versand.

## Exportvertrag

Vorschau, HTML-Einzeldatei und gerastertes A4-PDF nutzen dieselbe Tabelle mit mindestens zehn Spesen- und sechs Fahrtzeilen sowie eingebettetem Logo und Signatur. Die Excel-Ausgaben ändern Blatt 1 und das Signaturbild (400 × 96). Zu viele Zeilen führen zum Abbruch mit Hinweis.

| Feld | Excel | Excel Legacy |
|---|---|---|
| Name, IBAN, Standort | C7, C8, C9 mit E9/G9/I9 | C2, C6, X in D4/F4/H4 |
| Einreichdatum | C11, Verweis H64 | I55 |
| Spesen, Spalten A/B/G/I | 15–34 (20) | 13–26 (14) |
| Fahrten, Datum/Ort/Firma | A/B/D 39–52 (14) | A/B/D 34–44 (11) |
| km und Fahrtkosten | H und I, H53/I53 | I, I45/I47 |
| Spesensumme und Gesamt | I35, H56 | I28, I50 |
| Klarname, Kommentar | C64, A59 | E58, A60/A61 |

Die 27 bzw. 5 Vorlagenformeln werden bis auf TODAY() für das feste Einreichdatum übernommen. Legacy setzt für den Kommentar den Umbruchstil 59. Die eingebettete Legacy-Fassung wurde bereits für die Maske angepasst. Separate Buchhaltungsvorlage und unabhängige Referenzexporte fehlen. Die Tests vergleichen mit dem übergebenen Bestand. Eine Excel-Freigabe durch die Buchhaltung steht aus.

## Risiken und Folgearbeiten

1. **Abweichende Beträge.** Eine Zeile mit 9,99 € ohne Datum und Zweck erhöht die Live-Summe, in der Vorschau fehlen 9,99 €. Der Referenztest hält diese Abweichung ausdrücklich fest. Vor einer fachlichen Änderung entscheiden, ob unvollständige Zeilen gewarnt oder blockiert werden sollen. HTML-Minimum und Schrittweite sind wegen novalidate und eigener Buttons nicht verbindlich geprüft. Geldwerte verwenden Gleitkommazahlen. Ziffernfolgen wie 007 werden in Excel zu 7, sehr lange Nummern können Präzision verlieren. Das voreingestellte Datum basiert auf UTC.
2. **Privatsphäre.** Name, IBAN und Verlauf verbleiben lesbar im Browser. Bei Wechsel von file:// zu HTTPS oder zwischen Domains kann die neue App alte Daten nicht automatisch lesen. Vor einer Migration einen eigenen Transferweg und Sicherung vorsehen. Auf gemeinsamen Geräten reicht Reset zum Löschen nicht aus.
3. **Vorlagen und Rechte.** Beide Arbeitsmappen enthalten Metadaten. Legacy enthält Autorenfelder, Druckereinstellungen und weitere Office-Daten. Beide enthalten Firmenmaterial. Keine externen Beziehungen in den geprüften XLSX-Beziehungsdateien. Berechtigungen und Metadaten vor jeder Weitergabe prüfen. Auch erzeugte Exporte können diese Angaben enthalten. Privates Repository empfohlen.
4. **Laufzeit und Eingaben.** Das Original lädt Tailwind ohne Versionsbindung, html2pdf.js 0.10.1, Signature Pad 4.1.7 und JSZip 3.10.1 von fremden Servern ohne Integritätsprüfung. Keine restriktive CSP, kein Manifest oder Service Worker. Ausfall von Signature Pad kann die Initialisierung stoppen. Die Zeilenfunktionen interpolieren Parameter direkt in HTML. Vor OCR oder Import nur über sichere Feldwerte befüllen. Exporttexte werden überwiegend maskiert, Excel-Texte als inlineStr geschrieben. Keine pauschale Sicherheitseinstufung. Lizenzen und Schwachstellen vor Auslieferung separat prüfen.
5. **Mobilgeräte.** Gerätespeicher bei langen PDFs, Drehung mit Unterschrift, Teilen und Downloads auf echten Telefonen bleiben zu prüfen. Kamera, OCR, Installation und Offline-Updates gehören in spätere Phasen.

## Referenzprüfung

Siehe [Testprotokoll](tests-original.txt). Chromium mit Touch-Emulation, 390 × 844 CSS-Pixel, DPR 2, deutsche Locale, Breitenprüfung bei 320/360/390/430. Synthetischer Fall mit 12,34 € + 0,66 € und 15 km ergibt 17,50 €. Die Browseranfragen werden lokal beantwortet. Das belegt keine Offlinefähigkeit des Originals. PDF-Prüfung umfasst A4-Abmessungen und nicht leere Seiten. EML wird lokal ausgewertet. Kein Versand, keine realen Geräte, kein Safari/iOS, Android oder Microsoft Excel getestet.
