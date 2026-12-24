"""Lokaler Prüfserver. Ausschließlich statische Dateien aus dist an localhost."""
import mimetypes
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
PAGE_CSP = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)">',
                     (ROOT / 'index.html').read_text(encoding='utf-8'))[1]


def headers(key):
    policy = "default-src 'none'; base-uri 'none'; form-action 'none'"
    if key == 'index.html':
        policy = PAGE_CSP
    elif key in ('service-worker.js', 'src/scan/worker.js', 'src/ocr/worker.js'):
        policy += "; connect-src 'self'; script-src 'self'"
        if key == 'src/ocr/worker.js':
            policy += " 'wasm-unsafe-eval'"
    mime = {
        '.js': 'text/javascript', '.webmanifest': 'application/manifest+json',
        '.wasm': 'application/wasm', '.traineddata': 'application/octet-stream',
    }.get(Path(key).suffix, mimetypes.guess_type(key)[0] or 'application/octet-stream')
    return {
        'Content-Type': mime,
        'Content-Security-Policy': policy + "; frame-ancestors 'none'",
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer',
        'Permissions-Policy': 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Cache-Control': 'no-store',
    }


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        key = urlsplit(self.path).path.removeprefix('/') or 'index.html'
        path = (DIST / key).resolve()
        if not path.is_relative_to(DIST) or not path.is_file() or path.relative_to(DIST).as_posix() != key:
            self.send_error(404)
            return
        data = path.read_bytes()
        self.send_response(200)
        for name, value in headers(key).items():
            self.send_header(name, value)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        if self.command == 'GET':
            self.wfile.write(data)

    do_HEAD = do_GET


if __name__ == '__main__':
    if not (DIST / 'index.html').is_file():
        raise SystemExit('Build fehlt. Zuerst npm run build ausführen.')
    with ThreadingHTTPServer(('127.0.0.1', 3000), Handler) as server:
        print('Lokaler Test unter http://127.0.0.1:3000/', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
