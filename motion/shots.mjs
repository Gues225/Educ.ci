// shots.mjs â€” captures d'Ã©cran de contrÃ´le (mobile 390x844).
// usage: node motion/shots.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'out', 'stills');
fs.mkdirSync(outDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png',
  '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.svg': 'image/svg+xml',
};
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.join(root, url);
  if (url.endsWith('/')) file = path.join(file, 'index.html');
  if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const localChrome = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe');
const opts = {};
if (fs.existsSync(localChrome)) opts.executablePath = localChrome;
const browser = await chromium.launch(opts);
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(`${base}/app/index.html`, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });

const shot = async (name) => {
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(outDir, name + '.png') });
};

// 1. carte avec progression partielle
await page.evaluate(() => {
  const s = window.EDUC_DEBUG.state;
  for (let i = 0; i < 3; i++) {
    const o = s.obstacles[i + 1];
    Object.values(o.epreuves).forEach(e => { e.done = true; e.stars = 2 + (i === 0 ? 1 : 0); });
    o.done = true;
    o.unlocked = true;
  }
  s.obstacles[4].unlocked = true;
  window.EDUC_DEBUG.refresh();
});
await shot('01-carte');

// 2. exercice de lecture (stimulus affichÃ©)
await page.evaluate(() => window.EDUC_DEBUG.jump('1.3', 2));
await shot('02-lecture');

// 3. appariement Ã  son partagÃ©
await page.evaluate(() => window.EDUC_DEBUG.jump('4.1', 3));
await shot('03-appariement');

// 4. tracÃ©
const trace = await page.evaluate(() => {
  for (const o of window.EDUC_DEBUG.DATA.obstacles) {
    for (const e of o.epreuves) {
      const i = e.exercices.findIndex(x => x.type === 'trace');
      if (i >= 0) return { ep: e.id, idx: i, lettre: e.exercices[i].lettre };
    }
  }
  return null;
});
if (trace) {
  console.log('trace:', trace);
  await page.evaluate(t => window.EDUC_DEBUG.jump(t.ep, t.idx), trace);
  await shot('04-trace');
}

// 5. rÃ©compense (Ã©pisode dÃ©bloquÃ©)
await page.evaluate(() => window.EDUC_DEBUG.reward(2, true));
await shot('05-recompense');

// 6. carnet
await page.click('.bottomnav button[data-view="carnet"]');
await page.waitForSelector('#viewCarnet.active');
await shot('06-carnet');

// 7. espace parent
await page.click('.bottomnav button[data-view="parent"]');
await page.waitForSelector('#parentHost .parent');
await shot('07-parent');

await browser.close();
server.close();
console.log(`captures : ${fs.readdirSync(outDir).filter(f => f.endsWith('.png')).join(', ')}`);
console.log(errors.length ? 'ERREURS :\n' + errors.join('\n') : 'aucune erreur console');

