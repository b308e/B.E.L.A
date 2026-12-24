import { safeName } from '../format.js';
import { makeHtmlBlob } from './sheet.js';
import { makePdfBlob } from './pdf.js';
import { makeXlsxBlob } from './excel.js';

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

const baseName = (d) => `Spesenabrechnung_${safeName(d.klarname)}`;

const exporters = {
  pdf: makePdfBlob,
  html: makeHtmlBlob,
  xlsx: data => makeXlsxBlob(data),
  xlsxl: data => makeXlsxBlob(data, true)
};

async function makeExport(fmt, d) {
  const blob = await exporters[fmt](d);
  const name = baseName(d) + (fmt === 'xlsxl' ? '_Legacy' : '') + '.' + (fmt === 'xlsxl' ? 'xlsx' : fmt);
  return blob ? { blob, filename: name } : null;
}


export { downloadBlob, baseName, makeExport };
