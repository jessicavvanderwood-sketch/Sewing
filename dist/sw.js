const cachePrefix = 'jessicas-sewing-';
const cacheName = cachePrefix + 'v46';
const cameraCacheName = cachePrefix + 'camera-v1';
const cameraAssets = new URL('./vendor/mediapipe/', self.registration.scope).pathname;
const files = ['./portraits.js?v=46','./drape.js?v=46','./studio.js?v=46','./atelier.css?v=46','./', './index.html', './style.css?v=46', './app.js?v=46', './cloth-contact.js?v=46', './fitting-render.js?v=46', './atelier.jpg',
  './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './fabric.js?v=46', './handles.js?v=46', './catalog.js?v=46', './vanderwood-wordmark.webp', './units.js?v=46', './material-layout.js?v=46', './material-patterns.js?v=46', './material-estimate.js?v=46', './material-order.js?v=46', './work-dimensions.js?v=46', './work-recipe.js?v=46', './work-figures.js?v=46', './visuals.js?v=46', './fit.js?v=46', './fasteners.js?v=46', './design.js?v=46', './photo.js?v=46', './model-person.js?v=46', './model-outline.js?v=46', './camera.js?v=46', './models.js?v=46', './human-mesh.js?v=46', './human-preview.js?v=46', './brother-cp2160f.jpg',
  ...Array.from({length:12},(_,index)=>'./tools/tool-'+index+'.jpg')];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName && key !== cameraCacheName)
      .map(key => caches.delete(key))
  )));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      !url.href.startsWith(self.registration.scope)) return;

  if (url.pathname.startsWith(cameraAssets) && !request.headers.has('Range')) {
    event.respondWith((async () => {
      const cache = await caches.open(cameraCacheName).catch(() => null);
      const saved = await cache?.match(request);
      if (saved) return saved;
      const response = await fetch(request);
      if (cache && response.status === 200) await cache.put(request, response.clone()).catch(() => {});
      return response;
    })());
    return;
  }

  event.respondWith(
    fetch(request,{cache:'no-cache'}).catch(async () => {
      const cache = await caches.open(cacheName);
      return await cache.match(request) ||
        (request.mode === 'navigate' ? await cache.match('./') : Response.error());
    })
  );
});
