"""Ergänzende echte Browser-Engines unter Linux, unabhängig von der Chromium-CI."""
from http.server import ThreadingHTTPServer
import tempfile
import threading
import unittest

from playwright.sync_api import sync_playwright
from tools.serve import Handler
from test_original import BrowserCase, ROOT
import test_ocr


class MobilBrowser(unittest.TestCase):
    def run_engine(self, engine):
        server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        url = f'http://127.0.0.1:{server.server_port}/'
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        with tempfile.TemporaryDirectory() as profile, sync_playwright() as pw:
            ctx = getattr(pw, engine).launch_persistent_context(profile,
                    viewport={'width':390,'height':844},has_touch=True,locale='de-DE',
                    service_workers='allow')
            try:
                print(engine,ctx.browser.version,flush=True)
                bad = []
                ctx.on('request',lambda r: bad.append(r.url[:120]) if
                       r.url.startswith(('http:', 'https:')) and (not r.url.startswith(url) or r.method!='GET') else None)
                ctx.on('weberror',lambda e: bad.append(str(e.error)))
                ctx.on('console',lambda msg: bad.append(msg.text[:240])
                       if 'content security policy' in msg.text.lower() else None)
                ctx.add_init_script((ROOT / 'tests/receipt.js').read_text())
                self.page = p = ctx.new_page()
                p.set_default_timeout(16000)
                p.goto(url)
                p.wait_for_selector('#pwaBar[data-state=ready]')
                self.assertTrue(p.evaluate('!!navigator.serviceWorker.controller'))
                BrowserCase.personal(self)
                p.wait_for_selector('#saveStatus[data-state=saved]')
                # Keine Antworten mehr möglich, auch wenn der Browser „online“ meldet.
                server.shutdown()
                server.server_close()
                p.reload()
                p.wait_for_selector('#pwaBar[data-state=ready], #pwaBar[data-state=offline]')
                self.assertEqual(p.input_value('#name'),'Test Person')
                test_ocr.Texterkennung.photo(self)
                test_ocr.Texterkennung.read(self)
                self.assertEqual(p.input_value('#ocrDate'),'14.12.2026')
                self.assertEqual(p.input_value('#ocrAmount'),'5,70')
                p.tap('#acceptReceipt')
                p.wait_for_selector('#saveStatus[data-state=saved]')
                p.evaluate("async () => {window.signaturePad = (await import('./src/signature.js')).signaturePad}")
                BrowserCase.sign(self)
                for fmt in ['html','xlsx','xlsxl','pdf']:
                    size = p.evaluate("""async fmt => {
                        const {makeExport} = await import('./src/exports/index.js');
                        const {collectData} = await import('./src/form.js');
                        return (await makeExport(fmt,collectData())).blob.size;
                    }""",fmt)
                    self.assertGreater(size,1000,fmt)
                self.assertEqual(bad,[])
            finally:
                ctx.close()

    def test_firefox(self):
        self.run_engine('firefox')

    def test_webkit(self):
        self.run_engine('webkit')


if __name__ == '__main__':
    unittest.main()
