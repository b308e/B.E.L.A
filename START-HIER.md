# Spesen Mobil 1.0.0 auf dem Handy

Für den ersten Test brauchst du das **private Komplettpaket**. Es enthält die fertige App, die ursprüngliche Maske, die beiden Excel-Vorlagen, eine bebilderte Anleitung und einen künstlichen Kassenbon. Bewahre das ZIP geschützt auf. Bis zur internen Freigabe bitte nur mit Testdaten arbeiten.

## Auf Android oder iPhone installieren

1. Entpacke das private ZIP. Die Anleitung liegt unter `spesen-pwa/Handbuch/Spesen-Mobil-Anleitung.pdf`. Speichere auch `Testbon.png` aus diesem Ordner auf dem Handy.
2. Lass ausschließlich den Inhalt von `spesen-pwa/dist/` unter einer geschützten internen HTTPS-Adresse bereitstellen. Die [Hinweise für die IT](SECURITY.md#auslieferung) beschreiben die nötigen Einstellungen. Ein Doppelklick auf die HTML-Datei reicht für die Installation nicht aus.
3. Öffne die Adresse in einem normalen Browserfenster. Warte auf **Offline bereit**. Sichere vorhandene Eingaben vorher über **Entwurf & Sicherung → JSON sichern**. Die installierte App kann einen eigenen Speicher haben.
4. **Android** · In Chrome auf **App installieren** tippen oder im Menü **Zum Startbildschirm hinzufügen** wählen.

   **iPhone** · In Safari **Teilen → Zum Home-Bildschirm** wählen. Falls angeboten, **Als Web-App öffnen** aktivieren. Dann auf **Hinzufügen** tippen.
5. Starte **Spesen** über das neue Symbol mit Verbindung und warte erneut auf **Offline bereit**. Dafür werden etwa 6,1 MB geladen. Bei Bedarf die JSON-Datei unter **Sicherung laden** einlesen.

## Ersten Beleg offline prüfen

Schließe alle Fenster der App, schalte WLAN und Mobilfunk aus und öffne die App über das Symbol. Wähle **Beleg scannen → Foto auswählen**. Lade `Testbon.png`, prüfe den Ausschnitt und wähle **Scan erstellen → Text erkennen**.

Vergleiche die Vorschläge mit **TESTMARKT**, **14.12.2026** und **5,70 €**. Die gedruckte Bonnummer **072** ist von der laufenden Belegnummer getrennt. Korrigiere nötigenfalls die Vorschläge und wähle **Als Spese übernehmen**. Warte auf **Auf diesem Gerät gespeichert**. Öffne die App nochmals offline und prüfe, ob die Zeile erhalten ist.

Belegbilder bei Bedarf separat sichern. Die Unterschrift wird beim Neustart verworfen. Prüfe vor dem Export alle Zeilen und die Summe in der Vorschau. Für die bestehende Buchhaltungsvorlage **Excel Legacy** wählen. Entferne den Testeintrag vor einer echten Abrechnung.

## Lokal prüfen oder weiterentwickeln

Im entpackten Ordner `spesen-pwa` des Komplettpakets reichen Python 3 und ein moderner Browser für den Test. Der folgende Aufruf prüft die gelieferten Dateien. Der zweite startet die App auf demselben Gerät.

```sh
python3 tools/release.py --check
python3 tools/serve.py
```

[Lokale App öffnen](http://127.0.0.1:3000/). Mit Strg+C den Server beenden. Diese Adresse ist nur auf dem Gerät mit dem gestarteten Server erreichbar.

Das **Quellcode-ZIP** ist für ein privates Repository vorgesehen. Es enthält keine Originalmaske, keinen fertigen Build und keine Abbildungen mit dem Firmenlogo. Für einen Neubau ist die private Originaldatei nötig. Vor jeder Weitergabe die Rechte und verbliebene Firmenbezeichnungen prüfen.

[Entwicklung und Tests](README.md) · [Übergabe und offene Prüfungen](docs/phase-8.md) · [Datenschutz](SECURITY.md)
