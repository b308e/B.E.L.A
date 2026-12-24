import { test } from 'node:test';
import assert from 'node:assert/strict';
import { report, validationError } from '../src/model.js';
import { totals, fahrtEuro } from '../src/calculation.js';
import { fmtEUR } from '../src/format.js';

const draft = {
  datumIso: '2026-03-10', name:'Test', iban:'TEST', klarname:'Test',
  standort:'Esslingen', signatureDataUrl:'data:image/png;base64,AAAA', fahrten:[], spesen:[]
};

test('Pflichtprüfungen in der bisherigen Reihenfolge', () => {
  assert.equal(validationError({}), 'errRequired');
  assert.equal(validationError({...draft, signatureDataUrl:''}), 'errSignature');
  assert.equal(validationError(draft), 'errEmpty');
});

test('Sortierung ohne Änderung des Entwurfs und stabile Reihenfolge am selben Tag', () => {
  const spesen = ['09','08','08'].map((day,i) => ({
    datumIso: '2026-03-'+day, zweck:'Bus', beleg:i, eur:1
  }));
  const data = report({...draft, spesen});
  assert.deepEqual(data.spesen.map(s => s.beleg), [1,2,0]);
  assert.equal(data.spesen[0].datum, '08.03.2026');
  assert.equal(spesen[0].beleg, 0);
  assert.equal(validationError(data), null);
});

test('Fahrt mit Datum und Ort, Firma oder Strecke', () => {
  const fahrten = [{ort:'Ort'}, {firma:'Firma'}, {km:15}, {}]
    .map(row => ({datumIso:draft.datumIso, km:0, ...row}));
  const data = report({...draft, fahrten:[...fahrten, {km:999}]});
  assert.equal(data.fahrten.length, 3);
  assert.equal(data.sumFahrtEuro, 4.5);
  assert.equal(validationError(data), null);
});

test('Dezimalanzeige und Pauschale entsprechen der bisherigen Maske', () => {
  const data = totals([{eur:0.1},{eur:0.2}], [{km:15}]);
  assert.equal(fmtEUR(data.sumSpesen), '0,30');
  assert.equal(fmtEUR(data.sumTotal), '4,80');
  assert.equal(fahrtEuro(15), 4.5);
});

import { sheetHtml } from '../src/exports/sheet.js';
import { migrate } from '../src/backup.js';

test('Texte und Daten in der Vorschau können keine zusätzlichen HTML-Elemente anlegen', () => {
  const value = 'A & B <Beispiel>';
  const data = report({...draft, kommentar:value, spesen:[{datumIso:draft.datumIso, zweck:value, beleg:value, eur:1}]});
  const html = sheetHtml(data);
  assert.equal(html.includes(value), false);
  assert.equal(html.match(/A &amp; B &lt;Beispiel&gt;/g).length, 3);
});

test('Defekte Verlaufsdaten werden als übersprungen gemeldet', () => {
  for (const raw of ['{', '{}', '["Bahn",42]']) {
    const result = migrate({zwecke_history:raw});
    assert.deepEqual(result.preferences.zwecke_history, []);
    assert.deepEqual(result.skipped, ['zwecke_history']);
  }
});

test('Tabellenausgabe akzeptiert nur lokal erzeugte PNG-Bilder', () => {
  const clean = report({...draft});
  for (const input of ['https://example.invalid/logo.png','data:image/svg+xml,<svg/>','data:image/png;base64,AB"']) {
    assert.throws(() => sheetHtml({...clean, logoDataUrl:input}), /Bildquelle/);
    assert.throws(() => sheetHtml({...clean, signatureDataUrl:input}), /Bildquelle/);
  }
  assert.equal(sheetHtml({...clean,sumKm:'<probe>'}).includes('<probe>'),false);
});
