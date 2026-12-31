const CACHE_NAME = 'asmin-shell-v5';
const SHELL_ASSETS = [
  './',
  './index.html',
  './vitrin.html',
  './manifest.webmanifest',
  './assets/asmin_rozet_yuvarlak.png',
  './assets/asmin_logo_koyu.png',
  './assets/asmin_logo_acik.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting())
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

  // Never cache Supabase API, auth, private storage, or dynamic esm.sh modules
  if (url.hostname.includes('supabase.co') || url.hostname.includes('esm.sh') || url.pathname.includes('/storage/')) {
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
      .catch(() => caches.match(req))
  );
});
