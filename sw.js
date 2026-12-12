const CACHE_PREFIX = 'cns-study-shell-';
const CACHE_NAME = `${CACHE_PREFIX}467657e7d22b12380d29`;
const appRoot = new URL('./', self.registration.scope);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const response = await fetch(new URL('offline-manifest.json', appRoot), { cache: 'no-store' });
    if (!response.ok) throw new Error('Offline manifest could not be loaded.');
    const manifest = await response.json();
    await cache.addAll(manifest.files.map(path => new URL(path, appRoot).href));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(appRoot.href)) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
        if (request.mode === 'navigate') await cache.put(appRoot, response.clone());
      }
      return response;
    } catch {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match(request, { ignoreVary: true })) || (request.mode === 'navigate' ? await cache.match(appRoot) : undefined) || Response.error();
    }
  })());
});
