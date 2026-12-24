"""Echter Service Worker unter einem Unterpfad. Nur lokaler HTTP-Server und Testdaten."""
import json
import struct
import threading
import tempfile
import unittest
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from zipfile import ZipFile

from playwright.sync_api import sync_playwright
from test_original import wait_until, BrowserCase, BROWSER, BUILD, ROOT
import test_ocr
from test_storage import stored
from tools.serve import headers

MODEL = 'vendor/ocr/deu.traineddata'
PREFIX = '/mobil/'


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        path = urlsplit(self.path).path
        key = path[len(PREFIX):] or 'index.html'
        self.server.requests.append(self.path)
        if self.server.disabled or not path.startswith(PREFIX) or key not in self.server.files:
            self.send_error(503 if self.server.disabled else 404)
            return
        data = self.server.files[key]
        self.send_response(200)
        for name, value in headers(key).items():
            self.send_header(name, value)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def metadata(files):
    line = files['service-worker.js'].split(b'\n', 1)[0]
    return json.loads(line.removeprefix(b'const BUILD = ').removesuffix(b';'))


def new_version(files):
    """Aktualisierte Testkopie im RAM, Build im Dateisystem unverändert."""
    data = metadata(files)
    worker = files['service-worker.js'].split(b'\n', 1)[1]
    index = files['index.html'].replace(b'<title>', b'<title>Update ')
    files['index.html'] = index
    data['version'] = '9.9.9'
    data['revision'] = sha256(index).hexdigest()[:24]
    entry = next(f for f in data['entries'] if f['path'] == 'index.html')
    entry.update(bytes=len(index), sha256=sha256(index).hexdigest())
    files['service-worker.js'] = b'const BUILD = ' + json.dumps(data).encode() + b';\n' + worker


@unittest.skipUnless(BUILD, "Phase 6")
class Mobil(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        base = ROOT / 'dist'
        cls.dist = {f.relative_to(base).as_posix(): f.read_bytes() for f in base.rglob('*') if f.is_file()}
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.chromium = pw.chromium

    def setUp(self):
        self.http = http = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        self.url = f'http://127.0.0.1:{http.server_port}{PREFIX}'
        http.files = self.dist.copy()
        http.requests = []
        http.disabled = False
        threading.Thread(target=http.serve_forever, kwargs={'poll_interval': .05}, daemon=True).start()
        self.addCleanup(http.server_close)
        self.addCleanup(http.shutdown)
        profile = tempfile.TemporaryDirectory()
        self.addCleanup(profile.cleanup)
        self.profile = profile.name
        self.errors = []
        self.violations = []
        self.start_browser()

    def start_browser(self):
        self.context = ctx = self.chromium.launch_persistent_context(
            self.profile, executable_path=BROWSER,
            viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True,
            locale='de-DE', timezone_id='Europe/Berlin', service_workers='allow')
        self.addCleanup(ctx.close)
        ctx.add_init_script((ROOT / 'tests/receipt.js').read_text())
        ctx.on('weberror', lambda e: self.errors.append(str(e.error)))
        ctx.on('request', self.check_request)
        ctx.on('console', lambda msg: self.violations.append(msg.text[:240])
               if 'content security policy' in msg.text.lower() else None)
        ctx.set_default_timeout(10000)

    def check_request(self, request):
        if not request.url.startswith(('http:', 'https:')):
            return
        monitor = self.url.removesuffix(PREFIX) + '/test-status'
        if request.method != 'GET' or not (request.url.startswith(self.url) or request.url == monitor):
            self.errors.append(request.url[:100])

    def tearDown(self):
        self.assertEqual(self.errors, [])
        self.assertEqual(self.violations, [])

    def open(self, state='ready', path=''):
        self.page = p = self.context.new_page()
        p.goto(self.url + path)
        self.state(state)
        return p

    def state(self, name):
        self.page.wait_for_selector(f'#pwaBar[data-state="{name}"]')

    def offline(self):
        self.http.requests.clear()
        self.http.disabled = True
        self.context.set_offline(True)

    def keys(self):
        return self.page.evaluate('''async () => {
            const names = await caches.keys();
            return Object.fromEntries(await Promise.all(names.map(async name =>
              [name,(await (await caches.open(name)).keys()).map(r => r.url)])));
        }''')

    def sign(self):
        self.page.evaluate("async () => window.signaturePad = (await import('./src/signature.js')).signaturePad")
        BrowserCase.sign(self)

    def test_manifest_symbole_und_cacheumfang(self):
        p = self.open()
        manifest = json.loads(self.dist['manifest.webmanifest'])
        self.assertEqual([manifest[k] for k in ('start_url', 'scope', 'display')], ['./', './', 'standalone'])
        icons = manifest['icons']
        self.assertEqual([(i['sizes'], i['purpose']) for i in icons],
                         [('192x192', 'any'), ('512x512', 'any'), ('512x512', 'maskable')])
        for icon in icons + [{'src': 'icons/apple-touch-icon.png', 'sizes': '180x180'}]:
            png = self.dist[icon['src']]
            self.assertEqual(png[:8], b'\x89PNG\r\n\x1a\n')
            self.assertEqual('%dx%d' % struct.unpack('>II', png[16:24]), icon['sizes'])
        data = metadata(self.dist)
        self.assertEqual(data['version'], json.loads((ROOT / 'package.json').read_text())['version'])
        for entry in data['entries']:
            buf = self.dist[entry['path']]
            self.assertEqual(sha256(buf).hexdigest(), entry['sha256'])
            self.assertEqual(len(buf), entry['bytes'])
        self.assertTrue(p.evaluate("!!navigator.serviceWorker.controller"))
        session = self.context.new_cdp_session(p)
        session.send('Page.enable')
        manifest_info = session.send('Page.getAppManifest')
        self.assertEqual(manifest_info['url'], self.url + 'manifest.webmanifest')
        self.assertFalse(manifest_info['errors'])
        self.assertEqual(session.send('Page.getAppId')['appId'], self.url)
        self.assertEqual(session.send('Page.getInstallabilityErrors')['installabilityErrors'], [])
        p.fill('#name', 'Privater Testentwurf')
        p.wait_for_selector('#saveStatus[data-state=saved]')
        self.http.files['test.json'] = b'{}'
        p.evaluate("fetch('./test.json').then(r=>r.json())")
        p.evaluate("fetch('./index.html?test=1').then(r=>r.text())")
        saved = self.keys()
        self.assertEqual(len(saved), 1)
        self.assertEqual(sorted(next(iter(saved.values()))), sorted(self.url + e['path'] for e in data['entries']))
        self.assertNotIn('test.json', str(saved))
        self.assertNotIn('?', str(saved))

    def test_offline_neustart_erster_scan_ocr_und_export(self):
        p = self.open()
        BrowserCase.personal(self)
        p.wait_for_selector('#saveStatus[data-state=saved]')
        self.offline()
        p.close()
        p = self.open('offline')
        self.assertEqual(p.input_value('#name'), 'Test Person')
        test_ocr.Texterkennung.photo(self)
        test_ocr.Texterkennung.read(self)
        self.assertEqual(p.input_value('#ocrDate'), '14.12.2026')
        self.assertEqual(p.input_value('#ocrAmount'), '5,70')
        p.tap('#acceptReceipt')
        p.wait_for_selector('#saveStatus[data-state=saved]')
        self.sign()
        for button, suffix in [('generateLegacyBtn', '.xlsx'), ('generateExcelBtn', '.xlsx'),
                               ('generatePdfBtn', '.pdf'), ('generateHtmlBtn', '.html')]:
            with p.expect_download(timeout=20000) as event:
                p.tap('#' + button)
            file = event.value
            self.assertTrue(file.suggested_filename.endswith(suffix))
            if suffix == '.xlsx':
                with ZipFile(file.path()) as book:
                    self.assertIsNone(book.testzip())
                    self.assertIn(b'TESTMARKT', book.read('xl/worksheets/sheet1.xml'))
            elif suffix == '.pdf':
                self.assertEqual(file.path().read_bytes()[:5], b'%PDF-')
            else:
                self.assertIn('TESTMARKT', file.path().read_text())
        draft = stored(p)['data']['draft']
        self.assertEqual(draft['spesen'][-1]['eur'], '5.70')
        p.goto(self.url + 'index.html?test=2')
        self.state('offline')
        self.assertEqual(stored(p)['data']['draft'], draft)
        self.assertEqual(p.locator('.spesen-eur').last.input_value(), '5.70')
        self.assertFalse([r for r in self.http.requests if r != PREFIX + 'service-worker.js'])

    def test_defekter_erststart_und_erneuter_versuch(self):
        # Gleiche Größe, anderer Inhalt. Die Größe allein genügt nicht.
        original = self.dist[MODEL]
        self.http.files[MODEL] = bytes([original[0] ^ 1]) + original[1:]
        p = self.open('failed')
        self.assertEqual(self.keys(), {})
        self.assertFalse(p.evaluate("!!navigator.serviceWorker.controller"))
        p.fill('#name', 'Formular weiterhin nutzbar')
        p.wait_for_selector('#saveStatus[data-state=saved]')
        self.http.files[MODEL] = original
        p.tap('#pwaBar')
        p.tap('#pwaUpdate')
        self.state('ready')
        self.assertEqual(p.input_value('#name'), 'Formular weiterhin nutzbar')
        self.offline()
        p.reload()
        self.state('offline')
        self.assertEqual(p.input_value('#name'), 'Formular weiterhin nutzbar')

    def test_reparatur_nur_fehlender_datei(self):
        p = self.open()
        self.assertTrue(p.evaluate("""async path => {
            const cache = await caches.open((await caches.keys())[0]);
            return cache.delete(path);
        }""", self.url + MODEL))
        p.tap('#pwaBar')
        self.state('incomplete')
        self.http.requests.clear()
        p.tap('#pwaUpdate')
        self.state('ready')
        self.assertEqual(self.http.requests.count(PREFIX + MODEL), 1)
        self.assertFalse(any('wasm' in key for key in self.http.requests))
        self.assertIn(self.url + MODEL, next(iter(self.keys().values())))
        self.assertIn('aktuell', p.inner_text('#pwaResult'))

    def test_update_mit_zwei_fenstern_und_entwurf(self):
        p = self.open()
        p.fill('#name', 'Testperson')
        p.fill('.spesen-zweck', 'Bahnticket')
        p.fill('.spesen-eur', '12.30')
        p.wait_for_selector('#saveStatus[data-state=saved]')
        self.sign()
        before = stored(p)
        original = next(iter(self.keys()))
        p.evaluate("caches.open('andere-anwendung').then(() => true)")
        q = self.open()
        new_version(self.http.files)
        q.tap('#pwaBar')
        q.tap('#pwaUpdate')
        self.state('waiting')
        p.wait_for_selector('#pwaBar[data-state=waiting]')
        self.assertEqual(len(self.keys()), 3)
        self.assertFalse(p.evaluate('signaturePad.isEmpty()'))
        self.assertEqual(stored(p), before)
        q.close()
        self.assertTrue(p.evaluate("navigator.serviceWorker.getRegistration().then(r => !!r.waiting)"))
        self.assertFalse(p.title().startswith('Update '))
        self.assertEqual(p.input_value('.spesen-eur'), '12.30')
        p.fill('#kommentar', 'Erst nach dem Update-Hinweis ergänzt')
        p.wait_for_selector('#saveStatus[data-state=saved]')
        final = stored(p)
        # Chromium beendet Fenster asynchron. Aktivierung beobachten, ohne einen
        # weiteren Client im Geltungsbereich der App zu öffnen.
        observer = self.context.pages[0]
        address = self.url.removesuffix(PREFIX) + '/test-status'
        observer.route(address, lambda route: route.fulfill(content_type='text/html', body='<!DOCTYPE html>'))
        observer.goto(address)
        p.close()
        wait_until(observer, '''async scope => {
            const r = await navigator.serviceWorker.getRegistration(scope);
            return r?.active?.state === 'activated' && !r.waiting;
        }''', self.url)
        self.offline()
        p = self.open('offline')
        self.assertTrue(p.title().startswith('Update '))
        self.assertIn('9.9.9', p.text_content('#pwaVersion'))
        self.assertEqual(stored(p), final)
        self.assertEqual(p.input_value('#name'), 'Testperson')
        self.assertEqual(p.input_value('#kommentar'), 'Erst nach dem Update-Hinweis ergänzt')
        self.assertEqual(p.input_value('.spesen-eur'), '12.30')
        self.assertTrue(p.evaluate("async () => (await import('./src/signature.js')).signaturePad.isEmpty()"))
        saved = self.keys()
        self.assertIn('andere-anwendung', saved)
        self.assertNotIn(original, saved)
        self.assertEqual(len(saved), 2)

    def test_abgebrochenes_update_bestehende_version_bleibt(self):
        p = self.open()
        p.fill('#kommentar', 'Sicherer Testentwurf')
        p.wait_for_selector('#saveStatus[data-state=saved]')
        original = self.keys()
        new_version(self.http.files)
        del self.http.files['assets/LEGACY.xlsx']
        p.tap('#pwaBar')
        p.tap('#pwaUpdate')
        wait_until(p, "() => document.querySelector('#pwaResult').textContent.includes('fehlgeschlagen')")
        self.state('ready')
        self.assertEqual(self.keys(), original)
        self.assertFalse(p.evaluate("navigator.serviceWorker.getRegistration().then(r => !!r.waiting)"))
        self.offline()
        p.reload()
        self.state('offline')
        self.assertEqual(p.input_value('#kommentar'), 'Sicherer Testentwurf')
        self.assertFalse(p.title().startswith('Update '))
        self.assertTrue(p.evaluate("fetch('./assets/LEGACY.xlsx').then(r=>r.ok)"))

    def test_installationsdialog_sprachen_und_startbildschirm(self):
        p = self.open()
        p.set_viewport_size(dict(width=320, height=660))
        for lang, title in [('en', 'Ready offline'), ('ru', 'Готово к работе офлайн'), ('de', 'Offline bereit')]:
            p.tap(f'[data-lang={lang}]')
            self.assertEqual(p.inner_text('#pwaStatus'), title)
            p.tap('#pwaBar')
            self.assertEqual(p.inner_text('#pwaHeading'), title)
            self.assertTrue(p.evaluate("document.documentElement.scrollWidth <= innerWidth"))
            self.assertTrue(p.evaluate("pwaDialog.scrollWidth <= pwaDialog.clientWidth"))
            p.tap('#pwaClose')
        p.evaluate("""() => {
            const event = new Event('beforeinstallprompt',{cancelable:true});
            window.shown = 0;
            event.prompt = () => window.shown++;
            window.dispatchEvent(event);
        }""")
        p.tap('#pwaBar')
        self.assertEqual(p.evaluate('shown'), 0)
        p.tap('#pwaInstall')
        self.assertEqual(p.evaluate('shown'), 1)
        p.evaluate("window.dispatchEvent(new Event('appinstalled'))")
        self.assertTrue(p.is_hidden('#pwaHelp'))
        self.assertEqual(p.inner_text('#pwaAction'), 'App-Info')

    def test_browser_komplett_neu_starten_ohne_netz(self):
        p = self.open()
        p.fill('#kommentar', 'Erster Start im Browser')
        p.wait_for_selector('#saveStatus[data-state=saved]')
        self.context.close()
        self.http.disabled = True
        self.start_browser()
        self.offline()
        p = self.open('offline')
        self.assertEqual(p.input_value('#kommentar'), 'Erster Start im Browser')
        self.assertIn('Offline aktiv', p.inner_text('#pwaBar'))
        self.assertTrue(p.evaluate("fetch('./vendor/ocr/deu.traineddata').then(r=>r.ok)"))

    def test_gesperrter_offlinespeicher_manuell_nutzbar(self):
        self.context.add_init_script("""Object.defineProperty(window, 'caches', {
            get() { throw new DOMException('Test', 'SecurityError'); }
        })""")
        p = self.open('unavailable')
        self.assertIn('Nur online', p.inner_text('#pwaBar'))
        p.fill('#name', 'Ohne Offline-Speicher')
        p.wait_for_selector('#saveStatus[data-state=saved]')
        p.tap('#pwaBar')
        self.assertTrue(p.is_hidden('#pwaHelp'))
        self.assertTrue(p.is_hidden('#pwaUpdate'))
        p.tap('#pwaClose')
        p.tap('#openScanner')
        p.wait_for_selector('#scanner[open][data-page=start]')

    def test_schutzregeln_und_header(self):
        p = self.open()
        results = p.evaluate("""async () => {
            const files = ['index.html','service-worker.js','src/scan/worker.js','src/ocr/worker.js'];
            return Promise.all(files.map(async url => Object.fromEntries((await fetch(url)).headers)));
        }""")
        for idx, row in enumerate(results):
            policy = row['content-security-policy']
            self.assertIn("frame-ancestors 'none'", policy)
            self.assertNotIn("'unsafe-eval'", policy)
            self.assertEqual("'wasm-unsafe-eval'" in policy, idx == 3)
            self.assertEqual(row['referrer-policy'], 'no-referrer')
            self.assertEqual(row['x-content-type-options'], 'nosniff')
            self.assertIn('camera=(self)', row['permissions-policy'])
        self.assertEqual(self.violations, [])
        # Absichtlich blockierte, harmlose Testaktionen. Kein Aufruf fremder Server.
        p.evaluate("""() => {
            window.cspChecks = [];
            document.addEventListener('securitypolicyviolation', e => cspChecks.push(e.effectiveDirective));
            const script = document.createElement('script');
            script.textContent = 'window.sentinel = 1';
            document.head.appendChild(script);
            fetch('data:text/plain,probe').catch(() => {});
        }""")
        wait_until(p, "() => cspChecks.includes('script-src-elem') && cspChecks.includes('connect-src')")
        self.assertFalse(p.evaluate("Object.hasOwn(window,'sentinel')"))
        self.assertEqual(set(p.evaluate("cspChecks")), {'script-src-elem', 'connect-src'})
        self.assertTrue(all('script-src' in item or 'data:text/plain,probe' in item for item in self.violations),
                        self.violations)
        self.violations.clear()
