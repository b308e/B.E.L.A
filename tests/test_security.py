"""Ausgaben mit synthetischen Texten. Keine Zustellung, keine externen Anfragen."""
import unittest
from base64 import b64decode
from io import BytesIO
from zipfile import ZipFile

from test_original import BrowserCase, BUILD, URL, cells, formulas


@unittest.skipUnless(BUILD, 'Phase 7')
class Schutz(BrowserCase):
    def export(self, fmt):
        return b64decode(self.page.evaluate("""async fmt => {
            const {makeExport} = await import('./src/exports/index.js');
            const {blob} = await makeExport(fmt,collectData());
            const data = new Uint8Array(await blob.arrayBuffer());
            let bin = '';
            for (let i=0; i<data.length; i+=8192) bin+=String.fromCharCode(...data.slice(i,i+8192));
            return btoa(bin);
        }""", fmt))

    def test_nur_text_in_beiden_excel_ausgaben(self):
        self.sample()
        p = self.page
        texts = ['=1+2', '+123', '-123', '@Beispiel', '</t><f>2+3</f>', 'A&B']
        for field, value in zip(['.spesen-zweck', '.spesen-beleg', '.fahrt-ort',
                                 '.fahrt-firma', '#kommentar', '#klarname'], texts):
            p.locator(field).first.fill(value)
        for fmt, name, refs, datum in (
                ('xlsxl', 'LEGACY', ['B14','G14','B34','D34','A61','E58'], 'I55'),
                ('xlsx', 'XLSX', ['B16','G16','B39','D39','A59','C64'], 'C11')):
            with ZipFile(BytesIO(self.resources[URL + 'assets/' + name + '.xlsx'])) as source:
                expected = formulas(cells(source))
                expected.pop(datum)
            with ZipFile(BytesIO(self.export(fmt))) as book:
                out = cells(book)
                self.assertEqual(formulas(out), expected)
                for ref, text in zip(refs, texts):
                    self.assertEqual(out[ref].get('t'), 'inlineStr')
                    self.assertEqual(out[ref].findtext('.//{*}t'), text)

    def test_manipulierte_vorlagen_vor_worker_abgewiesen(self):
        self.sample()
        p = self.page
        for fmt, file in [('xlsxl','LEGACY'), ('xlsx','XLSX')]:
            url = URL + 'assets/' + file + '.xlsx'
            # Selbst ein gültiges ZIP mit zusätzlichen Bytes hat die falsche Prüfsumme.
            p.route(url, lambda route: route.fulfill(body=self.resources[url] + b'TEST'))
            result = p.evaluate("""async fmt => {
                const {makeExport} = await import('./src/exports/index.js');
                try { await makeExport(fmt,collectData()); return 'accepted'; }
                catch (e) { return e.name; }
            }""", fmt)
            self.assertEqual(result, 'TypeError')

    def test_vorschau_export_und_aufraeumen(self):
        self.sample()
        p = self.page
        payload = 'Eintrag </title><b id="marker">A & B</b>'
        p.fill('#name', payload)
        p.fill('#kommentar', payload)
        p.tap('#previewBtn')
        self.assertIn(payload, p.inner_text('#previewSheet'))
        self.assertEqual(p.locator('#marker').count(), 0)
        p.tap('#previewClose')
        self.assertEqual(p.locator('#previewSheet *').count(), 0)
        html = self.export('html')
        self.assertIn(b"default-src 'none'", html)
        self.assertNotIn(b'<b id="marker">', html)
        self.assertIn(b'&lt;/title&gt;', html)
        self.assertTrue(self.export('pdf').startswith(b'%PDF-'))
        self.assertEqual(p.locator('#pdfTemplate *').count(), 0)

    def test_mail_nur_ein_empfaenger(self):
        p = self.page
        self.sample()
        p.tap('#settingsBtn')
        p.select_option('#sendMode', 'eml')
        for address in ['a,b@example.invalid', 'x?cc=probe@example.invalid', 'X <a@example.invalid>']:
            p.fill('#sbMail', address)
            p.tap('#settingsBtn')
            p.tap('#emailPdfBtn')
            self.assertTrue(p.is_visible('#settingsPanel'))
            self.assertIn('E-Mail', self.alerts.pop())
