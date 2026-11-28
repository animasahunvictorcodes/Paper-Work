// Paper Work - Production Service Worker
// Offline Precache, Web Share Target Level 2, and Instant Cache Fallback

const CACHE_NAME = 'paperwork-v1.1.1';
const SHARED_FILES_CACHE = 'paperwork-shared-files';
const OCR_CACHE = 'paperwork-offline-ocr';

// Pre-cached asset manifest (Injected at build time; fallback paths for development)
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/editor/index.html',
  '/manifest.json',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
  '/pdf.worker.min.mjs',
  '/fonts/fonts.css',
  '/fonts/inter-latin.woff2',
  '/fonts/bricolage-grotesque-latin.woff2',
  '/fonts/inter-latin-ext.woff2',
  '/fonts/bricolage-grotesque-latin-ext.woff2',
];

// Precache list injected during build step (replaced by scripts/inject-sw-precache.mjs)
/* __BUILD_PRECACHE_INJECTION__ */

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      const urlsToCache = Array.from(new Set(PRECACHE_URLS));
      const CONCURRENCY = 48;
      let cursor = 0;
      async function worker() {
        while (cursor < urlsToCache.length) {
          const url = urlsToCache[cursor++];
          try {
            const res = await fetch(url);
            if (res && res.ok) {
              const cleanRes = res.redirected
                ? new Response(await res.arrayBuffer(), {
                    status: res.status,
                    statusText: res.statusText,
                    headers: res.headers,
                  })
                : res;
              await cache.put(url, cleanRes);
            }
          } catch (err) {
            console.warn(`[SW] Pre-cache item failed (non-fatal): ${url}`, err);
          }
        }
      }
      await Promise.all(
        Array.from({ length: Math.min(CONCURRENCY, urlsToCache.length) }, () => worker())
      );
    })
  );
  // Activate immediately so cache fixes (e.g. purging redirected /editor responses) take effect right away
  self.skipWaiting();
});

// User-approved version update: client sends SKIP_WAITING when ready to reload
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Activation: cleanup outdated caches safely while preserving shared files & offline OCR
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      const preserveCaches = [CACHE_NAME, SHARED_FILES_CACHE, OCR_CACHE];
      return Promise.all(
        cacheNames
          .filter((name) => !preserveCaches.includes(name))
          .map((name) => {
            console.log(`[SW] Purging outdated cache: ${name}`);
            return caches.delete(name);
          })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch handling: Web Share Target Level 2 (POST) & Offline Navigation Cache (GET)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Web Share Target Level 2 Handler (Android Chrome installed PWA)
  const pathname = url.pathname.replace(/\/$/, '');
  const isShareTarget =
    event.request.method === 'POST' &&
    url.origin === self.location.origin &&
    (pathname === '/share-target' || pathname === '/editor' || pathname.endsWith('/editor')) &&
    (pathname === '/share-target' || url.searchParams.get('share-target') === 'true' || url.searchParams.has('share-target'));

  if (isShareTarget) {
    event.respondWith((async () => {
      try {
        const formData = await event.request.formData();
        let files = formData.getAll('files');
        if (!files || files.length === 0) {
          files = [];
          for (const [, val] of formData.entries()) {
            if (val && typeof val === 'object' && ('name' in val || 'type' in val || val instanceof Blob)) {
              files.push(val);
            }
          }
        }

        if (files && files.length > 0) {
          const shareId = 'share_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
          const cache = await caches.open(SHARED_FILES_CACHE);

          // Clear any stale share files older than 5 minutes
          const existingKeys = await cache.keys();
          const now = Date.now();
          for (const req of existingKeys) {
            const res = await cache.match(req);
            if (res) {
              const ts = parseInt(res.headers.get('X-Shared-Timestamp') || '0', 10);
              if (now - ts > 5 * 60 * 1000) {
                await cache.delete(req);
              }
            }
          }

          // Store files in cache with unique shareId and metadata headers
          for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const response = new Response(file, {
              headers: {
                'Content-Type': file.type || 'application/pdf',
                'X-Share-Id': shareId,
                'X-File-Name': encodeURIComponent(file.name || `shared_document_${i + 1}.pdf`),
                'X-Shared-Timestamp': now.toString(),
                'X-File-Index': i.toString(),
                'X-Total-Files': files.length.toString(),
              },
            });
            await cache.put(`/shared-file/${shareId}/${i}`, response);
          }

          // If a client window is already open, focus it and broadcast event
          const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
          if (clientList && clientList.length > 0) {
            const firstClient = clientList[0];
            if ('focus' in firstClient) {
              await firstClient.focus();
            }
            firstClient.postMessage({
              type: 'SHARED_FILES_READY',
              shareId,
              count: files.length,
            });
          }

          return Response.redirect(`/editor?shared=${encodeURIComponent(shareId)}`, 303);
        }
      } catch (err) {
        console.error('[SW] Web Share Target handling error:', err);
      }
      return Response.redirect('/editor?share_error=true', 303);
    })());
    return;
  }

  // Only handle GET requests for offline caching
  if (event.request.method !== 'GET') return;

  // Same-origin caching pipeline
  if (url.origin === self.location.origin) {
    // Never cache temporary blobs or user file transfers
    if (url.pathname.startsWith('/api/') || url.searchParams.has('export_blob')) {
      return;
    }

    async function matchFromCache(request, requestUrl) {
      const optsExact = { ignoreVary: true };
      const exact = await caches.match(request, optsExact);
      if (exact) return exact;

      const normalizedPath =
        requestUrl.pathname.length > 1
          ? requestUrl.pathname.replace(/\/+$/, '')
          : '/';

      const optsNoSearch = { ignoreVary: true, ignoreSearch: true };
      const byPath = await caches.match(normalizedPath, optsNoSearch);
      if (byPath) return byPath;

      if (!normalizedPath.endsWith('.html')) {
        const byDirIndex = await caches.match(`${normalizedPath}/index.html`, optsNoSearch);
        if (byDirIndex) return byDirIndex;
      }

      const anySearchMatch = await caches.match(request, optsNoSearch);
      if (anySearchMatch) return anySearchMatch;

      return undefined;
    }

    function offlineUpdateRecoveryResponse() {
      return new Response(
        `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Reload to finish updating - Paper Work</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#faf8f5;color:#1f1c18;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px}main{max-width:420px;background:#fff;border:2px solid #1f1c18;border-radius:16px;padding:28px;text-align:center}h1{font-size:20px;margin:0 0 8px}p{font-size:14px;color:#575049;line-height:1.5;margin:0 0 20px}button{background:#c53a27;color:#fff;border:0;border-radius:10px;padding:12px 20px;font-weight:700;cursor:pointer}</style></head><body><main><h1>Reload to finish updating</h1><p>This view needs an updated file that is not in offline storage yet. Reconnect or reload when ready.</p><button onclick="location.reload()">Reload</button></main></body></html>`,
        {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }
      );
    }

    function sanitizeNavigationResponse(res, request) {
      if (!res || !res.redirected || request.mode !== 'navigate') {
        return res;
      }
      return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers: res.headers,
      });
    }

    event.respondWith(
      matchFromCache(event.request, url).then((cachedResponse) => {
        if (cachedResponse) {
          // If cached HTML, revalidate in background without blocking render
          if (
            event.request.mode === 'navigate' ||
            event.request.headers.get('accept')?.includes('text/html')
          ) {
            fetch(event.request)
              .then((networkResponse) => {
                if (networkResponse && networkResponse.status === 200 && !networkResponse.redirected) {
                  caches.open(CACHE_NAME).then((cache) => {
                    cache.put(event.request, networkResponse);
                  });
                }
              })
              .catch(() => {});
          }
          return sanitizeNavigationResponse(cachedResponse, event.request);
        }

        // Network fetch with fallback (never fabricate synthetic 503 for app assets)
        return fetch(event.request)
          .then((networkResponse) => {
            if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
              return networkResponse;
            }

            // Cache hashed assets, fonts, workers, cmaps, and core app shells
            if (
              url.pathname.startsWith('/assets/') ||
              url.pathname.startsWith('/fonts/') ||
              url.pathname.startsWith('/cmaps/') ||
              url.pathname.startsWith('/standard_fonts/') ||
              url.pathname === '/pdf.worker.min.mjs' ||
              url.pathname === '/offline-manifest.json'
            ) {
              const responseToCache = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(event.request, responseToCache);
              });
            }

            return networkResponse;
          })
          .catch(async () => {
            const retryCached = await matchFromCache(event.request, url);
            if (retryCached) return sanitizeNavigationResponse(retryCached, event.request);

            // Navigation/HTML offline fallback: serve cached editor/index shell or recovery UI
            if (
              event.request.mode === 'navigate' ||
              event.request.headers.get('accept')?.includes('text/html')
            ) {
              const opts = { ignoreVary: true, ignoreSearch: true };
              if (url.pathname.startsWith('/editor')) {
                const cachedEditor =
                  (await caches.match('/editor/index.html', opts)) ||
                  (await caches.match('/editor', opts));
                if (cachedEditor) return sanitizeNavigationResponse(cachedEditor, event.request);
              }
              const cachedRoot =
                (await caches.match('/editor/index.html', opts)) ||
                (await caches.match('/index.html', opts)) ||
                (await caches.match('/', opts));
              if (cachedRoot) return sanitizeNavigationResponse(cachedRoot, event.request);

              return offlineUpdateRecoveryResponse();
            }

            // Never fabricate HTTP 503 for uncached JS/CSS/WASM assets; let the caller's ErrorBoundary handle it cleanly
            return Response.error();
          });
      })
    );
  }
});
