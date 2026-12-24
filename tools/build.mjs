import { buildPdf } from './pdf.mjs';
import { mkdir, readFile, writeFile, cp } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Geschäftsvorlagen nicht mit dem Quellcode veröffentlichen.
const original = await readFile('original/Spesenabrechnung Eingabemaske.html');
const expected = (await readFile('original/SHA256SUMS', 'utf8')).split(' ')[0];
if (createHash('sha256').update(original).digest('hex') !== expected) {
  throw new Error('Die Originalmaske stimmt nicht mit der Referenz überein.');
}
const source = original.toString();
function embedded(key) {
  const match = source.match(new RegExp("const " + key + " = '([^']+)';"));
  if (!match) throw new Error('Einbettung fehlt: ' + key);
  return match[1];
}

for (const dir of ['assets', 'vendor', 'css']) await mkdir('dist/' + dir, {recursive:true});
await cp('src', 'dist/src', {recursive:true});
await cp('css/scanner.css', 'dist/css/scanner.css');
await cp('index.html', 'dist/index.html');
await writeFile('dist/assets/logo.js', 'export default ' + JSON.stringify(embedded('LOGO_B64')) + ';\n');
const templates = {};
for (const key of ['XLSX', 'LEGACY']) {
  const data = Buffer.from(embedded(key + '_TEMPLATE_B64'), 'base64');
  templates[key+'.xlsx'] = 'sha384-'+createHash('sha384').update(data).digest('base64');
  await writeFile('dist/assets/'+key+'.xlsx', data);
}
await writeFile('dist/assets/template-hashes.js','export default '+JSON.stringify(templates)+';\n');
for (const [pkg, file] of Object.entries({
  jszip: 'jszip.min.js',
  signature_pad: 'signature_pad.umd.min.js'
})) {
  await cp('node_modules/' + pkg + '/dist/' + file, 'dist/vendor/' + file);
  await cp('node_modules/' + pkg + (pkg === 'jszip' ? '/LICENSE.markdown' : '/LICENSE'), 'dist/vendor/' + pkg + '.LICENSE.txt');
}
await buildPdf();
await cp('node_modules/html2pdf.js/LICENSE','dist/vendor/html2pdf.js.LICENSE.txt');
await cp('node_modules/esbuild/LICENSE.md','dist/vendor/esbuild.LICENSE.txt');
await cp('node_modules/tailwindcss/LICENSE', 'dist/vendor/tailwindcss.LICENSE.txt');

// Exakt eine LSTM-Variante. Kein CDN-Pfad und kein Download beim Build.
const ocr = 'node_modules/tesseract.js-core/';
await mkdir('dist/vendor/ocr', {recursive:true});
for (const [source,hash] of [
  [ocr+'tesseract-core-lstm.wasm','66b17df6e20c5329a17ffa9c202a47eaa3e32500b253d4c7f38e7f2bc01457c3'],
  [ocr+'tesseract-core-lstm.js','6510efc4e8b45c5465df30679b9911ffe0071cd2ee982fa064e6f5136ef2de85'],
  ['resources/ocr/deu.traineddata','19d219bbb6672c869d20a9636c6816a81eb9a71796cb93ebe0cb1530e2cdb22d']
]) {
  const bytes = await readFile(source);
  if (createHash('sha256').update(bytes).digest('hex') !== hash) {
    throw new Error('Unbekannte OCR-Datei ' + source);
  }
  await writeFile('dist/vendor/ocr/'+source.split('/').pop(),bytes);
}
await cp('licenses','dist/licenses',{recursive:true});
await cp('THIRD_PARTY_NOTICES.md','dist/THIRD_PARTY_NOTICES.md');
