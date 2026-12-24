import { recognize } from '../ocr/recognize.js';
import { acceptReview, clearReview, editedReview, hasReview, showReview } from '../ocr/review.js';
import { t } from '../settings.js';
import { downloadBlob } from '../exports/index.js';
import { Camera, inputs } from './camera.js';
import { Stability, similar } from './detect.js';
import { fullFrame, quarterTurn } from './geometry.js';
import { decodeFile, drawImage, png, release, rotateImage } from './images.js';
import { crop, drawOutline, setFrame } from './overlay.js';
import { Processor } from './processor.js';

const el = id => document.getElementById(id);
const dialog = el('scanner');
const video = el('scanVideo');
const device = el('scanDevice');
const result = el('scanResult');
const thumbnail = document.createElement('canvas');
const camera = new Camera(video);
const processor = new Processor();
const stability = new Stability();
const progress = el('scanProgress').firstElementChild;
const recent = [];
let recognition, timer, generation = 0, selectedCamera = '';
let image, original, corrected, detected, fingerprint, reference;
let duplicate = false, downloaded = false, cameraFrame = false, cameraPending = false;

function hint(key) {
  const value = key ? t(key) : '';
  if (el('scanHint').textContent !== value) el('scanHint').textContent = value;
}
function warn(key) {
  el('scanWarning').textContent = key ? t(key) : '';
  el('scanWarning').hidden = !key;
}

function view(page, message) {
  const live = page === 'live', edit = page === 'edit';
  dialog.dataset.page = page;
  el('scanTitle').textContent = t({start:'openScanner',live:'camera',edit:'cropTitle',
    result:'scanTitle',review:'ocrTitle',busy:recognition ? 'ocrRead' : 'openScanner'}[page]);
  el('ocrWait').hidden = !recognition || page !== 'busy';
  el('ocrReview').hidden = el('ocrActions').hidden = page !== 'review';
  el('readReceipt').querySelector('span').textContent = t(hasReview() ? 'ocrTitle' : 'ocrRead');
  el('scanStart').hidden = page !== 'start';
  el('scanStage').hidden = !live && !edit;
  el('cameraChoice').hidden = !live || device.options.length < 2;
  el('scanProgress').hidden = !live || !el('scanAuto').checked;
  video.hidden = !live;
  el('scanStill').hidden = !edit;
  el('liveTools').hidden = !live;
  el('editTools').hidden = !edit;
  el('resultStage').hidden = el('resultTools').hidden = page !== 'result';
  el('scanBack').hidden = page === 'start' || page === 'busy';
  dialog.scrollTop = 0;
  hint(message);
  warn(null);
  if (dialog.open && dialog.querySelector(':focus') === null) el('scanClose').focus({preventScroll:true});
}

// Ein Seitenwechsel entwertet ausstehende Berechtigungen, Decodierungen und Worker-Antworten.
function stop() {
  generation++;
  recognition?.abort();
  recognition = null;
  cameraPending = false;
  clearTimeout(timer);
  camera.stop();
  device.replaceChildren();
  processor.stop();
  stability.reset();
  progress.style.width = '0%';
  setFrame(0,0);
  release(thumbnail);
}

function clearPhoto() {
  stop();
  clearReview();
  el('scanStill').replaceChildren();
  release(image);
  release(result);
  image = original = corrected = detected = fingerprint = null;
  duplicate = downloaded = cameraFrame = false;
}

function startScreen(error) {
  clearPhoto();
  view('start');
  warn(error);
}

function discard() {
  if (editedReview()) return confirm(t('ocrDiscard'));
  return !image || downloaded || confirm(t('discardPhoto'));
}

function closeScanner(force = false) {
  if (!force && !discard()) return;
  clearPhoto();
  dialog.close();
}

function remember() {
  if (!fingerprint || recent.includes(fingerprint)) return;
  recent.unshift(fingerprint);
  if (recent.length > 8) recent.pop();
}
const repeated = profile => recent.some(previous => similar(profile,previous));

function sample(source, width, height) {
  drawImage(source,width,height,thumbnail,384);
  return processor.run(thumbnail);
}

function edit(corners, note) {
  view('edit', 'cropHint');
  el('cropAuto').disabled = !detected;
  el('scanStill').replaceChildren(image);
  setFrame(image.width,image.height,image,corners);
  warn(duplicate ? 'possibleDuplicate' : note);
}

async function prepare(source) {
  const id = generation;
  image = source.image;
  original = source.original;
  const info = await sample(image,image.width,image.height);
  if (id !== generation) return;
  detected = info.corners;
  fingerprint = info.fingerprint;
  duplicate = repeated(fingerprint);
  const note = !detected ? 'manualCrop' : info.quality === 'steady' ? '' : info.quality;
  edit(detected || fullFrame(),note);
}

async function importFile(file) {
  clearPhoto();
  const id = generation;
  view('busy','readingPhoto');
  try {
    const source = await decodeFile(file);
    if (id !== generation) { release(source.image); return; }
    await prepare(source);
  } catch (error) {
    if (id === generation) startScreen(['largePhoto','smallPhoto'].includes(error.message) ? error.message : 'invalidPhoto');
  }
}

async function capture() {
  if (dialog.dataset.page !== 'live') return;
  if (video.readyState < 2) { warn('cameraLost'); return; }
  let frame;
  try { frame = drawImage(video,video.videoWidth,video.videoHeight); }
  catch { startScreen('cameraLost'); return; }
  stop();
  const id = generation;
  cameraFrame = true;
  view('busy','readingPhoto');
  try {
    const blob = await png(frame);
    if (id !== generation) { release(frame); return; }
    await prepare({image:frame,original:blob});
  } catch {
    release(frame);
    if (id === generation) startScreen('scanFailed');
  }
}

async function analyzeLive(id, previousTime = -1) {
  if (id !== generation) return;
  const time = video.currentTime;
  const w = video.videoWidth, h = video.videoHeight;
  if (video.readyState >= 2 && time !== previousTime && w && h) {
    try {
      const info = await sample(video,w,h);
      if (id !== generation) return;
      setFrame(w,h,null,info.corners);
      const automatic = el('scanAuto').checked;
      const seen = info.corners && repeated(info.fingerprint);
      if (!automatic || seen) stability.reset();
      const fraction = automatic && !seen ? stability.update(info,performance.now()) : 0;
      progress.style.width = fraction*100+'%';
      hint(seen ? 'manualRepeat' : !automatic && info.quality === 'steady' ? 'manualReady' : info.quality);
      if (fraction === 1) { await capture(); return; }
    } catch {
      if (id !== generation) return;
      stability.reset();
      hint('manualReady');
      return;
    }
  }
  timer = setTimeout(() => analyzeLive(id,time), 155);
}

async function startCamera(deviceId) {
  stop();
  cameraPending = true;
  const id = generation;
  view('busy','cameraWaiting');
  try {
    const active = await camera.start(deviceId, () => startScreen('cameraLost'));
    if (id !== generation) return;
    cameraPending = false;
    selectedCamera = active || deviceId || '';
    view('live','findPaper');
    setFrame(video.videoWidth, video.videoHeight);
    analyzeLive(id);
    const list = await inputs();
    if (id !== generation) return;
    list.forEach((item,index) => {
      const option = new Option(item.label || t('camera')+' '+(index+1),item.deviceId);
      device.add(option);
    });
    if (list.length > 1) {
      // Ohne Geräte-ID bleibt auch die erste Kamera in der Liste auswählbar.
      if (list.some(item => item.deviceId === selectedCamera)) device.value = selectedCamera;
      else device.add(new Option(t('scanDevice'),'',true,true),0);
      el('cameraChoice').hidden = false;
    }
  } catch (error) {
    if (id !== generation) return;
    selectedCamera = '';
    startScreen(['cameraDenied','noCamera'].includes(error.message) ? error.message : 'cameraLost');
  }
}

async function applyCrop() {
  const id = generation;
  const points = crop();
  view('busy','processingPhoto');
  try {
    const output = await processor.run(image,points,el('scanContrast').checked);
    if (id !== generation) return;
    result.width = output.width;
    result.height = output.height;
    result.getContext('2d').putImageData(new ImageData(output.data,output.width,output.height),0,0);
    const blob = await png(result);
    if (id !== generation) return;
    corrected = blob;
    downloaded = false;
    el('scanZoom').classList.remove('expanded');
    el('scanZoom').setAttribute('aria-pressed','false');
    showResult();
  } catch {
    if (id === generation) { edit(points); warn('scanFailed'); }
  } finally {
    if (id === generation) processor.stop();
  }
}

function showResult(error) {
  view('result','scanReady');
  el('resultStage').scrollTo(0,0);
  if (error || duplicate) warn(error || 'possibleDuplicate');
}

async function readReceipt() {
  if (hasReview()) { view('review'); return; }
  const id = generation;
  recognition = new AbortController();
  const bar = el('ocrProgress');
  bar.removeAttribute('value');
  view('busy','ocrLoading');
  try {
    const lines = await recognize(corrected,recognition.signal,(stage,percent) => {
      if (id !== generation) return;
      hint(stage);
      if (Number.isFinite(percent)) bar.value = percent;
    });
    if (id !== generation) return;
    showReview(lines,corrected,duplicate);
    view('review');
    el('ocrReview').scrollTop = 0;
  } catch (error) {
    if (id !== generation) return;
    clearReview();
    const known = ['ocrUnavailable','ocrLimit','ocrTimeout'];
    showResult(error.message === 'ocrCancelled' ? '' : known.includes(error.message) ? error.message : 'ocrFailed');
  } finally {
    if (id === generation) recognition = null;
  }
}

function nextPhoto() {
  const again = cameraFrame;
  if (again) {
    clearPhoto();
    startCamera(selectedCamera);
  } else startScreen();
}

function transfer(again) {
  const row = acceptReview();
  if (!row) return;
  remember();
  if (again) nextPhoto();
  else {
    closeScanner(true);
    row.scrollIntoView({block:'center'});
  }
}

function removeReference() {
  if (reference) URL.revokeObjectURL(reference);
  reference = null;
  el('referenceImage').removeAttribute('src');
  el('scanReference').hidden = true;
}

function showReference() {
  if (editedReview() && !confirm(t('ocrDiscard'))) return;
  if (reference && !confirm(t('replaceReference'))) return;
  removeReference();
  reference = URL.createObjectURL(corrected);
  el('referenceImage').src = reference;
  el('referenceImage').alt = t('referenceTitle');
  el('scanReference').hidden = false;
  remember();
  closeScanner(true);
  el('scanReference').scrollIntoView({block:'center'});
}

function save(blob, name) {
  const ext = blob.type === 'image/jpeg' ? 'jpg' : 'png';
  downloadBlob(blob, name+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+ext);
  remember();
  hint('backupStarted');
}

export function openScanner() {
  if (dialog.open) return;
  for (const id of ['scanBack','scanClose','scanDevice','scanZoom']) el(id).setAttribute('aria-label',t(id));
  document.querySelectorAll('#scanHandles button').forEach((button,i) => {
    button.setAttribute('aria-label',t('corner'+i));
  });
  startScreen();
  dialog.showModal();
}

el('startCamera').onclick = () => startCamera(selectedCamera);
el('importPhoto').onclick = () => el('scanFile').click();
el('scanFile').onchange = e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (file) importFile(file);
};
device.onchange = () => startCamera(device.value);
el('scanAuto').onchange = () => {
  stability.reset();
  progress.style.width = '0%';
  el('scanProgress').hidden = !el('scanAuto').checked;
};
el('capturePhoto').onclick = capture;
el('scanRotate').onclick = () => {
  const rotated = rotateImage(image);
  release(image);
  image = rotated;
  if (detected) detected = quarterTurn(detected);
  edit(quarterTurn(crop()));
};
el('cropFull').onclick = () => drawOutline(fullFrame());
el('cropAuto').onclick = () => drawOutline(detected);
el('applyCrop').onclick = applyCrop;
el('scanZoom').onclick = () => {
  const zoom = el('scanZoom').classList.toggle('expanded');
  el('scanZoom').setAttribute('aria-pressed',String(zoom));
  el('resultStage').scrollTo(0,0);
};
el('readReceipt').onclick = readReceipt;
el('cancelOcr').onclick = () => recognition?.abort();
el('acceptReceipt').onclick = () => transfer(false);
el('acceptAndNext').onclick = () => transfer(true);
el('saveReviewedScan').onclick = el('saveScan').onclick = () => { save(corrected,'Scan'); downloaded = true; };
el('saveSource').onclick = () => {
  if (cameraFrame || confirm(t('originalHint'))) save(original,'Original');
};
el('removeScan').onclick = removeReference;
el('showScan').onclick = showReference;
el('nextScan').onclick = () => { if (discard()) nextPhoto(); };
el('scanBack').onclick = () => {
  if (dialog.dataset.page === 'review') {
    showResult();
  } else if (dialog.dataset.page === 'result') {
    if (editedReview() && !confirm(t('ocrDiscard'))) return;
    clearReview();
    release(result);
    corrected = null;
    edit(crop());
  } else if (discard()) startScreen();
};
el('scanClose').onclick = () => closeScanner();
dialog.addEventListener('cancel', e => { e.preventDefault(); closeScanner(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && dialog.open && (dialog.dataset.page === 'live' || cameraPending)) {
    startScreen('cameraPaused');
  }
});
function forget() {
  removeReference();
  recent.length = 0;
  selectedCamera = '';
}
window.addEventListener('pagehide', () => {
  if (dialog.open) closeScanner(true);
  forget();
});
document.addEventListener('draftchange', e => { if (e.detail.reset) forget(); });
