"""Lokale Bild- und Kameratests mit synthetischen Belegen und Videoframes."""
from base64 import b64decode
from struct import unpack
import unittest

from test_original import wait_until, BrowserCase, BUILD, ROOT


@unittest.skipUnless(BUILD, "Phase 4")
class Scanner(BrowserCase):
    init_script = (ROOT / 'tests/receipt.js').read_text()

    def screen(self, page):
        self.page.wait_for_selector(f'#scanner[open][data-page="{page}"]', timeout=10000)

    def start(self):
        self.page.tap('#openScanner')
        self.screen('start')
        self.assertEqual(self.page.evaluate('testCamera.requests.length'), 0)

    def upload(self, mode='receipt', kind='png'):
        data = b64decode(self.page.evaluate(
            "([mode, type]) => receipt(mode).toDataURL('image/'+type).split(',')[1]", [mode, kind]))
        self.page.set_input_files('#scanFile', {'name': 'test.' + kind, 'mimeType': 'image/' + kind,
                                                'buffer': data})
        self.screen('edit')
        return data

    def states(self):
        return self.page.evaluate('testCamera.tracks.map(t => t.readyState)')

    def test_autoaufnahme_und_duplikat(self):
        p = self.page
        self.start()
        p.tap('#startCamera')
        self.screen('live')
        self.assertFalse(p.evaluate("testCamera.requests[0].audio"))
        self.assertEqual(p.evaluate("testCamera.requests[0].video.facingMode.ideal"), 'environment')
        self.screen('edit')
        self.assertEqual(self.states(), ['ended'])
        self.assertFalse(p.is_disabled('#cropAuto'))
        p.tap('#applyCrop')
        self.screen('result')
        self.assertEqual(unpack('>II', self.download('saveSource', '.png').read_bytes()[16:24]), (720, 1080))
        self.download('saveScan', '.png')
        p.tap('#nextScan')
        self.screen('live')
        wait_until(p, "() => scanHint.textContent.includes('Ähnlicher')")
        p.wait_for_timeout(1350)
        self.assertEqual(self.states(), ['ended', 'live'])
        p.tap('#capturePhoto')
        self.screen('edit')
        self.assertIn('Duplikate', p.inner_text('#scanWarning'))
        self.assertEqual(self.states(), ['ended', 'ended'])
        p.tap('#scanClose')
        self.assertIn('verwerfen', self.alerts[-1])

    def test_kamerawechsel_automatik_aus_und_verlassen(self):
        p = self.page
        p.evaluate("testCamera.mode = 'blank'")
        self.start()
        p.tap('#startCamera')
        self.screen('live')
        wait_until(p, "() => scanHint.textContent.includes('unscharf')")
        p.uncheck('#scanAuto')
        p.evaluate("testCamera.mode = 'receipt'")
        p.select_option('#scanDevice', 'front')
        self.screen('live')
        wait_until(p, "() => scanHint.textContent.includes('Zum Auslösen')")
        self.assertEqual(self.states(), ['ended', 'live'])
        self.assertEqual(p.evaluate('testCamera.requests[1].video.deviceId.exact'), 'front')
        p.tap('#scanBack')
        self.screen('start')
        self.assertEqual(self.states(), ['ended', 'ended'])
        p.tap('#startCamera')
        self.screen('live')
        p.keyboard.press('Escape')
        p.wait_for_selector('#scanner', state='hidden')
        self.assertEqual(self.states()[-1], 'ended')

    def test_kamera_verweigert_und_ausfall(self):
        p = self.page
        p.evaluate("testCamera.mode = 'deny'")
        self.start()
        p.tap('#startCamera')
        wait_until(p, "() => scanWarning.textContent.includes('Kein Kamerazugriff')")
        self.assertTrue(p.is_visible('#importPhoto'))
        p.evaluate("testCamera.mode = 'empty'")
        p.tap('#startCamera')
        self.screen('live')
        p.evaluate("testCamera.tracks[0].dispatchEvent(new Event('ended'))")
        self.screen('start')
        self.assertIn('verfügbar', p.inner_text('#scanWarning'))
        self.assertEqual(self.states(), ['ended'])
        self.upload()
        self.assertTrue(p.is_visible('#applyCrop'))

    def test_spaete_freigabe_und_hintergrund(self):
        p = self.page
        p.evaluate("testCamera.mode = 'wait'")
        self.start()
        p.tap('#startCamera')
        self.screen('busy')
        p.tap('#scanClose')
        p.evaluate('testCamera.allow()')
        wait_until(p, "() => testCamera.tracks[0]?.readyState === 'ended'")
        self.assertFalse(p.is_visible('#scanner'))
        p.evaluate("testCamera.mode = 'blank'")
        p.tap('#openScanner')
        p.tap('#startCamera')
        self.screen('live')
        p.evaluate("""() => {
            Object.defineProperty(document,'hidden',{value:true});
            document.dispatchEvent(new Event('visibilitychange'));
        }""")
        self.screen('start')
        self.assertIn('angehalten', p.inner_text('#scanWarning'))
        self.assertEqual(self.states(), ['ended', 'ended'])

    def test_import_korrektur_und_original(self):
        p = self.page
        workers = []
        p.on('worker', lambda worker: workers.append(worker.url))
        self.start()
        original = self.upload(kind='jpeg')
        self.assertTrue(any(url.endswith('/scan/worker.js') for url in workers))
        self.assertFalse(p.is_disabled('#cropAuto'))
        detected = p.get_attribute('#scanOutline', 'points')
        p.tap('#cropFull')
        self.assertNotEqual(p.get_attribute('#scanOutline', 'points'), detected)
        p.tap('#cropAuto')
        self.assertEqual(p.get_attribute('#scanOutline', 'points'), detected)
        corner = p.locator('#scanHandles button').first
        box = corner.bounding_box()
        x, y = box['x'] + 22, box['y'] + 22
        p.mouse.move(x, y)
        p.mouse.down()
        p.mouse.move(x + 24, y + 20, steps=4)
        self.assertTrue(p.is_visible('#scanLens'))
        p.mouse.up()
        self.assertFalse(p.is_visible('#scanLens'))
        self.assertNotEqual(p.get_attribute('#scanOutline', 'points'), detected)
        p.tap('#cropAuto')
        p.tap('#scanRotate')
        p.tap('#applyCrop')
        self.screen('result')
        image = self.download('saveScan', '.png').read_bytes()
        width, height = unpack('>II', image[16:24])
        self.assertTrue(840 < width < 910 and 420 < height < 470, (width, height))
        self.assertEqual(self.download('saveSource', '.jpg').read_bytes(), original)
        self.assertIn('Standort', self.alerts[-1])
        p.tap('#scanZoom')
        self.assertEqual(p.get_attribute('#scanZoom', 'aria-pressed'), 'true')
        self.assertTrue(p.evaluate('resultStage.scrollWidth > resultStage.clientWidth'))
        p.tap('#scanBack')
        self.screen('edit')
        p.uncheck('#scanContrast')
        p.tap('#applyCrop')
        self.screen('result')
        self.assertNotEqual(self.download('saveScan', '.png').read_bytes(), image)
        self.assertEqual(p.evaluate('testCamera.requests.length'), 0)

    def test_grosses_foto_mit_exif_ausrichtung(self):
        p = self.page
        self.start()
        raw = b64decode(p.evaluate("""() => {
            const canvas = document.createElement('canvas');
            canvas.width = 4000;
            canvas.height = 3000;
            canvas.getContext('2d').drawImage(receipt(),0,0,4000,3000);
            return canvas.toDataURL('image/jpeg',0.85).split(',')[1];
        }"""))
        # EXIF-Eintrag 0x0112, Ausrichtung 6 (90° im Uhrzeigersinn).
        exif = bytes.fromhex('ffe1 0022 457869660000 4949 2a00 08000000 0100 '
                             '1201 0300 01000000 06000000 00000000')
        original = raw[:2] + exif + raw[2:]
        p.set_input_files('#scanFile', {'name': 'phone.jpg', 'mimeType': 'image/jpeg', 'buffer': original})
        self.screen('edit')
        width, height = p.evaluate("""() => {
            const canvas = scanStill.querySelector('canvas');
            return [canvas.width,canvas.height];
        }""")
        self.assertLess(width, height)
        self.assertLessEqual(height, 2560)
        self.assertTrue(3900000 < width*height <= 4000000)
        p.tap('#cropFull')
        p.tap('#applyCrop')
        self.screen('result')
        self.assertEqual(p.evaluate('[scanResult.width,scanResult.height]'), [width, height])
        self.assertEqual(self.download('saveSource', '.jpg').read_bytes(), original)
        p.tap('#scanClose')
        self.assertTrue(p.evaluate('scanResult.width === 0 && !scanStill.childElementCount'))

    def test_vorschau_bleibt_getrennt_vom_entwurf(self):
        p = self.page
        self.personal()
        p.fill('.spesen-datum', '2026-03-09')
        p.fill('.spesen-zweck', 'Bisheriger Inhalt')
        p.fill('.spesen-eur', '12.34')
        self.start()
        self.upload()
        p.tap('#applyCrop')
        p.tap('#showScan')
        wait_until(p, "() => referenceImage.naturalWidth > 0")
        self.assertTrue(p.is_visible('#scanReference'))
        self.assertEqual(p.input_value('.spesen-zweck'), 'Bisheriger Inhalt')
        self.assertEqual(p.input_value('.spesen-eur'), '12.34')
        self.sign()
        html = p.evaluate("""async () => {
            const {makeExport} = await import('./src/exports/index.js');
            return (await makeExport('html',collectData())).blob.text();
        }""")
        self.assertIn('Bisheriger Inhalt', html)
        self.assertNotIn('blob:', html)
        self.assertEqual(html.count('data:image/png;base64,'), 2)
        p.tap('summary')
        backup = self.download('backupBtn', '.json').read_text()
        self.assertIn('Bisheriger Inhalt', backup)
        for token in ('data:image', 'blob:', 'fingerprint'):
            self.assertNotIn(token, backup)
        p.tap('#removeScan')
        self.assertIsNone(p.get_attribute('#referenceImage', 'src'))
        p.tap('#openScanner')
        self.upload()
        self.assertIn('Duplikate', p.inner_text('#scanWarning'))
        p.tap('#applyCrop')
        p.tap('#showScan')
        p.tap('#resetBtn')
        p.wait_for_selector('#scanReference', state='hidden')
        self.assertIsNone(p.get_attribute('#referenceImage', 'src'))

    def test_beschaedigte_dateien_und_manueller_zuschnitt(self):
        p = self.page
        p.set_viewport_size({'width': 320, 'height': 568})
        p.evaluate('window.Worker = undefined')
        self.start()
        raw = b64decode(p.evaluate("receipt().toDataURL().split(',')[1]"))
        for data, expected in [(b'<svg onload="alert(1)"/>', 'nicht lesbar'),
                               (raw[:90], 'nicht lesbar'),
                               (raw[:16] + b'\x00\x00\x40\x00' + raw[20:], 'zu groß')]:
            p.set_input_files('#scanFile', {'name': 'test.png', 'mimeType': 'image/png', 'buffer': data})
            self.screen('start')
            self.assertIn(expected, p.inner_text('#scanWarning'))
        self.assertFalse(self.alerts)
        self.upload('empty')
        self.assertIn('selbst', p.inner_text('#scanWarning'))
        self.assertTrue(p.is_disabled('#cropAuto'))
        before = p.get_attribute('#scanOutline', 'points')
        p.locator('#scanHandles button').first.press('ArrowRight')
        self.assertNotEqual(p.get_attribute('#scanOutline', 'points'), before)
        p.tap('#applyCrop')
        self.screen('result')
        self.assertTrue(p.is_visible('#showScan'))
        for width, height in [(320, 568), (844, 390)]:
            p.set_viewport_size({'width': width, 'height': height})
            self.assertTrue(p.evaluate("scanner.scrollWidth <= scanner.clientWidth"))
