// 05-full-parcours.mjs — parcours complet 25 épreuves / 150 exercices, 75★, vidéos, fragments,
// persistance, espace parent, service worker et mode hors-ligne.
import { launch, newContext, collect, gotoApp, reset, jump, state, current, totalStars, data,
  answerCurrent, waitAdvance, reward, shot, writeJson } from './lib.mjs';

const browser = await launch();
const out = { auditedAt: new Date().toISOString(), epreuves: [], obstacles: [], videos: [], fragments: [], errors: {} };

const ctx = await newContext(browser, { width: 390, height: 844 });
const page = await ctx.newPage();
const col = collect(page);
await gotoApp(page);
await reset(page);

const d = await data(page);
const started = Date.now();

for (const o of d.obstacles) {
  for (const e of o.epreuves) {
    await jump(page, e.id, 0);
    const outcomes = [];
    for (let i = 0; i < 6; i++) {
      await answerCurrent(page, true);
      await waitAdvance(page, i);
      outcomes.push(true);
    }
    await page.waitForSelector('#viewReward.active', { timeout: 12000 });
    const r = await reward(page);
    const st = await state(page);
    const est = st.obstacles[o.obstacle].epreuves[e.id];
    out.epreuves.push({
      id: e.id, outcomes: outcomes.length, title: r.title, rewardText: r.text,
      stars: est.stars, done: est.done, attempts: est.attempts, lastScore: est.lastScore,
      durationSec: est.lastDurationSec,
    });
    if (r.title === 'Obstacle franchi !') {
      // Attendre la vidéo et vérifier qu'elle joue réellement
      await page.waitForFunction(() => {
        const v = document.querySelector('#rewardHost video');
        return v && v.readyState >= 2 && v.duration > 0;
      }, null, { timeout: 20000 }).catch(() => {});
      const before = await page.evaluate(() => {
        const v = document.querySelector('#rewardHost video');
        const img = document.querySelector('#rewardHost .fragment img');
        return v ? { src: v.getAttribute('src'), duration: v.duration, readyState: v.readyState, paused: v.paused, currentTime: v.currentTime, error: v.error ? v.error.code : null, controls: v.controls, playsInline: v.playsInline, width: v.videoWidth, height: v.videoHeight } : null;
      });
      await page.evaluate(() => { const v = document.querySelector('#rewardHost video'); if (v && v.paused) v.play().catch(() => {}); });
      await page.waitForTimeout(1500);
      const after = await page.evaluate(() => {
        const v = document.querySelector('#rewardHost video');
        const img = document.querySelector('#rewardHost .fragment img');
        const frag = document.querySelector('#rewardHost .fragment');
        return {
          video: v ? { currentTime: v.currentTime, paused: v.paused, readyState: v.readyState, error: v.error ? v.error.code : null } : null,
          fragment: frag ? { text: frag.innerText.replace(/\n+/g, ' | ').trim(), img: img ? { src: img.getAttribute('src'), complete: img.complete, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight } : null } : null,
        };
      });
      const rec = { obstacle: o.obstacle, videoBefore: before, videoAfter: after.video, fragment: after.fragment, screenshot: await shot(page, `parcours-obstacle-${o.obstacle}.png`) };
      out.obstacles.push({ obstacle: o.obstacle, done: st.obstacles[o.obstacle].done, nextUnlocked: st.obstacles[String(Number(o.obstacle) + 1)]?.unlocked ?? null, reward: rec });
      if (before) out.videos.push({ obstacle: o.obstacle, ...before, playedTo: after.video?.currentTime, pausedAfter: after.video?.paused });
      if (after.fragment?.img) out.fragments.push({ obstacle: o.obstacle, ...after.fragment });
      // Continuer vers le carnet
      await page.locator('#rewardHost button', { hasText: 'Voir mon carnet' }).click();
      await page.waitForSelector('#viewCarnet.active');
    } else {
      await page.locator('#rewardHost button', { hasText: 'Continuer' }).click();
      await page.waitForSelector('#viewObstacle.active');
    }
  }
}

const elapsedSec = Math.round((Date.now() - started) / 1000);
const finalState = await state(page);
const topStars = (await page.locator('#topStars').textContent()).trim();

// ---- Espace parent ----
await page.locator('.bottomnav button[data-view="parent"]').click();
await page.waitForSelector('#viewParent.active');
await page.waitForTimeout(200);
const parentText = (await page.locator('#parentHost').innerText()).replace(/\n+/g, ' | ');
const parentShot = await shot(page, 'parcours-parent-75.png');

// ---- Carnet ----
await page.locator('.bottomnav button[data-view="carnet"]').click();
await page.waitForSelector('#viewCarnet.active');
await page.waitForTimeout(200);
const carnetText = (await page.locator('#carnetHost').innerText()).replace(/\n+/g, ' | ');
const carnetShot = await shot(page, 'parcours-carnet-75.png');

// ---- Persistance après rechargement ----
await page.reload({ waitUntil: 'load', timeout: 45000 });
await page.waitForFunction(() => !!window.EDUC_DEBUG, null, { timeout: 20000 });
await page.waitForSelector('.village');
const reloadState = await state(page);
const reloadTop = (await page.locator('#topStars').textContent()).trim();
const reloadShot = await shot(page, 'parcours-reload-75.png');

// ---- Service worker / caches ----
const swInfo = await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  await navigator.serviceWorker.ready;
  const keys = await caches.keys();
  const detail = {};
  for (const k of keys) {
    const c = await caches.open(k);
    detail[k] = (await c.keys()).map(r => new URL(r.url).pathname);
  }
  return {
    hasRegistration: !!reg,
    scope: reg ? reg.scope : null,
    controller: !!navigator.serviceWorker.controller,
    keys,
    counts: Object.fromEntries(Object.entries(detail).map(([k, v]) => [k, v.length])),
    hasAudio: (detail['educ-core-v5'] || []).filter(p => p.endsWith('.mp3')).length,
    hasVideos: (detail['educ-media-v1'] || []).filter(p => p.endsWith('.mp4')).length,
    videoEntries: detail['educ-media-v1'] || [],
  };
});

// ---- Hors-ligne ----
await ctx.setOffline(true);
let offline = { reloadOk: false };
try {
  await page.reload({ waitUntil: 'load', timeout: 45000 });
  await page.waitForFunction(() => !!window.EDUC_DEBUG, null, { timeout: 20000 });
  await page.waitForSelector('.village', { timeout: 10000 });
  const st = await state(page);
  const top = (await page.locator('#topStars').textContent()).trim();
  const mapShot = await shot(page, 'offline-carte-75.png');
  // Exercice hors-ligne
  await jump(page, '1.1', 0);
  await page.waitForSelector('#exerciseHost .opt');
  const audioStatus = await page.evaluate(async () => {
    const r = await fetch('audio/a-86f7e4.mp3');
    return { status: r.status, type: r.headers.get('content-type'), size: (await r.arrayBuffer()).byteLength };
  });
  const videoStatus = await page.evaluate(async () => {
    try {
      const r = await fetch('../out/02-conte-ep01.mp4');
      return { status: r.status, type: r.headers.get('content-type'), size: (await r.arrayBuffer()).byteLength };
    } catch (e) { return { error: String(e) }; }
  });
  await answerCurrent(page, true);
  await waitAdvance(page, 0);
  const afterAnswer = await current(page);
  offline = {
    reloadOk: true, stars: top, total: await totalStars(page), index: st ? 0 : null,
    audioStatus, videoStatus, afterAnswer: { index: afterAnswer.index, results: afterAnswer.results.length },
    screenshot: mapShot,
    errors: { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses },
  };
} catch (e) {
  offline = { reloadOk: false, error: String(e), screenshot: await shot(page, 'offline-echec.png').catch(() => null) };
}
await ctx.setOffline(false);

out.summary = {
  elapsedSec,
  epreuvesJouees: out.epreuves.length,
  epreuvesParfaites: out.epreuves.filter(e => e.lastScore === 100 && e.stars === 3 && e.done).length,
  epreuvesAnormales: out.epreuves.filter(e => e.lastScore !== 100 || e.stars !== 3 || !e.done),
  totalStars: finalState ? Object.values(finalState.obstacles).reduce((a, o) => a + Object.values(o.epreuves).reduce((b, e) => b + e.stars, 0), 0) : null,
  topStars,
  obstaclesDone: finalState ? Object.values(finalState.obstacles).filter(o => o.done).length : null,
  videos: out.videos.map(v => ({ obstacle: v.obstacle, src: v.src, duration: v.duration, playedTo: v.playedTo, error: v.error })),
  fragments: out.fragments.map(f => ({ obstacle: f.obstacle, img: f.img.src, naturalWidth: f.img.naturalWidth, text: f.text.slice(0, 60) })),
  parentText,
  carnetText,
  reload: { topStars: reloadTop, stars: Object.values(reloadState.obstacles).reduce((a, o) => a + Object.values(o.epreuves).reduce((b, e) => b + e.stars, 0), 0), obstaclesDone: Object.values(reloadState.obstacles).filter(o => o.done).length },
  swInfo,
  offline,
  screenshots: [parentShot, carnetShot, reloadShot],
  errors: { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses },
};
const file = writeJson('full-parcours.json', out);
console.log(JSON.stringify({ file, summary: {
  elapsedSec, epreuves: out.summary.epreuvesJouees, parfaites: out.summary.epreuvesParfaites,
  anormales: out.summary.epreuvesAnormales, totalStars: out.summary.totalStars, topStars,
  obstaclesDone: out.summary.obstaclesDone, videos: out.summary.videos, fragments: out.summary.fragments.map(f => ({ obstacle: f.obstacle, w: f.naturalWidth })),
  reload: out.summary.reload, sw: { keys: swInfo.keys, counts: swInfo.counts, hasAudio: swInfo.hasAudio, hasVideos: swInfo.hasVideos, controller: swInfo.controller },
  offline: { reloadOk: offline.reloadOk, stars: offline.stars, audio: offline.audioStatus, video: offline.videoStatus, afterAnswer: offline.afterAnswer },
  errors: out.summary.errors,
} }, null, 2));
await browser.close();
