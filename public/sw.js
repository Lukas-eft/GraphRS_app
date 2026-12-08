// Graph.rs(a) — Offline-First PWA Service Worker
// Build-time asset manifest is injected into dist/sw.js by vite.config.ts.
const CACHE_NAME = 'graphrs-pwa-__BUILD_VERSION__';
const PRECACHE_ASSETS = /*__PRECACHE_ASSETS__*/ [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await Promise.allSettled(
          PRECACHE_ASSETS.map(async (url) => {
            try {
              const res = await fetch(url, { cache: 'reload' });
              if (res && res.ok) {
                await cache.put(url, res);
              }
            } catch {
              // ignore individual precache failure when offline
            }
          })
        );
      })
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('graphrs-pwa-') && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never intercept Supabase API, Auth, Storage signed URLs, or Edge Functions
  if (url.hostname.endsWith('.supabase.co') || url.pathname.startsWith('/functions/')) {
    return;
  }

  // Navigation requests: Network-first with timeout, falling back to cached /index.html
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
          const res = await fetch(req, { signal: controller.signal });
          clearTimeout(timer);
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy)).catch(() => {});
          }
          return res;
        } catch {
          clearTimeout(timer);
          const cached = (await caches.match('/index.html')) || (await caches.match('/'));
          if (cached) return cached;
          return Response.error();
        }
      })()
    );
    return;
  }

  // Cache-first for Vite static bundles, fonts, and icons on same origin
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((cached) => {
        if (cached) {
          // Refresh non-hashed files silently in background
          if (!url.pathname.startsWith('/assets/')) {
            fetch(req)
              .then((res) => {
                if (res && res.status === 200) {
                  caches.open(CACHE_NAME).then((c) => c.put(req, res)).catch(() => {});
                }
              })
              .catch(() => {});
          }
          return cached;
        }
        return fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => cached || Response.error());
      })
    );
    return;
  }

  // Cache Google Fonts stylesheets & font files for clean offline typography
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res && (res.status === 200 || res.type === 'opaque')) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
  }
});
