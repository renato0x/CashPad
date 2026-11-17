const CACHE_NAME = 'cashpad-mwkpc9b0';
const BROKEN_CACHE_NAME = 'cashpad-mvq4yb68';
const APP_SHELL = [
  '/',
  '/index.html',
  '/css/styles.css',
  '/js/app.js',
  '/firebase-config.js',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/vendor/firebase-app-compat.js',
  '/vendor/firebase-firestore-compat.js',
  '/vendor/firebase-app-check-compat.js',
  '/vendor/qrcode.min.js',
  '/vendor/html5-qrcode.min.js'
];

const PRECACHE_URLS = APP_SHELL;

function isCacheable(response){
  return response && (
    (response.status === 200 && (response.type === 'basic' || response.type === 'cors')) ||
    response.type === 'opaque'
  );
}

async function fetchAndCache(request){
  const response = await fetch(request);
  if(isCacheable(response)){
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.has(BROKEN_CACHE_NAME)
      .then((recoveringBrokenRelease) => {
        return caches.open(CACHE_NAME)
          .then((cache) => cache.addAll(PRECACHE_URLS))
          .then(() => {
            if(recoveringBrokenRelease) return self.skipWaiting();
          });
      })
  );
});

self.addEventListener('message', (event) => {
  if(event.data && event.data.type === 'SKIP_WAITING'){
    self.skipWaiting();
  }
  if(event.data && event.data.type === 'GET_VERSION' && event.ports[0]){
    event.ports[0].postMessage({type: 'SW_VERSION', version: CACHE_NAME});
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        const recoveringBrokenRelease = cacheNames.includes(BROKEN_CACHE_NAME);
        return Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name))
        ).then(() => recoveringBrokenRelease);
      })
      .then((recoveringBrokenRelease) => {
        return self.clients.claim().then(() => recoveringBrokenRelease);
      })
      .then((recoveringBrokenRelease) => {
        if(!recoveringBrokenRelease) return;
        return self.clients.matchAll({type: 'window'}).then((clients) => {
          return Promise.all(clients.map((client) => client.navigate(client.url)));
        });
      })
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const isNavigation = event.request.mode === 'navigate' || event.request.destination === 'document';

  event.respondWith((async () => {
    if(isNavigation && event.request.cache === 'reload'){
      try{
        return await fetchAndCache(event.request);
      }catch(error){
        const fallback = await caches.match('/index.html');
        if(fallback) return fallback;
        throw error;
      }
    }

    const cached = await caches.match(event.request, { ignoreSearch: isNavigation });

    if(cached){
      // Serve immediately and refresh without delaying the current request.
      event.waitUntil(fetchAndCache(event.request).catch(() => undefined));
      return cached;
    }

    try{
      return await fetchAndCache(event.request);
    }catch(error){
      if(isNavigation){
        const fallback = await caches.match('/index.html');
        if(fallback) return fallback;
      }
      throw error;
    }
  })());
});
