# Phase 6 · Installation, Offlinebetrieb und Updates

**Spesen Mobil 0.6.0** ist ein interner Teststand der Smartphone-PWA. In Phase 5 liefen die Texterkennung und die Bildverarbeitung bereits auf dem Gerät. Für den ersten Aufruf des Scanners und für Excel brauchte die bisherige Web-App noch Zugriff auf die Dateien des Webservers. Version 0.6.0 hält alle 53 Laufzeitdateien dafür lokal bereit.

[Startbefehle](../README.md#lokal-starten) · [Scanner](phase-4.md) · [Texterkennung](phase-5.md) · [Sicherung](phase-3.md) · [Komponenten und Lizenzen](../THIRD_PARTY_NOTICES.md)

## Erststart und Installation auf dem Handy

1. **Adresse vorbereiten.** Für einen Gerätetest nur den Inhalt des entpackten Ordners `dist` auf einem intern zugänglichen Webserver mit vertrauenswürdigem HTTPS-Zertifikat bereitstellen. Die Adresse einschließlich abschließendem Schrägstrich verwenden. Das gesamte ZIP und die Originalmaske enthalten vertrauliches Firmenmaterial.
2. **Offline-Dateien laden.** Die Adresse im normalen Browser öffnen. Die erste Einrichtung braucht eine Verbindung zum Server und freien Speicher. Die statischen Dateien umfassen rund 6,1 MB zuzüglich Verwaltungsdaten. Beim Update können zwei Versionen gleichzeitig auf dem Gerät liegen. Warte auf **Offline bereit**.
3. **Bestehende Daten sichern.** Nutze **Entwurf & Sicherung**, falls bereits ein Entwurf im Browser liegt. Die JSON-Datei ist unverschlüsselt und kann persönliche Daten enthalten. Bewahre sie geschützt auf. Browser und installierte Web-App können getrennte Speicher verwenden. Das gilt auch bei einem Wechsel der Webadresse oder des Profils.
4. **Zum Startbildschirm hinzufügen.** Oben in der App auf **App installieren** tippen. Bietet der Browser einen Systemdialog an, kannst du ihn dort öffnen. Andernfalls folge dem passenden Menüweg.

| Gerät | Menüweg |
| --- | --- |
| Android mit Chrome | **⋮ → App installieren** oder **Zum Startbildschirm hinzufügen** und die Installation bestätigen |
| iPhone mit Safari | **Teilen → Zum Home-Bildschirm** wählen, gegebenenfalls **Als Web-App öffnen** einschalten und **Hinzufügen** wählen |

5. **Über das neue Symbol starten.** Öffne **Spesen** anfangs mit Verbindung und warte im App-Fenster auf **Offline bereit**. Fehlen deine Eingaben, kannst du die zuvor gesicherte JSON-Datei einlesen. Überprüfe vor dem Import den Zielentwurf, da dessen Inhalte ersetzt werden.
6. **Flugmodus ausprobieren.** Schließe alle Fenster der App, schalte WLAN und Mobilfunk aus und starte über das Symbol erneut. Prüfe mit einem Testbild die Funktionen **Beleg scannen → Foto auswählen → Scan erstellen → Text erkennen**. Die manuelle Eingabe bleibt verfügbar. Auch Vorschau, HTML, PDF, beide Excel-Ausgaben und das Erstellen eines Mail-Entwurfs erfolgen lokal. Das Versenden der E-Mail braucht eine Verbindung und ein geeignetes Mailprogramm.

Für einen Test auf dem Entwicklungsgerät reicht nach dem Entpacken im Ordner `spesen-pwa` dieser Befehl.

```sh
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

[Lokale Adresse](http://127.0.0.1:3000/) auf demselben Gerät öffnen. Die Adresse ist ausschließlich dort erreichbar. Ein Doppelklick auf `index.html` und der Aufruf über eine unverschlüsselte WLAN-Adresse erfüllen die Voraussetzungen für Service Worker und Kamera nicht. Ein privates HTTPS-Hosting wurde hier nicht eingerichtet.

## Status und Fehlerbehebung

| Anzeige | Bedeutung und nächster Schritt |
| --- | --- |
| Offline einrichten … | Die Dateien werden geladen und geprüft. Seite geöffnet lassen. |
| Offline bereit | Die aktive Version enthält die erwarteten Dateien. Die App kann ohne Verbindung neu starten. |
| Offline aktiv | Die Dateien sind vorhanden und der Browser meldet fehlende Netzverbindung. Der Browser kann ein verbundenes WLAN auch ohne Internetzugang als online einstufen. |
| Nur online | HTTPS, Browser-Unterstützung und Freigabe des lokalen Speichers prüfen. |
| Offline nicht bereit | Verbindung und freien Speicher prüfen. In der App-Info **Erneut versuchen** wählen. |
| Offline-Dateien fehlen | Möglichst sofort den Entwurf sichern. Mit Verbindung **Offline-Dateien reparieren** wählen. Falls der Start scheitert, die App unter derselben Adresse mit Verbindung öffnen. |
| Update wird geladen … | Die aktuelle Version bleibt im Fenster aktiv. Die neue Version wird unabhängig davon geprüft. |
| Update bereit | Vor dem Wechsel alle offenen Eingaben sichern und die unten beschriebenen Schritte befolgen. |

## Versionswechsel ohne erzwungenes Neuladen

Tippe bei bestehender Verbindung auf die Statuszeile und **Nach Updates suchen**. Die App prüft die gespeicherten Dateien, lädt fehlende oder beschädigte Exemplare der aktiven Version nach, sofern sie noch auf dem Server liegen, und fragt den Service Worker nach einem Update. Der Browser kann auch beim Aufruf selbst eine neue Version feststellen.

Bei **Update bereit** offene Scans übernehmen, gewünschte Bilder herunterladen und auf **Auf diesem Gerät gespeichert** warten. Bei Speicherproblemen oder widersprüchlichen Änderungen in zwei Fenstern zuerst die relevanten Stände als JSON sichern. Alle Fenster und Browser-Tabs der App schließen, einige Sekunden warten und neu öffnen. Bei sehr schnellem Wiederöffnen kann der Browser weiter die bisherige Version mit dem Hinweis **Update bereit** anzeigen. In diesem Fall noch einmal alle Fenster und Tabs schließen und kurz warten. Die App-Info zeigt die aktive Versionsnummer.

Eine Unterschrift und unbestätigte Scans sind flüchtig. Nach jedem Neustart erneut unterschreiben. Der Updatevorgang verändert weder die IndexedDB-Datenbank noch das Format von Entwurf und Sicherung. Ein fehlgeschlagenes Update lässt die bisherige Installation bestehen. Eine fehlgeschlagene Ersteinrichtung ermöglicht noch keine verlässliche Offline-Nutzung.

## Technische Umsetzung und Bereitstellung

- Der Build erstellt nach den CSS- und PDF-Schritten eine sortierte Liste statischer Laufzeitdateien. `tools/pwa.mjs` ergänzt sie in `dist/service-worker.js` um Dateilängen, SHA-256-Werte und die Paketversion. Eine aus Version, Worker-Quelltext und Dateiliste abgeleitete Revision trennt auch unterschiedliche Builds mit gleicher Versionsnummer. `npm run build` nach jeder Änderung erneut ausführen.
- Der Service Worker lädt ausschließlich die aufgelisteten Dateien vom eigenen Ursprung. Darunter sind das deutsche Sprachmodell, die WASM-Datei, die Worker für Bildverarbeitung und Texterkennung, die lokal gebündelten Bibliotheken, das Logo und beide Excel-Vorlagen. Er prüft höchstens drei Downloads parallel. Umleitungen, fehlerhafte Statuscodes, abweichende Dateigrößen oder Prüfsummen verhindern die Installation. Skripte, CSS und HTML brauchen passende Inhaltstypen.
- Bei jeder Aktivierung werden nur ältere Caches derselben App im selben Geltungsbereich entfernt. Die Prüfung beim Öffnen der App und der App-Info kontrolliert die Vollständigkeit der Einträge. Die manuelle Prüfung berechnet zusätzlich die Prüfsummen erneut. Es gibt keinen externen Ersatzdownload. Die Prüfsummen erkennen unvollständige und gemischte Builds. Sie schützen nicht vor einem Angreifer, der auch den Service Worker auf dem Server ändern kann.
- Das Manifest verwendet `./` als Startadresse und Geltungsbereich. Die Startadresse dient zugleich als App-ID. Das vermeidet eine Zuordnung zur Hauptadresse bei Installation unter einem Unterpfad. Die PNG-Symbole wurden lokal aus der eigenen SVG-Zeichnung erzeugt. Eine Variante mit Sicherheitsrand unterstützt die unterschiedlichen Symbolmasken auf Android. Die zusätzlichen Installationshinweise stehen auf Deutsch, Englisch und Russisch zur Verfügung.
- Auf dem Server das komplette `dist` möglichst in einem Schritt ersetzen. Die Adresse beibehalten, den Service Worker mit JavaScript-Inhaltstyp und erneuter Validierung ausliefern und automatische Änderungen am Dateiinhalt ausschalten. Auch vom Zugriffsschutz erzeugte HTML-Anmeldeseiten können die Prüfung scheitern lassen. Bei einer Aktualisierung vorher ein gesichertes Archiv der letzten Version aufbewahren.
- Keine Entwürfe, Fotos, Signaturen, Exportdateien oder fremden URLs werden dem Offline-Cache hinzugefügt. Das Löschen der Formulardaten lässt die installierten App-Dateien samt Firmenlogo und Vorlagen auf dem Gerät. Bei einer Geräteübergabe nach gesicherter Datenübernahme auch die Websitedaten entfernen und die App deinstallieren. Websitedaten können dabei für den gesamten Ursprung verloren gehen. Der Browser kann lokalen Speicher auch selbst bereinigen. Die App verschlüsselt diesen Speicher nicht. Die lokalen Caches sind kein Ersatz für ein Backup.

## Prüfergebnisse und Grenzen

[Modultests](tests-logik.txt) · [Browser- und Vorlagentests](tests-module.txt) · [Exportvergleich](vergleich.txt) · [Offline-Tests](../tests/test_pwa.py)

Alle 27 Modultests und 44 Browser- und Vorlagentests bestanden. Darin enthalten sind neun neue Tests für die PWA. Die Vergleichsdateien für Excel, Excel Legacy und HTML entsprachen dem Original bis auf das separat gezeichnete Unterschriftsbild. Die PDFs hatten dieselbe Seitenzahl und Seitengröße. Die mittlere absolute Farbabweichung je Kanal lag bei 0,285 auf einer Skala bis 255. Ein Neuaufbau aus dem Lockfile mit lokalem npm-Cache erzeugte bytegleiche Dateien. Die SHA-256-Prüfung bestätigte die unveränderte Originalmaske. Der Build weist weiter auf den älteren Datenstand der Browserslist hin.

Die Offline-Tests laufen mit einem lokalen HTTP-Server, ohne HTTP-Cache und mit echtem Service Worker unter `/mobil/`. Chromium verwendet ein eigenes, temporäres Profil und eine simulierte Touch-Oberfläche. Ein eigener Test startet den Browser mit demselben Profil ohne Netz neu. Die Installierbarkeitsprüfung von Chromium meldete im regulären Testprofil keine Fehler. Für die Bedienung des Installationsdialogs wurden die Browserereignisse simuliert.

- Bei deaktiviertem Server und ausgeschalteter Netzwerkverbindung funktionierten Neustart, erster Scanneraufruf, Bilderkennung, deutsche Texterkennung und Übernahme eines Testbons über 5,70 Euro. Beide Excel-Dateien, PDF und HTML wurden offline erzeugt und geprüft.
- Ein manipuliertes Sprachmodell gleicher Länge scheiterte bei der Einrichtung. Der nächste Versuch mit dem korrekten Modell funktionierte. Eine entfernte Modelldatei ließ sich ohne erneutes Herunterladen des WASM-Kerns reparieren.
- Ein Update mit fehlender Legacy-Vorlage wurde verworfen. Ein vollständiges Testupdate blieb bei zwei offenen Fenstern in Wartestellung. Die noch geöffnete Unterschrift blieb erhalten. Änderungen nach dem Hinweis wurden gespeichert und beim Offline-Start der neuen Version wieder angezeigt. Ein fremder Cache blieb unverändert.
- Weitere Prüfungen betreffen die drei Bedienungssprachen, gesperrten Offline-Speicher, Manifest, App-ID, PNG-Abmessungen, Dateiliste, Netzwerkanfragen und den Ausschluss zusätzlicher Daten aus dem Offline-Cache.

Eine echte Installation auf Android oder iOS, die physische Kamera, reale Belege, Apple Safari, andere Browser, Excel und Mail-Apps wurden nicht auf Endgeräten geprüft. Gerätespezifische Speicherbereinigung und Zugriffsrichtlinien können das Verhalten verändern. Die Sicherheits- und Lizenzprüfung einschließlich CSP und CI folgt in Phase 7. Bis zur Freigabe ausschließlich Testdaten verwenden.
