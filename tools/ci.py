"""Sauberer Test-Build mit künstlichen Daten. Kein Zugriff auf das private Original."""
from base64 import b64encode
from hashlib import sha256
from io import BytesIO
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]


def fixture(legacy):
    # Minimale ZIP-/XML-Testdaten für den Exportadapter. Kein Ersatz für die Layoutprüfung.
    if legacy:
        formulas = ['I28', 'I45', 'I47', 'I50']
        date = 'I55'
    else:
        formulas = ['E9', 'G9', 'I9', 'I35', 'H53', 'I53', 'A56', 'D56', 'F56', 'H56', 'H64', 'F69']
        formulas.extend('I'+str(n) for n in range(39,53))
        date = 'C11'
    rows = []
    for row in range(1,70):
        cells = []
        for column in 'ABCDEFGHI':
            ref = column+str(row)
            if ref == date or ref in formulas:
                formula = 'TODAY()' if ref == date else '1+1'
                cells.append(f'<c r="{ref}"><f>{formula}</f><v>2</v></c>')
            else:
                cells.append(f'<c r="{ref}"/>')
        rows.append(f'<row r="{row}">{"".join(cells)}</row>')
    data = BytesIO()
    with ZipFile(data, 'w') as archive:
        archive.writestr(ZipInfo('xl/worksheets/sheet1.xml'),
                         '<worksheet><sheetData>'+''.join(rows)+'</sheetData></worksheet>')
        archive.writestr(ZipInfo('TEST.txt'), 'Synthetische Testdaten, keine Office-Vorlage')
    return b64encode(data.getvalue()).decode()


def main():
    with tempfile.TemporaryDirectory(prefix='spesen-ci-') as name:
        target = Path(name)
        for folder in ('src','css','tools','tests','licenses','resources'):
            shutil.copytree(ROOT / folder, target / folder, ignore=shutil.ignore_patterns('__pycache__'))
        for file in ('package.json','package-lock.json','THIRD_PARTY_NOTICES.md','tailwind.config.cjs',
                     'manifest.webmanifest','service-worker.js','index.html'):
            shutil.copyfile(ROOT / file, target / file)
        (target / 'node_modules').symlink_to(ROOT / 'node_modules',target_is_directory=True)
        icon = b64encode((target / 'resources/icons/icon-192.png').read_bytes()).decode()
        source = (f"const LOGO_B64 = 'data:image/png;base64,{icon}';\n"
                  f"const LEGACY_TEMPLATE_B64 = '{fixture(True)}';\n"
                  f"const XLSX_TEMPLATE_B64 = '{fixture(False)}';\n").encode()
        original = target / 'original'
        original.mkdir()
        (original / 'Spesenabrechnung Eingabemaske.html').write_bytes(source)
        (original / 'SHA256SUMS').write_text(sha256(source).hexdigest()+'  synthetic\n')
        # Der Testordner wird nach dem Lauf samt Ausgaben wieder entfernt.
        for command in (['npm','run','build'], ['npm','run','licenses']):
            subprocess.run(command,cwd=target,check=True)
        modules = ['test_storage','test_scanner','test_ocr','test_pwa','test_security',
                   'test_original.Smartphone.test_mobilbreiten',
                   'test_original.Smartphone.test_vorschau_und_html',
                   'test_original.Smartphone.test_entwurf']
        subprocess.run([sys.executable,'-m','unittest','-v',*modules],cwd=target,check=True,
                       env={**os.environ,'TARGET':'dist','PYTHONPATH':str(target / 'tests')})


if __name__ == '__main__':
    main()
