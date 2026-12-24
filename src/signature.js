const canvas = document.getElementById('signatureCanvas');
let signaturePad = null;

function resizeCanvas() {
  const w = canvas.offsetWidth;
  const h = canvas.offsetHeight;
  if (!w || !h) return;
  const ratio = Math.max(window.devicePixelRatio || 1, 1);
  const newW = Math.round(w * ratio);
  const newH = Math.round(h * ratio);
  if (canvas.width === newW && canvas.height === newH) return;

  let data = null;
  if (signaturePad && !signaturePad.isEmpty()) data = signaturePad.toData();

  canvas.width = newW;
  canvas.height = newH;
  canvas.getContext('2d').scale(ratio, ratio);

  if (signaturePad) {
    signaturePad.clear();
    if (data) { try { signaturePad.fromData(data); } catch (e) {} }
  }
}

function initSignature() {
  resizeCanvas();
  signaturePad = new SignaturePad(canvas, {
    minWidth: 0.8, maxWidth: 2.2, penColor: '#0f172a', backgroundColor: 'rgba(0,0,0,0)'
  });
}
initSignature();

let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(resizeCanvas, 120);
});

document.getElementById('clearSignature').addEventListener('click', () => signaturePad.clear());

export { signaturePad, resizeCanvas };
