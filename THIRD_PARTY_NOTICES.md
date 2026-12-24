# Drittkomponenten · Stand 1.0.0

Hier sind die Laufzeitressourcen, die im Lockfile aufgelösten Pakete und die separat installierten Testwerkzeuge dokumentiert. Es vergibt keine Lizenz für die eigene Anwendung, Vorlagen oder das Unternehmenslogo. Diese Materialien bleiben privat. Bei Weitergabe alle zutreffenden Originaltexte und Hinweise beibehalten, Änderungen an fremden Dateien kennzeichnen und die Rechte an den Firmenmaterialien vorab klären.

[Alle npm-Pakete mit Version, Quelle, Lizenzwahl und Verwendung](licenses/npm.md) · [Lizenztexte und Urheberhinweise](licenses/npm.txt) · [CycloneDX 1.5](licenses/sbom.cdx.json) · [Prüfsummen der OCR-Hinweise](licenses/ocr-sha256.txt)

## Lizenzwahl und Pflichten

Die 136 Einträge im npm-Lockfile entsprechen 135 verschiedenen Paketversionen. Die beigefügte Tabelle und die Originaltexte sind Teil dieses Verzeichnisses. Die Tabelle erfasst auch Entwicklungswerkzeuge und optionale Plattformpakete. Die tatsächliche Laufzeitmenge ist kleiner.

| Lizenzwahl | Versionen im npm-Verzeichnis | Bei Weitergabe beachten |
| --- | ---: | --- |
| MIT | 121 | Urheberrechts- und Erlaubnisvermerk einschließlich Haftungsausschluss beibehalten. |
| ISC | 7 | Urheberrechts- und Erlaubnisvermerk in allen Kopien beilegen. |
| Apache-2.0 | 4 | Lizenztext und einschlägige Hinweise mitliefern, Änderungen an fremden Dateien deutlich kennzeichnen. Patent- und Markenbedingungen beachten. |
| MIT und Zlib | 2 | Bei beiden pako-Versionen auch die zlib-Hinweise beibehalten. Herkunft korrekt angeben und veränderte Quellen kenntlich machen. |
| BSD-3-Clause | 1 | Urheberrecht, Bedingungen und Haftungsausschluss mitliefern. Namen der Urheber nicht ohne Erlaubnis zur Werbung verwenden. |

Die Auswahl bei JSZip, DOMPurify und rgbcolor nutzt jeweils eine angebotene Lizenzoption. Weitere, im Original enthaltene Lizenzalternativen wurden in den Hinweisen belassen. Die eigene Anwendung erhält hierdurch keine von uns neu gewählte Lizenz.

## App-Symbol und Offlinebetrieb

Die Zeichnung mit Eurozeichen, Beleg und Häkchen entstand für dieses Projekt. Die Datei `resources/icons/spesen.svg` enthält eigene Pfade und Farbverläufe. Die vier PNG-Größen und Varianten stammen aus dieser Zeichnung. Inkscape dient ausschließlich dem optionalen Export und ist keine mitgelieferte Komponente. Manifest und Service Worker verwenden die Browser-APIs ohne weitere Bibliotheken. Das Firmenlogo aus der Originalmaske bleibt getrennt.

## Texterkennung

| Komponente und Quelle | Einsatz und Lizenz | Mitgelieferter Text |
| --- | --- | --- |
| [tesseract.js-core 7.0.0](https://github.com/naptha/tesseract.js-core/tree/v7.0.0) von antimatter15 und Mitwirkenden | Unveränderter LSTM-Kern für WebAssembly und JavaScript, Apache-2.0 | [Lizenz](licenses/ocr/tesseract.js-core-LICENSE) |
| [tessdata_fast 4.1.0, deu](https://github.com/tesseract-ocr/tessdata_fast/tree/4.1.0) | Deutsches Modell, Apache-2.0 gemäß [Projektangabe](https://github.com/tesseract-ocr/tessdata_fast/blob/4.1.0/README.md) und Lizenzdatei | [Lizenz](licenses/ocr/fast-LICENSE) |

Die npm-Integritätssumme steht im Lockfile. Zusätzlich prüft der Build SHA-256 für alle drei Laufzeitdateien. Es werden nur die zwei LSTM-Dateien aus dem Kernpaket und die unveränderten Modellbytes aus dem offiziellen Modellprojekt ausgeliefert. Die JavaScript-Komplettbibliothek und das inoffizielle npm-Sprachpaket sind keine Laufzeitabhängigkeiten.

## Bestandteile des OCR-Kerns

Die Liste orientiert sich am [Buildskript](https://github.com/naptha/tesseract.js-core/blob/v7.0.0/build.sh) und den [festen Untermodulständen](https://github.com/naptha/tesseract.js-core/tree/v7.0.0/third_party) des Kernprojekts. Die Lizenztexte stammen von diesen Quellständen. Auch für möglicherweise herausoptimierte Bibliotheksteile liegen die Hinweise bei. Der vorgefertigte WASM-Build wurde nicht aus C++ neu kompiliert. Der im Kern verwendete Tesseract-Fork enthält upstream unter anderem Änderungen zur Bildübergabe und Fortschrittsanzeige.

This software is based in part on the work of the Independent JPEG Group.

| Quelle und Revision | Funktion und Lizenz | Hinweise |
| --- | --- | --- |
| [giflib fa37672085](https://github.com/mirrorer/giflib/tree/fa37672085ce4b3d62c51627ab3c8cf2dda8009a) | GIF, MIT | [giflib-COPYING](licenses/ocr/giflib-COPYING) |
| [leptonica 4af068b56a](https://github.com/DanBloomberg/leptonica/tree/4af068b56a9674da915debea4ed7e1b9885b17e8) | Bildverarbeitung, BSD-2-Clause | [leptonica-leptonica-license.txt](licenses/ocr/leptonica-leptonica-license.txt) |
| [libjpeg 6c0fcb8dde](https://github.com/LuaDist/libjpeg/tree/6c0fcb8ddee365e7abc4d332662b06900612e923) | JPEG, IJG | [libjpeg-README](licenses/ocr/libjpeg-README) |
| [libpng a37d483651](https://github.com/glennrp/libpng/tree/a37d4836519517bdce6cb9d956092321eca3e73b) | PNG, libpng-2.0 | [libpng-LICENSE](licenses/ocr/libpng-LICENSE) |
| [libtiff b51bb15712](https://gitlab.com/libtiff/libtiff/-/tree/b51bb157123264e26d34c09cc673d213aea61fc7) | TIFF, libtiff | [libtiff-COPYRIGHT](licenses/ocr/libtiff-COPYRIGHT) |
| [libwebp 20ef03ee35](https://github.com/webmproject/libwebp/tree/20ef03ee351d4ff03fc5ff3ec4804a879d1b9d5c) | WebP, BSD-3-Clause und Patenthinweise | [libwebp-COPYING](licenses/ocr/libwebp-COPYING) · [libwebp-PATENTS](licenses/ocr/libwebp-PATENTS) |
| [openlibm ae2d916985](https://github.com/JuliaMath/openlibm/tree/ae2d91698508701c83cab83714d42a1146dccf85) | Mathematik, BSD, ISC, MIT und weitere Hinweise im Text | [openlibm-LICENSE.md](licenses/ocr/openlibm-LICENSE.md) |
| [tesseract 2a9c1c49c3](https://github.com/Balearica/tesseract/tree/2a9c1c49c360462733c386d2a44fcd22c4e21411) | OCR-Engine, Apache-2.0 | [tesseract-LICENSE](licenses/ocr/tesseract-LICENSE) |
| [zlib 21767c654d](https://github.com/madler/zlib/tree/21767c654d31d2dccdde4330529775c6c5fd5389) | Kompression, zlib | [zlib-README](licenses/ocr/zlib-README) |

Die [Buildumgebung des Kernprojekts](https://github.com/naptha/tesseract.js-core/blob/v7.0.0/build-with-docker.sh) nennt [Emscripten 4.0.15](https://github.com/emscripten-core/emscripten/tree/4.0.15). Beigefügt sind die Texte für [Emscripten und Node-Teile](licenses/ocr/emscripten-LICENSE) (MIT-Option), [musl](licenses/ocr/musl-COPYRIGHT) sowie die LLVM-Komponenten [compiler-rt](licenses/ocr/compiler-rt-LICENSE), [libc++](licenses/ocr/libcxx-LICENSE) und [libc++abi](licenses/ocr/libcxxabi-LICENSE) einschließlich der Ausnahmen. Die im OpenLibm-Lizenztext erwähnten separaten Testprogramme werden hier nicht ausgeliefert.

## Maske und geschäftliche Ausgaben

- [html2pdf.js 0.14.0](https://www.npmjs.com/package/html2pdf.js/v/0.14.0) für PDF, MIT einschließlich zusätzlicher Hinweise zum Bundle.
- [Signature Pad 4.1.7](https://www.npmjs.com/package/signature_pad/v/4.1.7) für die Unterschrift, MIT.
- [JSZip 3.10.1](https://www.npmjs.com/package/jszip/v/3.10.1) für beide Excel-Formate, MIT-Option.
- [Tailwind CSS 3.4.17](https://www.npmjs.com/package/tailwindcss/v/3.4.17) für die CSS-Erzeugung beim Build, MIT.

- [esbuild 0.28.2](https://www.npmjs.com/package/esbuild/v/0.28.2) zum lokalen Zusammenstellen des PDF-Moduls beim Build, MIT.

Alle zugehörigen Lizenztexte liegen in der Build-Ausgabe unter `vendor/`. Für die PDF-Ausgabe verwendet der Build die Quellen von html2pdf.js und die mit dem Lockfile fixierten Versionen. Das vorgefertigte npm-Bundle von html2pdf.js wird nicht in den Build kopiert. In `vendor/pdf-packages.json` stehen die tatsächlich eingebundenen npm-Module mit Version, Quelle und Lizenz. `vendor/html2pdf.bundle.min.js.LICENSE.txt` enthält die Lizenzdateien, die beim Bundeln ermittelten Hinweise und den Snapdom-Hinweis von ZumerLab.

- HTML- und PDF-Verarbeitung mit html2canvas 1.0.0, jsPDF 4.2.1, DOMPurify 3.5.1 (Apache-2.0-Option), Snapdom-Anteilen und html2pdf.js.
- Bild- und Zeichenfunktionen mit canvg, svg-pathdata, stackblur-canvas, rgbcolor (MIT-Option), fast-png, iobuffer, fflate und pako (MIT und zlib). Bei pako bleibt auch der zlib-Hinweis im Lizenztext erhalten.
- JavaScript-Hilfsfunktionen aus @babel/runtime, core-js, performance-now und raf. Soweit oben nicht anders ausgeführt, gilt für die genannten npm-Pakete MIT. Weitere Rechtehinweise der jeweiligen Originalquellen bleiben maßgeblich.

## Prüfung der Quellen und Sonderfälle

- `tools/licenses.py` liest die im Lockfile festgelegten Paketverzeichnisse aus einer lokalen Installation. Es prüft Namen, Version, Lizenzmerkmale, Quellen und Integritätsangaben. Nach einem Build vergleicht `npm run licenses` das Ergebnis und die Texte im Build mit dem eingecheckten Stand. Der BOM-Eintrag einer npm-Version enthält den SHA-512-Wert des Originalarchivs. Für die eigenen Symbole, OCR-Modell, WASM und Laufzeitmodul stehen SHA-256-Werte in der Stückliste. Die vertraulichen Vorlagen werden separat im privaten Build geprüft.
- Für `base64-arraybuffer` 0.2.0 ist die mitgelieferte Datei LICENSE-MIT maßgeblich. Bei `isarray` 1.0.0 steht der vollständige Text in der README. Für die plattformabhängigen esbuild-Hilfspakete gilt der gemeinsame MIT-Text aus esbuild 0.28.2. Die macOS-Datei [fsevents 2.3.3](licenses/sources/fsevents-2.3.3-LICENSE) stammt aus dem gegen den SHA-512-Wert des Lockfiles geprüften npm-Archiv. Plattformfremde Programme wurden nicht ausgeführt.
- Für das Build-Hilfspaket [dlv 1.1.3](https://github.com/developit/dlv/tree/1.1.3) nennen package.json und README MIT. Der Paketautor ist Jason Miller. Weder der Quellstand noch das npm-Archiv enthalten eine eigene Lizenzdatei. Das frühere Linkziel enthält aktuell keinen verlässlichen Text. Der ergänzte MIT-Standardtext aus dem esbuild-Lizenztext ist entsprechend markiert. Vor einer separaten Weitergabe dieses Hilfspakets sollte der Originalvermerk beim Urheber geklärt werden. Es ist kein Bestandteil der ausgelieferten Browserdateien.
- Die zwei eingebetteten MIT-Hinweise für Tailwind-Preflight und den CSS-Wertparser sind in `licenses/npm.txt` enthalten. Für die OCR-Unterprojekte sind jeweils die konkreten Hinweise unter `licenses/ocr/` zu beachten, insbesondere zur IJG-Nennung, zu WebP-Patenten und zu OpenLibm. Die Liste der Unterprojekte folgt den bekannten Quellständen. Sie stellt keine vollständige Zerlegung fremder vorkompilierter Binärdateien dar.

## Getrennt installierte Testwerkzeuge

Die CI nutzt [Playwright 1.62.0](https://pypi.org/project/playwright/1.62.0/) unter Apache-2.0, [pyee 13.0.1](https://pypi.org/project/pyee/13.0.1/) unter MIT, [greenlet 3.5.5](https://pypi.org/project/greenlet/3.5.5/) unter MIT und PSF-2.0 und [typing-extensions 4.16.0](https://pypi.org/project/typing-extensions/4.16.0/) unter PSF-2.0. [Lizenztexte und Playwright-NOTICE](licenses/test-tools/) sind beigefügt. Die CI-Prüfsummen beziehen sich auf die Python-3.12-Wheels für Linux x86_64 auf PyPI. Die vier Pakete sind als Testwerkzeuge außerhalb der Anwendung markiert. Lizenzen und Urhebervermerke bei einer Weitergabe der Werkzeuge beibehalten, bei PSF auch die Anforderungen zu Änderungen beachten.

Node.js, npm, Python, Browser, deren Treiber und die externen Programme [pdfinfo und pdftoppm aus Poppler](https://poppler.freedesktop.org/) werden im Projekt nicht mitgeliefert. Poppler enthält GPL-Komponenten. Die lokale PDF-Prüfung ruft diese Programme als eigenständige Prozesse auf. Die frühere Testabhängigkeit PyMuPDF entfällt in dieser Version. GitHub Actions laufen ausschließlich im externen CI-System. Ihre festen Quellrevisionen stehen in der Workflow-Datei.

## Handy-Anleitung

Für die private PDF-Anleitung hat Chromium Ausschnitte der lokal installierten Schrift Noto Sans in den Stärken Regular und Bold eingebettet. Quelle ist das Debian-Paket `fonts-noto-core` 20201225-2 von Google unter der [SIL Open Font License 1.1](licenses/Noto-Sans-OFL.txt). Bei Weitergabe von Schriftdateien Urheber- und Lizenzvermerk beibehalten. Die App lädt keine Schriftdateien nach. Der Testbon stammt aus dem eigenen Testskript. Die Abbildungen zeigen die eigene App mit ihrem Firmenlogo.

## Interne Materialien

Die HTML-Originalmaske, die eingebetteten Vorlagen, das Logo und die zugehörigen geschäftlichen Texte sind gesondert auf Nutzungsrechte, Vertraulichkeit und Metadaten zu prüfen. Das private Archiv enthält die Originalmaske zur internen Reproduktion. Extern verlinkte Skripte der Originalmaske sind nur für den separaten historischen Vergleich relevant. Sie werden weder im Build verwendet noch aus dem alten Testcache weitergegeben. Vor einer Weitergabe bleiben die anwendbaren Bedingungen und Rechte individuell zu prüfen.
