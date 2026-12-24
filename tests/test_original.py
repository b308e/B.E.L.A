"""Referenz der Originalmaske. Alle Eingaben und Unterschriften sind synthetisch."""
import json
import mimetypes
import os
import re
import shutil
import unittest
from time import monotonic
from base64 import b64decode
from email import policy
from email.parser import BytesParser
from io import BytesIO
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from playwright.sync_api import sync_playwright
from assets import ROOT, original, scripts, checked

BROWSER = shutil.which("google-chrome") or shutil.which("chromium")
BUILD = os.getenv("TARGET") == "dist"
OUTPUT = ROOT / "test-output" / ("dist" if BUILD else "original")
URL = "https://spesen.test/"
TEMPLATES = {
    "XLSX": "3ed48f3d6627b4f15155387bd2f7fed4a1cce2500d0769ef00e0e3352f4b4c14",
    "LEGACY": "8bb7e1318b86dce732ef626c5227150330996646a90e5fd7e8a075ab17306e8d",
}


def wait_until(page, check, argument=None, timeout=10):
    """Außerhalb der App wiederholen. Kein Auswerten von JS-Strings durch Seitenskripte."""
    until = monotonic() + timeout
    while not page.evaluate(check, argument):
        if monotonic() >= until:
            raise AssertionError('Bedingung nicht erfüllt: ' + check)
        page.wait_for_timeout(50)


def template(key):
    encoded = re.search(rf"const {key}_TEMPLATE_B64 = '([^']+)'", original().decode())[1]
    return ZipFile(BytesIO(checked(b64decode(encoded, validate=True), TEMPLATES[key])))


def cells(book):
    sheet = ET.fromstring(book.read("xl/worksheets/sheet1.xml"))
    return {c.get("r"): c for c in sheet.findall(".//{*}row/{*}c")}


def formulas(mapping):
    return {ref: c.findtext("{*}f") for ref, c in mapping.items() if c.find("{*}f") is not None}


class Quellen(unittest.TestCase):
    def test_vorlagen(self):
        for key in TEMPLATES:
            with self.subTest(key=key), template(key) as book:
                self.assertIsNone(book.testzip())
                self.assertIn("xl/media/image2.png", book.namelist())
                self.assertEqual(len(formulas(cells(book))), 5 if key == "LEGACY" else 27)
                for name in book.namelist():
                    if name.endswith(".rels"):
                        self.assertFalse(any(link.get("TargetMode") == "External"
                                             for link in ET.fromstring(book.read(name))))


class BrowserCase(unittest.TestCase):
    init_script = ""
    @classmethod
    def setUpClass(cls):
        OUTPUT.mkdir(parents=True, exist_ok=True)
        if BUILD:
            base = ROOT / "dist"
            cls.resources = {URL + str(f.relative_to(base)): f.read_bytes()
                             for f in base.rglob("*") if f.is_file()}
            cls.resources[URL] = cls.resources[URL + "index.html"]
        else:
            cls.resources = {URL: original(), **scripts()}
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=BROWSER)
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        context = self.browser.new_context(viewport={"width": 390, "height": 844},
                                           device_scale_factor=2, is_mobile=True, has_touch=True,
                                           locale="de-DE", timezone_id="Europe/Berlin",
                                           service_workers="block")
        self.addCleanup(context.close)
        self.errors = []
        self.alerts = []

        def intercept(route):
            url = route.request.url
            if url not in self.resources:
                self.errors.append(url)
                return route.abort()
            mime = "text/html" if url == URL else (mimetypes.guess_type(url)[0] or "application/javascript")
            route.fulfill(body=self.resources[url], content_type=mime + "; charset=utf-8")

        context.route("**/*", intercept)
        if BUILD:
            context.on('console', lambda msg: self.errors.append(msg.text[:240])
                       if 'content security policy' in msg.text.lower() else None)
        if self.init_script:
            context.add_init_script(self.init_script)
        self.page = p = context.new_page()
        p.set_default_timeout(6000)
        p.on("pageerror", lambda exc: self.errors.append(str(exc)))
        p.on("dialog", lambda d: (self.alerts.append(d.message), d.accept()))
        p.goto(URL)
        p.wait_for_selector(".spesen-row")
        if BUILD:
            # Nur der Test stellt die alten Namen für interne Grenzprüfungen bereit.
            p.evaluate("""async () => {
                for (const [file, name] of [['signature', 'signaturePad'], ['form', 'collectData'],
                                             ['actions', 'prepareExport']]) {
                    window[name] = (await import('./src/' + file + '.js'))[name];
                }
            }""")

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def personal(self):
        p = self.page
        p.fill("#name", "Test Person")
        p.fill("#iban", "DE00TEST")
        p.select_option("#standort", "Esslingen")
        p.fill("#einreichDatum", "2026-03-10")
        p.check("#copyNameCheckbox")
        self.assertEqual(p.input_value("#klarname"), "Test Person")

    def sign(self):
        p = self.page
        p.locator("#signatureCanvas").scroll_into_view_if_needed()
        box = p.locator("#signatureCanvas").bounding_box()
        p.mouse.move(box["x"] + 15, box["y"] + 30)
        p.mouse.down()
        p.mouse.move(box["x"] + 90, box["y"] + 65, steps=8)
        p.mouse.up()
        self.assertFalse(p.evaluate("signaturePad.isEmpty()"))

    def sample(self):
        self.personal()
        p = self.page
        p.fill(".spesen-datum", "2026-03-09")
        p.fill(".spesen-zweck", "Bus & Bahn")
        p.fill(".spesen-eur", "12.34")
        p.fill(".spesen-beleg", "007")
        p.tap("#addSpesenBtn")
        self.assertEqual(p.locator(".spesen-beleg").last.input_value(), "8")
        for field, value in [("datum", "2026-03-08"), ("zweck", "=Test <B>"),
                             ("eur", "0.66"), ("beleg", "A-2")]:
            p.locator(".spesen-" + field).last.fill(value)
        p.fill(".fahrt-datum", "2026-03-07")
        p.fill(".fahrt-ort", "Testort")
        p.fill(".fahrt-firma", "Testfirma")
        p.fill(".fahrt-km", "15")
        p.fill("#kommentar", "Test <Text> & Info")
        self.sign()

    def download(self, button, suffix):
        with self.page.expect_download(timeout=20000) as event:
            self.page.tap("#" + button)
        download = event.value
        self.assertTrue(download.suggested_filename.endswith(suffix))
        path = OUTPUT / download.suggested_filename
        download.save_as(path)
        return path


class Smartphone(BrowserCase):
    def test_mobilbreiten(self):
        p = self.page
        for width in (320, 360, 390, 430):
            p.set_viewport_size({"width": width, "height": 844})
            p.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
            with self.subTest(width=width):
                self.assertEqual(p.evaluate("document.documentElement.scrollWidth"), width)

    def test_exportpflichten(self):
        p = self.page
        for message in ["Pflichtfelder", "unterschreibe", "mindestens"]:
            p.tap("#generateHtmlBtn")
            self.assertIn(message, self.alerts[-1])
            if message == "Pflichtfelder":
                self.personal()
            elif message == "unterschreibe":
                self.sign()

    def test_vorschau_und_html(self):
        self.sample()
        p = self.page
        self.assertEqual([p.inner_text(f"#sum{k}Val") for k in ("Spesen", "Km", "Fahrt", "Total")],
                         ["13,00 €", "15 km", "4,50 €", "17,50 €"])
        p.tap("#previewBtn")
        self.assertIn("17,50", p.inner_text("#previewSheet"))
        p.tap("#previewClose")
        html = self.download("generateHtmlBtn", ".html").read_text()
        self.assertLess(html.index("08.03.2026"), html.index("09.03.2026"))
        for token in ("17,50", "007", "Bus &amp; Bahn", "=Test &lt;B&gt;", "Test &lt;Text&gt; &amp; Info"):
            self.assertIn(token, html)
        self.assertEqual(html.count("data:image/png;base64,"), 2)

    def test_pdf(self):
        self.sample()
        from pdf_pages import pages
        from collections import Counter
        for (width, height), pixels in pages(self.download("generatePdfBtn", ".pdf")):
            self.assertAlmostEqual(width, 595.28, delta=1)
            self.assertAlmostEqual(height, 841.89, delta=1)
            colors = Counter(zip(pixels[::3], pixels[1::3], pixels[2::3]))
            self.assertLess(max(colors.values()) / (len(pixels) // 3), 0.999)

    def check_book(self, key, button, expected):
        self.sample()
        date_cell = "I55" if key == "LEGACY" else "C11"
        with template(key) as source, ZipFile(self.download(button, ".xlsx")) as export:
            self.assertIsNone(export.testzip())
            for name in source.namelist():
                if name not in ("xl/worksheets/sheet1.xml", "xl/media/image2.png"):
                    self.assertEqual(source.read(name), export.read(name), name)
            self.assertNotEqual(source.read("xl/media/image2.png"), export.read("xl/media/image2.png"))
            before, after = cells(source), cells(export)
            remaining = formulas(before)
            self.assertEqual(remaining.pop(date_cell), "TODAY()")
            self.assertEqual(formulas(after), remaining)
            expected[date_cell] = "46091"
            for ref, value in expected.items():
                with self.subTest(ref=ref):
                    cell = after[ref]
                    self.assertEqual(cell.findtext("{*}v") or cell.findtext(".//{*}t"), value)
                    if ref in before:
                        style = "59" if key == "LEGACY" and ref == "A61" else before[ref].get("s")
                        self.assertEqual(cell.get("s"), style)
                    if value.startswith("="):
                        self.assertEqual(cell.get("t"), "inlineStr")

    def test_legacy(self):
        self.check_book("LEGACY", "generateLegacyBtn", {
            "C2": "Test Person", "C6": "DE00TEST", "H4": "X",
            "A13": "46089", "B13": "=Test <B>", "G13": "A-2", "I13": "0.66",
            "B14": "Bus & Bahn", "G14": "7", "I14": "12.34", "I28": "13",
            "A34": "46088", "B34": "Testort", "D34": "Testfirma", "I34": "15",
            "I45": "15", "I47": "4.5", "I50": "17.5", "E58": "Test Person",
            "A61": "Test <Text> & Info"})

    def test_excel(self):
        self.check_book("XLSX", "generateExcelBtn", {
            "C7": "Test Person", "C8": "DE00TEST", "C9": "Esslingen", "C10": "0.3",
            "A15": "46089", "B15": "=Test <B>", "G15": "A-2", "I15": "0.66",
            "B16": "Bus & Bahn", "G16": "7", "I16": "12.34", "I35": "13",
            "A39": "46088", "B39": "Testort", "D39": "Testfirma", "H39": "15",
            "I39": "4.5", "H53": "15", "I53": "4.5", "H56": "17.5",
            "C64": "Test Person", "A59": "Test <Text> & Info"})

    def test_excel_grenzen(self):
        self.sample()
        for legacy, spesen, fahrten in [(True, 14, 11), (False, 20, 14)]:
            for extra in ("", "spesen", "fahrten"):
                ok = self.page.evaluate("""async ([legacy, n, k]) => {
                    const d = collectData();
                    d.spesen = Array(n).fill(d.spesen[0]);
                    d.fahrten = Array(k).fill(d.fahrten[0]);
                    return !!(window.prepareExport
                        ? await prepareExport(legacy ? 'xlsxl' : 'xlsx', d)
                        : await makeXlsxBlob(d, legacy));
                }""", [legacy, spesen + (extra == "spesen"), fahrten + (extra == "fahrten")])
                self.assertEqual(ok, not extra)
        self.assertEqual(len(self.alerts), 4)

    def test_entwurf(self):
        self.sample()
        p = self.page
        p.tap("#settingsBtn")
        p.fill("#sbMail", "test@example.invalid")
        p.select_option("#sendMode", "eml")
        p.tap("#settingsBtn")
        p.tap('[data-fmt="xlsxl"]')
        path = self.download("emailPdfBtn", ".eml")
        mail = BytesParser(policy=policy.default).parsebytes(path.read_bytes())
        self.assertEqual(mail["To"], "test@example.invalid")
        self.assertEqual(mail["X-Unsent"], "1")
        self.assertIn("17,50 EUR", mail.get_body().get_content())
        attachment, = mail.iter_attachments()
        with ZipFile(BytesIO(attachment.get_payload(decode=True))) as book:
            self.assertEqual(cells(book)["I50"].findtext("{*}v"), "17.5")

    def test_speicher_reset(self):
        self.sample()
        p = self.page
        p.tap("#previewBtn")
        p.tap("#previewClose")
        for attr, value in [("lang", "ru"), ("lang", "en"), ("theme", "dark"), ("view", "mobile")]:
            if attr == "theme":
                p.tap("#settingsBtn")
            p.tap(f'[data-{attr}="{value}"]')
        p.tap("#settingsBtn")
        p.tap("#resetBtn")
        self.assertEqual(p.input_value("#kommentar"), "")
        self.assertTrue(p.evaluate("signaturePad.isEmpty()"))
        self.assertEqual(p.locator(".spesen-row").count(), 1)
        p.fill(".spesen-zweck", "Teilweise")
        if BUILD:
            p.wait_for_selector('#saveStatus[data-state="saved"]')
        p.reload()
        self.assertEqual(p.input_value(".spesen-zweck"), "Teilweise" if BUILD else "")
        self.assertEqual(p.input_value("#name"), "Test Person")
        self.assertEqual(p.input_value("#iban"), "DE00TEST")
        self.assertEqual(p.input_value("#standort"), "Esslingen")
        self.assertEqual(p.get_attribute("html", "lang"), "en")
        self.assertIn("dark", p.get_attribute("html", "class"))
        self.assertIn("max-w-[430px]", p.get_attribute("#appShell", "class"))
        if BUILD:
            history = p.evaluate("Array.from(document.querySelectorAll('#zweckList option'), o => o.value)")
        else:
            history = json.loads(p.evaluate("localStorage.spesen_zwecke_history"))
        self.assertEqual(history, ["Bus & Bahn", "=Test <B>"])

    def test_bekannte_differenz_unvollstaendige_zeile(self):
        # Bestandsbefund. Bei freigegebener Änderung durch Konsistenztest ersetzen.
        self.page.fill(".spesen-eur", "9.99")
        self.assertEqual(self.page.inner_text("#sumTotalVal"), "9,99 €")
        self.assertEqual(self.page.evaluate("collectData(true).sumTotal"), 0)
