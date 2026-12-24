"""Offline-Nachweis für das Lockfile und die gebündelten Laufzeitkomponenten."""
import argparse
import base64
import hashlib
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'licenses'
LOCK = json.loads((ROOT / 'package-lock.json').read_text(encoding='utf-8'))
PKGS = LOCK['packages']
PDF = json.loads((ROOT / 'dist/vendor/pdf-packages.json').read_text(encoding='utf-8'))
SELECTION = {
    ('base64-arraybuffer', None): 'MIT',  # LICENSE-MIT, kein Eintrag im Lockfile
    ('jszip', '(MIT OR GPL-3.0-or-later)'): 'MIT',
    ('dompurify', '(MPL-2.0 OR Apache-2.0)'): 'Apache-2.0',
    ('rgbcolor', 'MIT OR SEE LICENSE IN FEEL-FREE.md'): 'MIT',
    ('pako', '(MIT AND Zlib)'): 'MIT AND Zlib',
}
CHECK = {'MIT': 'permission is hereby granted', 'Apache-2.0': 'apache license',
         'ISC': 'permission to use', 'BSD-3-Clause': 'redistribution and use',
         'MIT AND Zlib': 'permission is hereby granted'}


def require(ok, label):
    if not ok:
        raise ValueError('Lizenz oder Quelle prüfen: ' + label)


def load(path):
    return path.read_text(encoding='utf-8-sig')


def file_hash(path):
    return {'alg': 'SHA-256', 'content': hashlib.sha256(path.read_bytes()).hexdigest()}


def documents(folder, name, version):
    """Sonderfälle ohne eigenständige LICENSE-Datei werden ausdrücklich belegt."""
    if name.startswith('@esbuild/'):
        require(version == PKGS['node_modules/esbuild']['version'], name)
        return {'esbuild/LICENSE.md (gemeinsame Version)': load(ROOT / 'node_modules/esbuild/LICENSE.md')}
    if name == 'fsevents':
        require(version == '2.3.3', name)
        body = load(OUT / 'sources/fsevents-2.3.3-LICENSE')
        if folder.is_dir():
            require(body == load(folder / 'LICENSE'), name)
        return {'LICENSE (Original aus dem geprüften npm-Archiv)': body}
    package = json.loads(load(folder / 'package.json'))
    require(package['name'] == name and package['version'] == version, name)
    docs = {p.name: load(p) for p in sorted(folder.iterdir()) if p.is_file()
            and re.match(r'^(?:licen[cs]e|notice|copying)(?:[-.]|$)', p.name, re.I)}
    if name == 'dlv':
        readme = load(folder / 'README.md').split('### License')[-1].split('[preact]:')[0].strip()
        require(version == '1.1.3' and '[MIT]' in readme and package['license'] == 'MIT', name)
        # Im Original existiert nur der Lizenzverweis. Keine Jahreszahl ergänzen.
        mit = load(ROOT / 'node_modules/esbuild/LICENSE.md')
        docs['README.md und ergänzter MIT-Standardtext'] = (
            readme + '\nAutorenangabe aus package.json: ' + package['author'] +
            '\n\nMIT License\n\n' + mit[mit.index('Permission is hereby granted'):])
    if name == 'isarray':
        docs['README.md'] = load(folder / 'README.md').split('## License\n')[1]
    if name == 'tailwindcss':
        for path in ('src/css/LICENSE', 'src/value-parser/LICENSE'):
            docs[path] = load(folder / path)
    if name == 'pako':
        source = load(folder / 'lib/zlib/deflate.js')
        docs['Zlib aus lib/zlib/deflate.js'] = source[source.index('// (C)'):].split('\n\n')[0]
        require('This notice may not be removed' in docs['Zlib aus lib/zlib/deflate.js'], name)
    if name == 'html2pdf.js':
        docs['Snapdom aus src/snapdom/clone.js'] = load(folder / 'src/snapdom/clone.js').split('/**')[0]
        require('ZumerLab' in docs['Snapdom aus src/snapdom/clone.js'], name)
    if name == 'didyoumean':
        docs['Volltext Apache-2.0'] = load(OUT / 'ocr/fast-LICENSE')
    return docs


def use(name, version, item):
    if any((name, version) == (p['name'], p['version']) for p in PDF):
        return 'PDF-Bundle'
    if name in ('signature_pad', 'jszip', 'tesseract.js-core'):
        return {'signature_pad': 'Unterschrift', 'jszip': 'Excel', 'tesseract.js-core': 'OCR / WASM'}[name]
    if name.startswith('@esbuild/') or name == 'fsevents':
        return 'Build, plattformabhängig'
    if item.get('dev'):
        return 'Build'
    if name.startswith('@types/'):
        return 'Typdefinitionen'
    return 'Transitive Abhängigkeit'


def npm_inventory():
    rows, evidence, components = [], [], []
    found = {}
    packages = sorted((k.split('node_modules/')[-1], data['version'], k)
                      for k, data in PKGS.items() if k)
    for name, version, path in packages:
        item = PKGS[path]
        key = name + '@' + version
        require(item['resolved'].startswith('https://registry.npmjs.org/') and
                item['integrity'].startswith('sha512-'), key)
        digest = base64.b64decode(item['integrity'][7:], validate=True).hex()
        require(len(digest) == 128, key)
        license_id = SELECTION.get((name, item.get('license')), item.get('license'))
        texts = documents(ROOT / path, name, version)
        require(license_id in CHECK and CHECK[license_id] in '\n'.join(texts.values()).lower(), key)
        if key in found:
            require(found[key] == (texts, digest), key)
            continue
        found[key] = (texts, digest)
        purpose = use(name, version, item)
        source = item['resolved']
        purl = 'pkg:npm/' + quote(name) + '@' + version
        components.append({'type': 'library', 'bom-ref': purl, 'name': name, 'version': version,
                           'purl': purl, 'hashes': [{'alg': 'SHA-512', 'content': digest}],
                           'licenses': [{'expression': license_id}],
                           'externalReferences': [{'type': 'distribution', 'url': source}],
                           'properties': [{'name': 'spesen:use', 'value': purpose}]})
        rows.append(f'| [{name}]({source}) | {version} | {license_id} | {purpose} | {", ".join(texts)} |')
        evidence.append('===== ' + key + ' · ' + license_id + ' =====\n' + source)
        for label, body in texts.items():
            body = '\n'.join(line.rstrip() for line in body.strip().splitlines())
            evidence.append('--- ' + label + ' ---\n' + body)
    require(all(p['name']+'@'+p['version'] in found for p in PDF), 'PDF-Bundle')
    print(len(PKGS)-1, 'Lockfile-Einträge,', len(components), 'Paketversionen')
    print(dict(Counter(c['licenses'][0]['expression'] for c in components)))
    return rows, evidence, components


def other_components():
    items = []
    for item in json.loads(load(OUT / 'sources/native.json')):
        name = item['name']
        paths = sorted((OUT / 'ocr').glob(name.lower()+'-*'))
        require(paths, name)
        items.append({'type': 'library', 'bom-ref': 'native:'+name, 'name': name,
                      'version': item['version'], 'licenses': [{'license': {'name': item['license']}}],
                      'externalReferences': [{'type': 'vcs', 'url': item['url']}],
                      'properties': [{'name': 'spesen:license-text', 'value': path.name} for path in paths]})
    for path in [*sorted((ROOT / 'resources/icons').iterdir()),
                 ROOT / 'resources/ocr/deu.traineddata',
                 *sorted((ROOT / 'dist/vendor/ocr').glob('tesseract-core-lstm.*'))]:
        label = path.relative_to(ROOT).as_posix()
        component = {'type':'file', 'bom-ref':label, 'name':path.name, 'hashes':[file_hash(path)]}
        if 'ocr' in path.parts:
            component['version'] = '4.1.0' if path.suffix == '.traineddata' else PKGS['node_modules/tesseract.js-core']['version']
            component['licenses'] = [{'expression':'Apache-2.0'}]
        items.append(component)
    tools = {'playwright':'Apache-2.0','greenlet':'MIT AND PSF-2.0','pyee':'MIT','typing-extensions':'PSF-2.0'}
    wheels = load(ROOT / 'tests/requirements-ci.txt').splitlines()
    for line in wheels:
        if not line or line.startswith('#'):
            continue
        requirement, digest = line.split(' --hash=sha256:')
        name,version = requirement.split('==')
        require((OUT/'test-tools'/(name+'-LICENSE')).is_file() and len(digest)==64, name)
        purl = f'pkg:pypi/{name}@{version}'
        items.append({'type':'library','bom-ref':purl,'name':name,'version':version,'purl':purl,
                      'scope':'excluded','hashes':[{'alg':'SHA-256','content':digest}],
                      'licenses':[{'expression':tools.pop(name)}],
                      'properties':[{'name':'spesen:use','value':'Tests, CPython 3.12 Linux x86_64'}]})
    require(not tools,'Testpakete')
    return items


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--write', action='store_true')
    write = parser.parse_args().write
    rows, evidence, components = npm_inventory()
    components.extend(other_components())
    bom = {'bomFormat': 'CycloneDX', 'specVersion': '1.5', 'version': 1,
           'metadata': {'component': {'type': 'application', 'name': LOCK['name'],
                                       'version': LOCK['version']}},
           'components': components}
    table = """# npm-Lizenzverzeichnis

[Pflichten und Auswahl bei Mehrfachlizenzen](../THIRD_PARTY_NOTICES.md) · [Lizenztexte](npm.txt) · [Stückliste](sbom.cdx.json)

Die Links führen zu den festgelegten npm-Quellarchiven. Mehrfach installierte identische Versionen erscheinen einmal.
Die Spalte „Einsatz“ unterscheidet den tatsächlichen PDF-Build von weiteren Paketen im Abhängigkeitsbaum.

| Paket | Version | Verwendete Lizenz | Einsatz | Nachweis in npm.txt |
| --- | --- | --- | --- | --- |
"""
    expected = {'npm.md': table + '\n'.join(rows)+'\n', 'npm.txt': '\n\n'.join(evidence)+'\n',
                'sbom.cdx.json': json.dumps(bom, ensure_ascii=False, indent=2)+'\n',
                'ocr-sha256.txt': ''.join(file_hash(path)['content']+'  licenses/ocr/'+path.name+'\n'
                                          for path in sorted((OUT / 'ocr').iterdir()))}
    for path, data in expected.items():
        dest = OUT / path
        if write:
            dest.write_text(data, encoding='utf-8', newline='\n')
        else:
            require(dest.read_bytes() == data.encode(), path)
            require((ROOT / 'dist/licenses' / path).read_bytes() == data.encode(), 'dist/'+path)
    if not write:
        for path in OUT.rglob('*'):
            if path.is_file():
                dest = ROOT / 'dist/licenses' / path.relative_to(OUT)
                require(path.read_bytes() == dest.read_bytes(), str(dest))
        require((ROOT/'THIRD_PARTY_NOTICES.md').read_bytes() ==
                (ROOT/'dist/THIRD_PARTY_NOTICES.md').read_bytes(), 'THIRD_PARTY_NOTICES.md')


if __name__ == '__main__':
    main()
