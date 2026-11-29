const CORE_CACHE = 'educ-core-v3';
const MEDIA_CACHE = 'educ-media-v1';
const CORE_ASSETS = [
  './', './index.html', './style.css', './app.js', './data.js',
  './manifest.webmanifest', './icon-192.png', './icon-512.png'
];
const VIDEOS = [
  '../out/02-conte-ep01.mp4','../out/02-conte-ep02.mp4','../out/02-conte-ep03.mp4',
  '../out/02-conte-ep04.mp4','../out/02-conte-ep05.mp4','../out/01-pitch.mp4'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CORE_CACHE).then(c => c.addAll(CORE_ASSETS)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k=>k!==CORE_CACHE && k!==MEDIA_CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = e.request.url;
  if(url.endsWith('.mp4')){
    e.respondWith(caches.open(MEDIA_CACHE).then(cache =>
      cache.match(e.request).then(cached => {
        if(cached) return cached;
        return fetch(e.request).then(resp => {
          if(resp && resp.status===200){ cache.put(e.request, resp.clone()); }
          return resp;
        }).catch(()=> cached);
      })
    ));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).catch(()=>caches.match('./index.html'))));
});
// Precache videos in background after install
self.addEventListener('message', e => {
  if(e.data && e.data.type==='PRECACHE_VIDEOS'){
    caches.open(MEDIA_CACHE).then(cache => {
      VIDEOS.forEach(v => {
        const req = new Request(new URL(v, self.location.href).href);
        cache.match(req).then(c => { if(!c) fetch(req).then(r=>{ if(r.ok) cache.put(req,r); }).catch(()=>{}); });
      });
    });
  }
});
EOF