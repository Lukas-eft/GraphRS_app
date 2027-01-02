// Graph.rs(a) — Offline-First PWA Service Worker
// Build-time asset manifest is injected into dist/sw.js by vite.config.ts.
const CACHE_NAME = 'graphrs-pwa-__BUILD_VERSION__';
const AVATAR_CACHE = 'graphrs-avatars-v2';
const MAX_AVATAR_CACHE_ENTRIES = 150;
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
            .filter(
              (k) =>
                (k.startsWith('graphrs-pwa-') && k !== CACHE_NAME) ||
                (k.startsWith('graphrs-avatars-') && k !== AVATAR_CACHE)
            )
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

  // Cache-first persistent cache for user/league profile avatars (Supabase public avatars + demo avatar hosts)
  const isPublicSupabaseAvatar =
    url.hostname.endsWith('.supabase.co') &&
    url.pathname.startsWith('/storage/v1/object/public/avatars/');
  const isExternalAvatarHost =
    url.hostname === 'picsum.photos' ||
    url.hostname === 'fastly.picsum.photos' ||
    url.hostname === 'cataas.com';

  if (isPublicSupabaseAvatar || isExternalAvatarHost) {
    event.respondWith(
      caches.open(AVATAR_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const res = await fetch(req.url, { mode: 'no-cors', redirect: 'follow' });
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            cache
              .put(req, copy)
              .then(async () => {
                const keys = await cache.keys();
                if (keys.length > MAX_AVATAR_CACHE_ENTRIES) {
                  await Promise.all(
                    keys.slice(0, keys.length - MAX_AVATAR_CACHE_ENTRIES).map((k) => cache.delete(k))
                  );
                }
              })
              .catch(() => {});
          }
          return res;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Never intercept Supabase API, Auth, Storage signed URLs, or Edge Functions
  if (url.hostname.endsWith('.supabase.co') || url.pathname.startsWith('/functions/')) {
    return;
  }

  // Navigation requests: Stale-while-revalidate so the cached app shell opens instantly on mobile
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cached = (await caches.match('/index.html')) || (await caches.match('/'));
        const networkUpdate = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkUpdate);
          return cached;
        }

        const fresh = await networkUpdate;
        return fresh || Response.error();
      })()
    );
    return;
  }

  // Cache-first for Vite static bundles, fonts, and icons on same origin
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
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
          .catch(() => cached || Response.error());
        return cached || net;
      })
    );
  }
});
