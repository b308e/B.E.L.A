"""Echte IndexedDB mit getrennten Chromium-Kontexten und synthetischen Testdaten."""
import json
import unittest
from test_original import wait_until, BrowserCase, BUILD, URL


def saved(page):
    page.wait_for_selector('#saveStatus[data-state="saved"]')


def stored(page, key="current"):
    return page.evaluate("""key => new Promise((resolve, reject) => {
        const open = indexedDB.open('spesen-mobil');
        open.onsuccess = () => {
            const db = open.result;
            const read = db.transaction('state').objectStore('state').get(key);
            read.onsuccess = () => { resolve(read.result); db.close(); };
            read.onerror = () => reject(read.error);
        };
        open.onerror = () => reject(open.error);
    })""", key)


@unittest.skipUnless(BUILD, "Phase 3")
class Migration(BrowserCase):
    init_script = """if (!localStorage.getItem('other')) {
        localStorage.setItem('other', 'keep');
        localStorage.setItem('spesen_name', 'Alt');
        localStorage.setItem('spesen_iban', 'DE00TEST');
        localStorage.setItem('spesen_lang', 'unbekannt');
        localStorage.setItem('spesen_standort', 'Stuttgart');
        localStorage.setItem('spesen_zwecke_history', '["Bus","Bahn"]');
    }"""

    def test_migration_einmalig_und_loeschen(self):
        p = self.page
        self.assertEqual(p.input_value('#name'), 'Alt')
        self.assertEqual(stored(p, 'legacy')['lang'], 'unbekannt')
        self.assertTrue(p.is_visible('#storageWarning'))
        self.assertEqual(stored(p)['data']['preferences']['zwecke_history'], ['Bus', 'Bahn'])
        p.fill('#name', 'Neu')
        saved(p)
        p.reload()
        p.wait_for_selector('.spesen-row')
        self.assertEqual(p.input_value('#name'), 'Neu')
        self.assertEqual(p.evaluate('localStorage.spesen_name'), 'Alt')
        p.tap('summary')
        with p.expect_navigation():
            p.tap('#eraseBtn')
        p.wait_for_selector('.spesen-row')
        self.assertEqual(p.input_value('#name'), '')
        self.assertIsNone(stored(p, 'legacy'))
        self.assertIsNone(stored(p)['previous'])
        self.assertEqual(p.evaluate('Object.keys(localStorage)'), ['other'])


@unittest.skipUnless(BUILD, "Phase 3")
class Speicher(BrowserCase):
    def test_entwurf_und_reset(self):
        self.sample()
        p = self.page
        p.tap('#addFahrtBtn')
        p.locator('.fahrt-ort').last.fill('Unvollständig')
        saved(p)
        before = stored(p)['data']['draft']
        self.assertEqual(len(before['fahrten']), 2)
        p.reload()
        p.wait_for_selector('.spesen-row')
        self.assertEqual(p.locator('.fahrt-ort').last.input_value(), 'Unvollständig')
        self.assertEqual(p.locator('.spesen-beleg').first.input_value(), '007')
        self.assertEqual(p.inner_text('#sumTotalVal'), '17,50 €')
        self.assertTrue(p.is_checked('#copyNameCheckbox'))
        self.assertTrue(p.evaluate("async () => (await import('./src/signature.js')).signaturePad.isEmpty()"))
        p.locator('.fahrt-row .row-del').last.tap()
        saved(p)
        after = stored(p)['data']['draft']
        self.assertEqual(after['id'], before['id'])
        self.assertEqual(after['fahrten'], before['fahrten'][:1])
        p.tap('#resetBtn')
        saved(p)
        self.assertIsNone(stored(p)['data']['draft'])
        p.reload()
        self.assertEqual(p.input_value('.spesen-zweck'), '')
        self.assertEqual(p.input_value('#iban'), 'DE00TEST')

    def test_backup_import_ruecksicherung(self):
        self.sample()
        p = self.page
        p.tap('summary')
        path = self.download('backupBtn', '.json')
        data = json.loads(path.read_text())
        self.assertEqual(data['version'], 1)
        self.assertNotIn('data:image', path.read_text())
        self.assertEqual(data['draft']['spesen'][0]['beleg'], '007')
        p.fill('#name', 'Andere Person')
        p.fill('#kommentar', 'Neuer Stand')
        saved(p)
        with p.expect_navigation():
            p.set_input_files('#backupFile', path)
        p.wait_for_selector('.spesen-row')
        self.assertEqual(p.input_value('#name'), 'Test Person')
        self.assertEqual(stored(p)['data'], data)
        self.assertIn('Zeilen', self.alerts[-1])
        p.tap('summary')
        with p.expect_navigation():
            p.tap('#undoRestore')
        p.wait_for_selector('.spesen-row')
        self.assertEqual(p.input_value('#kommentar'), 'Neuer Stand')
        self.assertEqual(p.input_value('#name'), 'Andere Person')

    def test_fremde_und_defekte_dateien(self):
        p = self.page
        p.fill('#name', 'Behalten')
        saved(p)
        p.tap('summary')
        saved(p)
        before = stored(p)
        for raw in [b'not JSON', b'{"version":123}', b' ' * 2097153]:
            p.set_input_files('#backupFile', {'name':'test.json', 'mimeType':'application/json', 'buffer':raw})
            wait_until(p, "() => document.querySelector('#backupMessage').textContent.includes('abgelehnt')")
            self.assertEqual(stored(p), before)
        self.assertEqual(self.alerts, [])

    def test_konflikt_zweiter_tab(self):
        p = self.page
        second = p.context.new_page()
        second.goto(URL)
        second.wait_for_selector('.spesen-row')
        p.fill('#name', 'Gespeichert')
        saved(p)
        second.fill('#name', 'Lokal')
        second.wait_for_selector('#saveStatus[data-state="unsaved"]')
        self.assertIn('anderer Tab', second.inner_text('#storageWarning'))
        self.assertEqual(stored(p)['data']['preferences']['name'], 'Gespeichert')

    def test_daten_als_text(self):
        p = self.page
        p.tap('summary')
        data = json.loads(self.download('backupBtn', '.json').read_text())
        payload = '"><b id="unerwartet">Test</b>'
        data['draft']['spesen'][0]['zweck'] = payload
        with p.expect_navigation():
            p.set_input_files('#backupFile', {'name':'test.json', 'mimeType':'application/json',
                                              'buffer':json.dumps(data).encode()})
        self.assertEqual(p.input_value('.spesen-zweck'), payload)
        self.assertEqual(p.locator('#unerwartet').count(), 0)


@unittest.skipUnless(BUILD, "Phase 3")
class OhneSpeicher(BrowserCase):
    init_script = "Object.defineProperty(window, 'indexedDB', {value:undefined});"

    def test_manuell_und_backup_bei_gesperrtem_speicher(self):
        p = self.page
        self.assertTrue(p.is_visible('#storageWarning'))
        p.fill('#name', 'Lokal')
        p.tap('summary')
        self.assertTrue(p.is_hidden('#restoreBtn'))
        data = json.loads(self.download('backupBtn', '.json').read_text())
        self.assertEqual(data['preferences']['name'], 'Lokal')


@unittest.skipUnless(BUILD, "Phase 3")
class Fehlerfall(BrowserCase):
    def test_schreibabbruch_behaelt_letzten_stand(self):
        p = self.page
        p.fill('#name', 'Bestand')
        saved(p)
        before = stored(p)
        p.evaluate("""() => {
            IDBObjectStore.prototype.put = function () {
                throw new DOMException('Test quota', 'QuotaExceededError');
            };
        }""")
        p.fill('#name', 'Weitere Eingabe')
        p.wait_for_selector('#saveStatus[data-state="unsaved"]')
        self.assertEqual(stored(p), before)
        p.tap('summary')
        result = json.loads(self.download('backupBtn', '.json').read_text())
        self.assertEqual(result['preferences']['name'], 'Weitere Eingabe')

    def test_import_abgelehnt(self):
        p = self.page
        p.tap('summary')
        file = self.download('backupBtn', '.json')
        p.fill('#name', 'Erhalten')
        p.tap('#dataPanel summary')
        saved(p)
        before = stored(p)
        p.evaluate("window.confirm = () => { window.cancelled = true; return false; }")
        p.set_input_files('#backupFile', file)
        wait_until(p, '() => window.cancelled === true')
        self.assertEqual(stored(p), before)
        self.assertEqual(p.input_value('#name'), 'Erhalten')
