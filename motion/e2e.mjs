// e2e.mjs — parcours complet des 150 exercices dans Chromium (mobile 390x844).
// usage: node motion/e2e.mjs                 (sert le dépôt en local)
//        $env:BASE_URL='https://educci.vercel.app'; node motion/e2e.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const live = process.env.BASE_URL || '';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.svg': 'image/svg+xml',
};

let server = null;
let base = live;
if (!live) {
  server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(root, url);
    if (url.endsWith('/')) file = path.join(file, 'index.html');
    if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, {
        'content-type': MIME[path.extname(file)] || 'application/octet-stream',
        'cache-control': 'no-store',
      });
      fs.createReadStream(file).pipe(res);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
}

const localChrome = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe');
const launchOpts = { args: ['--autoplay-policy=no-user-gesture-required'] };
if (fs.existsSync(localChrome)) launchOpts.executablePath = localChrome;

const browser = await chromium.launch(launchOpts);
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'fr-FR',
});
const page = await context.newPage();

const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', e => pageErrors.push(String(e)));
page.on('requestfailed', r => {
  const err = r.failure()?.errorText || '';
  // les médias interrompus par une navigation ne sont pas des erreurs
  if (/\.(mp4|mp3)$/.test(r.url()) && err === 'net::ERR_ABORTED') return;
  failedRequests.push(`${r.url()} — ${err}`);
});

const results = { exercises: 0, byType: {}, epreuves: 0, rewards: 0, videos: 0, fragments: 0 };

await page.goto(`${base}/app/index.html`, { waitUntil: 'networkidle' });await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });

const data = await page.evaluate(() => window.EDUC_DEBUG.DATA);
if (!data) throw new Error('EDUC_DEBUG absent : app non chargée');

const waitReward = () => page.waitForSelector('#viewReward.active', { timeout: 15000 });

async function answerOne(index, total) {
  const ex = await page.evaluate(() => {
    const c = window.EDUC_DEBUG.current;
    const d = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle);
    const e = d.epreuves.find(x => x.id === c.epreuve);
    return e.exercices[c.index];
  });
  if (!ex) throw new Error('exercice introuvable');
  results.exercises++;
  results.byType[ex.type] = (results.byType[ex.type] || 0) + 1;

  switch (ex.type) {
    case 'qcm_audio':
    case 'qcm_texte':
    case 'comptage': {
      const clicked = await page.evaluate((rep) => {
        const btns = [...document.querySelectorAll('#exerciseHost .opt')];
        const b = btns.find(x => x.textContent.trim() === rep);
        if (!b) return false;
        b.click();
        return true;
      }, ex.reponse);
      if (!clicked) throw new Error(`option « ${ex.reponse} » absente (${ex.id})`);
      break;
    }
    case 'appariement': {
      for (const p of ex.paires) {
        const ok = await page.evaluate(({ g, d }) => {
          const left = [...document.querySelectorAll('#exerciseHost .pair-item[data-side="L"]')]
            .find(x => x.dataset.val === g && !x.disabled);
          if (!left) return 'left';
          left.click();
          const right = [...document.querySelectorAll('#exerciseHost .pair-item[data-side="R"]')]
            .find(x => x.dataset.val === d);
          if (!right) return 'right';
          right.click();
          return 'ok';
        }, { g: p.gauche, d: p.droite });
        if (ok !== 'ok') throw new Error(`appariement ${ex.id} : ${ok} (${p.gauche}→${p.droite})`);
      }
      break;
    }
    case 'glisser_deposer': {
      const ok = await page.evaluate((parts) => {
        for (const part of parts) {
          const chip = [...document.querySelectorAll('#exerciseHost .chip')]
            .find(c => c.textContent.trim() === part && !c.disabled);
          if (!chip) return 'chip ' + part;
          chip.click();
        }
        return 'ok';
      }, ex.elements);
      if (ok !== 'ok') throw new Error(`glisser-déposer ${ex.id} : ${ok}`);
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
        const ev = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, {
          bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true,
          clientX: r.left + x, clientY: r.top + y,
        }));
        ev('pointerdown', r.width * 0.3, r.height * 0.3);
        ev('pointermove', r.width * 0.5, r.height * 0.55);
        ev('pointermove', r.width * 0.7, r.height * 0.7);
        ev('pointerup', r.width * 0.7, r.height * 0.7);
        const btn = [...document.querySelectorAll('#exerciseHost .submit')].find(b => /tracé/i.test(b.textContent));
        if (!btn) return false;
        btn.click();
        return true;
      });
      if (!ok) throw new Error(`tracé ${ex.id} : canvas ou bouton absent`);
      break;
    }
    default:
      throw new Error(`type inconnu : ${ex.type} (${ex.id})`);
  }

  // attendre l'exercice suivant (index+2) ou l'écran de récompense
  await page.waitForFunction(({ next, total }) => {
    if (document.querySelector('#viewReward.active')) return true;
    const p = document.querySelector('#exerciseHost .progress');
    if (!p) return false;
    if (next > total) return false;
    return p.textContent.trim() === `Exercice ${next} / ${total}`;
  }, { next: index + 2, total }, { timeout: 15000 });
  await page.waitForTimeout(150);
}

// le helper ci-dessus est trop fragile : on attend plutôt le changement d'index
async function answerEpreuve(obsId, epId) {
  await page.waitForFunction(() => document.querySelector('#viewExercise.active'), null, { timeout: 10000 });
  const total = await page.evaluate(() => {
    const c = window.EDUC_DEBUG.current;
    const d = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle);
    return d.epreuves.find(e => e.id === c.epreuve).exercices.length;
  });
  for (let i = 0; i < total; i++) {
    await answerOne(i, total);
  }
  await waitReward();
  results.epreuves++;
}

// 1. carte → CP1
await page.click('.village:not(.locked)');
await page.waitForSelector('#viewObstacle.active');

for (let obs = 1; obs <= 5; obs++) {
  await page.waitForSelector(`button[data-obs="${obs}"]`, { timeout: 10000 });
  await page.click(`button[data-obs="${obs}"]`);
  const epreuves = data.obstacles.find(o => o.obstacle === obs).epreuves;
  for (const e of epreuves) {
    await page.waitForSelector(`button[data-ep="${e.id}"]`, { timeout: 10000 });
    await page.click(`button[data-ep="${e.id}"]`);
    await answerEpreuve(obs, e.id);
    results.rewards++;
    const isLast = e.id === epreuves[epreuves.length - 1].id;
    if (isLast) {
      results.videos += await page.locator('#rewardHost video').count();
      results.fragments += await page.locator('#rewardHost .fragment img').count();
      await page.click('#rewardHost .reward-actions button');
      await page.waitForSelector('#viewCarnet.active');
      const cards = await page.locator('#carnetHost .fragment-card:not(.locked)').count();
      if (cards !== obs) throw new Error(`carnet : ${cards} fragments après l'obstacle ${obs}`);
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

// 2. contrôles d'état
const finalState = await page.evaluate(() => window.EDUC_DEBUG.state);
const stars = Object.values(finalState.obstacles).reduce(
  (a, o) => a + Object.values(o.epreuves).reduce((b, e) => b + e.stars, 0), 0);
const doneEpreuves = Object.values(finalState.obstacles).reduce(
  (a, o) => a + Object.values(o.epreuves).filter(e => e.done).length, 0);
const doneObstacles = Object.values(finalState.obstacles).filter(o => o.done).length;

// 3. espace parent
await page.click('.bottomnav button[data-view="parent"]');
await page.waitForSelector('#viewParent.active');
await page.waitForSelector('#parentHost .parent', { timeout: 5000 });
const parentRows = await page.locator('#parentHost .parent').count();
const parentText = await page.locator('#parentHost').innerText();

// 4. audio : chaque clé de la carte doit répondre 200
const audioCheck = await page.evaluate(async () => {
  const map = window.EDUC_AUDIO || {};
  const keys = Object.keys(map);
  const bad = [];
  for (const k of keys) {
    const r = await fetch(map[k], { method: 'HEAD' });
    if (!r.ok) bad.push(k + ':' + r.status);
  }
  return { keys: keys.length, bad };
});

// 5. médias
const media = {};
for (const f of ['01-pitch.mp4', '02-conte-ep01.mp4', '02-conte-ep02.mp4', '02-conte-ep03.mp4',
  '02-conte-ep04.mp4', '02-conte-ep05.mp4']) {
  const r = await page.request.get(`${base}/out/${f}`);
  media[f] = r.status();
}
const posterStatus = {};
for (let i = 1; i <= 5; i++) {
  const n = String(i).padStart(2, '0');
  const r = await page.request.get(`${base}/out/posters/02-conte-ep${n}.png`);
  posterStatus[n] = r.status();
}

// 6. capture mobile
await page.click('.bottomnav button[data-view="map"]');
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(root, 'out', 'e2e-map.png'), fullPage: false });

// 7. persistance : rechargement et vérification des étoiles
await page.reload({ waitUntil: 'networkidle' });
const persisted = await page.evaluate(() => window.EDUC_DEBUG.totalStars());

// 8. hors-ligne : le service worker doit servir l'app et l'audio sans réseau
let offline = { ok: false, detail: '' };
try {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(2500); // laisse le précache audio se terminer
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.village', { timeout: 10000 });
  const audioOffline = await page.evaluate(async () => {
    const map = window.EDUC_AUDIO || {};
    const first = Object.values(map)[0];
    if (!first) return 'pas de carte audio';
    const r = await fetch(first);
    return r.ok ? 'ok' : 'HTTP ' + r.status;
  });
  const villages = await page.locator('.village').count();
  offline = { ok: villages === 9 && audioOffline === 'ok', detail: `${villages} villages, audio ${audioOffline}` };
} catch (e) {
  offline = { ok: false, detail: String(e).slice(0, 200) };
} finally {
  await context.setOffline(false);
}

await browser.close();
if (server) server.close();

const report = {
  exercices: results.exercises,
  parType: results.byType,
  epreuves: results.epreuves,
  recompenses: results.rewards,
  videos: results.videos,
  fragments: results.fragments,
  etoiles: stars,
  epreuvesTerminees: doneEpreuves,
  obstaclesTermines: doneObstacles,
  etoilesApresRechargement: persisted,
  parentLignes: parentRows,
  audio: audioCheck,
  medias: media,
  posters: posterStatus,
  horsLigne: offline,
  erreursConsole: consoleErrors,
  erreursPage: pageErrors,
  requetesEchouees: failedRequests,
};

console.log(JSON.stringify(report, null, 2));

const problems = [];
if (results.exercises !== 150) problems.push(`${results.exercises} exercices joués au lieu de 150`);
if (results.epreuves !== 25) problems.push(`${results.epreuves} épreuves terminées au lieu de 25`);
if (results.videos !== 5) problems.push(`${results.videos} vidéos de récompense au lieu de 5`);
if (results.fragments !== 5) problems.push(`${results.fragments} fragments affichés au lieu de 5`);
if (doneEpreuves !== 25) problems.push(`${doneEpreuves} épreuves marquées faites au lieu de 25`);
if (doneObstacles !== 5) problems.push(`${doneObstacles} obstacles terminés au lieu de 5`);
if (stars !== 75) problems.push(`${stars} étoiles au lieu de 75`);
if (persisted !== stars) problems.push('étoiles non persistées après rechargement');
if (parentRows < 6) problems.push(`espace parent incomplet (${parentRows} blocs)`);
if (audioCheck.bad.length) problems.push(`audio en échec : ${audioCheck.bad.join(', ')}`);
if (!offline.ok) problems.push(`hors-ligne : ${offline.detail}`);
if (Object.values(media).some(s => s !== 200)) problems.push('vidéo(s) non servie(s)');
if (Object.values(posterStatus).some(s => s !== 200)) problems.push('poster(s) non servi(s)');
if (consoleErrors.length) problems.push(`${consoleErrors.length} erreur(s) console`);
if (pageErrors.length) problems.push(`${pageErrors.length} erreur(s) JS`);
if (failedRequests.length) problems.push(`${failedRequests.length} requête(s) échouée(s)`);

console.log(problems.length ? '\nÉCHEC\n- ' + problems.join('\n- ') : '\nSUCCÈS — parcours complet validé');
process.exit(problems.length ? 1 : 0);
