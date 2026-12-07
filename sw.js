const cacheName = 'haquers-v0.0.1';

// Precache selected content
const precache = [
  '/',
  '/shared/default.css',
  '/shared/godot.apple-touch-icon.png',
  '/shared/godot.audio.position.worklet.js',
  '/shared/godot.audio.worklet.js',
  '/shared/godot.icon.png',
  '/shared/godot.js',
  '/shared/godot.png',
  '/shared/godot.wasm',
  '/shared/loader.js',
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(async cache => {
    await cache.addAll(precache);
    await cache.put('/404', await fetch('/404'));
  }));
  // Don't wait for existing pages to close before using the cached files
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  // waitUntil tells browser not to close until Promise resolves
  event.waitUntil(Promise.all([
    // Allow current page to preload even while serviceWorker still activating
    self.registration.navigationPreload.enable(),
    // Delete stale caches
    caches.keys().then(cacheNames => Promise.all(
      cacheNames.filter(name => name != cacheName).map(cache => caches.delete(cache))
    )),
    // Take control over existing pages without needing to reload them
    self.clients.claim(),
  ]));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.open(cacheName).then(async cache => {
    try {
      // Cache takes priority over network for files in /shared/
      const url = new URL(event.request.url);
      let response;
      if (url.origin == self.location.origin && url.pathname.startsWith('/shared/')) {
        response = await cache.match(event.request) || await fetch(event.request);
      }
      // Everything else fetches from the network if available
      else {
        response = await event.preloadResponse || await fetch(event.request);
      }
      // Cache new responses (doesn't await, so response can return immediately)
      if (response.ok) {
        cache.put(event.request, response.clone());
      }
      return response;
    } catch {
      // Fetch error means we are offline, so serve from cache
      return await cache.match(event.request) || await cache.match('/404');
    }
  }));
});
