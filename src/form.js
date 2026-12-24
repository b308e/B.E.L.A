import { newId } from './backup.js';
import { t } from './settings.js';
import { settings, purposeHistory } from './storage.js';
import { signaturePad } from './signature.js';
import { report, validationError } from './model.js';
import { totals } from './calculation.js';
import { fmtEUR, todayISO } from './format.js';
import logoDataUrl from '../assets/logo.js';

const savedZwecke = purposeHistory();
function updateDatalist() {
  const dl = document.getElementById('zweckList');
  dl.replaceChildren();
  savedZwecke.forEach(z => {
    const o = document.createElement('option');
    o.value = z;
    dl.appendChild(o);
  });
}
function addZweckToHistory(z) {
  const v = (z || '').trim();
  if (v && !savedZwecke.includes(v)) {
    savedZwecke.push(v);
    if (savedZwecke.length > 60) savedZwecke.shift();
    settings.setItem('spesen_zwecke_history', JSON.stringify(savedZwecke));
    updateDatalist();
  }
}
updateDatalist();

const nameEl = document.getElementById('name');
const ibanEl = document.getElementById('iban');
const standortEl = document.getElementById('standort');

nameEl.value = settings.getItem('spesen_name') || '';
ibanEl.value = settings.getItem('spesen_iban') || '';
standortEl.value = settings.getItem('spesen_standort') || '';
document.getElementById('einreichDatum').value = todayISO();

[['name', nameEl], ['iban', ibanEl], ['standort', standortEl]].forEach(([key, el]) => {
  el.addEventListener('input', () => {
    settings.setItem('spesen_' + key, el.value);
    if (key === 'name' && document.getElementById('copyNameCheckbox').checked) {
      document.getElementById('klarname').value = el.value;
    }
  });
  el.addEventListener('change', () => settings.setItem('spesen_' + key, el.value));
});

document.getElementById('copyNameCheckbox').addEventListener('change', (e) => {
  document.getElementById('klarname').value = e.target.checked ? nameEl.value : '';
});

const spesenContainer = document.getElementById('spesenContainer');
const fahrtContainer  = document.getElementById('fahrtContainer');

function nextBelegNr() {
  let max = 0;
  document.querySelectorAll('.spesen-beleg').forEach(inp => {
    const v = parseInt(inp.value, 10);
    if (!isNaN(v) && v > max) max = v;
  });
  return String(max + 1);
}

function appendRow(type, container, values, placeholders) {
  const row = document.getElementById(type + 'Template').content.firstElementChild.cloneNode(true);
  row.dataset.id = newId();
  for (const [field, value] of Object.entries(values)) {
    const input = row.querySelector('.' + type + '-' + field);
    input.value = value;
    if (placeholders[field]) input.placeholder = t(placeholders[field]);
  }
  const remove = row.querySelector('.row-del');
  remove.title = t('del');
  remove.setAttribute('aria-label', t('del'));
  remove.addEventListener('click', () => { row.remove(); updateSummary(); draftChanged(); });
  container.appendChild(row);
  return row;
}

const untouched = new WeakSet();

export function addSpesenRow(date = '', zweck = '', eur = '', beleg = null) {
  const row = appendRow('spesen', spesenContainer, {datum: date, zweck, eur, beleg: beleg ?? nextBelegNr()},
    {zweck: 'phZweck', eur: 'phEur', beleg: 'phBeleg'});
  if (beleg === null && !date && !zweck && !eur) {
    untouched.add(row);
    row.addEventListener('input', () => untouched.delete(row), {once:true});
  }
  return row;
}

// Nur eine tatsächlich unberührte Leerzeile mit automatisch erzeugter Nummer darf
// verwendet werden. Alle vorhandenen oder wiederhergestellten Eingaben bleiben stehen.
export function expenseTarget() {
  const row = spesenContainer.lastElementChild;
  if (row && untouched.has(row) && ['datum','zweck','eur'].every(key => {
    const input = row.querySelector('.spesen-'+key);
    return !input.value && !input.validity.badInput;
  })) {
    return {id:row.dataset.id, beleg:row.querySelector('.spesen-beleg').value};
  }
  return {id:null, beleg:nextBelegNr()};
}

export function expenseEntries() {
  return Array.from(spesenContainer.children, row => {
    const value = name => row.querySelector('.spesen-'+name).value;
    return {datum:value('datum'), zweck:value('zweck'), eur:value('eur'), beleg:value('beleg')};
  });
}

export function acceptExpense(proposed, {datum,zweck,eur,beleg}) {
  const current = expenseTarget();
  let row;
  if (current.id && proposed.id === current.id && proposed.beleg === current.beleg) {
    row = spesenContainer.lastElementChild;
    untouched.delete(row);
    for (const [field,value] of Object.entries({datum,zweck,eur,beleg})) {
      row.querySelector('.spesen-'+field).value = value;
    }
  } else {
    if (spesenContainer.childElementCount >= 500) return null;
    row = addSpesenRow(datum,zweck,eur,beleg);
  }
  updateSummary();
  draftChanged();
  return row;
}

export function addFahrtRow(date = '', ort = '', firma = '', km = '') {
  appendRow('fahrt', fahrtContainer, {datum: date, ort, firma, km},
    {ort: 'phOrt', firma: 'phFirma', km: 'phKm'});
}

function readRows() {
  const read = (row, selector) => row.querySelector(selector).value.trim();
  const spesen = Array.from(spesenContainer.children, row => ({
    datumIso: read(row, '.spesen-datum'), zweck: read(row, '.spesen-zweck'),
    beleg: read(row, '.spesen-beleg'), eur: parseFloat(read(row, '.spesen-eur')) || 0
  }));
  const fahrten = Array.from(fahrtContainer.children, row => ({
    datumIso: read(row, '.fahrt-datum'), ort: read(row, '.fahrt-ort'),
    firma: read(row, '.fahrt-firma'), km: parseFloat(read(row, '.fahrt-km')) || 0
  }));
  return {spesen, fahrten};
}

export function updateSummary() {
  const {spesen, fahrten} = readRows();
  const {sumSpesen, sumKm, sumFahrtEuro, sumTotal} = totals(spesen, fahrten);
  document.getElementById('sumSpesenVal').textContent = fmtEUR(sumSpesen) + ' €';
  document.getElementById('sumKmVal').textContent = sumKm + ' km';
  document.getElementById('sumFahrtVal').textContent = fmtEUR(sumFahrtEuro) + ' €';
  document.getElementById('sumTotalVal').textContent = fmtEUR(sumTotal) + ' €';
}

export function collectData(preview = false) {
  const rows = readRows();
  const data = report({
    ...rows, logoDataUrl,
    name: nameEl.value.trim(), iban: ibanEl.value.trim(), standort: standortEl.value,
    klarname: document.getElementById('klarname').value.trim(),
    datumIso: document.getElementById('einreichDatum').value,
    kommentar: document.getElementById('kommentar').value.trim(),
    signatureDataUrl: signaturePad.isEmpty() ? '' : signaturePad.toDataURL('image/png')
  });
  const error = validationError(data);
  if (!preview && error) { alert(t(error)); return null; }
  for (const row of rows.spesen) {
    if (row.datumIso && row.zweck) addZweckToHistory(row.zweck);
  }
  return data;
}

document.getElementById('addSpesenBtn').addEventListener('click', () => { addSpesenRow(); updateSummary(); draftChanged(); });
document.getElementById('addFahrtBtn').addEventListener('click',  () => { addFahrtRow();  updateSummary(); draftChanged(); });
document.getElementById('spesenForm').addEventListener('input', updateSummary);

document.getElementById('resetBtn').addEventListener('click', () => {
  if (!confirm(t('confirmReset'))) return;
  spesenContainer.replaceChildren();
  fahrtContainer.replaceChildren();
  document.getElementById('klarname').value = '';
  document.getElementById('kommentar').value = '';
  document.getElementById('copyNameCheckbox').checked = false;
  document.getElementById('einreichDatum').value = todayISO();
  signaturePad.clear();
  identity = null;
  addSpesenRow();
  addFahrtRow();
  updateSummary();
  draftChanged(true);
});

function draftChanged(reset = false) {
  document.dispatchEvent(new CustomEvent('draftchange', {detail:{reset}}));
}

let identity = null;
const field = id => document.getElementById(id);
export function readDraft() {
  identity ??= {id:newId(), createdAt:new Date().toISOString(), participantId:null};
  function rows(container, type, names) {
    return Array.from(container.children, row => {
      const result = {id:row.dataset.id};
      for (const name of names) {
        const input = row.querySelector('.' + type + '-' + name);
        if (input.validity.badInput) throw new Error('incompleteNumber');
        result[name] = input.value;
      }
      return result;
    });
  }
  return {...identity,
    klarname:field('klarname').value, einreichDatum:field('einreichDatum').value,
    copyNameCheckbox:field('copyNameCheckbox').checked, kommentar:field('kommentar').value,
    spesen:rows(spesenContainer, 'spesen', ['datum','zweck','beleg','eur']),
    fahrten:rows(fahrtContainer, 'fahrt', ['datum','ort','firma','km'])
  };
}

export function loadDraft(draft) {
  if (!draft) {
    addSpesenRow();
    addFahrtRow();
    return;
  }
  const {id, createdAt, participantId} = draft;
  identity = {id, createdAt, participantId};
  for (const name of ['klarname','einreichDatum','kommentar']) field(name).value = draft[name];
  field('copyNameCheckbox').checked = draft.copyNameCheckbox;
  for (const row of draft.spesen) {
    addSpesenRow(row.datum, row.zweck, row.eur, row.beleg);
    spesenContainer.lastElementChild.dataset.id = row.id;
  }
  for (const row of draft.fahrten) {
    addFahrtRow(row.datum, row.ort, row.firma, row.km);
    fahrtContainer.lastElementChild.dataset.id = row.id;
  }
}
