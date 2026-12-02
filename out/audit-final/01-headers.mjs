// 01-headers.mjs — vérification HTTP de la production (en-têtes, statuts, types, cache).
import { BASE, writeJson, OUT } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

const checks = [];
const raw = {};
function add(name, pass, detail) { checks.push({ name, pass: !!pass, detail }); }

async function head(url) {
  const r = await fetch(url, { method: 'HEAD', redirect: 'manual' });
  const h = {};
  r.headers.forEach((v, k) => { h[k.toLowerCase()] = v; });
  return { status: r.status, headers: h, url };
}

const index = await head(`${BASE}/app/index.html`);
const appRoot = await head(`${BASE}/app/`);
const sw = await head(`${BASE}/app/sw.js`);
const regSw = await head(`${BASE}/app/register-sw.js`);
const audioSample = await head(`${BASE}/app/audio/a-86f7e4.mp3`);
const videoSample = await head(`${BASE}/out/02-conte-ep01.mp4`);
const posterSample = await head(`${BASE}/out/posters/02-conte-ep01.png`);
const manifest = await head(`${BASE}/app/manifest.webmanifest`);
const missing = await head(`${BASE}/fichier-inexistant-audit-${Date.now()}.js`);

raw.index = index; raw.appRoot = appRoot; raw.sw = sw; raw.registerSw = regSw;
raw.audioSample = audioSample; raw.videoSample = videoSample; raw.posterSample = posterSample;
raw.manifest = manifest; raw.missing = missing;

const csp = index.headers['content-security-policy'] || '';
add('CSP présente sur /app/index.html', !!csp, csp || '(absente)');
add("CSP default-src 'self'", /default-src 'self'/.test(csp), csp);
add("CSP object-src 'none'", /object-src 'none'/.test(csp), csp);
add("CSP frame-ancestors 'none'", /frame-ancestors 'none'/.test(csp), csp);
add("CSP script-src 'self'", /script-src 'self'/.test(csp), csp);
add('CSP présente sur /app/', !!(appRoot.headers['content-security-policy']), appRoot.headers['content-security-policy'] || '(absente)');
add('X-Content-Type-Options: nosniff (index)', index.headers['x-content-type-options'] === 'nosniff', index.headers['x-content-type-options'] || '(absent)');
add('Referrer-Policy (index)', !!index.headers['referrer-policy'], index.headers['referrer-policy'] || '(absente)');
add('Permissions-Policy (index)', !!index.headers['permissions-policy'], index.headers['permissions-policy'] || '(absente)');

add('/app/sw.js -> 200', sw.status === 200, sw.status);
add('/app/sw.js no-cache', /no-cache/.test(sw.headers['cache-control'] || ''), sw.headers['cache-control'] || '(absent)');
add('/app/sw.js no-store', /no-store/.test(sw.headers['cache-control'] || ''), sw.headers['cache-control'] || '(absent)');
add('/app/sw.js type javascript', /javascript/.test(sw.headers['content-type'] || ''), sw.headers['content-type'] || '(absent)');
add('/app/register-sw.js no-cache', /no-cache/.test(regSw.headers['cache-control'] || ''), regSw.headers['cache-control'] || '(absent)');

add('/app/audio/* immutable', /immutable/.test(audioSample.headers['cache-control'] || '') && /max-age=31536000/.test(audioSample.headers['cache-control'] || ''), audioSample.headers['cache-control'] || '(absent)');
add('/app/audio/* content-type audio/mpeg', /audio\/mpeg/.test(audioSample.headers['content-type'] || ''), audioSample.headers['content-type'] || '(absent)');
add('/out/*.mp4 immutable', /immutable/.test(videoSample.headers['cache-control'] || '') && /max-age=31536000/.test(videoSample.headers['cache-control'] || ''), videoSample.headers['cache-control'] || '(absent)');
add('/out/*.mp4 content-type video/mp4', /video\/mp4/.test(videoSample.headers['content-type'] || ''), videoSample.headers['content-type'] || '(absent)');
add('/out/posters/*.png 200 image/png', posterSample.status === 200 && /image\/png/.test(posterSample.headers['content-type'] || ''), `${posterSample.status} ${posterSample.headers['content-type']}`);
add('manifest 200', manifest.status === 200, `${manifest.status} ${manifest.headers['content-type']}`);
add('404 renvoie bien 404', missing.status === 404, missing.status);

// Inventaire audio réel depuis la production
const audioMapTxt = await (await fetch(`${BASE}/app/audio-map.js`)).text();
const audioPaths = [...audioMapTxt.matchAll(/"audio\/([^"]+\.mp3)"/g)].map(m => m[1]);
const audioResults = [];
for (const p of audioPaths) {
  const r = await head(`${BASE}/app/audio/${p}`);
  audioResults.push({ path: p, status: r.status, type: r.headers['content-type'] || '', cache: r.headers['cache-control'] || '', length: r.headers['content-length'] || '' });
}
const badAudio = audioResults.filter(a => a.status !== 200 || !/audio\/mpeg/.test(a.type) || !/immutable/.test(a.cache));
add(`47 clips audio accessibles (${audioPaths.length} inventoriés)`, audioPaths.length === 47 && badAudio.length === 0, { count: audioPaths.length, bad: badAudio });

const videos = ['01-pitch.mp4', '02-conte-ep01.mp4', '02-conte-ep02.mp4', '02-conte-ep03.mp4', '02-conte-ep04.mp4', '02-conte-ep05.mp4'];
const videoResults = [];
for (const v of videos) {
  const r = await head(`${BASE}/out/${v}`);
  videoResults.push({ file: v, status: r.status, type: r.headers['content-type'] || '', length: r.headers['content-length'] || '' });
}
add('6 vidéos MP4 accessibles', videoResults.every(v => v.status === 200 && /video\/mp4/.test(v.type)), videoResults);

const posters = [1, 2, 3, 4, 5].map(n => `02-conte-ep0${n}.png`);
const posterResults = [];
for (const p of posters) {
  const r = await head(`${BASE}/out/posters/${p}`);
  posterResults.push({ file: p, status: r.status, type: r.headers['content-type'] || '' });
}
add('5 posters du conte accessibles', posterResults.every(p => p.status === 200 && /image\/png/.test(p.type)), posterResults);

const core = ['/app/index.html', '/app/style.css', '/app/app.js', '/app/data.js', '/app/audio-map.js', '/app/manifest.webmanifest', '/app/icon-192.png', '/app/icon-512.png'];
const coreResults = [];
for (const c of core) {
  const r = await head(`${BASE}${c}`);
  coreResults.push({ path: c, status: r.status, type: r.headers['content-type'] || '' });
}
add('Assets cœur 200', coreResults.every(c => c.status === 200), coreResults);

const failed = checks.filter(c => !c.pass);
const out = {
  auditedAt: new Date().toISOString(),
  url: `${BASE}/app/index.html`,
  checks,
  summary: { total: checks.length, pass: checks.length - failed.length, fail: failed.length, failed },
  audio: { count: audioPaths.length, bad: badAudio, results: audioResults },
  videos: videoResults,
  posters: posterResults,
  core: coreResults,
  raw,
};
const file = writeJson('headers.json', out);
console.log(JSON.stringify({ file, summary: out.summary }, null, 2));
