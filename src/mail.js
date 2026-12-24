import { t, settingsPanel } from './settings.js';
import { settings } from './storage.js';
import { fmtEUR } from './format.js';
import { collectData } from './form.js';
import { downloadBlob, baseName } from './exports/index.js';
import { runBusy, prepareExport } from './actions.js';

const MAIL_LABEL = { pdf: 'PDF', xlsx: 'Excel', xlsxl: 'Excel Legacy', html: 'HTML' };
/* ---- E-Mail-Einstellungen & Versand ---- */
const sbNameEl = document.getElementById('sbName'), sbMailEl = document.getElementById('sbMail');
sbNameEl.value = settings.getItem('spesen_sbname') || '';
sbMailEl.value = settings.getItem('spesen_sbmail') || '';
sbNameEl.addEventListener('input', () => settings.setItem('spesen_sbname', sbNameEl.value.trim()));
sbMailEl.addEventListener('input', () => settings.setItem('spesen_sbmail', sbMailEl.value.trim()));

let mailFmt = settings.getItem('spesen_mailfmt') || 'pdf';
function applyMailFmt() { document.querySelectorAll('[data-fmt]').forEach(b => b.classList.toggle('is-active', b.dataset.fmt === mailFmt)); }
document.querySelectorAll('[data-fmt]').forEach(b => b.addEventListener('click', () => {
  mailFmt = b.dataset.fmt; settings.setItem('spesen_mailfmt', mailFmt); applyMailFmt();
}));
applyMailFmt();

/* ---- Versandart, Toast, .eml-Entwurf ---- */
const sendModeEl = document.getElementById('sendMode');
sendModeEl.value = settings.getItem('spesen_sendmode') || 'auto';
sendModeEl.addEventListener('change', () => settings.setItem('spesen_sendmode', sendModeEl.value));

function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div'); el.id = 'toast';
    el.className = 'fixed left-1/2 -translate-x-1/2 bottom-5 z-[70] max-w-[90vw] px-4 py-3 rounded-xl bg-slate-900 text-white text-sm shadow-2xl';
    document.body.appendChild(el);
  }
  el.textContent = msg; el.style.display = 'block';
  clearTimeout(el._t); el._t = setTimeout(() => { el.style.display = 'none'; }, 9000);
}

// Fertiger E-Mail-Entwurf (RFC 822, "X-Unsent": Outlook öffnet ihn als bearbeitbaren Entwurf) mit Anhang
async function buildEmlBlob(to, subject, body, filename, fileBlob) {
  const b64 = (buf) => { let bin = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(bin); };
  const utf8b64 = (str) => b64(new TextEncoder().encode(str));
  const lines = (x) => (x.match(/.{1,76}/g) || ['']).join('\r\n');
  const bd = '----=_Spesen_' + Date.now().toString(36);
  const ascii = filename.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss').replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '');
  const mime = fileBlob.type || 'application/octet-stream';
  const eml = [
    'X-Unsent: 1', `To: ${to}`, `Subject: =?UTF-8?B?${utf8b64(subject)}?=`, 'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${bd}"`, '',
    `--${bd}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', lines(utf8b64(body)), '',
    `--${bd}`, `Content-Type: ${mime}; name="${ascii}"`, 'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${ascii}"`, '',
    lines(b64(await fileBlob.arrayBuffer())), '', `--${bd}--`, ''
  ].join('\r\n');
  return new Blob([eml], { type: 'message/rfc822' });
}

document.getElementById('emailPdfBtn').addEventListener('click', (e) => runBusy(e.currentTarget, async () => {
  const to = sbMailEl.value.trim(), who = sbNameEl.value.trim();
  // Genau ein Empfänger. Trennzeichen und zusätzliche Mail-Felder abweisen.
  const address = /^[^\s@,;:<>?&#"\\\x00-\x1f\x7f]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+$/u;
  if (!to || to.length > 254 || !address.test(to)) {
    e.stopPropagation();
    alert(t(to ? 'errMail' : 'errNoMail'));
    settingsPanel.classList.remove('hidden');
    document.getElementById('settingsBtn').setAttribute('aria-expanded','true');
    sbMailEl.focus();
    return;
  }
  const d = collectData(); if (!d) return;
  const out = await prepareExport(mailFmt, d); if (!out) return;

  const subject = `Spesenabrechnung - ${d.name} (${d.standort})`;
  const body = `${who ? 'Hallo ' + who + ',' : 'Hallo,'}\n\nanbei meine Spesen- und Fahrtkostenabrechnung (${MAIL_LABEL[mailFmt]}) zur Prüfung und Auszahlung.\n\n` +
    `Mitarbeiter: ${d.name}\nStandort: ${d.standort}\nDatum: ${d.datum}\n` +
    `Summe Spesen: ${fmtEUR(d.sumSpesen)} EUR\nKilometer: ${d.sumKm} km\n` +
    `Fahrtkosten: ${fmtEUR(d.sumFahrtEuro)} EUR\nGesamt: ${fmtEUR(d.sumTotal)} EUR\n` +
    (d.kommentar ? `Kommentar: ${d.kommentar}\n` : '') + `\nViele Grüße\n${d.klarname}`;

  const coarse = matchMedia('(pointer: coarse)').matches;
  let mode = sendModeEl.value === 'auto' ? ((coarse && navigator.canShare) ? 'share' : 'eml') : sendModeEl.value;

  // Teilen-Dialog mit echtem Anhang (nur wenn der Browser den Dateityp zulässt)
  if (mode === 'share') {
    const file = new File([out.blob], out.filename, { type: out.blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: subject, text: `An: ${to}\n\n${body}` }); return; }
      catch (err) { if (err && err.name === 'AbortError') return; }
    }
    mode = coarse ? 'mailto' : 'eml';              // Dateityp nicht teilbar -> nächstbeste Lösung
  }
  // E-Mail-Entwurf (.eml): Empfänger, Betreff, Text und Anhang sind schon enthalten
  if (mode === 'eml') {
    downloadBlob(await buildEmlBlob(to, subject, body, out.filename, out.blob), `${baseName(d)}.eml`);
    toast(t('emlHint')); return;
  }
  // E-Mail-Programm ohne Anhang + Datei-Download
  downloadBlob(out.blob, out.filename);
  toast(t('mailHint') + out.filename);
  window.location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body + '\n\nAnhang: ' + out.filename)}`;
}));
