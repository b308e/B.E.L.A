"""Private Handy-Anleitung aus echten Ansichten des Builds und dem synthetischen Testbon."""
from base64 import b64decode, b64encode
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import shutil
import threading
from playwright.sync_api import sync_playwright
from serve import Handler, ROOT


def png(data):
    return 'data:image/png;base64,' + b64encode(data).decode('ascii')


def main():
    version = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
    browser_path = shutil.which('google-chrome') or shutil.which('chromium')
    template = (ROOT / 'tools/handbuch.html').read_text(encoding='utf-8')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=browser_path)
        ctx = browser.new_context(viewport={'width':390, 'height':844}, device_scale_factor=2,
                                  has_touch=True, is_mobile=True, locale='de-DE', color_scheme='light')
        issues = []
        ctx.on('weberror', lambda err: issues.append(str(err.error)))
        ctx.add_init_script((ROOT / 'tests/receipt.js').read_text(encoding='utf-8'))
        p = ctx.new_page()
        with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
            url = f'http://127.0.0.1:{server.server_port}/'
            ctx.on('request', lambda r: issues.append(r.url[:100]) if
                   r.url.startswith(('http:', 'https:')) and (not r.url.startswith(url) or r.method!='GET') else None)
            threading.Thread(target=server.serve_forever,daemon=True).start()
            try:
                p.goto(url)
                p.wait_for_selector('#pwaBar[data-state=ready]')
                p.tap('#pwaBar')
                p.wait_for_selector('#pwaDialog[open]')
                if 'v'+version+' ' not in p.inner_text('#pwaVersion'):
                    raise ValueError('Build und Versionsnummer stimmen nicht überein')
                start = p.screenshot(animations='disabled')
                p.tap('#pwaClose')
                receipt = b64decode(p.evaluate("receipt().toDataURL().split(',')[1]"))
            finally:
                server.shutdown()
        ctx.set_offline(True)
        p.reload()
        p.wait_for_selector('#pwaBar[data-state=offline]')
        p.tap('#openScanner')
        p.wait_for_selector('#scanner[open][data-page=start]')
        p.set_input_files('#scanFile', {'name':'Testbon.png','mimeType':'image/png','buffer':receipt})
        p.tap('#applyCrop')
        p.tap('#readReceipt')
        p.wait_for_selector('#scanner[data-page=review]',timeout=60000)
        if p.input_value('#ocrDate')!='14.12.2026' or p.input_value('#ocrAmount')!='5,70':
            raise ValueError('Das OCR-Beispiel weicht von der Anleitung ab')
        review = p.screenshot(animations='disabled')
        p.tap('#acceptReceipt')
        p.wait_for_selector('#saveStatus[data-state=saved]')
        p.reload()
        p.wait_for_selector('#pwaBar[data-state=offline]')
        if p.input_value('.spesen-eur')!='5.70' or issues:
            raise ValueError('Offline-Prüfung fehlgeschlagen',issues)
        ctx.close()

        doc = browser.new_page()
        doc.set_content(template.replace('%%VERSION%%',version)
                        .replace('%%ICON%%',png((ROOT / 'resources/icons/icon-192.png').read_bytes()))
                        .replace('%%START%%',png(start)).replace('%%SCAN%%',png(review)))
        doc.emulate_media(media='print')
        doc.evaluate('''async () => {
            await document.fonts.ready;
            await Promise.all([...document.images].map(img=>img.decode()));
        }''')
        if not doc.evaluate('''() => [...document.querySelectorAll('article')].every(page=>
            page.scrollHeight<=page.clientHeight+1 && page.scrollWidth<=page.clientWidth+1 &&
            page.querySelector('main').getBoundingClientRect().bottom + 8 <
            page.querySelector('footer').getBoundingClientRect().top)'''):
            raise ValueError('Seitenumbruch oder Abstand in der Anleitung prüfen')
        pdf = doc.pdf(print_background=True,prefer_css_page_size=True,tagged=True)
        browser.close()
    out = ROOT / 'Handbuch'
    out.mkdir(exist_ok=True,mode=0o700)
    for name, data in [('Spesen-Mobil-Anleitung.pdf',pdf), ('Testbon.png',receipt),
                       ('Installation.png',start), ('Belegpruefung.png',review)]:
        (out / name).write_bytes(data)
    print('Handbuch für',version,'erstellt. OCR und gespeicherter Entwurf ohne Testserver geprüft.')


if __name__ == '__main__':
    main()
