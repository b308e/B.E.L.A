import { t } from './settings.js';
import { collectData } from './form.js';
import { downloadBlob, makeExport } from './exports/index.js';

export async function prepareExport(fmt, data) {
  const result = await makeExport(fmt, data);
  if (!result) alert(t(fmt === 'xlsxl' ? 'errXlCapLegacy' : 'errXlCap'));
  return result;
}

export async function runBusy(btn, fn) {
  btn.disabled = true; btn.classList.add('opacity-60');
  try { await fn(); } catch (err) { console.error(err); alert('Fehler: ' + err.message); }
  finally { btn.disabled = false; btn.classList.remove('opacity-60'); }
}
[['generatePdfBtn', 'pdf'], ['generateExcelBtn', 'xlsx'], ['generateLegacyBtn', 'xlsxl'], ['generateHtmlBtn', 'html']].forEach(([id, fmt]) => {
  document.getElementById(id).addEventListener('click', (e) => runBusy(e.currentTarget, async () => {
    const d = collectData(); if (!d) return;
    const out = await prepareExport(fmt, d); if (out) downloadBlob(out.blob, out.filename);
  }));
});
