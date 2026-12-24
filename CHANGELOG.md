# Änderungen an Spesen Mobil

## 1.0.0 · Übergabe der Handy-PWA zur internen Abnahme

- Private Komplettausgabe mit geprüftem Offline-Build, bebilderter Anleitung für Android und iPhone und künstlichem Testbon. Separates Quellcodepaket ohne Originalmaske, Logoabbildungen und Excel-Dateien.
- ZIP-Erstellung und Dateiprüfung mit SHA-256. Erneute Referenz-, Offline- und Exportprüfungen sowie Wechsel von 0.7.0 mit vorhandenem Entwurf. [Übergabebericht](docs/phase-8.md)
- Berechnungen, Excel-Zuordnungen und Speicherformat 1 sind gegenüber 0.7.0 unverändert.

## 0.7.0 · Schutzregeln und Qualitätssicherung

- Dokument- und Worker-Richtlinien, lokaler Prüfserver, eigenständige HTML-Schutzregeln und Integritätsprüfung beider Excel-Vorlagen.
- Prüfung einzelner Mail-Empfänger und Reinigung der Vorschau- und PDF-Elemente. Ungültige Unicode-Zeichen beim Import abweisen.
- Lizenzverzeichnis, CycloneDX-Stückliste und GitHub Actions mit künstlichen Testvorlagen. Sicherheitsprüfungen und ergänzende Tests in Firefox und WebKit. Poppler-Programme für den lokalen PDF-Vergleich.
- Datenbank und JSON-Format bleiben auf Version 1. Keine fachliche Änderung der Spesenberechnung.

## 0.6.0 · Installation und Offlinebetrieb

Manifest, eigene Symbole, lokale Installation, versionierte Caches, Reparatur und sichere Aktivierung von Updates. [Bericht](docs/phase-6.md)

## 0.5.0 · Texterkennung

Lokaler deutscher OCR-Kern und Sprachmodell, Korrektur von Vorschlägen und bestätigte Übernahme. Neugepacktes PDF-Modul. [Bericht](docs/phase-5.md)

## 0.4.0 · Scanner

Kamera, Bildimport, automatische Erkennung, Bildkorrektur, Duplikatwarnung und separate Belegansicht. [Bericht](docs/phase-4.md)

## 0.3.0 · Speicherung

Lokaler Entwurf in IndexedDB, Übernahme von Altwerten, JSON-Sicherung und Wiederherstellung. [Bericht](docs/phase-3.md)

## 0.2.0 · Modularisierung

Aufteilung der ursprünglichen Maske in ES-Module, lokale Laufzeitbibliotheken und gemeinsame Exportdaten. Beide Excel-Vorlagen werden aus dem privaten Original extrahiert.

## 0.1 · Ausgangsstand

Unveränderte Originalmaske lokal gesichert. Bedienung, Rechenregeln, Vorlagen und synthetische Referenzexporte erfasst. [Bestandsaufnahme](docs/phase-1.md)
