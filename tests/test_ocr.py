"""Vollständiger OCR-Lauf mit lokalem WASM, deutschem Modell und synthetischen Bons."""
import json
import unittest
from base64 import b64decode
from io import BytesIO
from zipfile import ZipFile

from test_original import BrowserCase, BUILD, ROOT, cells
from test_storage import saved, stored


@unittest.skipUnless(BUILD, "Phase 5")
class Texterkennung(BrowserCase):
    init_script = (ROOT / 'tests/receipt.js').read_text()

    def photo(self, kind='receipt'):
        p = self.page
        if not p.is_visible('#scanner'):
            p.tap('#openScanner')
        p.wait_for_selector('#scanner[open][data-page=start]')
        buf = b64decode(p.evaluate("mode => receipt(mode).toDataURL().split(',')[1]", kind))
        p.set_input_files('#scanFile', {'name': 'bon.png', 'mimeType': 'image/png', 'buffer': buf})
        p.tap('#applyCrop')
        p.wait_for_selector('#scanner[data-page=result]')

    def read(self):
        self.page.tap('#readReceipt')
        self.page.wait_for_selector('#scanner[data-page=review]', timeout=30000)

    def test_echter_worker_korrektur_und_entwurf(self):
        p = self.page
        requests = []
        p.on('request', lambda request: requests.append(request))
        initial_id = p.get_attribute('.spesen-row','data-id')
        self.photo()
        self.assertFalse(any('/vendor/ocr/' in r.url for r in requests))
        self.read()
        self.assertTrue(all(r.method == 'GET' and not r.post_data for r in requests))
        self.assertEqual({r.url.split('/')[-1] for r in requests if '/vendor/ocr/' in r.url},
                         {'tesseract-core-lstm.wasm', 'tesseract-core-lstm.js', 'deu.traineddata'})
        self.assertEqual(p.input_value('#ocrDate'), '14.12.2026')
        self.assertEqual(p.input_value('#ocrPurpose'), 'TESTMARKT')
        self.assertEqual(p.input_value('#ocrNumber'), '1')
        self.assertEqual(p.input_value('#ocrAmount'), '5,70')
        self.assertEqual(p.inner_text('#usePrintedNumber'), '072')
        self.assertEqual(p.locator('#ocrItemList > div').count(), 4)
        self.assertEqual(p.get_attribute('#ocrCheck','data-kind'), 'ok')
        self.assertEqual(p.input_value('.spesen-eur'), '')
        self.assertEqual(p.input_value('.spesen-zweck'), '')
        p.tap('#ocrPhoto')
        self.assertTrue(p.is_visible('#ocrPicture'))
        p.tap('#ocrPhoto')
        p.tap('#usePrintedNumber')
        self.assertTrue(p.is_visible('#ocrExcel'))
        p.fill('#ocrPurpose','Einkauf für Termin')
        p.fill('#ocrAmount','4,99')
        self.assertEqual(p.get_attribute('#ocrCheck','data-kind'), 'warn')
        p.tap('#scanBack')
        p.tap('#readReceipt')
        self.assertEqual(p.input_value('#ocrPurpose'),'Einkauf für Termin')
        p.fill('#ocrAmount','5,70')
        p.tap('#acceptReceipt')
        saved(p)
        self.assertFalse(p.is_visible('#scanner'))
        self.assertEqual(p.locator('.spesen-row').count(), 1)
        self.assertEqual(p.inner_text('#sumTotalVal'), '5,70 €')
        self.assertEqual(p.inner_text('#ocrLines'), '')
        self.assertIsNone(p.get_attribute('#ocrPhotoFull','src'))
        self.assertEqual(p.input_value('#ocrPurpose'), '')
        data = stored(p)['data']
        self.assertEqual(data['draft']['spesen'], [
            {'id':initial_id,'zweck':'Einkauf für Termin','beleg':'072','eur':'5.70','datum':'2026-12-14'}
        ])
        for value in ('TESTMARKT', 'Mineralwasser', 'blob:', 'data:image', 'confidence'):
            self.assertNotIn(value, json.dumps(data))
        p.reload()
        p.wait_for_selector('.spesen-row')
        self.assertEqual(p.input_value('.spesen-beleg'),'072')

    def test_duplikat_und_folgescan(self):
        p = self.page
        p.fill('.spesen-datum','2026-12-14')
        p.fill('.spesen-zweck','TESTMARKT')
        p.fill('.spesen-eur','5.7')
        p.fill('.spesen-beleg','B-12')
        saved(p)
        original = stored(p)['data']['draft']['spesen'][0]
        self.photo()
        self.read()
        self.assertIn('vorhandenen',p.inner_text('#ocrPossibleRepeat'))
        self.assertEqual(p.locator('.spesen-row').count(),1)
        p.evaluate("window.savedConfirm = window.confirm; window.confirm = () => false")
        p.tap('#acceptAndNext')
        self.assertEqual(p.locator('.spesen-row').count(),1)
        self.assertTrue(p.is_visible('#ocrReview'))
        p.evaluate('window.confirm = window.savedConfirm')
        p.tap('#acceptAndNext')
        self.assertTrue(any('Duplikat' in m for m in self.alerts))
        p.wait_for_selector('#scanStart')
        saved(p)
        rows = stored(p)['data']['draft']['spesen']
        self.assertEqual(rows[0],original)
        self.assertEqual(len(rows),2)
        self.assertNotEqual(rows[0]['id'],rows[1]['id'])
        self.assertEqual(rows[1]['beleg'],'1')
        self.photo()
        self.assertIn('Duplikate',p.inner_text('#scanWarning'))
        self.read()
        self.assertTrue(p.is_visible('#ocrPossibleRepeat'))
        p.tap('#scanClose')
        self.assertEqual(p.locator('.spesen-row').count(),2)

    def test_fremdwaehrung_und_ungueltige_eingaben(self):
        p = self.page
        self.photo()
        self.read()
        p.tap('#ocrRaw summary')
        p.tap('#editOcrText')
        self.assertTrue(p.is_disabled('#acceptReceipt'))
        p.fill('#ocrText','TESTMARKT\n29.02.2025\nGesamt 100,00 CHF')
        p.tap('#applyOcrText')
        self.assertIn('100,00 CHF',p.inner_text('#ocrNotice'))
        self.assertEqual(p.input_value('#ocrAmount'),'')
        self.assertEqual(p.input_value('#ocrDate'),'')
        p.fill('#ocrDate','31.04.2026')
        p.tap('#acceptReceipt')
        self.assertTrue(p.is_visible('#ocrProblem'))
        p.fill('#ocrDate','29022024')
        for bad in ['-7,05','1,234','1e9','NaN','42,']:
            p.fill('#ocrAmount',bad)
            p.tap('#acceptReceipt')
            self.assertTrue(p.is_visible('#ocrProblem'))
            self.assertEqual(p.input_value('.spesen-eur'),'')
        p.fill('#ocrAmount','87,64')
        p.tap('#acceptReceipt')
        self.assertEqual(p.input_value('.spesen-datum'),'2024-02-29')
        self.assertEqual(p.input_value('.spesen-eur'),'87.64')

    def test_textkorrektur_und_sichere_ausgabe(self):
        p = self.page
        self.personal()
        self.photo()
        self.read()
        p.fill('#ocrPurpose','=2+3 <B>Probe</B>')
        p.tap('#ocrRaw summary')
        p.tap('#editOcrText')
        payload = 'TESTSHOP\n03.04.2026\n<img src=x onerror=alert(1)> 2,50\nPfand 0,25\nSUMME 2,75 EUR\nMwSt 7% 0,18'
        p.fill('#ocrText',payload)
        p.tap('#applyOcrText')
        self.assertEqual(p.input_value('#ocrPurpose'),'=2+3 <B>Probe</B>')
        self.assertEqual(p.input_value('#ocrAmount'),'2,75')
        self.assertEqual(p.locator('#ocrTaxList > div').count(),1)
        self.assertEqual(p.locator('#ocrLines img, #ocrItemList img').count(),0)
        self.assertFalse(self.alerts)
        p.tap('#acceptReceipt')
        self.sign()
        document = p.evaluate("""async() => {
            const {makeExport} = await import('./src/exports/index.js');
            return (await makeExport('html',collectData())).blob.text();
        }""")
        self.assertIn('&lt;B&gt;Probe&lt;/B&gt;',document)
        self.assertNotIn('onerror',document)
        data = p.evaluate("""async() => {
            const {makeExport} = await import('./src/exports/index.js');
            const file = (await makeExport('xlsxl',collectData())).blob;
            const reader = new FileReader();
            return new Promise(resolve => {
                reader.onload = () => resolve(reader.result.split(',')[1]);
                reader.readAsDataURL(file);
            });
        }""")
        with ZipFile(BytesIO(b64decode(data))) as book:
            sheet = cells(book)
            self.assertIsNone(sheet['B13'].find('{*}f'))
            self.assertEqual(sheet['B13'].findtext('.//{*}t'),'=2+3 <B>Probe</B>')
            self.assertEqual(sheet['I13'].findtext('{*}v'),'2.75')

    def test_abbruch_und_fehlendes_modell(self):
        p = self.page
        p.fill('.spesen-zweck', 'Vorhanden')
        self.photo()
        p.evaluate("() => {readReceipt.click(); cancelOcr.click();}")
        p.wait_for_selector('#scanner[data-page=result]')
        self.assertFalse(p.is_visible('#scanWarning'))
        p.route('**/deu.traineddata', lambda route: route.fulfill(status=404,body=''))
        p.tap('#readReceipt')
        p.wait_for_selector('#scanWarning',timeout=12000)
        self.assertIn('fehlgeschlagen',p.inner_text('#scanWarning'))
        self.assertTrue(p.is_visible('#showScan'))
        p.unroute('**/deu.traineddata')
        self.read()
        p.tap('#scanClose')
        self.assertEqual(p.input_value('.spesen-zweck'),'Vorhanden')
        self.assertEqual(p.locator('.spesen-row').count(),1)

    def test_leeres_bild_und_mobilansichten(self):
        p = self.page
        p.set_viewport_size({'width':320,'height':568})
        self.photo('empty')
        self.read()
        self.assertIn('Kein Text', p.inner_text('#ocrNotice'))
        self.assertFalse(p.input_value('#ocrAmount'))
        for w,h in [(320,568),(390,844),(844,390)]:
            p.set_viewport_size({'width':w,'height':h})
            self.assertTrue(p.evaluate('ocrReview.scrollWidth <= ocrReview.clientWidth && scanner.scrollWidth <= scanner.clientWidth'))
        p.tap('#acceptReceipt')
        self.assertTrue(p.is_visible('#ocrProblem'))
        self.assertEqual(p.input_value('.spesen-zweck'),'')

    def test_automatische_kamera_bis_zur_uebernahme(self):
        p = self.page
        p.tap('#openScanner')
        p.tap('#startCamera')
        p.wait_for_selector('#applyCrop',timeout=12000)
        p.tap('#applyCrop')
        self.read()
        self.assertEqual(p.evaluate('testCamera.tracks[0].readyState'),'ended')
        self.assertEqual(p.input_value('#ocrAmount'),'5,70')
        p.tap('#acceptReceipt')
        self.assertEqual(p.input_value('.spesen-zweck'),'TESTMARKT')
        self.assertEqual(p.input_value('.spesen-beleg'),'1')
