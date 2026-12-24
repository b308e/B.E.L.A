import templates from '../../assets/template-hashes.js';
import { RATE, fahrtEuro } from '../calculation.js';

const XL  = { SP0: 15, SPN: 20, FA0: 39, FAN: 14, SPSUM: 35, FASUM: 53, RATE };       // neue Vorlage
const XLL = { SP0: 13, SPN: 14, FA0: 34, FAN: 11, RATE, WRAP: 59 };                    // Legacy-Vorlage (Original)
const xlSerial = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5); };
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colIdx = (c) => [...c].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);

// Schreibt Zellen in das Sheet-XML. Vorhandene Zellen behalten ihr Format, fehlende Zellen/Zeilen werden eingefügt.
function applyCells(xml, cells) {
  for (const [ref, c] of Object.entries(cells)) {
    const m = xml.match(new RegExp('<c r="' + ref + '"([^>]*?)(/>|>[\\s\\S]*?</c>)'));
    const sAttr = c.s != null ? String(c.s) : (m ? (m[1].match(/\ss="(\d+)"/) || [, null])[1] : null);
    const s = sAttr ? ` s="${sAttr}"` : '';
    const f = m ? (m[2].match(/<f[^>]*>[\s\S]*?<\/f>/) || [''])[0] : '';
    if ((c.t === 'fn' || c.t === 'fs') && !f) throw new Error('Formelzelle fehlt in Vorlage: ' + ref);
    if ((c.t === 'n' || c.t === 'fn') && !Number.isFinite(c.v)) {
      throw new Error('Zahlenwert für Excel ungültig');
    }
    if ((c.t === 's' || c.t === 'fs') && /[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/u.test(c.v)) {
      throw new Error('Ungültiges Zeichen im Excel-Text');
    }
    let out;
    if (c.t === 'n')       out = `<c r="${ref}"${s}><v>${c.v}</v></c>`;
    else if (c.t === 's')  out = `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xmlEsc(c.v)}</t></is></c>`;
    else if (c.t === 'fn') out = `<c r="${ref}"${s}>${f}<v>${c.v}</v></c>`;
    else                   out = `<c r="${ref}"${s} t="str">${f}<v>${xmlEsc(c.v)}</v></c>`;
    if (m) { xml = xml.replace(m[0], () => out); continue; }

    const [, col, rowN] = ref.match(/^([A-Z]+)(\d+)$/);
    const rm = xml.match(new RegExp('<row r="' + rowN + '"([^>]*?)(/>|>([\\s\\S]*?)</row>)'));
    if (rm) {
      const parts = (rm[3] || '').match(/<c r="[A-Z]+\d+"[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g) || [];
      const res = []; let ins = false;
      for (const p of parts) {
        if (!ins && colIdx(p.match(/<c r="([A-Z]+)/)[1]) > colIdx(col)) { res.push(out); ins = true; }
        res.push(p);
      }
      if (!ins) res.push(out);
      xml = xml.replace(rm[0], () => `<row r="${rowN}"${rm[1]}>${res.join('')}</row>`);
    } else {
      const nxt = [...xml.matchAll(/<row r="(\d+)"/g)].find(r => +r[1] > +rowN);
      const pos = nxt ? nxt.index : xml.indexOf('</sheetData>');
      xml = xml.slice(0, pos) + `<row r="${rowN}">${out}</row>` + xml.slice(pos);
    }
  }
  return xml;
}
const cellSet = () => {
  const cells = {};
  return { cells,
    num: (ref, v) => { cells[ref] = { t: 'n', v }; },
    str: (ref, v, s) => { if (v !== '' && v != null) cells[ref] = { t: 's', v, s }; },
    fnum: (ref, v) => { cells[ref] = { t: 'fn', v }; },
    fstr: (ref, v) => { cells[ref] = { t: 'fs', v }; } };
};

// ---- Neue Vorlage ----
function fillSheetXml(xml, d) {
  const { cells, num, str, fnum, fstr } = cellSet();
  str('C7', d.name); str('C8', d.iban); str('C9', d.standort);
  num('C10', XL.RATE);
  if (d.datumIso) num('C11', xlSerial(d.datumIso));
  [['E9', 'Stuttgart'], ['G9', 'Ludwigsburg'], ['I9', 'Esslingen']].forEach(([ref, loc]) =>
    fstr(ref, (d.standort === loc ? '☒ ' : '☐ ') + loc));
  d.spesen.forEach((s, i) => {
    const r = XL.SP0 + i;
    num('A' + r, xlSerial(s.datumIso)); str('B' + r, s.zweck);
    if (/^\d+$/.test(s.beleg)) num('G' + r, Number(s.beleg)); else str('G' + r, s.beleg);
    num('I' + r, s.eur);
  });
  d.fahrten.forEach((f, i) => {
    const r = XL.FA0 + i;
    num('A' + r, xlSerial(f.datumIso)); str('B' + r, f.ort); str('D' + r, f.firma); num('H' + r, f.km);
    fnum('I' + r, fahrtEuro(f.km));
  });
  const sumFahrt = d.fahrten.reduce((s, f) => s + fahrtEuro(f.km), 0);
  fnum('I' + XL.SPSUM, d.sumSpesen); fnum('H' + XL.FASUM, d.sumKm); fnum('I' + XL.FASUM, sumFahrt);
  fnum('A56', d.sumSpesen); fnum('D56', d.sumKm); fnum('F56', sumFahrt); fnum('H56', d.sumSpesen + sumFahrt);
  str('A59', d.kommentar); str('C64', d.klarname);
  if (d.datumIso) fnum('H64', xlSerial(d.datumIso));
  fstr('F69', 'Unterschrift Mitarbeiter: ' + (d.klarname || ''));
  return applyCells(xml, cells);
}

// ---- Legacy-Vorlage (Original-Layout Spesenabrechnung01.xlsx) ----
function fillLegacyXml(xml, d) {
  const { cells, num, str, fnum } = cellSet();
  str('C2', d.name); str('C6', d.iban);
  const box = { Stuttgart: 'D4', Ludwigsburg: 'F4', Esslingen: 'H4' }[d.standort];
  if (box) str(box, 'X');
  d.spesen.forEach((s, i) => {
    const r = XLL.SP0 + i;
    num('A' + r, xlSerial(s.datumIso)); str('B' + r, s.zweck);
    if (/^\d+$/.test(s.beleg)) num('G' + r, Number(s.beleg)); else str('G' + r, s.beleg);
    num('I' + r, s.eur);
  });
  d.fahrten.forEach((f, i) => {
    const r = XLL.FA0 + i;
    num('A' + r, xlSerial(f.datumIso)); str('B' + r, f.ort); str('D' + r, f.firma); num('I' + r, f.km);
  });
  const fahrt = d.sumKm * XLL.RATE;
  fnum('I28', d.sumSpesen); fnum('I45', d.sumKm); fnum('I47', fahrt); fnum('I50', d.sumSpesen + fahrt);
  if (d.datumIso) num('I55', xlSerial(d.datumIso));          // statt =HEUTE(): festes Einreichdatum
  str('E58', d.klarname);
  if (d.kommentar) { str('A60', 'Kommentar:'); str('A61', d.kommentar, XLL.WRAP); }
  return applyCells(xml, cells);
}

async function sigForXlsx(dataUrl) {            // Unterschrift auf 400x96 (Seitenverhältnis des Excel-Felds) bringen
  const im = new Image();
  await new Promise((ok, err) => { im.onload = ok; im.onerror = err; im.src = dataUrl; });
  const c = document.createElement('canvas'); c.width = 400; c.height = 96;
  const k = Math.min(400 / im.width, 96 / im.height);
  c.getContext('2d').drawImage(im, (400 - im.width * k) / 2, (96 - im.height * k) / 2, im.width * k, im.height * k);
  return c.toDataURL('image/png').split(',')[1];
}

export async function makeXlsxBlob(d, legacy = false) {
  const cap = legacy ? XLL : XL;
  if (d.spesen.length > cap.SPN || d.fahrten.length > cap.FAN) return null;
  const file = legacy ? 'LEGACY.xlsx' : 'XLSX.xlsx';
  // Auch beim Erststart ohne aktiven Service Worker nur die geprüfte Vorlage öffnen.
  const response = await fetch(new URL('../../assets/' + file, import.meta.url), {
    mode:'same-origin', redirect:'error', integrity:templates[file]
  });
  if (!response.ok) throw new Error('Excel-Vorlage fehlt: ' + file);
  const zip = await JSZip.loadAsync(await response.arrayBuffer());
  const p = 'xl/worksheets/sheet1.xml';
  zip.file(p, (legacy ? fillLegacyXml : fillSheetXml)(await zip.file(p).async('string'), d));
  if (d.signatureDataUrl) zip.file('xl/media/image2.png', await sigForXlsx(d.signatureDataUrl), { base64: true });
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
