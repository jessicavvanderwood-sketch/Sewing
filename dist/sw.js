const cachePrefix = 'jessicas-sewing-';
const cacheName = cachePrefix + 'v58';
const cameraCacheName = cachePrefix + 'camera-v1';
const cameraAssets = new URL('./vendor/mediapipe/', self.registration.scope).pathname;
const files = ['./rose-look.css?v=58','./rose-look.js?v=58','./design-room.js?v=56','./design-room.css?v=56','./fit-actions.js?v=54','./folio.js?v=53','./folio.css?v=53','./sync.js?v=57','./pattern-tools.js?v=50','./drafting.js?v=50','./plot.js?v=50','./cutting.js?v=53','./manual.js?v=50','./build-card.js?v=50','./workroom.css?v=50','./workspace.js?v=50','./workspace.css?v=50','./portraits.js?v=50','./drape.js?v=50','./studio.js?v=53','./atelier.css?v=50','./', './index.html', './style.css?v=50', './app.js?v=50', './cloth-contact.js?v=50', './fitting-render.js?v=50', './atelier.jpg',
  './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './fabric.js?v=50', './handles.js?v=50', './catalog.js?v=50', './vanderwood-wordmark.webp', './units.js?v=50', './material-layout.js?v=50', './material-patterns.js?v=50', './material-estimate.js?v=50', './material-order.js?v=50', './work-dimensions.js?v=50', './work-recipe.js?v=50', './work-figures.js?v=50', './visuals.js?v=50', './fit.js?v=50', './fasteners.js?v=50', './design.js?v=50', './photo.js?v=50', './model-person.js?v=50', './model-outline.js?v=50', './support.js?v=50', './compression.js?v=50', './body-scan.js?v=50', './camera.js?v=50', './models.js?v=50', './human-mesh.js?v=50', './human-preview.js?v=50', './brother-cp2160f.jpg',
  ...Array.from({length:12},(_,index)=>'./tools/tool-'+index+'.jpg')];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files.map(file=>new Request(new URL(file,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName && key !== cameraCacheName)
      .map(key => caches.delete(key))
  )).then(()=>self.clients.claim()));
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
