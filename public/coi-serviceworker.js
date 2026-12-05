/*! Cross-Origin Isolation Service Worker for Multi-Threaded WebAssembly (SharedArrayBuffer) on GitHub Pages */
if (typeof window === 'undefined') {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

  self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') {
      return;
    }

    // Only intercept same-origin requests so external CDN requests pass straight through natively
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) {
      return;
    }

    event.respondWith(
      fetch(req)
        .then((response) => {
          if (response.status === 0) return response;
          const headers = new Headers(response.headers);
          headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
          headers.set('Cross-Origin-Opener-Policy', 'same-origin');
          headers.set('Cross-Origin-Resource-Policy', 'same-origin');
          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers,
          });
        })
        .catch((err) => {
          console.error('[coi-sw] fetch error:', err);
          return fetch(req);
        }),
    );
  });
} else {
  (function registerCoi() {
    if (window.crossOriginIsolated) return;
    if (!window.isSecureContext || !('serviceWorker' in navigator)) return;
    // Prevent any reload loop if SW fails to activate
    const guardKey = 'sims2_coi_reloaded';
    if (sessionStorage.getItem(guardKey) === '1') return;

    navigator.serviceWorker
      .register('./coi-serviceworker.js')
      .then((reg) => {
        const triggerReload = () => {
          if (window.crossOriginIsolated) return;
          sessionStorage.setItem(guardKey, '1');
          window.location.reload();
        };

        if (reg.active && !navigator.serviceWorker.controller) {
          triggerReload();
          return;
        }
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'activated' && !window.crossOriginIsolated) {
              triggerReload();
            }
          });
        });
      })
      .catch(() => {
        // Non-fatal: emulator still runs cleanly in single-threaded WASM mode
      });
  })();
}
