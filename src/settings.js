import { settings } from './storage.js';
import { resizeCanvas } from './signature.js';
import { I18N } from './translations.js';

let currentLang = settings.getItem('spesen_lang') || 'de';
let themeMode   = settings.getItem('spesen_theme') || 'auto';
let viewMode    = settings.getItem('spesen_view')  || 'auto';

const t = (key) => (I18N[currentLang] && I18N[currentLang][key]) || I18N.de[key] || key;

function applyLanguage() {
  document.documentElement.lang = currentLang;
  document.dispatchEvent(new Event('languagechange'));
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.getElementById('kommentar').placeholder = t('commentPh');
  document.querySelectorAll('.spesen-zweck').forEach(el => el.placeholder = t('phZweck'));
  document.querySelectorAll('.spesen-beleg').forEach(el => el.placeholder = t('phBeleg'));
  document.querySelectorAll('.spesen-eur').forEach(el   => el.placeholder = t('phEur'));
  document.querySelectorAll('.fahrt-ort').forEach(el   => el.placeholder = t('phOrt'));
  document.querySelectorAll('.fahrt-firma').forEach(el => el.placeholder = t('phFirma'));
  document.querySelectorAll('.fahrt-km').forEach(el    => el.placeholder = t('phKm'));
  document.querySelectorAll('.row-del').forEach(el     => { el.title = t('del'); el.setAttribute('aria-label', t('del')); });
  document.querySelectorAll('[data-lang]').forEach(b => {
    b.classList.toggle('is-active', b.dataset.lang === currentLang);
  });
}

function applyTheme() {
  const sysDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const dark = themeMode === 'dark' || (themeMode === 'auto' && sysDark);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelectorAll('[data-theme]').forEach(b => b.classList.toggle('is-active', b.dataset.theme === themeMode));
}
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (themeMode === 'auto') applyTheme(); });

function applyView() {
  const shell = document.getElementById('appShell');
  shell.classList.remove('max-w-3xl', 'max-w-5xl', 'max-w-7xl', 'max-w-[430px]');
  if (viewMode === 'mobile')       shell.classList.add('max-w-[430px]');
  else if (viewMode === 'desktop') shell.classList.add('max-w-7xl');
  else                             shell.classList.add('max-w-5xl');
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('is-active', b.dataset.view === viewMode));
  setTimeout(resizeCanvas, 80);
}

const settingsBtn = document.getElementById('settingsBtn');
const settingsPanel = document.getElementById('settingsPanel');
settingsBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const open = settingsPanel.classList.toggle('hidden');
  settingsBtn.setAttribute('aria-expanded', String(!open));
});
document.addEventListener('click', (e) => {
  if (!settingsPanel.contains(e.target) && !settingsBtn.contains(e.target)) {
    settingsPanel.classList.add('hidden');
    settingsBtn.setAttribute('aria-expanded', 'false');
  }
});

document.querySelectorAll('[data-lang]').forEach(btn => {
  btn.addEventListener('click', () => {
    currentLang = btn.dataset.lang;
    settings.setItem('spesen_lang', currentLang);
    applyLanguage();
  });
});
document.querySelectorAll('[data-theme]').forEach(btn => {
  btn.addEventListener('click', () => {
    themeMode = btn.dataset.theme;
    settings.setItem('spesen_theme', themeMode);
    applyTheme();
  });
});
document.querySelectorAll('[data-view]').forEach(btn => {
  btn.addEventListener('click', () => {
    viewMode = btn.dataset.view;
    settings.setItem('spesen_view', viewMode);
    applyView();
  });
});

export { t, applyLanguage, applyTheme, applyView, settingsPanel };
