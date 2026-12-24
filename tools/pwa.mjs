// Erst nach dem CSS- und PDF-Build ausführen. Nur statische Laufzeitdateien aufnehmen.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

const sha = data => createHash('sha256').update(data).digest('hex');
const {version} = JSON.parse(await readFile('package.json','utf8'));
const worker = await readFile('service-worker.js','utf8');
const icons = ['icon-192.png','icon-512.png','maskable-512.png','apple-touch-icon.png'];
await mkdir('dist/icons', {recursive:true});
for (const icon of icons) await cp('resources/icons/'+icon,'dist/icons/'+icon);
await cp('manifest.webmanifest','dist/manifest.webmanifest');

const modules = (await readdir('src',{recursive:true})).filter(path => path.endsWith('.js'));
const files = [
  'index.html','manifest.webmanifest','css/app.css','css/scanner.css',
  ...icons.map(icon => 'icons/'+icon),
  ...modules.map(path => 'src/'+path.replaceAll('\\','/')),
  'assets/logo.js','assets/template-hashes.js','assets/LEGACY.xlsx','assets/XLSX.xlsx',
  'vendor/jszip.min.js','vendor/signature_pad.umd.min.js','vendor/html2pdf.bundle.min.js',
  'vendor/ocr/tesseract-core-lstm.js','vendor/ocr/tesseract-core-lstm.wasm','vendor/ocr/deu.traineddata'
].sort();
const entries = [];
for (const path of files) {
  const data = await readFile('dist/'+path);
  entries.push({path,bytes:data.length,sha256:sha(data)});
}
const revision = sha(JSON.stringify([version,worker,entries])).slice(0,24);
const metadata = JSON.stringify({version,revision,entries});
await writeFile('dist/service-worker.js','const BUILD = '+metadata+';\n'+worker);
console.log('Offline-Paket',version,revision,entries.length,'Dateien,',entries.reduce((n,f) => n+f.bytes,0),'Bytes');
