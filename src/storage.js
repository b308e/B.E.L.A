import { defaults, migrate, snapshot, serialize } from './backup.js';

const keys = Object.keys(defaults);
let preferences = {...defaults};
let db;
let revision;
let lastContent;
let onChange = () => {};

export const settings = {
  getItem(key) {
    const value = preferences[key.slice('spesen_'.length)];
    return Array.isArray(value) ? JSON.stringify(value) : value;
  },
  setItem(key, value) {
    const name = key.slice('spesen_'.length);
    if (!keys.includes(name)) throw new Error('Unknown preference');
    if (preferences[name] === value) return;
    preferences[name] = name === 'zwecke_history' ? JSON.parse(value) : value;
    onChange();
  }
};

export function purposeHistory() {
  return [...preferences.zwecke_history];
}
export function watchSettings(callback) { onChange = callback; }
export function capture(draft) { return snapshot(preferences, draft); }

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('spesen-mobil', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('state');
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('blocked'));
    request.onsuccess = () => {
      const connection = request.result;
      connection.onversionchange = () => connection.close();
      resolve(connection);
    };
  });
}

// Prüfung und Schreiben laufen in derselben Transaktion. Erfolg erst nach Commit melden.
function transaction(update) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('state', 'readwrite');
    const store = tx.objectStore('state');
    const request = store.get('current');
    let result, failure;
    request.onsuccess = () => {
      try { result = update(request.result, store); }
      catch (error) { failure = error; tx.abort(); }
    };
    tx.onabort = () => reject(failure || tx.error);
    tx.oncomplete = () => resolve(result);
  });
}

export async function initialize() {
  const raw = {};
  let unreadable = false;
  try {
    for (const key of keys) {
      const value = localStorage.getItem('spesen_' + key);
      if (value !== null) raw[key] = value;
    }
  } catch { unreadable = true; }
  const {preferences: imported, skipped} = migrate(raw);
  preferences = imported;
  try {
    db = await openDatabase();
    const record = await transaction((current, store) => {
      if (current !== undefined) {
        serialize(current.data);
        if (!Number.isSafeInteger(current.revision)) throw new Error('invalidRevision');
        return current;
      }
      if (unreadable) throw new Error('legacyUnavailable');
      const initial = {revision: 0, data: capture(null), previous: null, skipped};
      serialize(initial.data);
      store.add(raw, 'legacy');
      store.add(initial, 'current');
      return initial;
    });
    revision = record.revision;
    lastContent = contentKey(record.data);
    preferences = record.data.preferences;
    return {available:true, draft:record.data.draft, previous:record.previous, skipped:record.skipped};
  } catch {
    db?.close();
    return {available:false, draft:null, previous:null, skipped};
  }
}

// Mobile Browser lösen für denselben Wert oft input und später change aus.
// Ein reiner Fokuswechsel darf keinen neuen Stand erzeugen.
function contentKey({preferences, draft}) {
  return JSON.stringify([preferences, draft]);
}

export async function commit(data, operation = 'save') {
  serialize(data);
  const content = contentKey(data);
  if (operation === 'save' && content === lastContent) return;
  const result = await transaction((current, store) => {
    if (!current || current.revision !== revision) throw new Error('conflict');
    const record = {revision:revision + 1, data, skipped:current.skipped,
      previous:operation === 'restore' ? current.data : current.previous};
    if (operation === 'erase') {
      store.clear();
      record.previous = null;
      record.skipped = [];
    }
    store.put(record, 'current');
    return record.revision;
  });
  revision = result;
  lastContent = content;
}

export async function erase() {
  await commit(snapshot(defaults, null), 'erase');
  // Der leere Datensatz verhindert erneute Migration und schützt vor veralteten Tabs.
  for (const key of keys) localStorage.removeItem('spesen_' + key);
}
