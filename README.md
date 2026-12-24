# Spesen Mobil 1.0.0 · Interne Abnahme

Interner Entwicklungsstand für die Smartphone-PWA. Die manuelle Maske mit Unterschrift, Vorschau, HTML, PDF, Excel, Excel Legacy und Mail-Entwurf ist modularisiert. Der Scanner erkennt Texte auf deutschen Belegen lokal. Nach vollständiger Einrichtung funktioniert die App einschließlich Texterkennung und Exporten offline. Der Stand ist keine Produktionsfreigabe. Bis zur internen Freigabe bitte nur synthetische Daten verwenden.

[Schnellstart](START-HIER.md) · [Übergabe und Abnahme](docs/phase-8.md) · [Sicherheit und Datenschutz](SECURITY.md) · [Lizenzen](THIRD_PARTY_NOTICES.md) · [Änderungen](CHANGELOG.md)

## Auf dem Handy installieren

1. Nur den Inhalt von `dist` unter einer eigenen internen HTTPS-Adresse mit den [geprüften HTTP-Headern](SECURITY.md#auslieferung) bereitstellen. Auf dem Handy in einem normalen Browserfenster öffnen. Bei der ersten Einrichtung die Seite offen lassen, bis **Offline bereit** erscheint.
2. Falls bereits ein Entwurf vorhanden ist, unter **Entwurf & Sicherung** als JSON sichern. Eine installierte App kann einen eigenen Speicher verwenden.
3. Auf **App installieren** tippen. In Chrome auf Android alternativ das Menü **⋮** öffnen und **App installieren** oder **Zum Startbildschirm hinzufügen** wählen. Auf dem iPhone in Safari **Teilen → Zum Home-Bildschirm** wählen. Falls angeboten, **Als Web-App öffnen** einschalten.
4. Über das neue Symbol **Spesen** zunächst mit Verbindung starten und nochmals **Offline bereit** abwarten. Bei Bedarf die JSON-Sicherung einlesen. Zum Test alle App-Fenster schließen, Flugmodus aktivieren und die App über das Symbol neu öffnen.

Bei **Update bereit** offene Scans übernehmen, gewünschte Bilder speichern und den Speicherstatus des Entwurfs prüfen. Alle Fenster und Tabs der App schließen, einige Sekunden warten und erneut starten. Die Unterschrift musst du erneut leisten. [Installation, Fehlermeldungen, Updates und Teststand](docs/phase-6.md)

## Einen Beleg scannen

1. Unter **2. Spesen lt. Beleg** auf **Beleg scannen** tippen. Mit **Kamera starten** den Kamerazugriff erlauben oder mit **Foto auswählen** ein JPEG oder PNG öffnen.
2. Ecken prüfen, bei Bedarf korrigieren und **Scan erstellen** wählen. Über **Text erkennen** die lokale Erkennung starten.
3. Datum, Zweck, Eurobetrag und Belegnummer mit dem Bon vergleichen. Vorschläge bei Bedarf ändern. Unter **Erkannter Text** kannst du auch Textzeilen korrigieren und neu prüfen lassen.
4. **Als Spese übernehmen** fügt genau eine bestätigte Position ein. **Übernehmen und weiter scannen** öffnet danach wieder die Kamera oder Bildauswahl. Vorhandene Eingaben bleiben erhalten.

Bilder und unbestätigter Text werden beim Schließen verworfen. Für eine Kopie **Scan speichern** oder **Original speichern** wählen. Mit **Beim Ausfüllen anzeigen** lässt sich das Bild auch ohne Texterkennung im Formular ablesen.

[Texterkennung und Prüfschritte](docs/phase-5.md) · [Kamera, Bildgrenzen und Datenschutz](docs/phase-4.md) · [Lizenzhinweise](THIRD_PARTY_NOTICES.md)

## Entwurf sichern und wieder öffnen

Die App speichert einen Entwurf automatisch in diesem Browser, einschließlich unvollständiger Positionen. Warte vor dem Schließen auf **Auf diesem Gerät gespeichert**. Nach dem Öffnen ist eine neue Unterschrift nötig. Unter **Entwurf & Sicherung** kannst du eine unverschlüsselte JSON-Datei herunterladen, sie wieder einlesen oder zum Stand vor dem letzten Import zurückkehren. Die Datei enthält persönliche Daten einschließlich IBAN. Bewahre sie geschützt auf.

Die Übernahme alter Einstellungen erfolgt beim ersten Start unter derselben Webadresse im selben Browserprofil. Ein Wechsel von einer lokalen HTML-Datei zur Web-App erfordert eine manuelle Übertragung. [Details zu Übernahme, Löschung und Grenzen](docs/phase-3.md)

## Lokal starten

Das private Komplettpaket enthält den fertigen Ordner `dist`. Im entpackten Projektordner `spesen-pwa` genügt Python 3 für den lokalen Server mit den vorgesehenen Sicherheitsheadern.

```sh
python3 tools/serve.py
```

[Lokale Maske öffnen](http://127.0.0.1:3000/). ES-Module, OCR-Dateien und Excel-Vorlagen benötigen einen Webserver. Die Adresse gilt auf dem Gerät mit dem gestarteten Server. Für Kamera und Offlinebetrieb auf dem Smartphone ist eine private Bereitstellung von `dist` per HTTPS mit vertrauenswürdigem Zertifikat oder ein Server auf dem Smartphone selbst unter localhost nötig. Ein HTTP-Aufruf über die WLAN-Adresse eines anderen Geräts reicht dafür üblicherweise nicht aus. Den Entwicklungsserver mit Strg+C beenden.

## Quellen und Neubau

Für einen neuen Build werden Node.js 24, npm und die ursprüngliche Datei unter `original/Spesenabrechnung Eingabemaske.html` benötigt. Die Originaldatei ist im lokalen Arbeitsordner und im privaten Komplettpaket enthalten. Bei einem reinen Git-Checkout oder beim Quellcode-ZIP muss sie aus der lokalen Originalsicherung ergänzt werden.

```sh
npm ci --ignore-scripts
npm run build
npm run lint
npm test
npm run licenses
npm start
```

Für Linting, Lizenzprüfung und den lokalen Server wird zusätzlich Python 3.12 verwendet. Die Installation lädt die im Lockfile verzeichneten Pakete von registry.npmjs.org. Installationsskripte sind deaktiviert. Der Build prüft den SHA-256-Wert des Originals, extrahiert das Logo und beide Vorlagen, kopiert die Laufzeitbibliotheken und erzeugt statisches CSS. Der Build prüft zusätzlich die SHA-256-Werte von OCR-Kern und Sprachmodell. Er bündelt die PDF-Quellen mit den festgelegten Paketversionen. Tailwind und esbuild laufen nur beim Build. Zuletzt erstellt der Build die Dateiliste und die Prüfsummen für den Service Worker. Beim ersten Online-Start lädt dieser auch die OCR-Dateien und beide Excel-Vorlagen von derselben Webadresse. Die Texterkennung beginnt erst nach Auswahl im Scanner.

**Vertraulich behandeln.** Original, Komplettpaket und Build enthalten Firmenmaterial und Office-Metadaten. Diese Dateien sind im Projekt-Git ausgeschlossen. Keine Veröffentlichung oder Weitergabe ohne Prüfung der Berechtigungen. Ein privates Repository wird empfohlen. Auch der Quelltext enthält unternehmensbezogene Bezeichnungen. Vor einem Upload die [Hinweise zur Weitergabe](SECURITY.md#prüfen-und-weitergeben) beachten.

## Pakete erstellen und prüfen

Nach dem privaten Build und den unten beschriebenen Tests erzeugt `npm run guide` die bebilderte PDF-Anleitung und den künstlichen Bon. Dazu werden die Testpakete, Chromium und lokal Noto Sans benötigt. Das Komplettpaket enthält die fertigen Dateien im Ordner `Handbuch`. Für die reine ZIP-Erstellung genügen diese Dateien und Python 3.12.

```sh
npm run guide
npm run package
```

In `release/` liegen dann das private Komplettpaket, das getrennte Quellcode-ZIP und `SHA256SUMS.txt`. Die Dateiliste der Quellen stammt aus dem Git-Index. Neue Quelldateien vorab einzeln prüfen und in den Index aufnehmen. Ohne Git verwendet das Werkzeug die Dateiliste des entpackten Pakets. Der Inhalt wird jeweils aus den aktuellen Dateien gelesen. Bei unveränderten Eingaben und gleicher Python-/zlib-Version sind die ZIPs reproduzierbar. Eine neu erzeugte PDF kann einen anderen Zeitstempel enthalten.

Direkt nach dem Entpacken im jeweiligen Projektordner mit `python3 tools/release.py --check` die in `PRUEFSUMMEN.sha256` aufgeführten Dateien prüfen. Die Prüfsummen erkennen Übertragungsfehler. Für einen Herkunftsnachweis ist zusätzlich ein über einen vertrauenswürdigen Weg erhaltener Vergleichswert erforderlich.

## Architektur und Änderungen

- `index.html` und `css/app.css` enthalten Oberfläche und Gestaltung. `src/app.js` startet die Oberfläche. `form.js` klont statische Zeilenvorlagen und setzt Eingaben als Feldwerte. Dadurch werden übergebene Texte beim Einfügen einer Zeile nicht als HTML interpretiert.
- `model.js`, `calculation.js` und `format.js` enthalten die von der Oberfläche unabhängigen Regeln für Pflichtfelder, Zeilenauswahl, Sortierung, Beträge und Darstellung. Die bisherigen Rundungen und die Abweichung bei unvollständigen Zeilen sind im [Bestandsbericht](docs/phase-1.md) beschrieben.
- `manifest.webmanifest`, `resources/icons/` und `src/pwa.js` steuern Installation und Hinweise. `tools/pwa.mjs` ergänzt `service-worker.js` um die Dateiliste für den Offlinebetrieb. Die PNG-Symbole sind enthalten. Nur zum erneuten Zeichnen aus der SVG-Quelle wird `node tools/icons.mjs` mit Inkscape benötigt.
- `src/scan/` enthält die Kamera, Importprüfung, Bilderkennung, Korrektur und Vorschau. Die Verarbeitung läuft nach Möglichkeit in einem lokalen Web Worker. Der Scanner ist über die Schaltfläche in Schritt 2 erreichbar. Seine Bilddaten bleiben vom Abrechnungsmodell getrennt.
- `src/ocr/` trennt den lokalen Worker, die Erkennung von Belegfeldern, Centbeträge und die Prüfansicht. `form.js` übergibt die bestätigten vier Felder an die bestehende Spesenliste. Die Datenstruktur des Entwurfs bleibt unverändert.
- `storage.js` kapselt IndexedDB, die einmalige Übernahme aus localStorage und die Versionskontrolle bei konkurrierenden Tabs. `backup.js` prüft das Dateiformat und die Datenstruktur. `persistence.js` verbindet Formularereignisse, Speicherstatus und Benutzerbestätigung.
- `settings.js`, `translations.js` und `signature.js` steuern Einstellungen, Sprache und Unterschrift. Der Signaturadapter und die Speicherfunktionen sind getrennt von den Rechenregeln. Das erleichtert später die Anbindung einer nativen Oberfläche.
- `exports/index.js` wählt den Ausgabeweg. `exports/sheet.js` liefert die gemeinsame Darstellung für Vorschau, HTML und PDF. In `exports/excel.js` haben die beiden Vorlagen jeweils eigene Zellzuordnungen. `actions.js`, `preview.js` und `mail.js` verbinden die Ausgaben mit der Bedienung. Die Exportdaten kommen jeweils aus demselben Abrechnungsmodell.

## Prüfungen ohne die Originalmaske

Die [CI](.github/workflows/ci.yml) baut unter Linux in einem temporären Verzeichnis mit einem künstlichen Logo und minimalen ZIP-/XML-Testdaten. Der Build ersetzt keine Prüfung in Excel. Die CI liest keine Originalmaske, verwendet keine Firmenvorlagen und lädt keine Testartefakte hoch. Ein regulärer Build bricht weiterhin ab, wenn die passende Originalmaske fehlt.

Für eine lokale Wiederholung mit Python 3.12, Node.js 24 und Chrome oder Chromium in einer isolierten Testumgebung folgende Befehle im Projektordner ausführen.

```sh
npm run lint
npm test
npm audit --audit-level=high
npm ci --ignore-scripts --no-audit --no-fund
python3 -m pip install -r tests/requirements.txt
npm run test:ci
```

Der Workflow verwendet für CPython 3.12 auf Linux x86_64 zusätzlich die geprüften Wheel-Hashes in `tests/requirements-ci.txt`. Abhängigkeiten kommen von der npm-Registry und PyPI. Die GitHub-Aktionen sind auf Commit-IDs festgelegt. Die geplanten Abhängigkeitsprüfungen stehen in [Dependabot](.github/dependabot.yml). Versionsänderungen vor der Übernahme fachlich und lizenzseitig prüfen.

## Referenztests wiederholen

Für die privaten Tests die Originalmaske und einen fertigen Build verwenden. Geprüft mit Python 3.12, Playwright 1.62.0, den eigenständigen Poppler-Werkzeugen `pdfinfo` und `pdftoppm` 26.05.0 und Chromium 156 unter Linux. Die Browserprüfung nutzt `google-chrome` oder `chromium` aus dem Suchpfad, sonst die zu Playwright gehörende Chromium-Version.

```sh
python3 -m pip install -r tests/requirements.txt
python3 tests/assets.py
python3 -m unittest discover -s tests -p test_original.py -v
TARGET=dist python3 -m unittest discover -s tests -v
python3 tests/compare.py
```

Der erste Aufruf von `tests/assets.py` lädt die vier Skripte für den Test des Originals und prüft ihre SHA-256-Werte. Die unversionierte Tailwind-Adresse kann sich ändern. Bei abweichendem Hash stoppt die Prüfung. Für den Test mit `TARGET=dist` wird dieser Download nicht benötigt. Browseranfragen werden lokal beantwortet und unbekannte URLs als Fehler erfasst.

Optional lassen sich zwei weitere Browser-Engines in einer Linux-Testumgebung mit den jeweiligen Systembibliotheken prüfen. Playwright lädt die passenden Browser von seinen offiziellen Downloadservern. Der Test beendet den lokalen Server vor dem erneuten Öffnen der App.

```sh
python3 -m playwright install firefox webkit
TARGET=dist PYTHONPATH=. python3 tests/engines.py -v
```

Die Tests verwenden eine simulierte Touch-Umgebung. Für die Offline- und Update-Tests startet `tests/test_pwa.py` einen lokalen Testserver an 127.0.0.1 auf einem freien Port und verwendet frische Browserprofile mit aktivem Service Worker. Für die Kamera erzeugt `tests/receipt.js` einen Videostream aus synthetischen Testbildern. Die OCR-Tests führen den ausgelieferten WASM-Kern mit den deutschen Sprachdaten aus. Gerätezugriff ist dafür nicht nötig. Die Signatur wird mit synthetischen Zeigerbewegungen erzeugt. Die Dateiprüfung vergleicht Excel-Inhalte und HTML ohne die separat gezeichnete Signatur. Die zusätzliche Sicherheitsrichtlinie im HTML-Export wird separat kontrolliert. Der PDF-Vergleich bewertet Seitengröße und mittlere Pixelabweichung als Hinweis auf Layoutänderungen. Eine Prüfung in Excel, auf echten Smartphones und in Mail-Apps steht aus.

[Zusatzbrowser](docs/tests-engines.txt) · [Lokaler CI-Lauf](docs/tests-ci.txt) · [Originaltest](docs/tests-original.txt) · [Test des Builds](docs/tests-module.txt) · [Modultests](docs/tests-logik.txt) · [Exportvergleich](docs/vergleich.txt)
