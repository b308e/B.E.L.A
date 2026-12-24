const script = new URL('../service-worker.js',import.meta.url);
const display = matchMedia('(display-mode: standalone)');
let installPrompt;
let installed = false;
let render = () => {};

// Früh registrieren, auch wenn IndexedDB beim Start noch auf den Entwurf wartet.
window.addEventListener('beforeinstallprompt',event => {
  event.preventDefault();
  installPrompt = event;
  render();
});
window.addEventListener('appinstalled',() => {
  installed = true;
  installPrompt = undefined;
  render();
});

function inspect(worker,action) {
  return new Promise((resolve,reject) => {
    const {port1,port2} = new MessageChannel();
    const timeout = setTimeout(() => {
      port1.close();
      reject(new Error('Offline-Prüfung ohne Antwort'));
    },action === 'repair' ? 120000 : 10000);
    port1.onmessage = event => {
      clearTimeout(timeout);
      port1.close();
      resolve(event.data);
    };
    worker.postMessage(action,[port2]);
  });
}

export function bindPwa(t) {
  const el = id => document.getElementById(id);
  const bar = el('pwaBar');
  const dialog = el('pwaDialog');
  const update = el('pwaUpdate');
  let service;
  try {
    if (window.isSecureContext && window.caches) service = navigator.serviceWorker;
  } catch {
    // Datenschutz-Einstellungen können schon beim Zugriff einen SecurityError auslösen.
  }
  const watched = new WeakSet();
  let registration, info, checking = false, failed = false, result = '';
  let request = 0;

  function status() {
    if (!service) return 'unavailable';
    if (registration?.waiting && registration.active) return 'waiting';
    if (registration?.installing) return registration.active ? 'updating' : 'preparing';
    if (checking) return 'checking';
    if (failed) return 'failed';
    if (!info) return 'preparing';
    if (!info.complete) return 'incomplete';
    return navigator.onLine ? 'ready' : 'offline';
  }

  render = () => {
    const state = status();
    const standalone = installed || display.matches || navigator.standalone;
    const good = ['ready','offline'].includes(state);
    const warning = ['failed','incomplete','unavailable'].includes(state);
    const canInstall = state === 'ready' && !standalone;
    const label = 'pwa'+state[0].toUpperCase()+state.slice(1);
    bar.hidden = false;
    bar.dataset.state = state;
    bar.dataset.tone = el('pwaDetails').dataset.tone = good ? 'ok' : warning ? 'warning' : 'info';
    el('pwaStatus').textContent = el('pwaHeading').textContent = t(label);
    el('pwaExplanation').textContent = t((good ? 'pwaReady' : label)+'Text');
    el('pwaVersion').textContent = info ? 'v'+info.version+' · '+
      (info.bytes/1000000).toLocaleString(document.documentElement.lang,{maximumFractionDigits:1})+' MB' : '';
    el('pwaResult').textContent = result ? t(result) : '';
    el('pwaClose').setAttribute('aria-label',t('scanClose'));
    el('pwaAction').textContent = t(canInstall ? 'pwaInstall' : 'pwaInfo');
    el('pwaHelp').hidden = !canInstall;
    el('pwaManual').hidden = !!installPrompt;
    el('pwaInstall').hidden = !installPrompt;
    el('pwaHelp').querySelector('h3').hidden = !!installPrompt;
    update.hidden = ['waiting','unavailable','preparing','updating'].includes(state);
    update.disabled = checking || !navigator.onLine;
    update.textContent = t(state === 'failed' ? 'pwaRetry' : state === 'incomplete' ? 'pwaRepair' : 'pwaCheck');
  };

  async function refresh(action = 'status') {
    const worker = service?.controller;
    if (!worker || worker.scriptURL !== script.href) return;
    const current = ++request;
    try {
      const response = await inspect(worker,action);
      if (current !== request) return;
      info = response;
      failed = false;
    } catch {
      if (current !== request) return;
      failed = true;
    }
    render();
  }

  function observe() {
    const worker = registration.installing || registration.waiting || registration.active;
    if (worker && !watched.has(worker)) {
      watched.add(worker);
      worker.addEventListener('statechange',() => {
        if (worker.state === 'redundant') {
          if (registration.active) result = 'pwaUpdateFailed';
          else failed = true;
        }
        if (worker.state === 'activated') refresh();
        render();
      });
    }
    render();
  }

  async function register() {
    failed = false;
    render();
    try {
      registration = await service.register(script,{updateViaCache:'none'});
      if (!registration) throw new Error('Service Worker deaktiviert');
      registration.addEventListener('updatefound',observe);
      observe();
      await refresh();
    } catch {
      failed = true;
      await refresh();
      render();
    }
  }

  update.addEventListener('click',async () => {
    checking = true;
    result = '';
    render();
    try {
      if (!registration?.active) {
        await register();
        return;
      }
      await refresh('repair');
      await registration.update();
      observe();
      if (!registration.installing && !registration.waiting && info?.complete) result = 'pwaLatest';
    } catch {
      result = 'pwaUpdateFailed';
    } finally {
      checking = false;
      render();
    }
  });
  el('pwaInstall').addEventListener('click',async () => {
    const event = installPrompt;
    installPrompt = undefined;
    try {
      await event.prompt();
    } catch {
      // Bei fehlendem Systemdialog bleiben die manuellen Hinweise verfügbar.
    }
    render();
  });
  bar.addEventListener('click',() => {
    dialog.showModal();
    if (!checking) refresh();
  });
  el('pwaClose').addEventListener('click',() => dialog.close());
  document.addEventListener('languagechange',render);
  display.addEventListener('change',render);
  window.addEventListener('online',render);
  window.addEventListener('offline',render);
  document.addEventListener('visibilitychange',() => {
    if (document.visibilityState === 'visible' && !checking) refresh();
  });
  render();
  if (service) {
    service.addEventListener('controllerchange',() => refresh());
    register();
  }
}
