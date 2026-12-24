// Portables Austauschformat. Die Unterschrift bleibt nur im geöffneten Formular.
export const MAX_BYTES = 2 * 1024 * 1024;
export const defaults = {
  name: '', iban: '', standort: '', lang: 'de', theme: 'auto', view: 'auto',
  sbname: '', sbmail: '', mailfmt: 'pdf', sendmode: 'auto', zwecke_history: []
};
const choices = {
  standort: ['', 'Stuttgart', 'Ludwigsburg', 'Esslingen'],
  lang: ['de', 'en', 'ru'], theme: ['auto', 'light', 'dark'],
  view: ['auto', 'mobile', 'desktop'], mailfmt: ['pdf', 'xlsx', 'xlsxl', 'html'],
  sendmode: ['auto', 'eml', 'share', 'mailto']
};

export function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

function check(valid) {
  if (!valid) throw new Error('invalidBackup');
}
function fields(value, keys) {
  check(value && typeof value === 'object' && !Array.isArray(value));
  check(Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k)));
}
function text(value, limit = 2048) {
  check(typeof value === 'string' && value.length <= limit && !/[\x00-\x1f\x7f\ufffe\uffff\ud800-\udfff]/u.test(value));
}
function date(value) {
  if (value === '') return;
  check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !value.startsWith('0000'));
  check(Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value);
}
function timestamp(value) {
  check(typeof value === 'string' && value.length === 24 && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString() === value);
}
function numeric(value) {
  text(value, 32);
  check(value === '' || (/^-?(?:\d+|\d*\.\d+)(?:[eE][+-]?\d+)?$/.test(value)
    && Math.abs(Number(value)) <= 1e10));
}
function preference(key, value) {
  if (key === 'zwecke_history') {
    check(Array.isArray(value) && value.length <= 60);
    for (const entry of value) text(entry);
  } else {
    text(value);
    if (choices[key]) check(choices[key].includes(value));
  }
}

// Einzelne beschädigte Altfelder sollen nicht den ganzen Bestand blockieren.
export function migrate(raw) {
  const preferences = {...defaults};
  const skipped = [];
  for (const key of Object.keys(defaults)) {
    if (!Object.hasOwn(raw, key)) continue;
    try {
      const value = key === 'zwecke_history' ? JSON.parse(raw[key]) : raw[key];
      preference(key, value);
      preferences[key] = value;
    } catch { skipped.push(key); }
  }
  return {preferences, skipped};
}

export function snapshot(preferences, draft) {
  return {format: 'spesen-mobil', version: 1, updatedAt: new Date().toISOString(),
    preferences: {...preferences}, draft};
}

export function validate(data) {
  fields(data, ['format','version','updatedAt','preferences','draft']);
  check(data.format === 'spesen-mobil' && data.version === 1);
  timestamp(data.updatedAt);
  fields(data.preferences, Object.keys(defaults));
  for (const [key, value] of Object.entries(data.preferences)) preference(key, value);
  const d = data.draft;
  if (d === null) return data;
  fields(d, ['id','createdAt','participantId','klarname','einreichDatum','kommentar',
    'copyNameCheckbox','spesen','fahrten']);
  timestamp(d.createdAt);
  const ids = new Set();
  function identifier(id) {
    check(typeof id === 'string' && /^[a-f0-9]{32}$/.test(id) && !ids.has(id));
    ids.add(id);
  }
  identifier(d.id);
  if (d.participantId !== null) text(d.participantId, 128);
  text(d.klarname);
  date(d.einreichDatum);
  check(typeof d.copyNameCheckbox === 'boolean');
  check(typeof d.kommentar === 'string' && d.kommentar.length <= 500
    && !/[\x00-\x08\x0b-\x1f\x7f\ufffe\uffff\ud800-\udfff]/u.test(d.kommentar));
  for (const rows of [d.spesen, d.fahrten]) check(Array.isArray(rows) && rows.length <= 500);
  for (const row of d.spesen) {
    fields(row, ['id','datum','zweck','beleg','eur']);
    identifier(row.id); date(row.datum); text(row.zweck); text(row.beleg); numeric(row.eur);
  }
  for (const row of d.fahrten) {
    fields(row, ['id','datum','ort','firma','km']);
    identifier(row.id); date(row.datum); text(row.ort); text(row.firma); numeric(row.km);
  }
  return data;
}

export function serialize(data) {
  const json = JSON.stringify(validate(data));
  check(new TextEncoder().encode(json).length <= MAX_BYTES);
  return json;
}

export async function readBackup(file) {
  check(file.size > 0 && file.size <= MAX_BYTES);
  const content = new TextDecoder('utf-8', {fatal:true}).decode(await file.arrayBuffer());
  const data = JSON.parse(content);
  serialize(data);
  return data;
}
