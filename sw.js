const CACHE_NAME = 'asmin-shell-v13';
const SHELL_ASSETS = [
  './',
  './index.html',
  './vitrin.html',
  './manifest.webmanifest',
  './assets/asmin_marka_rozet.png',
  './assets/asmin_rozet_yuvarlak.png',
  './assets/asmin_icon_192.png',
  './assets/asmin_og_card.jpg',
  './assets/scenes/scene_manken.jpg',
  './assets/scenes/scene_flatlay.jpg',
  './assets/scenes/scene_kutu.jpg',
  './assets/scenes/scene_oda.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(SHELL_ASSETS.map((asset) => cache.add(asset)))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Never cache Supabase API, auth, private storage, or dynamic esm.sh/imgly WASM modules
  if (
    url.hostname.includes('supabase.co') ||
    url.hostname.includes('esm.sh') ||
    url.hostname.includes('staticimgly.com') ||
    url.pathname.includes('/storage/')
  ) {
    return;
  }

  // Network-first for app shell so updates arrive immediately
  event.respondWith(
    fetch(req)
      .then((resp) => {
        if (resp && resp.status === 200 && url.origin === self.location.origin) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return resp;
      })
      .catch(async () => {
        const exact = await caches.match(req, { ignoreSearch: true });
        if (exact) return exact;
        if (req.mode === 'navigate') {
          return caches.match('./index.html') || caches.match('./');
        }
        return Response.error();
      })
  );
});
