import { t } from './settings.js';
import { capture, commit, erase, watchSettings } from './storage.js';
import { readBackup, serialize } from './backup.js';
import { readDraft } from './form.js';
import { downloadBlob } from './exports/index.js';

const el = id => document.getElementById(id);

export function bindPersistence(state) {
  let status = state.draft ? 'restored' : 'ready';
  let warning = state.skipped.length ? 'skipped' : '';
  let busy = false;
  let pending;
  let writing;
  let failed = false;

  function display() {
    el('saveStatus').textContent = t(status);
    el('saveStatus').dataset.state = status;
    el('storageWarning').hidden = !warning;
    el('storageWarning').textContent = warning ? t(warning) : '';
  }
  function message(key) {
    el('backupMessage').textContent = t(key);
  }
  function disableChanges() {
    for (const id of ['restoreBtn','undoRestore','eraseBtn']) el(id).hidden = true;
  }
  function problem(error) {
    failed = true;
    status = 'unsaved';
    warning = error.message === 'conflict' ? 'conflict' :
      error.message === 'incompleteNumber' ? 'incompleteNumber' :
      error.message === 'invalidBackup' ? 'tooLarge' : 'storageError';
    if (warning === 'conflict') disableChanges();
    display();
  }
  // Höchstens ein Schreibvorgang und ein weiterer, jeweils aktueller Stand.
  async function flush() {
    while (pending) {
      const data = pending;
      pending = null;
      try {
        await commit(data);
      } catch (error) {
        if (error.message === 'conflict' || !pending) {
          pending = null;
          problem(error);
          break;
        }
      }
    }
    writing = null;
    if (!failed) {
      warning = state.skipped.length ? 'skipped' : '';
      status = 'saved';
      display();
    }
  }

  function changed(clear = false) {
    if (busy || !state.available || warning === 'conflict') return;
    try {
      pending = capture(clear ? null : readDraft());
    } catch (error) {
      pending = null;
      problem(error);
      return;
    }
    failed = false;
    status = 'saving';
    display();
    writing ??= flush();
  }

  el('undoRestore').hidden = !state.previous;
  if (!state.available) {
    disableChanges();
    problem(new Error('unavailable'));
  }
  display();
  document.addEventListener('languagechange', display);
  watchSettings(() => changed());
  el('spesenForm').addEventListener('input', () => changed());
  // Die Übernahme des Klarnamens erfolgt erst im change-Handler in form.js.
  el('copyNameCheckbox').addEventListener('change', () => changed());
  document.addEventListener('draftchange', e => changed(e.detail.reset));

  el('backupBtn').addEventListener('click', () => {
    try {
      const data = capture(readDraft());
      const blob = new Blob([serialize(data)], {type:'application/json'});
      downloadBlob(blob, 'Spesen-' + data.updatedAt.replace(/[:.]/g, '-') + '.json');
      message('backupStarted');
    } catch (error) { message(error.message === 'incompleteNumber' ? 'incompleteNumber' : 'tooLarge'); }
  });

  async function replace(data) {
    if (busy || !state.available || warning === 'conflict') return;
    if (data) {
      try { serialize(data); } catch { message('invalidBackup'); return; }
      const date = new Date(data.updatedAt).toLocaleString(document.documentElement.lang);
      const positions = (data.draft?.spesen.length ?? 0) + (data.draft?.fahrten.length ?? 0);
      if (!confirm(t('confirmImport').replace('{date}', date).replace('{count}', positions))) return;
    } else if (!confirm(t('confirmErase'))) return;
    busy = true;
    document.body.inert = true;
    try {
      await writing;
      if (data) {
        if (failed) throw new Error('unsaved');
        await commit(data, 'restore');
      } else {
        await erase();
      }
      location.reload();
    } catch (error) {
      busy = false;
      document.body.inert = false;
      if (!failed) problem(error);
      message('operationFailed');
    }
  }

  el('restoreBtn').addEventListener('click', () => el('backupFile').click());
  el('backupFile').addEventListener('change', async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    el('backupMessage').textContent = '';
    try { await replace(await readBackup(file)); }
    catch { message('invalidBackup'); }
  });
  el('undoRestore').addEventListener('click', () => replace(state.previous));
  el('eraseBtn').addEventListener('click', () => replace(null));
}
