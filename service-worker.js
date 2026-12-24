// tools/pwa.mjs setzt BUILD mit Version, Revision und SHA-256-Liste vor diese Datei.
const scope = self.registration.scope;
const prefix = 'spesen-mobil@' + encodeURIComponent(scope) + ':';
const cacheName = prefix + BUILD.revision;
const index = new URL('index.html',scope).href;
const files = new Map(BUILD.entries.map(file => [new URL(file.path,scope).href,file]));
const bytes = BUILD.entries.reduce((sum,file) => sum + file.bytes,0);

async function valid(response,file) {
  if (response.status !== 200 || response.redirected) return false;
  const type = response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
  if (file.path.endsWith('.js') && !/^(?:text|application)\/(?:java|ecma)script$/.test(type)) return false;
  if (file.path.endsWith('.css') && type !== 'text/css') return false;
  if (file.path === 'index.html' && type !== 'text/html') return false;
  const data = await response.arrayBuffer();
  if (data.byteLength !== file.bytes) return false;
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',data));
  return file.sha256 === Array.from(hash,b => b.toString(16).padStart(2,'0')).join('');
}

async function download(cache,url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(),60000);
  try {
    const response = await fetch(url,{
      cache:'no-store', credentials:'same-origin', mode:'same-origin', redirect:'error',
      signal:controller.signal
    });
    if (!await valid(response.clone(),files.get(url))) throw new Error('Unpassende Datei im Offline-Paket');
    await cache.put(url,response.clone());
    return response;
  } finally {
    clearTimeout(timer);
  }
}

// Begrenzte Parallelität auch beim Prüfen des WASM-Kerns auf kleinen Geräten.
// Erst aufräumen, wenn alle bereits gestarteten Schreibvorgänge beendet sind.
async function populate(cache,repair) {
  const queue = files.keys();
  let failed = false;
  async function next() {
    try {
      for (const url of queue) {
        if (failed) break;
        if (repair) {
          const saved = await cache.match(url,{ignoreVary:true});
          if (saved && await valid(saved,files.get(url))) continue;
        }
        await download(cache,url);
      }
    } catch (error) {
      failed = true;
      throw error;
    }
  }
  const done = await Promise.allSettled([next(),next(),next()]);
  if (failed) throw done.find(item => item.status === 'rejected').reason;
}

self.addEventListener('install',event => {
  event.waitUntil((async () => {
    const existed = await caches.has(cacheName);
    try {
      await populate(await caches.open(cacheName),existed);
    } catch (error) {
      if (!existed) await caches.delete(cacheName);
      throw error;
    }
    // Kein skipWaiting. Geöffnete Fenster behalten Formular, Unterschrift und Scanner.
  })());
});

self.addEventListener('activate',event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('Range')) return;
  const url = new URL(request.url);
  if (request.mode === 'navigate') url.search = '';
  const key = request.mode === 'navigate' && url.href === scope ? index : url.href;
  if (!files.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(key,{ignoreVary:true});
    return cached || download(cache,key);
  })());
});

// Schnelle Bestandsprüfung beim Öffnen, vollständige Prüfung bei manueller Reparatur.
self.addEventListener('message',event => {
  const port = event.ports[0];
  const action = event.data;
  if (!port || (action !== 'status' && action !== 'repair')) return;
  event.waitUntil((async () => {
    let complete = false;
    try {
      const cache = await caches.open(cacheName);
      if (action === 'repair') await populate(cache,true);
      const keys = new Set((await cache.keys()).map(request => request.url));
      complete = BUILD.entries.every(entry => keys.has(new URL(entry.path,scope).href));
    } catch {
      // Bei einem Speicherfehler das vorhandene Paket für spätere Reparatur erhalten.
    }
    port.postMessage({version:BUILD.version,revision:BUILD.revision,bytes,complete});
  })());
});
