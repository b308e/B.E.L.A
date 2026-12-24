"""Private Komplettausgabe und separates Quellprojekt mit Einzelprüfsummen."""
from argparse import ArgumentParser
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
SUMS = 'PRUEFSUMMEN.sha256'
ORIGINAL = 'original/Spesenabrechnung Eingabemaske.html'
GUIDE = ['Handbuch/' + f for f in ('Spesen-Mobil-Anleitung.pdf', 'Testbon.png',
                                    'Installation.png', 'Belegpruefung.png')]
VENDOR = {'vendor/' + f for f in ('pdf-packages.json', 'esbuild.LICENSE.txt', 'jszip.LICENSE.txt',
          'html2pdf.js.LICENSE.txt', 'html2pdf.bundle.min.js.LICENSE.txt',
          'signature_pad.LICENSE.txt', 'tailwindcss.LICENSE.txt')}


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def digest(data):
    return sha256(data).hexdigest()


def read(name):
    path = ROOT / name
    require(re.fullmatch(r'[\w. /+-]+', name) and all(s not in ('', '.', '..') for s in name.split('/'))
            and path.is_file() and path.resolve() == path, 'Datei fehlt oder unsicherer Pfad – ' + name)
    return path.read_bytes()


def listed():
    result = {}
    for line in read(SUMS).decode('utf-8').splitlines():
        checksum, _, name = line.partition('  ')
        require(re.fullmatch('[a-f0-9]{64}', checksum) and name and name not in result and name != SUMS,
                'Ungültige Prüfsummendatei')
        result[name] = checksum
    require('tools/release.py' in result and 'package.json' in result, 'Unvollständige Prüfliste')
    return result


def sources():
    if (ROOT / '.git').exists():
        index = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode('utf-8')
        names = index.rstrip('\0').split('\0')
    else:
        names = [n for n in listed() if n != ORIGINAL and not n.startswith(('dist/', 'Handbuch/'))]
    require(len(names) == len(set(names)), 'Doppelte Einträge im Quellbestand')
    for n in names:
        require(not re.search(r'(^|/)(?:\.git|\.cache|\.env[^/]*|\.venv|__pycache__|node_modules|dist|'
                              r'backups|belege|privat|private|release|test-output|Handbuch)(/|$)|'
                              r'^original/(?!SHA256SUMS$)|\.(?:xlsx?|xlsm|pdf|zip|eml|jpe?g|pem|key|p12|pfx|pyc)$',
                              n, re.I) and (not n.lower().endswith('.png') or n.startswith('resources/icons/'))
                and n != SUMS, 'Private oder unerwartete Quelldatei – ' + n)
    return {n: read(n) for n in names}


def distribution(src, version):
    """Prüfe den Service Worker, alle Offline-Dateien und die zusätzlichen Lizenzunterlagen."""
    script = read('dist/service-worker.js')
    header, _, worker = script.partition(b'\n')
    require(header.startswith(b'const BUILD = ') and header.endswith(b';')
            and worker == src['service-worker.js'], 'Service Worker neu bauen')
    meta = json.loads(header[len(b'const BUILD = '):-1])
    entries = meta['entries']
    revision = digest(json.dumps([version, worker.decode('utf-8'), entries],
                                 separators=(',', ':'), ensure_ascii=False).encode())[:24]
    require(meta['version'] == version and meta['revision'] == revision, 'Offline-Version prüfen')
    copied = {n: n for n in src if n.startswith(('src/', 'licenses/')) or n in
              ('index.html', 'manifest.webmanifest', 'css/scanner.css', 'THIRD_PARTY_NOTICES.md')}
    copied.update({n.removeprefix('resources/'): n for n in src
                   if n.startswith('resources/icons/') and n.endswith('.png')})
    copied['vendor/ocr/deu.traineddata'] = 'resources/ocr/deu.traineddata'
    runtime = {e['path'] for e in entries}
    notices = {n for n in copied if n.startswith('licenses/') or n == 'THIRD_PARTY_NOTICES.md'}
    expected = (set(copied) - notices) | {
        'assets/LEGACY.xlsx', 'assets/XLSX.xlsx', 'assets/logo.js', 'assets/template-hashes.js',
        'css/app.css', 'vendor/jszip.min.js', 'vendor/signature_pad.umd.min.js',
        'vendor/html2pdf.bundle.min.js', 'vendor/ocr/tesseract-core-lstm.wasm',
        'vendor/ocr/tesseract-core-lstm.js'}
    require(len(runtime) == len(entries) and runtime == expected,
            'Offline-Dateiliste prüfen – ' + str(sorted(runtime ^ expected)))
    expected |= notices | VENDOR | {'service-worker.js'}
    dist = ROOT / 'dist'
    present = {p.relative_to(dist).as_posix() for p in dist.rglob('*') if p.is_file() or p.is_symlink()}
    require(expected == present, 'Unerwartete oder fehlende Build-Dateien – ' + str(sorted(expected ^ present)))
    files = {n: read('dist/' + n) for n in expected}
    for path, source in copied.items():
        require(files[path] == src[source], 'Build weicht von Quelle ab – ' + path)
    for entry in entries:
        data = files[entry['path']]
        require(len(data) == entry['bytes'] and digest(data) == entry['sha256'],
                'Offline-Datei beschädigt – ' + entry['path'])
    print('Offline-Build', version, revision, len(entries), 'Laufzeitdateien geprüft')
    return {'dist/' + n: data for n, data in files.items()}


def checksums(files):
    return ''.join(f'{digest(files[n])}  {n}\n' for n in sorted(files)).encode('utf-8')


def archive(path, files):
    content = {**files, SUMS: checksums(files)}
    with ZipFile(path, 'x') as out:
        for name in sorted(content):
            info = ZipInfo('spesen-pwa/' + name)  # fester Zeitstempel
            info.create_system = 3
            info.external_attr = 0o100600 << 16
            out.writestr(info, content[name], compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(path) as check:
        require(check.testzip() is None and len(check.namelist()) == len(content), 'ZIP-Prüfung fehlgeschlagen')
        for name, data in content.items():
            require(check.read('spesen-pwa/' + name) == data, 'ZIP-Inhalt weicht ab – ' + name)
    print(path.name, len(content), 'Dateien,', path.stat().st_size, 'Bytes')


def package():
    os.umask(0o077)
    src = sources()
    version = json.loads(src['package.json'])['version']
    require(re.fullmatch(r'\d+\.\d+\.\d+', version), 'Versionsangabe prüfen')
    original = read(ORIGINAL)
    require(checksums({ORIGINAL: original}).strip() == src['original/SHA256SUMS'].strip(),
            'Originalmaske weicht ab')
    private = {**src, ORIGINAL: original, **distribution(src, version)}
    for name in GUIDE:
        data = read(name)
        require(data.startswith(b'%PDF-' if name.endswith('.pdf') else b'\x89PNG\r\n\x1a\n'),
                'Handbuch neu erzeugen – ' + name)
        private[name] = data
    out = ROOT / 'release'
    require(not out.is_symlink(), 'Ausgabepfad prüfen')
    out.mkdir(exist_ok=True, mode=0o700)
    with TemporaryDirectory(dir=out) as folder:
        names = {}
        for label, files in [('privat', private), ('Quellcode', src)]:
            path = Path(folder) / f'Spesen-Mobil-{version}-{label}.zip'
            archive(path, files)
            names[path.name] = path.read_bytes()
        (Path(folder) / 'SHA256SUMS.txt').write_bytes(checksums(names))
        for name in [*names, 'SHA256SUMS.txt']:
            (Path(folder) / name).replace(out / name)


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Entpackte Dateien mit der Prüfliste abgleichen')
    if parser.parse_args().check:
        entries = listed()
        for name, checksum in entries.items():
            require(digest(read(name)) == checksum, 'Prüfsumme weicht ab – ' + name)
        print(len(entries), 'Dateien stimmen mit der Prüfliste überein.')
    else:
        package()
