/* Educ.ci — service worker (hors-ligne : app + audio + vidéos) */
importScripts('./audio-map.js');

// À INCRÉMENTER à chaque release touchant app/ : sinon les anciens assets restent servis.
const CORE_CACHE = 'educ-core-v6';
const MEDIA_CACHE = 'educ-media-v1';
const CORE_ASSETS = [
  './', './index.html', './style.css', './app.js', './register-sw.js', './data.js', './audio-map.js',
  './manifest.webmanifest', './icon-192.png', './icon-512.png'
];
const AUDIO = Object.values(self.EDUC_AUDIO || {}).map(p => './' + p);
const VIDEOS = [
  '../out/02-conte-ep01.mp4', '../out/02-conte-ep02.mp4', '../out/02-conte-ep03.mp4',
  '../out/02-conte-ep04.mp4', '../out/02-conte-ep05.mp4', '../out/01-pitch.mp4'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CORE_CACHE);
    await cache.addAll(CORE_ASSETS);
    // l'audio est indispensable hors-ligne : on le précache sans bloquer l'install
    await Promise.allSettled(AUDIO.map(a => cache.add(a)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CORE_CACHE && k !== MEDIA_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // vidéos : cache d'abord, puis réseau
  if (url.pathname.endsWith('.mp4')) {
    e.respondWith((async () => {
      const cache = await caches.open(MEDIA_CACHE);
      const cached = await cache.match(req);
      if (cached) return cached;
      try {
        const resp = await fetch(req);
        if (resp && resp.status === 200) cache.put(req, resp.clone());
        return resp;
      } catch (err) {
        return cached || Response.error();
      }
    })());
    return;
  }

  // tout le reste (app, audio, icônes) : cache d'abord, réseau en complément
  e.respondWith((async () => {
    const cache = await caches.open(CORE_CACHE);
    const cached = await cache.match(req);
    if (cached) return cached;
    try {
      const resp = await fetch(req);
      if (resp && resp.status === 200 && resp.type === 'basic') cache.put(req, resp.clone());
      return resp;
    } catch (err) {
      if (req.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }
      return Response.error();
    }
  })());
});

// Précache des vidéos en arrière-plan après install
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'PRECACHE_VIDEOS') {
    caches.open(MEDIA_CACHE).then(cache => {
      VIDEOS.forEach(v => {
        const req = new Request(new URL(v, self.location.href).href);
        cache.match(req).then(c => {
          if (!c) fetch(req).then(r => { if (r.ok) cache.put(req, r); }).catch(() => {});
        });
      });
    });
  }
});
