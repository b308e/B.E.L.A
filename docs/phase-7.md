# Phase 7 · Sicherheits- und Qualitätsprüfung

**Spesen Mobil 0.7.0** bleibt eine interne Smartphone-PWA. Vor der Prüfung war die App bereits offlinefähig. Das Startdokument hatte noch keine festgelegte Inhaltssicherheitsrichtlinie. Beim ersten Aufruf vor Übernahme durch den Service Worker konnten die Vorlagen ohne eigene Integritätsprüfung in den Excel-Export gelangen. Für das vollständige Projekt fehlten zudem ein gemeinsamer Lizenznachweis und ein CI-Lauf ohne Originalmaske.

[Start und Installation](../README.md) · [Datenflüsse und HTTP-Header](../SECURITY.md) · [Lizenzen](../THIRD_PARTY_NOTICES.md) · [Stückliste](../licenses/sbom.cdx.json) · [Änderungen](../CHANGELOG.md)

## Änderungen an der Anwendung

- **Ausführung im Browser.** Skripte und Worker dürfen nur vom eigenen Ursprung geladen werden. Die Hauptseite sperrt Inline-Skripte, dynamische JavaScript-Auswertung, fremde Verbindungen und Formularübermittlungen. Die geprüfte Serverkonfiguration erlaubt allein dem OCR-Worker die Kompilierung des WASM-Moduls. Der Browser blockierte beide absichtlich unzulässigen Testaktionen. Die Testumgebung prüft auch unerwartete CSP-Verstöße. Die Wartebedingungen der automatisierten Tests laufen außerhalb der App, weil eine Hilfsfunktion von Playwright mit der strikten CSP kollidierte.
- **Export.** Der Browser prüft beide Excel-Vorlagen per SHA-384 vor dem Einlesen. Auch ein gültiges ZIP mit nachträglich angehängten Bytes wird verworfen. Testwerte mit `=`, `+`, `-`, `@`, XML-Fragmenten und Sonderzeichen blieben Text. Die HTML-Datei besitzt eine eigene CSP. Die Vorschau entfernt ihre Tabelle beim Schließen und die PDF-Ausgabe räumt das temporäre Element auch bei Fehlern auf. Als Bilder gelangen nur eingebettete PNGs in die Tabelle.
- **Eingaben.** Ungültige Unicode-Zeichen aus Sicherungen werden abgelehnt. Vollständige Zeichen einschließlich Emoji bleiben erhalten. Die Mailfunktion akzeptiert eine einzelne übliche Adresse. Anzeigenamen, Adresslisten und Sonderformen mit reservierten Trennzeichen werden abgewiesen. Bei Fehlern bleibt das Korrekturfeld geöffnet. Es erfolgte kein realer Versand.
- **Verfügbarkeit.** 54 Dateien mit insgesamt rund 6,1 MB werden für den Offlinebetrieb vorbereitet. Die zusätzliche Datei enthält die Integritätswerte der Vorlagen. Version 1 des Entwurfs und der JSON-Sicherung bleibt unverändert. Berechnungen, Rundung, Auswahl der Zeilen und die Legacy-Zuordnungen wurden beibehalten.

## Tatsächliche Ergebnisse

| Prüfung | Ergebnis |
| --- | --- |
| [Modultests](tests-logik.txt) | 29 bestanden |
| [Chromium und Originalvorlagen](tests-module.txt) | 49 bestanden |
| [Firefox 153.0 und WebKit 26.5](tests-engines.txt) | Zwei zusätzliche Abläufe bestanden |
| [Lokaler CI-Lauf mit Testdaten](tests-ci.txt) | 41 Prüfungen bestanden. Sie überschneiden sich mit den Chromium-Tests und werden nicht erneut gezählt. |
| [Ausgabevergleich](vergleich.txt) | Beide Excel-Dateien und HTML wie unten beschrieben geprüft. PDF mit identischer Seitenzahl und Größe. |
| [npm audit](npm-audit-0.7.json) | Für diesen Stand keine registrierten Schwachstellen gemeldet. |
| Build und Nachweise | Linting, Lockfile- und Lizenzprüfung bestanden. Neuaufbau mit lokalem npm-Cache bytegleich. Die Originalmaske stimmt mit ihrem gespeicherten SHA-256-Wert überein. |

Die 80 Prüfungen setzen sich aus den ersten drei Zeilen zusammen. Die Browser liefen unter Linux mit künstlichen Daten. Der umfassende Lauf verwendete Chromium 156.0.8078.79 und die privaten Originalvorlagen. In Firefox und WebKit prüfte jeweils ein eigener Ablauf den Start über localhost, das erneute Öffnen nach Abschalten des Servers, den gespeicherten Entwurf, den ersten Bildimport, die Erkennung von 5,70 Euro am 14.12.2026, die Bestätigung, eine synthetische Unterschrift und die Erzeugung von HTML, PDF und beiden Excel-Formaten. Dort wurde die Dateigröße überprüft. Die detaillierte Inhaltsprüfung erfolgte in Chromium.

Die Zusatzbrowser stammen aus den zu Playwright 1.62.0 gehörenden Linux-Builds. Fehlende WebKit-Bibliotheken wurden aus dem signierten Debian-Verzeichnis in einen temporären Pfad geladen und auf Ladbarkeit geprüft. Der automatische Systempfadcheck von Playwright wurde für diesen Zusatzlauf übersprungen, weil er die lokalen Bibliotheken nicht vollständig erkannte. Keine Browser oder Systembibliotheken sind Bestandteil des ZIP.

### Exportvergleich mit der Originalmaske

Bei den synthetischen Testfällen waren die entpackten Inhalte beider Excel-Formate bis auf die separat gezeichnete Unterschrift gleich. Auch Zellformate und Vorlagenformeln wurden geprüft. Wie im Original ersetzt ein festes Einreichdatum die jeweilige TODAY-Formel. Der HTML-Text stimmt nach getrenntem Vergleich der neuen Sicherheitsrichtlinie und Ausklammern des Signaturbildes überein. Die mittlere absolute PDF-Farbabweichung betrug 0,32 je Kanal auf einer Skala bis 255. Verwendet wurden die eigenständigen Poppler-Werkzeuge 26.05.0. Ältere Prüfberichte mit einem anderen PDF-Renderer sind dafür kein direkter Vergleichswert.

## Abhängigkeiten und CI

Die [npm-Tabelle](../licenses/npm.md) dokumentiert 135 verschiedene Paketversionen aus 136 Lockfile-Einträgen. Der Lizenzabgleich verwendet die Dateien in den Paketen. Abweichungen wie die fehlende eigenständige Lizenzdatei des Build-Hilfspakets dlv sind in den [Hinweisen](../THIRD_PARTY_NOTICES.md#prüfung-der-quellen-und-sonderfälle) erklärt. Die Stückliste mit 161 Einträgen wurde lokal gegen das [offizielle CycloneDX-1.5-JSON-Schema](https://github.com/CycloneDX/specification/blob/1.5/schema/bom-1.5.schema.json) geprüft. Sie umfasst auch OCR-Unterprojekte, Modell und Binärdateien, Symbole und vier getrennt installierte Testpakete.

Die Abfrage der vier festgelegten Python-Versionen auf PyPI ergab zum Prüfzeitpunkt keine dort gelisteten Schwachstellen. npm und PyPI decken nicht alle eingebetteten Binärkomponenten, Browser, Systempakete und Sprachmodelle ab. Die Lizenzprüfung beruht bei vorgefertigtem WASM auch auf den zugehörigen Quellständen. Eine unabhängige vollständige Binäranalyse oder Rechtsprüfung wurde nicht durchgeführt.

Der [Workflow](../.github/workflows/ci.yml) hat nur lesenden Zugriff auf den Repository-Inhalt, nutzt festgelegte Action-Revisionen und veröffentlicht keine Artefakte. Die Tests bauen mit künstlichen Vorlagen in einem temporären Verzeichnis. Originalmaske, Logo und persönliche Eingaben werden dafür nicht benötigt. Der lokale Testlauf ersetzt keine Ausführung auf GitHub. Kein Push, kein Hosting und keine öffentliche Freigabe.

## Noch offen

Vor einem echten Einsatz die [Sicherheits- und Datenschutzgrenzen](../SECURITY.md) prüfen. Die lokale Speicherung ist unverschlüsselt. Insbesondere Gerätezugriff, getrennte Browserprofile, vertrauliche Vorlagen und Löschfristen müssen intern geklärt sein. Ein echter Android- oder iPhone-Startbildschirm, Safari auf iOS, Chrome oder Edge als eigenständige Produkte, echte Kameras, reale Kassenzettel, Microsoft Excel und Mailprogramme wurden nicht geprüft. Phase 8 umfasst den Abschluss und die Paketübergabe.
