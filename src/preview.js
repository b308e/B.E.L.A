import { collectData } from './form.js';
import { renderSheet, XL_CSS } from './exports/sheet.js';

const style = document.createElement('style');
style.textContent = XL_CSS;
document.head.appendChild(style);

const previewModal = document.getElementById('previewModal');
function fitPreview() {
  const sc = document.getElementById('previewScroll'), sh = document.getElementById('previewSheet'), fr = document.getElementById('previewFrame');
  const w = 793.7, k = Math.min(1, (sc.clientWidth - (window.innerWidth < 640 ? 16 : 48)) / w);
  sh.style.transform = `scale(${k})`;
  fr.style.width = (w * k) + 'px';
  fr.style.height = (sh.offsetHeight * k) + 'px';
}
function openPreview() {
  renderSheet(document.getElementById('previewSheet'),collectData(true));
  previewModal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  requestAnimationFrame(fitPreview);
}
function closePreview() {
  previewModal.style.display = 'none';
  document.getElementById('previewSheet').replaceChildren();
  document.body.style.overflow = '';
}
document.getElementById('previewBtn').addEventListener('click', openPreview);
document.getElementById('previewClose').addEventListener('click', closePreview);
document.getElementById('previewPdfBtn').addEventListener('click', () => { closePreview(); document.getElementById('generatePdfBtn').click(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePreview(); });
window.addEventListener('resize', () => { if (previewModal.style.display === 'flex') fitPreview(); });
