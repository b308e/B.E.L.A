import { bindPwa } from './pwa.js';
import { initialize } from './storage.js';
import logoDataUrl from '../assets/logo.js';

// Die Formularmodule lesen Einstellungen bei ihrer Initialisierung.
const state = await initialize();
const { applyTheme, applyView, applyLanguage, t } = await import('./settings.js');
const { resizeCanvas } = await import('./signature.js');
const { loadDraft, updateSummary } = await import('./form.js');
const [{ bindPersistence }] = await Promise.all([
  import('./persistence.js'), import('./actions.js'), import('./mail.js'), import('./preview.js')
]);

document.getElementById('ui-logo').src = logoDataUrl;
loadDraft(state.draft);
applyTheme();
applyView();
applyLanguage();
updateSummary();
bindPersistence(state);
document.body.inert = false;
bindPwa(t);
setTimeout(resizeCanvas, 150);

// Die manuelle Maske bleibt auch bei einem Ladefehler des Scanners nutzbar.
document.getElementById('openScanner').addEventListener('click', async () => {
  try {
    const {openScanner} = await import('./scan/scanner.js');
    openScanner();
  } catch {
    alert(t('scanFailed'));
  }
});
