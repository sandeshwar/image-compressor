// App-shell cache for PixelShrink. Same-origin files only; images are never cached here.
const CACHE_NAME = 'pixelshrink-v18';

const PRECACHE = [
    './',
    './index.html',
    './formats.html',
    './compare.html',
    './faq.html',
    './privacy.html',
    './guide.html',
    './404.html',
    './styles.css?v=20261229',
    './script.js?v=20261229',
    './lib.js?v=20261229',
    './vendor/motion.js?v=20261229',
    './register-sw.js?v=20261229',
    './theme.js?v=20261229',
    './motion-ui.js?v=20261229',
    './secure.js?v=20261229',
    './manifest.json',
    './favicon.svg',
    './favicon.ico',
    './favicon-32.png',
    './apple-touch-icon.png',
    './icon-192.png',
    './icon-512.png',
    './icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
    event.waitUntil((async function () {
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(PRECACHE);
    })());
});

self.addEventListener('message', function (event) {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

self.addEventListener('activate', function (event) {
    event.waitUntil((async function () {
        const keys = await caches.keys();
        await Promise.all(keys.filter(function (key) {
            return key !== CACHE_NAME;
        }).map(function (key) {
            return caches.delete(key);
        }));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', function (event) {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    // Navigation requests: network-first so updates arrive promptly; ignore query strings offline (e.g. ./?demo=1).
    if (request.mode === 'navigate') {
        event.respondWith((async function () {
            try {
                const response = await fetch(request);
                if (response && response.ok) {
                    const cache = await caches.open(CACHE_NAME);
                    cache.put(request, response.clone()).catch(function () {
                        // Ignore cache write errors.
                    });
                }
                return response;
            } catch (error) {
                const cached = await caches.match(request, { ignoreSearch: true });
                if (cached) return cached;

                const shell = await caches.match('./index.html');
                if (shell) return shell;

                throw error;
            }
        })());
        return;
    }

    // Versioned static assets: cache-first for instant repeat and offline loads.
    if (url.searchParams.has('v')) {
        event.respondWith((async function () {
            const cached = await caches.match(request);
            if (cached) return cached;

            const response = await fetch(request);
            if (response && response.ok) {
                const cache = await caches.open(CACHE_NAME);
                cache.put(request, response.clone()).catch(function () {
                    // Ignore cache write errors.
                });
            }
            return response;
        })());
        return;
    }

    // Unversioned same-origin files (manifest, icons): network-first with cache fallback.
    event.respondWith((async function () {
        try {
            const response = await fetch(request);
            if (response && response.ok) {
                const cache = await caches.open(CACHE_NAME);
                cache.put(request, response.clone()).catch(function () {
                    // Ignore cache write errors.
                });
            }
            return response;
        } catch (error) {
            const cached = await caches.match(request);
            if (cached) return cached;

            throw error;
        }
    })());
});
