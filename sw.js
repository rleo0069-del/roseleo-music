/* Odyssey of Music service worker — network-first with safe pass-through.
   Audio/video, range requests, cross-origin requests (e.g. the Ear Gasims visit
   counter at abacus.jasoncameron.dev, the radio stream) and non-GET requests are
   never intercepted, so streaming and live counters are never broken or stale. */
const CACHE = 'oom-shell-v2';

self.addEventListener('install', (event) => { self.skipWaiting(); });

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('oom-shell-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const MEDIA = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|mp4|m4v|webm|mov|m3u8|ts)$/i;

function passThrough(request, url) {
  if (request.method !== 'GET') return true;
  if (url.origin !== self.location.origin) return true;
  if (request.headers.has('range')) return true;
  if (request.destination === 'audio' || request.destination === 'video') return true;
  if (MEDIA.test(url.pathname)) return true;
  if (url.pathname.startsWith('/assets/audio/') || url.pathname.startsWith('/assets/videos/')) return true;
  if (url.pathname === '/sw.js') return true;
  return false;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  let url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (passThrough(request, url)) return; // let the browser handle it normally

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === 'basic' && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() =>
        caches.match(request, { ignoreSearch: request.mode === 'navigate' }).then((cached) => {
          if (cached) return cached;
          if (request.mode === 'navigate') return caches.match('/');
          return Response.error();
        })
      )
  );
});
