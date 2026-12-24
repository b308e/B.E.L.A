# Sicherheit und Datenschutz

Spesen Mobil ist eine interne Eingabehilfe. Dieser Stand hat keine Produktionsfreigabe. Die Software übernimmt keine revisionssichere Belegarchivierung. Eine DSGVO- oder GoBD-Konformität ist nicht festgestellt. Verantwortliche müssen unter anderem Zugriffsrechte, Zweckbindung, Aufbewahrung, Löschung und zulässige Übertragungswege im eigenen Betrieb klären.

## Meldung eines Problems

Eine Beobachtung vertraulich an die intern für die App zuständige Person geben. Version, Browser, Betriebssystem und möglichst einen künstlichen Testfall angeben. Echte Belege, Entwürfe, IBAN, Unterschriften und Unternehmensdateien aus Beispielen, Screenshots und Protokollen entfernen. Bis zur Klärung einer möglichen Offenlegung die Nutzung auf dem betroffenen Gerät aussetzen und den betrieblichen Meldeweg verwenden.

## Speicherorte und Datenflüsse

| Daten | Ort und Dauer | Kontrolle |
| --- | --- | --- |
| App, Logo und beide Vorlagen, OCR-Dateien | Cache Storage des Browsers. Für Updates kurzzeitig zwei Versionen. | Die App entfernt alte Caches nach Aktivierung. Zum Entfernen aller Kopien Websitedaten löschen und installierte App entfernen. |
| Name, IBAN, Standort, Mail-Einstellungen, Verlauf, Entwurf, frühere Sicherung | IndexedDB `spesen-mobil`, Store `state` im jeweiligen Browserprofil. Lokale Altdaten aus `localStorage` bleiben zur Übernahme erhalten. | Unter **Entwurf & Sicherung** die lokalen Daten löschen. **Alles leeren** setzt das Formular zurück und lässt gespeicherte Einstellungen bestehen. |
| Fotos, Bildvergleiche und OCR-Rohtext | Arbeitsspeicher, Canvas, lokale Worker und temporäre Objekt-URLs. Bestätigte Werte gelangen in den Entwurf. Die Lesehilfe und vorübergehende Vergleichsmuster können bis zum Zurücksetzen oder Neuladen bestehen. | Scanner schließen, Lesehilfe entfernen, bei Bedarf neu laden. Bereits auf dem Gerät vorhandene Originalfotos bleiben erhalten. |
| Unterschrift | Arbeitsspeicher während der Sitzung sowie ausgewählte Exportdateien. | Beim Neustart erneut unterschreiben. Die JSON-Sicherung enthält kein Unterschriftsbild. |
| JSON, Bilder, HTML, PDF, Excel, EML | Nach Nutzeraktion im Downloadbereich oder ausgewählten Zielprogramm. Bilder im Originalformat können EXIF-Metadaten enthalten. | Separat schützen, aus externen Ablagen entfernen und Synchronisierung, Backups, Papierkorb und Aufbewahrungspflichten beachten. |
| Weitergabe | Nach ausdrücklicher Bedienung über Systemdialog, Datei oder Mailprogramm. Die App hat keinen eigenen Versanddienst. | Empfänger, Anhänge und Freigabeziel prüfen. Bei `mailto` können Betreff und Nachricht in System- oder Browserprotokollen auftauchen. |

**Speicher ist lokal und unverschlüsselt.** Verwende separate, gesperrte Geräteprofile und Geräteverschlüsselung. Andere Anwendungen desselben Web-Ursprungs können grundsätzlich denselben Browserspeicher lesen. Unterordner bilden keine Sicherheitsgrenze. Ein Benutzerwechsel auf gemeinsam genutzten Geräten oder eine Sperre am Server entfernt keine bereits zwischengespeicherten Dateien. Bei Verlust des Geräts kann eine weiter benutzbare Offline-Kopie bestehen. Browser und installierte App können getrennte Datenspeicher haben. Bevor du Websitedaten löschst, prüfe die Sicherung aller betroffenen Anwendungen und schließe andere Tabs.

Die App lädt statische Dateien und prüft auf Updates beim eigenen Server. Es gibt keine Telemetrie, keine externen Schriften und keinen externen OCR-Dienst. Ein Webserver oder vorgeschalteter Zugangsschutz kann IP-Adresse, Zugriffszeit und angeforderte Pfade erfassen. Keine persönlichen Angaben in URLs eintragen. Das Öffnen des Kameradialogs fordert erst nach Bedienung den Kamerazugriff an. Eine vom Browser gespeicherte Berechtigung kann die erneute Rückfrage überspringen.

## Auslieferung

Nur `dist` auf einem zugriffsgeschützten, separaten HTTPS-Ursprung bereitstellen. Quellordner, Zwischenarchive, Originalmaske und Entwicklungsserver privat halten. Keine fremden Uploads oder Skripte auf demselben Ursprung zulassen. Das Deployment muss einen vollständigen Build ohne nachträgliche Skript- oder Inhaltsänderung ausliefern. Ein vertrauenswürdiger Server ist Voraussetzung. Ein kompromittierter Host kann auch Prüfsummen und Service Worker ändern.

`python3 tools/serve.py` dient der lokalen Prüfung und bindet nur an 127.0.0.1. Die Funktion `headers` zeigt die getestete Zuordnung der folgenden HTTP-Antwortheader. Beim professionellen Hosting diese Regeln serverseitig setzen. Weiterleitungen auf eine Login-Seite dürfen keine Ersatzantwort für JS-, Modell- oder Vorlagendateien liefern.

```http
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: no-referrer
Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=(), usb=()
Cross-Origin-Resource-Policy: same-origin
Cache-Control: no-store
```

Der explizite Offline-Cache des Service Workers funktioniert auch bei deaktiviertem HTTP-Cache. JavaScript mit `text/javascript` oder `application/javascript`, CSS mit `text/css`, das Manifest mit `application/manifest+json`, WASM mit `application/wasm` und das Modell mit `application/octet-stream` ausliefern. Für ausschließlich per HTTPS betriebene Hosts nach Prüfung der gesamten Domain zusätzlich HSTS erwägen. Lokale Entwicklung und echte TLS-Konfiguration sind getrennt zu prüfen.

### Richtlinien für Dokument und Worker

Das Startdokument enthält eine Meta-CSP. Der HTTP-Header ergänzt den Schutz vor Einbettung. Folgende CSP gilt für `/` und `index.html` relativ zum App-Verzeichnis.

```http
Content-Security-Policy: default-src 'none'; base-uri 'none'; object-src 'none'; form-action 'none'; script-src 'self'; script-src-attr 'none'; worker-src 'self'; connect-src 'self'; manifest-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src blob:; frame-src 'none'; frame-ancestors 'none'
```

Für `service-worker.js` und `src/scan/worker.js` diesen eigenen Header setzen.

```http
Content-Security-Policy: default-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'self'; script-src 'self'; frame-ancestors 'none'
```

Nur `src/ocr/worker.js` benötigt die Freigabe zum Kompilieren des lokalen WebAssembly-Kerns.

```http
Content-Security-Policy: default-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'self'; script-src 'self' 'wasm-unsafe-eval'; frame-ancestors 'none'
```

Für übrige Dateien verwendet der Prüfserver `default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`. Eine allgemeine zweite, strengere CSP auf allen Antworten würde auch die notwendigen Ausnahmen blockieren. Worker mit eigener URL erhalten die Dokument-CSP nicht automatisch. Ein einfacher statischer Server ohne Header liefert nur einen Teil des Schutzes. Bei Wechsel von einem solchen Server zu der gehärteten Konfiguration auch einen neuen Build mit neuer Revision bereitstellen, damit bereits gespeicherte Worker-Antworten ersetzt werden.

- Inline-Stile sind für die bisherige Tabellenformatierung, CSS-Injektion der Vorschau und den PDF-Renderer erlaubt. Es gibt keine Freigabe für Inline-Skripte, JavaScript-Strings oder externe Skriptquellen. Fremdbibliotheken enthalten einzelne ältere Fallbacks für dynamische Auswertung. Für die geprüften Abläufe waren diese nicht nötig. Die CSP untersagt ihre Ausführung.
- Lokale Bilder aus Canvas, Signaturen, Logo und Belegansicht benötigen `data:` und `blob:` als Bildquellen. Die HTML-Exportdatei enthält eine eigene restriktive Meta-CSP für eingebettete Bilder und Formatierung. Sie lässt keine Skripte und keine Netzwerkanfragen zu.
- Alle Daten aus OCR und Import gelten als unvertrauenswürdig. Die Tabellenansicht maskiert die Werte vor der einzigen gemeinsamen HTML-Einfügung. Bildquellen für die Tabelle sind auf eingebettete PNGs beschränkt. Textwerte für Excel werden XML-maskiert und als Textzellen geschrieben. Bestehende Formeln der geprüften Vorlagen bleiben bis auf das vorgesehene feste Einreichdatum erhalten. Die Integritätsprüfung des Browsers weist geänderte Vorlagen bereits vor dem ZIP-Lesen ab.
- Die Dateiprüfung begrenzt Bilder auf JPEG und PNG bis 16 MiB und 24 Megapixel. JSON-Sicherungen haben maximal 2 MiB und je 500 Zeilen pro Kategorie. Der OCR-Worker hat ein Zeitlimit von 90 Sekunden. Trotz dieser Grenzen können sehr große oder beschädigte Eingaben ein schwaches Gerät belasten. Die Grenzen des Browserspeichers, der Geräte- und Dateidecoder bleiben relevant.

## Prüfen und weitergeben

Vor dem Einsatz mit realen Daten auf den vorgesehenen Geräten Kamera, Texterkennung, Updates, Wiederherstellung, Unterschrift, Ausdruck, beide Excel-Dateien sowie den Mail- und Teilen-Dialog mit Testdaten abnehmen. Die historischen fachlichen Besonderheiten stehen in der [Bestandsaufnahme](docs/phase-1.md). OCR-Vorschläge immer mit dem Beleg vergleichen.

Für die Versionsverwaltung ein privates Repository verwenden. Eine Freigabe für Arbeitgebercode, Geschäftstexte, Marken, Standortnamen und Vorlagen gesondert klären. Die Original-HTML-Datei, `dist`, private ZIPs, Downloads und Testausgaben bleiben vom Git-Index ausgeschlossen. Vor einem Upload auch Git-Historie, Metadaten und die Rechte von CI-Diensten prüfen. Keine echten Geschäftsdaten als CI-Secrets, Artefakte oder Testfälle verwenden. Es wurde keine neue Lizenz für den eigenen Quellcode festgelegt.
