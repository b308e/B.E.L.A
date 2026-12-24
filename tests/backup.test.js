import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults, MAX_BYTES, migrate, newId, readBackup, serialize, snapshot } from '../src/backup.js';

function example() {
  return snapshot({...defaults, name:'Test'}, {
    id:newId(), createdAt:new Date().toISOString(), participantId:null,
    klarname:'', einreichDatum:'2024-02-29', kommentar:'Zwei\nZeilen', copyNameCheckbox:false,
    spesen:[{id:newId(), datum:'', zweck:'', beleg:'001', eur:'0.00'}],
    fahrten:[{id:newId(), datum:'', ort:'', firma:'', km:''}]
  });
}

test('Sicherung erhält leere Felder, führende Nullen und Zeilen-IDs', async () => {
  const data = example();
  const file = new Blob([serialize(data)]);
  assert.deepEqual(await readBackup(file), data);
});

test('Nur bekannte Felder, Versionen und IDs werden akzeptiert', () => {
  for (const change of [
    d => d.version = 2,
    d => d.format = 'unbekannt',
    d => d.draft.signature = 'fake',
    d => d.draft.id = d.draft.spesen[0].id,
    d => d.preferences.standort = 'unbekannt',
    d => d.preferences.sbmail = 'a\nb',
    d => d.preferences.mailfmt = '__proto__',
    d => d.draft.spesen = null,
    d => d.draft.kommentar = 'x'.repeat(501),
    d => d.draft.fahrten[0].km = 'Infinity',
    d => d.draft.spesen[0].eur = '1,00',
    d => d.draft.spesen[0].eur = '1e1000',
    d => d.draft.einreichDatum = '2025-02-29',
    d => d.draft.createdAt = 'gestern',
    d => d.draft.fahrten = Array(501).fill({})
  ]) {
    const data = example();
    change(data);
    assert.throws(() => serialize(data), /invalidBackup/);
  }
});

test('Zu große Dateien werden vor dem Einlesen abgewiesen, ebenso falsches UTF-8', async () => {
  let read = false;
  await assert.rejects(readBackup({size:MAX_BYTES+1, arrayBuffer() { read = true; }}));
  assert.equal(read, false);
  await assert.rejects(readBackup(new Blob([Uint8Array.of(255)])));
});

test('Migration aller alten Schlüssel ohne Mutation', () => {
  const preferences = {name:'Test', iban:'DE00TEST', standort:'Esslingen', lang:'en', theme:'light',
    view:'mobile', sbname:'Team', sbmail:'team@example.invalid', mailfmt:'xlsxl',
    sendmode:'eml', zwecke_history:['Fahrt']};
  const raw = Object.freeze({...preferences, zwecke_history:'["Fahrt"]'});
  assert.deepEqual(migrate(raw), {preferences, skipped:[]});
});

test('Import erlaubt vollständige Unicode-Zeichen und verwirft für XML ungültige Zeichen', async () => {
  for (const input of ['\ud800','\udfff','\ufffe','\uffff']) {
    const data = example();
    data.draft.spesen[0].zweck = input;
    await assert.rejects(readBackup(new Blob([JSON.stringify(data)])),/invalidBackup/);
  }
  const clean = example();
  clean.draft.kommentar = '🚆\nMärz';
  assert.deepEqual(await readBackup(new Blob([serialize(clean)])),clean);
});
