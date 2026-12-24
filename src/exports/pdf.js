import { renderSheet } from './sheet.js';

const PDF_OPTS = (filename) => ({
  margin: 0, filename,
  image: { type: 'jpeg', quality: 0.98 },
  html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', scrollY: 0, scrollX: 0 },
  jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
  pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', '.avoid-break'] }
});


export async function makePdfBlob(d) {
  const element = document.getElementById('pdfTemplate');
  if (element.hasChildNodes()) throw new Error('PDF-Erstellung läuft bereits');
  try {
    renderSheet(element,d);
    await Promise.all([...element.querySelectorAll('img')].map(im => im.decode ? im.decode().catch(() => {}) : null));
    return await html2pdf().set(PDF_OPTS('x.pdf')).from(element).outputPdf('blob');
  } finally {
    element.replaceChildren();
  }
}
