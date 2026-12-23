const cachePrefix = 'jessicas-sewing-';
const cacheName = cachePrefix + 'v48';
const cameraCacheName = cachePrefix + 'camera-v1';
const cameraAssets = new URL('./vendor/mediapipe/', self.registration.scope).pathname;
const files = ['./workspace.js?v=48','./workspace.css?v=48','./portraits.js?v=48','./drape.js?v=48','./studio.js?v=48','./atelier.css?v=48','./', './index.html', './style.css?v=48', './app.js?v=48', './cloth-contact.js?v=48', './fitting-render.js?v=48', './atelier.jpg',
  './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './fabric.js?v=48', './handles.js?v=48', './catalog.js?v=48', './vanderwood-wordmark.webp', './units.js?v=48', './material-layout.js?v=48', './material-patterns.js?v=48', './material-estimate.js?v=48', './material-order.js?v=48', './work-dimensions.js?v=48', './work-recipe.js?v=48', './work-figures.js?v=48', './visuals.js?v=48', './fit.js?v=48', './fasteners.js?v=48', './design.js?v=48', './photo.js?v=48', './model-person.js?v=48', './model-outline.js?v=48', './camera.js?v=48', './models.js?v=48', './human-mesh.js?v=48', './human-preview.js?v=48', './brother-cp2160f.jpg',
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
