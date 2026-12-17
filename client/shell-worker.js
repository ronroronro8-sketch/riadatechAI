// Only cache the public SPA document and its fingerprinted assets.
const prefix = 'riadatech-shell-';
const version = prefix + assets.join(',');
const pages = /^\/(?:login|register|profile|assistant|map-analysis|data-sources|investors(?:\/[^/]*)?)?\/?$/;
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(version);
  const response = await fetch('/index.html', {cache:'no-store', credentials:'omit'});
  const html = await response.clone().text();
  if (!response.ok || !assets.some(file => file.endsWith('.js') && html.includes(file))) {
    throw Error('Application shell unavailable');
  }
  await cache.addAll(assets);
  await cache.put('/index.html', response);
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) {
    if (name.startsWith(prefix) && name !== version) await caches.delete(name);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.cache === 'reload') return;
  const page = request.mode === 'navigate' && pages.test(url.pathname);
  if (!page && !assets.includes(url.pathname)) return;
  event.respondWith(caches.match(page ? '/index.html' : url.pathname, {cacheName:version})
    .then(hit => hit || fetch(request)));
});
