import { fmtEUR } from '../format.js';
import { RATE } from '../calculation.js';

const XL_CSS = `
.xl-paper{background:#fff;color:#000;padding:12mm;box-sizing:border-box;font-family:Arial,Helvetica,sans-serif}
.xl{border-collapse:collapse;table-layout:fixed;width:100%;font-size:10pt;line-height:1.25}
.xl tr{break-inside:avoid;page-break-inside:avoid}
.xl td{padding:1px 4px;height:6.2mm;vertical-align:middle;overflow:hidden;word-wrap:break-word}
.xl .b{border:1px solid #000}
.xl .h{background:#d9d9d9;font-weight:700}
.xl .bo{font-weight:700}
.xl .r{text-align:right}
.xl .c{text-align:center}
.xl .t{font-size:14pt;font-weight:700;border:1px solid #000;background:#d9d9d9;height:9mm}
.xl .sec{font-weight:700;padding-top:3mm}
.xl .sum{font-weight:700;text-align:right;background:#f2f2f2}
.xl .big{font-size:12pt;background:#d9d9d9}
.xl .chk{text-align:center;border:1px solid #000}
.xl .chk.on{font-weight:700;background:#d9d9d9}
.xl .cm{white-space:pre-wrap;vertical-align:top;height:16mm}
.xl .sp{height:3mm;padding:0}
.xl .sgn{height:22mm;border-bottom:1px solid #000}
.xl .muted{color:#444;font-size:9pt}
.xl img.sg{height:18mm;max-width:100%;object-fit:contain}
`;

function sheetHtml(d) {
  // Bildquellen stammen ausschließlich vom eingebetteten Logo und dem Signatur-Canvas.
  for (const src of [d.logoDataUrl,d.signatureDataUrl]) {
    if (src && !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(src)) {
      throw new Error('Ungültige Bildquelle');
    }
  }
  const E = escapeHtml;
  const td  = (cls, span, html) => `<td class="${cls}" colspan="${span}">${html}</td>`;
  const row = (...c) => '<tr>' + c.join('') + '</tr>';
  const sp  = () => row(td('sp', 9, ''));
  const chk = (loc) => td('chk' + (d.standort === loc ? ' on' : ''), 2, (d.standort === loc ? '☒ ' : '☐ ') + loc);
  const cols = [24, 24, 22, 8, 30, 8, 22, 8, 30].map(w => `<col style="width:${w}mm">`).join('');
  let h = `<table class="xl"><colgroup>${cols}</colgroup>`;

  h += row(td('', 4, d.logoDataUrl ? `<img src="${E(d.logoDataUrl)}" alt="BWP POST" style="height:17mm;width:auto">` : ''),
           td('r', 5, `<b>Datum:</b> ${E(d.datum)}`));
  h += sp();
  h += row(td('bo', 2, 'Name, Vorname:'), td('b', 7, E(d.name)));
  h += row(td('bo', 2, 'Standort:'), chk('Stuttgart'), chk('Ludwigsburg'), chk('Esslingen'), td('', 1, ''));
  h += row(td('bo', 2, 'IBAN Mitarbeiter:'), td('b', 7, E(d.iban)));
  h += sp();
  h += row(td('t', 9, 'Spesen und Fahrtkostenabrechnung'));

  h += row(td('sec', 9, '1. Spesen lt. Beleg'));
  h += row(td('b h', 1, 'Datum'), td('b h', 5, 'Zweck'), td('b h c', 2, 'Beleg Nummer'), td('b h r', 1, 'EUR'));
  for (let i = 0, n = Math.max(10, d.spesen.length); i < n; i++) {
    const x = d.spesen[i];
    h += row(td('b', 1, x ? E(x.datum) : ''), td('b', 5, x ? E(x.zweck) : ''), td('b c', 2, x ? E(x.beleg) : ''), td('b r', 1, x ? fmtEUR(x.eur) : ''));
  }
  h += row(td('', 3, ''), td('sum b', 5, 'Summe Spesen:'), td('sum b', 1, fmtEUR(d.sumSpesen)));

  h += row(td('sec', 9, '2. Fahrten mit eigenem Pkw'));
  h += row(td('b h', 1, 'Datum'), td('b h', 2, 'Ort'), td('b h', 5, 'Veranstaltung / Firma'), td('b h r', 1, 'KM'));
  for (let i = 0, n = Math.max(6, d.fahrten.length); i < n; i++) {
    const x = d.fahrten[i];
    h += row(td('b', 1, x ? E(x.datum) : ''), td('b', 2, x ? E(x.ort) : ''), td('b', 5, x ? E(x.firma) : ''), td('b r', 1, x ? E(x.km) : ''));
  }
  h += row(td('', 3, ''), td('sum b', 5, 'Gesamtzahl Kilometer:'), td('sum b', 1, E(d.sumKm)));
  h += row(td('bo', 3, `<span style="font-size:8pt">Vergütung je km: ${fmtEUR(RATE)} EUR</span>`), td('sum b', 5, 'Summe:'), td('sum b', 1, fmtEUR(d.sumFahrtEuro)));
  h += sp();
  h += row(td('', 5, ''), td('sum b big', 3, 'Insgesamt:'), td('sum b big', 1, fmtEUR(d.sumTotal)));

  if (d.kommentar) {
    h += sp();
    h += row(td('bo', 9, 'Kommentar:'));
    h += row(td('b cm', 9, E(d.kommentar)));
  }

  h += sp();
  h += row(td('sgn', 4, '<span class="muted">Geprüft und zur Auszahlung angewiesen</span>'), td('', 1, ''),
           td('sgn r', 4, d.signatureDataUrl ? `<img class="sg" src="${E(d.signatureDataUrl)}" alt="Unterschrift">` : ''));
  h += row(td('muted', 4, 'Unterschrift Vorgesetzter (optional)'), td('', 1, ''),
           td('muted', 4, `Unterschrift Mitarbeiter: <b>${E(d.klarname)}</b>`));
  return h + '</table>';
}

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function buildStandaloneHtml(d) {
  return `<!DOCTYPE html>
<html lang="de"><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'; img-src data:"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Spesenabrechnung – ${escapeHtml(d.name)}</title>
<style>body{margin:0;padding:24px;background:#e2e8f0}.xl-paper{width:210mm;margin:0 auto;box-shadow:0 8px 30px rgba(0,0,0,.15)}${XL_CSS}
@media print{body{background:#fff;padding:0}.xl-paper{box-shadow:none;width:auto}}</style></head>
<body><div class="xl-paper">${sheetHtml(d)}</div></body></html>`;
}


const makeHtmlBlob = (d) => new Blob([buildStandaloneHtml(d)], { type: 'text/html;charset=utf-8' });

// Ein gemeinsamer, kontextgerecht maskierter Tabellenaufbau für alle drei Ansichten.
function renderSheet(container,data) {
  container.innerHTML = sheetHtml(data);
}

export { sheetHtml, renderSheet, XL_CSS, makeHtmlBlob };
