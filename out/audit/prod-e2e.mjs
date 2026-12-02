// Audit QA indépendant — parcours complet sur la production https://educci.vercel.app
import { chromium } from '../../motion/node_modules/playwright/index.mjs';
import path from 'node:path';
import fs from 'node:fs';

const base = 'https://educci.vercel.app';
const outDir = path.resolve(import.meta.dirname);
const localChrome = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe');
const launchOpts = { args: ['--autoplay-policy=no-user-gesture-required'] };
if (fs.existsSync(localChrome)) launchOpts.executablePath = localChrome;

const browser = await chromium.launch(launchOpts);
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR',
});
const page = await context.newPage();
const consoleErrors = [], pageErrors = [], failedRequests = [], badResponses = [];
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', e => pageErrors.push(String(e)));
page.on('requestfailed', r => {
  const err = r.failure()?.errorText || '';
  if (r.url().endsWith('.mp4') && err === 'net::ERR_ABORTED') return;
  failedRequests.push(`${r.url()} — ${err}`);
});
page.on('response', r => { if (r.status() >= 400) badResponses.push(r.status() + ' ' + r.url()); });

const results = { exercises: 0, byType: {}, epreuves: 0, rewards: 0, videos: 0, fragments: 0 };
const t0 = Date.now();

await page.goto(`${base}/app/index.html`, { waitUntil: 'networkidle', timeout: 60000 });
await page.evaluate(async () => { localStorage.clear(); for (const k of await caches.keys()) await caches.delete(k); });
await page.reload({ waitUntil: 'networkidle', timeout: 60000 });

const data = await page.evaluate(() => window.EDUC_DEBUG.DATA);
if (!data) throw new Error('EDUC_DEBUG absent');
const waitReward = () => page.waitForSelector('#viewReward.active', { timeout: 20000 });

async function answerOne(index, total) {
  const ex = await page.evaluate(() => {
    const c = window.EDUC_DEBUG.current;
    const d = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle);
    return d.epreuves.find(x => x.id === c.epreuve).exercices[c.index];
  });
  if (!ex) throw new Error('exercice introuvable');
  results.exercises++;
  results.byType[ex.type] = (results.byType[ex.type] || 0) + 1;

  switch (ex.type) {
    case 'qcm_audio': case 'qcm_texte': case 'comptage': {
      const clicked = await page.evaluate((rep) => {
        const b = [...document.querySelectorAll('#exerciseHost .opt')].find(x => x.textContent.trim() === rep);
        if (!b) return false; b.click(); return true;
      }, ex.reponse);
      if (!clicked) throw new Error(`option absente ${ex.id}`);
      break;
    }
    case 'appariement': {
      for (const p of ex.paires) {
        const ok = await page.evaluate(({ g, d }) => {
          const left = [...document.querySelectorAll('#exerciseHost .pair-item[data-side="L"]')].find(x => x.dataset.val === g && !x.disabled);
          if (!left) return 'left';
          left.click();
          const right = [...document.querySelectorAll('#exerciseHost .pair-item[data-side="R"]')].find(x => x.dataset.val === d);
          if (!right) return 'right';
          right.click();
          return 'ok';
        }, { g: p.gauche, d: p.droite });
        if (ok !== 'ok') throw new Error(`appariement ${ex.id}: ${ok}`);
      }
      break;
    }
    case 'glisser_deposer': {
      const ok = await page.evaluate((parts) => {
        for (const part of parts) {
          const chip = [...document.querySelectorAll('#exerciseHost .chip')].find(c => c.textContent.trim() === part && !c.disabled);
          if (!chip) return 'chip ' + part; chip.click();
        }
        return 'ok';
      }, ex.elements);
      if (ok !== 'ok') throw new Error(`drag ${ex.id}: ${ok}`);
      break;
    }
    case 'saisie_courte': {
      await page.fill('#exerciseHost .answer', ex.reponse);
      await page.click('#exerciseHost .submit');
      break;
    }
    case 'trace': {
      const ok = await page.evaluate(() => {
        const cv = document.querySelector('#exerciseHost .trace-canvas');
        if (!cv) return false;
        const r = cv.getBoundingClientRect();
        const ev = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: r.left + x, clientY: r.top + y }));
        ev('pointerdown', r.width * .3, r.height * .3);
        ev('pointermove', r.width * .5, r.height * .55);
        ev('pointermove', r.width * .7, r.height * .7);
        ev('pointerup', r.width * .7, r.height * .7);
        const btn = [...document.querySelectorAll('#exerciseHost .submit')].find(b => /tracé/i.test(b.textContent));
        if (!btn) return false; btn.click(); return true;
      });
      if (!ok) throw new Error(`trace ${ex.id}`);
      break;
    }
    default: throw new Error(`type inconnu ${ex.type} (${ex.id})`);
  }

  await page.waitForFunction(({ next, total }) => {
    if (document.querySelector('#viewReward.active')) return true;
    const p = document.querySelector('#exerciseHost .progress');
    if (!p) return false;
    if (next > total) return false;
    return p.textContent.trim() === `Exercice ${next} / ${total}`;
  }, { next: index + 2, total }, { timeout: 20000 });
  await page.waitForTimeout(120);
}

async function answerEpreuve() {
  await page.waitForFunction(() => document.querySelector('#viewExercise.active'), null, { timeout: 15000 });
  const total = await page.evaluate(() => {
    const c = window.EDUC_DEBUG.current;
    const d = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle);
    return d.epreuves.find(e => e.id === c.epreuve).exercices.length;
  });
  for (let i = 0; i < total; i++) await answerOne(i, total);
  await waitReward();
  results.epreuves++;
}

await page.click('.village:not(.locked)');
await page.waitForSelector('#viewObstacle.active');

for (let obs = 1; obs <= 5; obs++) {
  await page.waitForSelector(`button[data-obs="${obs}"]`, { timeout: 15000 });
  await page.click(`button[data-obs="${obs}"]`);
  const epreuves = data.obstacles.find(o => o.obstacle === obs).epreuves;
  for (const e of epreuves) {
    await page.waitForSelector(`button[data-ep="${e.id}"]`, { timeout: 15000 });
    await page.click(`button[data-ep="${e.id}"]`);
    await answerEpreuve();
    results.rewards++;
    const isLast = e.id === epreuves[epreuves.length - 1].id;
    if (isLast) {
      results.videos += await page.locator('#rewardHost video').count();
      results.fragments += await page.locator('#rewardHost .fragment img').count();
      const videoState = await page.evaluate(async () => {
        const v = document.querySelector('#rewardHost video');
        if (!v) return null;
        try { await v.play(); } catch (e) {}
        await new Promise(r => setTimeout(r, 1200));
        return { src: v.currentSrc, duration: v.duration, readyState: v.readyState, paused: v.paused, error: v.error && v.error.code };
      });
      results[`video${obs}`] = videoState;
      await page.click('#rewardHost .reward-actions button');
      await page.waitForSelector('#viewCarnet.active');
      const cards = await page.locator('#carnetHost .fragment-card:not(.locked)').count();
      if (cards !== obs) throw new Error(`carnet ${cards} fragments après obstacle ${obs}`);
      await page.click('.bottomnav button[data-view="map"]');
      await page.waitForSelector('#viewMap.active');
      await page.click('.village:not(.locked)');
      await page.waitForSelector('#viewObstacle.active');
    } else {
      await page.click('#rewardHost .reward-actions button');
      await page.waitForSelector('#viewObstacle.active');
    }
  }
}

const finalState = await page.evaluate(() => window.EDUC_DEBUG.state);
const stars = Object.values(finalState.obstacles).reduce((a, o) => a + Object.values(o.epreuves).reduce((b, e) => b + e.stars, 0), 0);
const doneEpreuves = Object.values(finalState.obstacles).reduce((a, o) => a + Object.values(o.epreuves).filter(e => e.done).length, 0);
const doneObstacles = Object.values(finalState.obstacles).filter(o => o.done).length;

await page.click('.bottomnav button[data-view="parent"]');
await page.waitForSelector('#viewParent.active');
await page.waitForSelector('#parentHost .parent', { timeout: 10000 });
const parentRows = await page.locator('#parentHost .parent').count();
const parentText = await page.locator('#parentHost').innerText();

const audioCheck = await page.evaluate(async () => {
  const map = window.EDUC_AUDIO || {};
  const bad = [], types = {};
  for (const k of Object.keys(map)) {
    const r = await fetch(map[k], { method: 'GET' });
    types[r.headers.get('content-type')] = (types[r.headers.get('content-type')] || 0) + 1;
    if (!r.ok) bad.push(k + ':' + r.status);
  }
  return { keys: Object.keys(map).length, bad, types };
});

const media = {};
for (const f of ['01-pitch.mp4', '02-conte-ep01.mp4', '02-conte-ep02.mp4', '02-conte-ep03.mp4', '02-conte-ep04.mp4', '02-conte-ep05.mp4']) {
  const r = await page.request.get(`${base}/out/${f}`);
  media[f] = { status: r.status(), type: r.headers()['content-type'], len: (await r.body()).length };
}
const posters = {};
for (let i = 1; i <= 5; i++) {
  const n = String(i).padStart(2, '0');
  const r = await page.request.get(`${base}/out/posters/02-conte-ep${n}.png`);
  posters[n] = { status: r.status(), type: r.headers()['content-type'], len: (await r.body()).length };
}

await page.click('.bottomnav button[data-view="map"]');
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(outDir, 'prod-map-full.png') });

await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
const persisted = await page.evaluate(() => window.EDUC_DEBUG.totalStars());
const persistedDone = await page.evaluate(() => Object.values(window.EDUC_DEBUG.state.obstacles).filter(o => o.done).length);

// offline production après cache
let offline = {};
try {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(4000);
  const cacheInfo = await page.evaluate(async () => {
    const keys = await caches.keys();
    const out = {};
    for (const k of keys) { const c = await caches.open(k); out[k] = (await c.keys()).map(r => r.url); }
    return out;
  });
  offline.caches = Object.fromEntries(Object.entries(cacheInfo).map(([k, v]) => [k, v.length]));
  offline.cacheSample = Object.fromEntries(Object.entries(cacheInfo).map(([k, v]) => [k, v.slice(0, 4)]));
  offline.audioAll = await page.evaluate(async () => {
    const map = window.EDUC_AUDIO || {}; const bad = [];
    for (const k of Object.keys(map)) { try { const r = await fetch(map[k]); if (!r.ok) bad.push(k); } catch { bad.push(k); } }
    return { total: Object.keys(map).length, bad };
  });
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('.village', { timeout: 15000 });
  offline.villages = await page.locator('.village').count();
  offline.audioOffline = await page.evaluate(async () => {
    const map = window.EDUC_AUDIO || {}; const bad = [];
    for (const k of Object.keys(map)) { try { const r = await fetch(map[k]); if (!r.ok) bad.push(k + ':' + r.status); } catch { bad.push(k + ':throw'); } }
    return { total: Object.keys(map).length, bad };
  });
  offline.videoOffline = await page.evaluate(async () => {
    const out = {};
    for (const f of ['02-conte-ep01.mp4', '02-conte-ep05.mp4']) {
      try { const r = await fetch('../out/' + f, { headers: { Range: 'bytes=0-1023' } }); out[f] = r.status + '/' + r.headers.get('content-type'); }
      catch (e) { out[f] = 'throw ' + e; }
    }
    return out;
  });
} catch (e) { offline.error = String(e).slice(0, 300); }
finally { await context.setOffline(false); }

const report = {
  dureeMs: Date.now() - t0,
  exercices: results.exercises, parType: results.byType, epreuves: results.epreuves, recompenses: results.rewards,
  videos: results.videos, fragments: results.fragments, etoiles: stars, epreuvesTerminees: doneEpreuves, obstaclesTermines: doneObstacles,
  etoilesApresRechargement: persisted, obstaclesApresRechargement: persistedDone,
  parentRows, parentText, audioCheck, medias: media, posters, horsLigne: offline,
  erreursConsole: consoleErrors, erreursPage: pageErrors, requetesEchouees: failedRequests, reponses4xx5xx: badResponses,
};
fs.writeFileSync(path.join(outDir, 'prod-e2e.json'), JSON.stringify(report, null, 2), 'utf8');
console.log(JSON.stringify({ ...report, parentText: parentText.slice(0, 600) }, null, 2));
await browser.close();
