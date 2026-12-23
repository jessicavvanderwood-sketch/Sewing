const cachePrefix = 'jessicas-sewing-';
const cacheName = cachePrefix + 'v49';
const cameraCacheName = cachePrefix + 'camera-v1';
const cameraAssets = new URL('./vendor/mediapipe/', self.registration.scope).pathname;
const files = ['./workspace.js?v=49','./workspace.css?v=49','./portraits.js?v=49','./drape.js?v=49','./studio.js?v=49','./atelier.css?v=49','./', './index.html', './style.css?v=49', './app.js?v=49', './cloth-contact.js?v=49', './fitting-render.js?v=49', './atelier.jpg',
  './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './fabric.js?v=49', './handles.js?v=49', './catalog.js?v=49', './vanderwood-wordmark.webp', './units.js?v=49', './material-layout.js?v=49', './material-patterns.js?v=49', './material-estimate.js?v=49', './material-order.js?v=49', './work-dimensions.js?v=49', './work-recipe.js?v=49', './work-figures.js?v=49', './visuals.js?v=49', './fit.js?v=49', './fasteners.js?v=49', './design.js?v=49', './photo.js?v=49', './model-person.js?v=49', './model-outline.js?v=49', './support.js?v=49', './compression.js?v=49', './body-scan.js?v=49', './camera.js?v=49', './models.js?v=49', './human-mesh.js?v=49', './human-preview.js?v=49', './brother-cp2160f.jpg',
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
