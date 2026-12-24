# Phase 4 · Belege mit dem Smartphone aufnehmen

Version 0.4 ergänzt die bestehende Eingabemaske um einen lokalen Bildscanner. Beträge, Datum und Zweck trägst du weiterhin selbst ein. Die Texterkennung und die bestätigte Übernahme von Werten sind für Phase 5 vorgesehen. Die Installation als PWA und der Offline-Cache folgen in Phase 6.

## So erfasst du einen Beleg

1. **Beleg scannen** unter **2. Spesen lt. Beleg** öffnen. Lege den Bon möglichst glatt auf eine dunkle, einfarbige Fläche. Vermeide Schatten und Reflexionen. Lass rundum einen schmalen Rand sichtbar.
2. **Kamera starten** antippen und die Freigabe erteilen. Die App bevorzugt die Rückkamera und fordert ausschließlich Video an. Wenn der Browser mehrere Kameras anbietet, kannst du oben umschalten. Alternativ öffnet **Foto auswählen** eine vorhandene JPEG- oder PNG-Datei.
3. Das Smartphone ruhig halten. Der farbige Rahmen zeigt die erkannten Kanten. Bei ausreichender Qualität füllt sich der Balken und die Kamera löst aus. **Jetzt aufnehmen** funktioniert auch ohne erkannten Rand. Du kannst **Automatisch auslösen** abwählen.
4. Unter **Ausschnitt anpassen** die vier Griffe an die Papierecken ziehen. Die Lupe hilft beim Platzieren. Bei einer Tastatur bewegen die Pfeiltasten den fokussierten Griff, mit Umschalt in größeren Schritten. **Drehen** dreht um 90 Grad im Uhrzeigersinn. **Ganzes Bild** entfernt den Beschnitt. **Erkannter Rand** stellt die automatische Auswahl wieder her.
5. **Scan erstellen** richtet das Papier aus. Auf das Ergebnis tippen, um die Schrift und besonders die Zahlen vergrößert zu kontrollieren. Mit dem Zurück-Pfeil lässt sich der Ausschnitt erneut bearbeiten. Bei blassen oder farbigen Angaben die Option **Schrift verstärken (Graustufen)** versuchsweise ausschalten.
6. **Scan speichern** lädt die korrigierte PNG-Datei herunter. Mit **Original speichern** erhältst du beim Dateiimport die unveränderte Datei. Diese kann Standort- und Gerätedaten enthalten. Bei einer Kameraaufnahme erhältst du das unbeschnittene Videobild in der Arbeitsauflösung als PNG. Prüfe den Download vor dem Schließen des Scanners.
7. **Beim Ausfüllen anzeigen** setzt eine vorübergehende Lesehilfe über die Spesenzeilen. Darin kannst du bei langen Belegen scrollen. Ein neuer Beleg ersetzt die bisherige Anzeige nach Rückfrage. **Nächster Beleg** öffnet nach einer Aufnahme erneut die Kamera, nach einem Import die Auswahl. Sichere benötigte Bilder einzeln, bevor du weitergehst.

## Wenn die Aufnahme nicht gelingt

| Beobachtung | Abhilfe |
| --- | --- |
| Kamera fehlt oder Zugriff abgelehnt | Die App über HTTPS oder localhost öffnen. Kamerarechte in Browser und Betriebssystem prüfen. Andere Kamera-Apps schließen. Der Dateiimport und die manuelle Eingabe bleiben verfügbar. |
| Kamera pausiert | Bei einem Wechsel in den Hintergrund beendet die App die Liveaufnahme. Nach der Rückkehr erneut **Kamera starten** wählen. |
| Kein Rahmen oder falsche Kante | Gesamten Bon mit allen vier Ecken zeigen. Helle Tischflächen, Falten und Überlagerungen erschweren die Erkennung. Manuell auslösen und an den vier Griffen korrigieren. |
| Ähnlicher Beleg erkannt | Prüfe, ob du den Bon schon erfasst hast. Für einen weiteren legitimen Beleg **Jetzt aufnehmen** antippen. |
| Foto wird abgewiesen | Statisches JPEG oder PNG verwenden. Bei HEIC, Bewegungsfotos, sehr großen oder beschädigten Bildern eine kleinere, vollständige Kopie im unterstützten Format lokal erstellen. Die Endung zu ändern genügt nicht. |

Die [Startanleitung](../README.md#lokal-starten) beschreibt den lokalen Betrieb. Für die Kamera auf dem Smartphone ist der sichere Kontext auf diesem Gerät entscheidend. Ein per HTTP im WLAN erreichbarer Rechner gilt dort üblicherweise nicht als localhost.

## Daten und Grenzen

- Der Scanner fordert die Kamera erst nach deiner Auswahl an. Beim Aufnehmen, Wechseln der Kamera, Schließen und beim Verlassen der Seite stoppt er die Videospuren. Das gilt auch für eine Kamerafreigabe, die erst nach dem Schließen zurückkommt.
- Die Bildverarbeitung erfolgt auf dem Gerät. Die App lädt ihre Module und den Worker vom gleichen Ursprung. Es gibt keinen Upload von Belegbildern. Die Lesehilfe wird beim Entfernen, Zurücksetzen oder Verlassen der Seite freigegeben. Entwurf, JSON-Sicherung und Abrechnung enthalten keine Belegbilder.
- Für höchstens acht zuletzt zum Download oder Ablesen ausgewählte Belege hält die Seite ein grobes Helligkeitsmuster im Arbeitsspeicher. Bei Ähnlichkeit pausiert die Automatik. Ähnliche Bonlayouts können zu Fehlwarnungen führen. Stark veränderte Aufnahmen können unerkannt bleiben. Ein Entfernen der Lesehilfe allein löscht die Vergleichsmuster noch nicht. **Alles leeren** oder Neuladen löscht sie. Fachliche Vergleiche etwa anhand von Belegnummer und Betrag setzen die spätere Texterkennung voraus.
- Heruntergeladene Dateien bleiben außerhalb der App erhalten. Beachte mögliche Cloud-Synchronisierung im Downloadordner. Die Anwendung ist eine Eingabehilfe. Originalbelege gemäß den internen Vorgaben aufbewahren. Den Entwicklungsstand bis zur Sicherheits- und Geräteprüfung nur mit Testdaten verwenden.
- Die Importgrenzen betragen 16 MiB, 24 Millionen Pixel, 64 bis 10.000 Pixel pro Seite und höchstens 16 zu 1 beim Seitenverhältnis. Die App prüft die Dateisignatur, die Größenangaben im ersten MiB, die Endmarkierung und anschließend das Decodierergebnis. Animierte PNGs und Sonderformate mit angehängten Daten können nicht übernommen werden. Die Prüfung deckt nicht jede mögliche Beschädigung ab.
- Die Arbeitskopie hat höchstens vier Millionen Pixel und 2.560 Pixel je Seite. Eine unkomprimierte RGBA-Kopie braucht damit höchstens 16 MB. Für die Decodierung des Originals, Canvas, Zwischenergebnisse und den Export benötigt der Browser zusätzlich Speicher. Auf älteren Geräten können große Bilder weiterhin an Speichergrenzen stoßen.

## Umsetzung und Tests

Die Bilderkennung in `src/scan/detect.js` arbeitet auf einer Vorschau mit höchstens 384 Pixeln je Seite. Sie trennt Helligkeitsgruppen nach Otsu, sucht zusammenhängende helle Flächen, bestimmt ein Viereck aus der konvexen Hülle und prüft die vier Papierkanten. Die Automatik berücksichtigt Größe, Abstand zum Bildrand, Helligkeit, Zeichendetails und Bewegung. Sie benötigt mindestens fünf geeignete Bilder über mindestens eine Sekunde. Eine Pause über 650 Millisekunden oder deutliche Bewegung startet die Prüfung neu. Es handelt sich um Näherungswerte. Eine bestimmte Lesbarkeit lässt sich daraus nicht ableiten.

`geometry.js` und `process.js` richten das Viereck per projektiver Abbildung und bilinearer Interpolation aus. Optional wird die Schrift in Graustufen anhand des lokalen Papierhintergrunds verstärkt. Gewölbtes Papier lässt sich damit nur begrenzt korrigieren. `processor.js` übergibt die Pixeldaten an einen Modul-Worker. Bei fehlender Unterstützung läuft die Berechnung lokal im Hauptthread und kann die Bedienung kurz verzögern.

Für den begrenzten Funktionsumfang fiel die Wahl auf eigene ES-Module und Browser-APIs. OpenCV.js würde umfangreichere Bildverarbeitung und eine zusätzliche Laufzeit mitbringen. jscanify baut für die Dokumenterkennung ebenfalls auf OpenCV auf. Die gewählte Lösung benötigt kein zusätzliches WASM-Paket und keine neue Fremdlizenz. Die Wartung der Erkennung und die Prüfung auf unterschiedlichen Geräten bleiben Aufgabe des Projekts. Ein Genauigkeitsvergleich mit diesen Bibliotheken auf echten Kassenzetteln steht aus.

Die Tests verwenden ausschließlich synthetische Belege. Ein über Canvas erzeugter Videostream simuliert Bildwechsel und Freigabeereignisse. Geprüft werden unter anderem die automatische und manuelle Aufnahme, Kamerawechsel, Duplikatwarnung, Ausfall und verspätete Freigabe, die Bildkorrektur, der Import eines 12-Megapixel-Fotos mit EXIF-Drehung und der bytegenaue Originaldownload. Die Testumgebung blockiert unbekannte Webadressen. Die vorhandenen Referenztests prüfen Berechnungen, Entwurf und Exporte.

[Modultests](tests-logik.txt) · [Integrationstests](tests-module.txt) · [Exportvergleich](vergleich.txt)

Der Testlauf verwendet Chromium unter Linux mit emulierter mobiler Ansicht. Echte Kameras, Android, iOS/Safari, Firefox, Edge, physische Geräte mit wenig Speicher sowie reale Excel- und Mail-Anwendungen wurden in dieser Phase nicht geprüft. Vor der Freigabe sind insbesondere Fokus, Hoch- und Querformat, Berechtigungsdialoge, Fotoauswahl, Hintergrundwechsel und Downloads auf echten Smartphones zu testen.

## Übergabe von Version 0.4

Die [Bestandsaufnahme](phase-1.md) und die [Speicherregeln](phase-3.md) gelten weiter. Es gibt keine Änderung am Datenformat, an den fachlichen Berechnungen oder an den Excel-Vorlagen. Die 17 Modultests und 28 Integrations- und Vorlagentests bestanden. Beim Referenzvergleich stimmen beide Excel-Formate und HTML bis auf das separat gezeichnete Signaturbild überein. Das PDF hat dieselbe Seitengröße und eine mittlere absolute Farbabweichung von 0,285 je Kanal auf einer Skala von 0 bis 255. Ein Neuaufbau mit dem Lockfile und lokalem npm-Cache erzeugte denselben Inhalt von `dist`.

Die App verwendet weiterhin html2pdf.js 0.10.1 und Signature Pad 4.1.7 unter MIT sowie JSZip 3.10.1 mit der MIT-Option. Tailwind CSS 3.4.17 unter MIT wird nur beim Build genutzt. Die Lizenzdateien stehen unter `dist/vendor`. Die vollständige Sicherheits- und Lizenzprüfung einschließlich der gebündelten Komponenten steht noch aus. Der Build weist auf eine veraltete Browserslist-Datenbasis hin. Der Scanner fügt keine externe Bibliothek hinzu.

Das private Zwischenarchiv enthält die Originalmaske und interne Geschäftsvorlagen. Es ist ausschließlich für die interne Prüfung bestimmt. Vor einer Veröffentlichung sind Zugriffsrechte, Vorlagen und Metadaten gesondert zu prüfen. Der [Start im entpackten Projektordner](../README.md#lokal-starten) benötigt nur Python 3.
