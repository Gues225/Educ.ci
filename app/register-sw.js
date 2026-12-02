/* Enregistrement du service worker (fichier séparé pour la CSP sans inline). */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      const askVideos = () => {
        if (reg.active) reg.active.postMessage({ type: 'PRECACHE_VIDEOS' });
      };
      if (reg.active) askVideos();
      else if (reg.installing) reg.installing.addEventListener('statechange', () => {
        if (reg.active) askVideos();
      });
    }).catch(() => {});
  });
}
