# Phase 5 · Deutsche Texterkennung für Kassenbons

**Version 0.5** führt von der Aufnahme zur bestätigten Spesenzeile. Der frühere Aufbau mit manueller Eingabe, Unterschrift und den beiden Excel-Vorlagen bleibt erhalten. Der Scanner ist eine Eingabehilfe. Ein korrekt gelesener Betrag allein belegt weder die Richtigkeit noch die Erstattungsfähigkeit einer Ausgabe.

## Bedienung

1. Im Abschnitt **Spesen lt. Beleg** auf **Beleg scannen** tippen. Nimm einen Bon auf oder wähle ein JPEG oder PNG aus. Kontrolliere die vier Ecken, drehe die Schrift bei Bedarf nach oben und wähle **Scan erstellen**.
2. Tippe auf **Text erkennen**. Die App startet dafür einen lokalen Web Worker. Der Fortschritt wird angezeigt. **Abbrechen** führt zum Scan zurück. Das Formular bleibt unverändert.
3. Vergleiche die Vorschläge unter **Angaben prüfen** mit dem Bild unter **Scan ansehen**. Bei blassem Thermopapier kann es helfen, die Graustufenverstärkung beim Zuschnitt abzuschalten und den Scan neu zu erstellen.
4. Bearbeite die vier Felder direkt. Alternativ kannst du unter **Erkannter Text** mit **Text korrigieren** einzelne Zeilen berichtigen und mit **Neu prüfen** den Bon erneut auswerten. Felder, die du bereits selbst bearbeitet hast, behalten dabei ihren Wert. Bei einem korrigierten Gesamtbetrag deshalb auch den Eurobetrag kontrollieren.
5. Mit **Scan speichern** kannst du eine PNG-Kopie herunterladen. Für die unveränderte Importdatei gehe mit dem Pfeil zurück und tippe auf **Original speichern**. Diese Datei kann Orts- und Gerätedaten enthalten. Zurück zur Prüfung gelangst du ohne erneute Texterkennung.
6. **Als Spese übernehmen** bestätigt eine Spesenzeile. **Übernehmen und weiter scannen** bestätigt ebenfalls und öffnet anschließend wieder die Kamera oder Bildauswahl. Ein Wechsel zum nächsten Beleg verwirft die Bilddaten der vorherigen Aufnahme. Prüfe bei Bedarf vorher deinen Download.

## Welche Daten die App übernimmt

| Feld im Formular | Vorschlag und Prüfung |
| --- | --- |
| Zweck / Beschreibung | Ein möglicher Händlername aus dem Kopf des Bons. Ersetze ihn bei Bedarf durch den tatsächlichen Ausgabezweck. |
| Datum | Deutsches Kalenderdatum. In der Prüfung sind z. B. `14.12.2026`, `14122026` und `2026-12-14` möglich. Zweistellige Jahreszahlen auf dem Bon werden als 20xx vorgeschlagen und markiert. Unmögliche Daten bleiben offen. |
| Betrag in EUR | Eine eindeutig beschriftete Endsumme bei erkannter Euro-Währung. Bei fehlender Währung, Fremdwährung oder widersprüchlichen Endsummen bleibt das Feld leer. Eine Umrechnung erfolgt nicht. Dezimalkomma oder Dezimalpunkt und bis zu zwei Nachkommastellen sind zulässig. |
| Belegnummer | Die laufende Nummer des Formulars ist voreingestellt. Die gedruckte Bonnummer kannst du gezielt antippen oder selbst eintragen. Im Entwurf bleiben führende Nullen erhalten. Beide Excel-Vorlagen behandeln reine Ziffernfolgen wie bisher als Zahlen. Dadurch können führende Nullen oder Stellen langer Nummern verloren gehen. |

Die Übernahme verlangt ein gültiges Datum, einen Zweck und einen geprüften, nichtnegativen Betrag. Eine Nummer bleibt optional. Bereits begonnene und wiederhergestellte Zeilen bleiben unverändert. Nur eine neu erzeugte, unberührte letzte Leerzeile kann wiederverwendet werden. Ansonsten wird eine neue Zeile hinzugefügt. Das Datenformat der [Entwürfe und Sicherungen](phase-3.md) bleibt unverändert.

## Was die Hinweise bedeuten

- **Unsicher** markiert u. a. niedrige Erkennungssicherheit eines Wortes, Kurzjahre und Nummern, die nur mit einem Rautezeichen abgetrennt sind. In der Textansicht sind betroffene Zeilen gelb hinterlegt. Auch unmarkierte Angaben können falsch sein.
- **Positionen und Steuern** zeigt erkannte Artikel, Mengen, Einzelpreise, Rabatte, Pfand und ausgewählte Steuerzeilen zur Kontrolle. Diese Einträge werden weder einzeln gebucht noch zusätzlich zum Endbetrag addiert. Ein eindeutig als Rabatt benannter positiver Wert wird für den Abgleich als Abzug behandelt und als unsicher markiert. Negative Positionen sind möglich. Eine negative Endsumme passt nicht in das bisherige Betragsfeld mit der Untergrenze null und wird nicht automatisch umgedreht.
- **Summenabgleich** vergleicht die Summe der erkannten Positionen mit dem eingegebenen Eurobetrag. Bei Abweichungen kontrolliere fehlende Artikel, Rabatte und Pfand. Ohne eindeutige Endsumme wird weder der größte Zahlenwert noch ein Karten-, Bar- oder Rückgeldbetrag als Ersatz eingesetzt.
- **Mögliches Duplikat** erscheint bei ähnlichem Bild oder bei gleicher Kombination aus Datum, Centbetrag und Zweck oder Belegnummer im Formular. Nach einer zusätzlichen Bestätigung bleibt eine legitime weitere Ausgabe möglich. Geänderte Beschreibungen, andere Nummern oder Bilder können den Vergleich beeinflussen.
- **Fehlende Erkennung** lässt sich durch manuellen Eintrag, erneute Aufnahme oder **Beim Ausfüllen anzeigen** überbrücken. Beim Ausfall des Sprachmodells gibt es keinen Wechsel auf einen externen Anbieter.

## Technik, Datenfluss und Grenzen

Die App verwendet den LSTM-Kern von Tesseract.js 7.0.0 und das deutsche Modell von tessdata_fast 4.1.0, jeweils unter Apache-2.0. Der Kern meldet die Engine-Version 5.1.0-288-g2a9c1. Die kompakte Ganzzahlvariante des Modells und der Kern ohne vorausgesetzte SIMD-Erweiterungen halten die Zahl der mitzuliefernden Dateien klein. Der eigene Worker verwendet direkt die WASM-Schnittstelle des Kernpakets. Damit kann die App eine laufende Erkennung samt Speicher beim Abbruch beenden. Ein Leistungsvergleich auf realen Mobilgeräten steht aus. Die Bedienoberfläche ist auf Deutsch, Englisch und Russisch verfügbar. Das OCR-Modell liest Deutsch.

- Die Bildkorrektur ist in [Phase 4](phase-4.md) beschrieben. Nur das daraus erzeugte PNG gelangt zur Erkennung. Die App fordert die Laufzeitdateien aus `vendor/ocr/` über die eigene Webadresse an. PDF-, HTML- und Excel-Export enthalten keine Bonbilder oder Rohtexte. Bestätigte Feldwerte einschließlich des Zwecks werden wie normale Eingaben gespeichert und ausgegeben. Ein Zweck kann beim Export oder in der Vorschau im bisherigen Zweckverlauf landen.
- Das Modell ist im Quellprojekt und im Build enthalten. Originalquelle ist [deu.traineddata](https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/deu.traineddata), SHA-256 `19d219bbb6672c869d20a9636c6816a81eb9a71796cb93ebe0cb1530e2cdb22d`. Der Build prüft zusätzlich die Hashes des JavaScript-Moduls und der WASM-Datei. npm-Pakete sind im Lockfile fixiert. [Drittkomponenten und Lizenzen](../THIRD_PARTY_NOTICES.md)
- Eine Erkennung ist auf 90 Sekunden, 400 Textzeilen und 512 Zeichen pro Zeile begrenzt. Die App beendet den Worker nach jeder Erkennung. Fotos, Textergebnisse und Zwischenstände werden beim Schließen verworfen. Die separat gewählte Lesehilfe und die bis zu acht Bildvergleichsmuster sind vorübergehend bis zum Entfernen bzw. Zurücksetzen oder Neuladen vorhanden. Für Archivierung, Belegsicherung und mögliche Synchronisierung des Downloadordners gelten die internen Vorgaben.
- Beträge werden im Belegparser und beim Summenabgleich in ganzen Cent verarbeitet. Für die Übergabe erzeugt die App eine Dezimalzeichenkette für das bestehende Zahlenfeld. Die bisherigen Rundungen und Unterschiede zwischen Formular und Export sind in der [Bestandsaufnahme](phase-1.md) beschrieben. Das Format der Excel-Vorlagen bleibt gleich.
- Die Erkennung geht von einem aufrecht stehenden Bon mit zusammenhängendem Text aus. Unbekannte Bezeichnungen, mehrere Spalten, mehrere Belege auf einem Foto, stark geknicktes Papier und handschriftliche Angaben können zu Fehlzuordnungen führen. Die Anwendung trifft keine steuerliche Entscheidung. Es gibt keine zugesicherte Erkennungsquote.

## Sicherheitsprüfung und PDF

Bei der Abhängigkeitsprüfung des bisherigen Stands meldete npm für html2pdf.js und DOMPurify hohe sowie für jsPDF kritische Hinweise. Das vorgefertigte Bundle von html2pdf.js 0.14.0 enthält noch ältere Komponenten. Deshalb erstellt der Build die Browserdatei aus den Paketquellen mit jsPDF 4.2.1 und DOMPurify 3.5.1. Die für die ursprüngliche Darstellung verwendete html2canvas-Version 1.0.0 bleibt fixiert. Mit Version 1.4.1 wurde bei der Sichtprüfung Text angeschnitten.

Der [npm-Prüfbericht](npm-audit-0.5.json) für das verwendete Lockfile enthält zum Prüfzeitpunkt keine gemeldeten Schwachstellen. Die Prüfung deckt eingebettete native Komponenten, WASM und Sprachdaten nur eingeschränkt ab. Sie ersetzt die vollständige Sicherheits- und Lizenzprüfung in Phase 7 nicht. Die private Originalmaske im ZIP enthält weiterhin die früheren Bibliotheksverweise. Für den Test nur den Ordner `dist` bereitstellen.

## Teststand und Übergabe

[Startanleitung](../README.md#lokal-starten) · [Modultests](tests-logik.txt) · [Browsertests und Vorlagen](tests-module.txt) · [Exportvergleich](vergleich.txt)

Die 27 Modultests und die 35 Browser- und Vorlagentests bestanden. Beim Referenzvergleich waren Excel, Excel Legacy und HTML bis auf die separat gezeichnete Unterschrift gleich. Das PDF behielt die Seitengröße und Seitenzahl. Die mittlere absolute Farbabweichung betrug 0,285 je Kanal auf einer Skala von 0 bis 255. Ein Neuaufbau mit dem Lockfile und lokalem npm-Cache erzeugte einen bytegleichen Build. Der Build weist auf eine veraltete Browserslist-Datenbasis hin.

Die Testumgebung nutzt Chromium unter Linux mit emulierter mobiler Ansicht. Ein Canvas erzeugt künstliche Kassenbons und Videobilder. Die OCR läuft mit dem tatsächlich ausgelieferten Modell. Die Tests prüfen unter anderem die Erkennung von 5,70 EUR aus vier Positionen, manuelle Korrekturen, widersprüchliche Eingaben, Mehrfacherfassung, Abbruch, ein fehlendes Modell und die sichere Textausgabe in HTML und Excel Legacy. Unbekannte Webanfragen gelten als Fehler.

Echte Geräte und Kassenzettel, iOS/Safari, Android, Firefox, Edge, physische Kameras, echte Excel-Versionen und Mailprogramme wurden nicht geprüft. Die Paketierung ist ein interner Zwischenstand. Installation, Offline-Cache und Updates folgen in Phase 6. Bis zur Freigabe mit Testdaten arbeiten. Keine Veröffentlichung des privaten Zwischenarchivs.
