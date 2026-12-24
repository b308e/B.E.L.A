"""Projektregeln und Syntaxprüfung ohne Downloads. Vor npm ci verwendbar."""
import ast
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
errors = []


def check(ok, text):
    if not ok:
        errors.append(text)


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.csp = None

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        identifier = values.get('id')
        if identifier:
            check(identifier not in self.ids, 'Doppelte HTML-ID '+identifier)
            self.ids.add(identifier)
        check(not any(k.startswith('on') for k in values), 'Inline-Ereignis in '+tag)
        check(tag not in ('base','object','iframe','embed'), 'Unerwartetes Element '+tag)
        if tag == 'meta' and values.get('http-equiv') == 'Content-Security-Policy':
            check(not self.csp, 'Mehrfache Meta-CSP')
            self.csp = values['content']
        if tag == 'script':
            check(self.csp and values.get('src','').startswith('./'), 'Skript ohne CSP oder lokale Quelle')
        for attr in ('src','href','action','poster'):
            value = values.get(attr,'')
            check(not value or value.startswith(('./','#','data:image/gif;base64,')),
                  f'Unerwartete Quelle in {tag}.{attr}')


parser = Page()
parser.feed((ROOT / 'index.html').read_text(encoding='utf-8'))
parser.close()
rules = {tokens[0]:tokens[1:] for tokens in
         (part.split() for part in (parser.csp or '').split(';')) if tokens}
for key in ('script-src','connect-src','worker-src','manifest-src'):
    check(rules.get(key) == ["'self'"], 'CSP prüfen für '+key)
for key in ('default-src','object-src','base-uri','form-action','script-src-attr'):
    check(rules.get(key) == ["'none'"], 'CSP prüfen für '+key)

scripts = [ROOT / 'service-worker.js', ROOT / 'tailwind.config.cjs']
for folder in ('src','tools','tests'):
    for path in (ROOT / folder).rglob('*'):
        if path.suffix in ('.js','.mjs'):
            scripts.append(path)
        if path.suffix == '.py':
            ast.parse(path.read_text(encoding='utf-8'), filename=str(path))
for path in scripts:
    subprocess.run(['node','--check',str(path)],check=True)
    file = path.relative_to(ROOT).as_posix()
    if not (file.startswith('src/') or file == 'service-worker.js'):
        continue
    text = path.read_text(encoding='utf-8')
    check(not re.search(r'\beval\s*\(|\bFunction\s*\(|\bdocument\.write|\.outerHTML\s*=|insertAdjacentHTML',text),
          'Dynamische Ausführung oder HTML-Einfügung in '+file)
    for line in text.splitlines():
        if '.innerHTML' in line:
            check(file == 'src/exports/sheet.js' and line.strip() == 'container.innerHTML = sheetHtml(data);',
                  'Ungeprüfte HTML-Einfügung in '+file)
    check(not re.search(r"""['"\x60](?:https?:)?//|sendBeacon\(|new (?:WebSocket|EventSource)\(""",text),
          'Externe Quelle oder Netzwerkfunktion prüfen in '+file)
for path in (ROOT / 'css').glob('*.css'):
    check(not re.search(r'@import|url\s*\(', path.read_text(), re.I), 'CSS-Quelle prüfen in '+path.name)

package = json.loads((ROOT / 'package.json').read_text())
lock = json.loads((ROOT / 'package-lock.json').read_text())
check(package['private'] is True and lock['version'] == package['version'], 'Paketstatus und Version prüfen')
for section in ('dependencies','devDependencies'):
    check(package[section] == lock['packages'][''][section], 'Lockfile weicht ab')
    for name, version in package[section].items():
        check(re.fullmatch(r'\d+\.\d+\.\d+', version) and lock['packages']['node_modules/'+name]['version'] == version,
              'Version festlegen für '+name)
for key, obj in lock['packages'].items():
    if key:
        check(obj['resolved'].startswith('https://registry.npmjs.org/') and obj['integrity'].startswith('sha512-'),
              'Ungeprüfte Paketquelle '+key)

if (ROOT / '.git').exists():
    tracked = subprocess.check_output(['git','ls-files','-z'],cwd=ROOT).decode().split('\0')
    for path in tracked:
        check(not re.search(r'^(?:original/(?!SHA256SUMS$)|node_modules/|dist/|test-output/|\.cache/)|'
                            r'(^|/)\.env(\.|$)|\.(?:xlsx?|xlsm|zip|pdf|eml|jpe?g|pem|key|p12|pfx)$',path,re.I),
              'Privates Material oder Build im Git-Index. Dateityp prüfen')
workflow = (ROOT / '.github/workflows/ci.yml').read_text()
for action in re.findall(r'uses:\s+([^\s]+)',workflow):
    check(re.fullmatch(r'actions/[\w-]+@[0-9a-f]{40}',action), 'Action ohne feste Revision')
check('contents: read' in workflow and 'persist-credentials: false' in workflow
      and 'pull_request_target' not in workflow and ': write' not in workflow, 'CI-Rechte prüfen')
if errors:
    raise SystemExit('\n'.join(errors))
print(f'OK · {len(scripts)} JavaScript-Dateien, Python-Syntax, HTML, CSP, Paketquellen und CI-Regeln')
