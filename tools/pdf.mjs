import { build } from 'esbuild';
import { readFile, readdir, writeFile } from 'node:fs/promises';

// Das veröffentlichte Bundle von html2pdf.js 0.14.0 enthält noch jsPDF 4.0.0
// und DOMPurify 3.3.1. Die Quellen verwenden und gegen das Lockfile auflösen.
export async function buildPdf() {
  const name = 'dist/vendor/html2pdf.bundle.min.js';
  const result = await build({
    entryPoints:['node_modules/html2pdf.js/src/index.js'],
    bundle:true, preserveSymlinks:true, minify:true, platform:'browser', target:'es2022',
    format:'iife', globalName:'html2pdf', footer:{js:'html2pdf=html2pdf.default;'},
    legalComments:'external', metafile:true, write:false, outfile:name
  });
  const js = result.outputFiles.find(file => file.path.endsWith('.js'));
  const comments = result.outputFiles.find(file => file.path.endsWith('.LEGAL.txt'));
  const notices = [comments.text];
  const modules = new Set();
  for (const path of Object.keys(result.metafile.inputs)) {
    const dir = path.replaceAll('\\','/').match(/^.*node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0];
    if (!dir) throw new Error('Unbekannte PDF-Quelle ' + path);
    modules.add(dir);
  }
  const packages = [];
  for (const dir of [...modules].sort()) {
    const {name,version,license} = JSON.parse(await readFile(dir+'/package.json','utf8'));
    const files = (await readdir(dir)).filter(n => /^(?:licen[cs]e|notice|copying)(?:[-.]|$)/i.test(n)).sort();
    if (!files.length) throw new Error('Lizenz fehlt für ' + name);
    const source = 'https://www.npmjs.com/package/'+name+'/v/'+version;
    packages.push({name,version,license,source});
    notices.push(name+' '+version+' · '+source);
    for (const file of files) notices.push(await readFile(dir+'/'+file,'utf8'));
    if (name === 'pako') {
      const code = await readFile(dir+'/lib/zlib/deflate.js','utf8');
      notices.push(code.slice(code.indexOf('// (C)'),code.indexOf('\nconst ')));
    }
    if (name === 'html2pdf.js') {
      const code = await readFile(dir+'/src/snapdom/clone.js','utf8');
      notices.push(code.slice(0,code.indexOf('/**')));
    }
  }
  const versions = Object.fromEntries(packages.map(pkg => [pkg.name,pkg.version]));
  if (versions.jspdf !== '4.2.1' || versions.dompurify !== '3.5.1' || versions.html2canvas !== '1.0.0') {
    throw new Error('PDF-Abhängigkeiten geändert. Lizenzen und Vergleichsausgabe prüfen.');
  }
  await writeFile(name,js.contents);
  await writeFile(name+'.LICENSE.txt',notices.join('\n\n'));
  await writeFile('dist/vendor/pdf-packages.json',JSON.stringify(packages,null,2)+'\n');
}
