const CACHE_VERSION = 'minsora-pos-static-v2';
const RUNTIME_CACHE = 'minsora-pos-runtime-v2';

// List below is automatically augmented with production hashed assets during Vite build
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      await Promise.allSettled(
        PRECACHE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION && key !== RUNTIME_CACHE)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

function isViteDevRequest(url) {
  if (url.origin !== self.location.origin) return false;
  const pathname = url.pathname;
  return (
    pathname.startsWith('/@vite/') ||
    pathname.startsWith('/@fs/') ||
    pathname.startsWith('/@id/') ||
    pathname.startsWith('/@react-refresh') ||
    pathname.startsWith('/src/') ||
    pathname.startsWith('/node_modules/')
  );
}

function isStaticAssetRequest(url) {
  if (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    return true;
  }
  if (url.origin !== self.location.origin) {
    return false;
  }
  const pathname = url.pathname;
  if (pathname === '/' || pathname === '/index.html' || pathname.endsWith('.html')) {
    return false;
  }
  return (
    pathname.startsWith('/assets/') ||
    /\.(?:js|mjs|css|ico|png|jpg|jpeg|webp|svg|woff|woff2|ttf|json)$/i.test(pathname)
  );
}

function isNetworkOnlyEndpoint(url) {
  return (
    (url.hostname.includes('googleapis.com') &&
      !url.hostname.includes('fonts.googleapis.com')) ||
    url.hostname.includes('firebaseio.com') ||
    url.hostname.includes('firebaseapp.com') ||
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.hostname.includes('securetoken.googleapis.com') ||
    url.hostname.includes('emailjs.com') ||
    url.pathname.startsWith('/api/')
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (isViteDevRequest(url) || isNetworkOnlyEndpoint(url)) return;

  // Navigation requests: Network-first with cached app shell fallback for offline mode
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (
            response &&
            response.ok &&
            (response.headers.get('content-type') || '').includes('text/html')
          ) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((c) => c.put('/index.html', copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = (await caches.match('/index.html')) || (await caches.match('/'));
          return (
            cached ||
            new Response('Aplikasi sedang offline dan cache halaman belum tersedia.', {
              status: 503,
              statusText: 'Offline',
              headers: { 'Content-Type': 'text/plain; charset=utf-8' }
            })
          );
        })
    );
    return;
  }

  // Cache-First strategy for static assets (JS, CSS, Fonts, Icons)
  if (isStaticAssetRequest(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) {
          return cached;
        }
        return fetch(request)
          .then((response) => {
            if (response && (response.ok || response.type === 'opaque')) {
              const copy = response.clone();
              caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => {
            return new Response('', { status: 504, statusText: 'Offline' });
          });
      })
    );
  }
});
