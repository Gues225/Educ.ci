// regressions.mjs — non-régression des bugs P1/P2 trouvés par l'audit final.
// usage: node motion/regressions.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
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
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const localChrome = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe');
const opts = {};
if (fs.existsSync(localChrome)) opts.executablePath = localChrome;
const browser = await chromium.launch(opts);

const out = {};
const fails = [];

async function newPage(viewport = { width: 390, height: 844 }) {
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${base}/app/index.html`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.village');
  return { context, page, errors };
}

const findExercise = (page, type, preferLast = false) => page.evaluate(([type, preferLast]) => {
  const d = window.EDUC_DEBUG.DATA;
  const all = [];
  for (const o of d.obstacles) for (const e of o.epreuves) {
    const idx = e.exercices.findIndex(x => x.type === type);
    if (idx >= 0) all.push({ ep: e.id, idx, count: e.exercices.length, ex: e.exercices[idx] });
  }
  if (preferLast) {
    const last = all.find(x => x.idx === x.count - 1);
    if (last) return last;
  }
  return all[0] || null;
}, [type, preferLast]);

const state = page => page.evaluate(() => ({
  index: window.EDUC_DEBUG.current.index,
  results: [...window.EDUC_DEBUG.current.results],
  answered: window.EDUC_DEBUG.current.answered,
  reward: !!document.querySelector('#viewReward.active'),
  feedback: document.querySelector('#feedback')?.textContent || '',
}));

// ---------- 1. saisie : Entrée + clic ne comptent qu'une fois ----------
{
  const { context, page, errors } = await newPage();
  const t = await findExercise(page, 'saisie_courte');
  await page.evaluate(([ep, idx]) => window.EDUC_DEBUG.jump(ep, idx), [t.ep, t.idx]);
  await page.waitForSelector('.answer');
  await page.fill('.answer', t.ex.reponse);
  await page.focus('.answer');
  // Entrée puis clic immédiat sur Valider
  await page.keyboard.press('Enter');
  await page.click('.submit');
  await page.waitForTimeout(1300);
  const st = await state(page);
  out.saisieDouble = { ...st, attendu: 'results=1, index=' + (t.idx + 1) };
  if (st.results.length !== 1) fails.push(`saisie : ${st.results.length} résultat(s) au lieu de 1`);
  if (st.index !== t.idx + 1) fails.push(`saisie : index ${st.index} au lieu de ${t.idx + 1} (exercice sauté ?)`);
  out.consoleSaisie = errors;
  await context.close();
}

// ---------- 2. tracé : double validation = un seul résultat ----------
{
  const { context, page, errors } = await newPage();
  const t = await findExercise(page, 'trace');
  await page.evaluate(([ep, idx]) => window.EDUC_DEBUG.jump(ep, idx), [t.ep, t.idx]);
  await page.waitForSelector('.trace-canvas');
  await page.evaluate(() => {
    const cv = document.querySelector('.trace-canvas');
    const r = cv.getBoundingClientRect();
    const ev = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true,
      clientX: r.left + x, clientY: r.top + y,
    }));
    ev('pointerdown', 20, 20); ev('pointermove', 60, 60); ev('pointerup', 60, 60);
  });
  await page.focus('.trace-canvas');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.click('.submit');
  await page.waitForTimeout(1300);
  const st = await state(page);
  out.traceDouble = { ...st, attendu: 'results=1' };
  if (st.results.length !== 1) fails.push(`tracé : ${st.results.length} résultat(s) au lieu de 1`);
  out.consoleTrace = errors;
  await context.close();
}

// ---------- 3. appariement : les erreurs ne gonflent pas le dénominateur ----------
async function pairingScenario(nbErreurs) {
  const { context, page, errors } = await newPage();
  const t = await findExercise(page, 'appariement');
  await page.evaluate(([ep, idx]) => window.EDUC_DEBUG.jump(ep, idx), [t.ep, t.idx]);
  await page.waitForSelector('.pair-item');

  const clickPair = async (leftVal, rightVal) => page.evaluate(([l, r]) => {
    const host = document.querySelector('#exerciseHost');
    const lb = [...host.querySelectorAll('.pair-item[data-side="L"]')].find(b => b.dataset.val === l && !b.disabled);
    if (lb) lb.click();
    const rb = [...host.querySelectorAll('.pair-item[data-side="R"]')].find(b => b.dataset.val === r);
    if (rb) rb.click();
  }, [leftVal, rightVal]);

  const pairs = t.ex.paires;
  // erreurs sur la première paire
  for (let i = 0; i < nbErreurs; i++) {
    const wrong = await page.evaluate((good) => {
      const host = document.querySelector('#exerciseHost');
      const vals = [...host.querySelectorAll('.pair-item[data-side="R"]')].map(b => b.dataset.val);
      return vals.find(v => v !== good);
    }, pairs[0].droite);
    await clickPair(pairs[0].gauche, wrong);
  }
  for (const p of pairs) await clickPair(p.gauche, p.droite);
  await page.waitForFunction(() => window.EDUC_DEBUG.current.results.length >= 1, null, { timeout: 6000 });
  const justeApres = await state(page);
  await page.waitForTimeout(1800);
  const st = await state(page);
  out[`pairing${nbErreurs}`] = { justeApres: { results: justeApres.results, answered: justeApres.answered }, ...st };
  // une erreur de liaison ne doit jamais créer une question supplémentaire
  if (justeApres.results.length !== 1) fails.push(`appariement/${nbErreurs} erreurs : ${justeApres.results.length} résultats au lieu de 1`);
  if (justeApres.results[0] !== false) fails.push(`appariement/${nbErreurs} erreurs : exercice compté juste malgré les erreurs`);
  // et l'épreuve n'avance que d'un exercice
  if (st.index !== t.idx + 1) fails.push(`appariement/${nbErreurs} erreurs : index ${st.index} au lieu de ${t.idx + 1}`);
  if (st.results.length !== 1) fails.push(`appariement/${nbErreurs} erreurs : ${st.results.length} résultats conservés au lieu de 1`);
  out[`consolePairing${nbErreurs}`] = errors;
  await context.close();
}
await pairingScenario(2);
await pairingScenario(5);

// ---------- 4. glisser-déposer : Recommencer annule l'avance ----------
{
  const { context, page, errors } = await newPage();
  const t = await findExercise(page, 'glisser_deposer');
  await page.evaluate(([ep, idx]) => window.EDUC_DEBUG.jump(ep, idx), [t.ep, t.idx]);
  await page.waitForSelector('.chip');
  // composer une réponse fausse
  const wrongOrder = await page.evaluate((target) => {
    const chips = [...document.querySelectorAll('.chip')];
    const vals = chips.map(c => c.textContent);
    const tryOrders = [vals.slice().reverse(), vals.slice().sort().reverse(), vals.slice().sort()];
    return tryOrders.find(o => o.join('') !== target.replace(/\s/g, '')) || vals;
  }, t.ex.cible);
  for (const v of wrongOrder) {
    const chip = page.locator('.chip', { hasText: v }).first();
    await chip.click();
  }
  const before = await state(page);
  await page.click('button:has-text("Recommencer")');
  await page.waitForTimeout(2100);
  const after = await state(page);
  out.dragRestart = { before: { index: before.index, results: before.results.length }, after: { index: after.index, results: after.results.length, answered: after.answered } };
  if (after.index !== before.index) fails.push(`glisser-déposer : l'exercice a avancé après Recommencer (${before.index} → ${after.index})`);
  if (after.results.length !== 0) fails.push(`glisser-déposer : ${after.results.length} résultat(s) conservé(s) après Recommencer`);
  out.consoleDrag = errors;
  await context.close();
}

// ---------- 5. carte 320x568 : CP1 visible au premier écran ----------
{
  const { context, page, errors } = await newPage({ width: 320, height: 568 });
  const geo = await page.evaluate(() => {
    const v = document.querySelector('.village:not(.locked)');
    const r = v.getBoundingClientRect();
    const nav = document.querySelector('.bottomnav').getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), navTop: Math.round(nav.top), innerHeight: innerHeight, scrollWidth: document.documentElement.scrollWidth, innerWidth: innerWidth };
  });
  out.map320 = geo;
  if (geo.bottom > geo.navTop) fails.push(`carte 320 : CP1 non visible (bas ${geo.bottom} > nav ${geo.navTop})`);
  if (geo.scrollWidth > geo.innerWidth) fails.push('carte 320 : débordement horizontal');
  out.consoleMap = errors;
  await context.close();
}

// ---------- 6. jetons ≥ 44 px et boutons parent ≥ 48 px ----------
{
  const { context, page, errors } = await newPage();
  const t = await findExercise(page, 'glisser_deposer');
  await page.evaluate(([ep, idx]) => window.EDUC_DEBUG.jump(ep, idx), [t.ep, t.idx]);
  await page.waitForSelector('.chip');
  out.chipWidths = await page.evaluate(() => [...document.querySelectorAll('.chip')]
    .map(c => ({ t: c.textContent, w: Math.round(c.getBoundingClientRect().width), h: Math.round(c.getBoundingClientRect().height) })));
  if (out.chipWidths.some(c => c.w < 44 || c.h < 48)) fails.push('jeton < 44x48 px');

  await page.click('.bottomnav button[data-view="parent"]');
  await page.waitForSelector('#viewParent.active');
  await page.waitForTimeout(300);
  out.parentButtons = await page.evaluate(() => [...document.querySelectorAll('.primary-btn, .danger-btn')]
    .map(b => ({ t: b.textContent.trim().slice(0, 20), h: Math.round(b.getBoundingClientRect().height) })));
  if (out.parentButtons.some(b => b.h < 48)) fails.push('bouton parent < 48 px');
  out.consoleTargets = errors;
  await context.close();
}

await browser.close();
server.close();

console.log(JSON.stringify(out, null, 2));
if (fails.length) {
  console.log('\nÉCHECS :\n- ' + fails.join('\n- '));
  process.exit(1);
}
console.log('\nOK — non-régression des bugs P1/P2 vérifiée');
