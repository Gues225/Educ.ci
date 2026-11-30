// live-check.mjs — vérification de la production https://educci.vercel.app
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';

const localChrome = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe');
const opts = {};
if (fs.existsSync(localChrome)) opts.executablePath = localChrome;

const browser = await chromium.launch(opts);
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR',
});
const page = await context.newPage();
const errors = [];
const notFound = [];
page.on('pageerror', e => errors.push('JS ' + e));
page.on('console', m => { if (m.type() === 'error') errors.push('console ' + m.text() + ' @ ' + JSON.stringify(m.location())); });
page.on('response', r => { if (r.status() >= 400) notFound.push(r.status() + ' ' + r.url()); });

await page.goto('https://educci.vercel.app/', { waitUntil: 'networkidle' });
const landed = page.url();

await page.evaluate(() => localStorage.clear());
await page.goto('https://educci.vercel.app/app/index.html', { waitUntil: 'networkidle' });

const villages = await page.locator('.village').count();
await page.click('.village:not(.locked)');
await page.waitForSelector('button[data-obs="1"]');
await page.click('button[data-obs="1"]');
await page.waitForSelector('button[data-ep="1.1"]');
await page.click('button[data-ep="1.1"]');

const first = await page.evaluate(() => {
  const c = window.EDUC_DEBUG.current;
  const d = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle);
  return d.epreuves.find(e => e.id === c.epreuve).exercices[c.index];
});

const audio = await page.evaluate(async (key) => {
  const map = window.EDUC_AUDIO || {};
  const src = map[key];
  if (!src) return { key, src: null };
  const r = await fetch(src);
  return { key, src, status: r.status, keys: Object.keys(map).length };
}, first.audio || first.syllabe_affichee || first.mot_affiche || first.phrase_affichee);

await page.evaluate(() => {
  const c = window.EDUC_DEBUG.current;
  const d = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle);
  const ex = d.epreuves.find(e => e.id === c.epreuve).exercices[c.index];
  if (ex.options) {
    const b = [...document.querySelectorAll('#exerciseHost .opt')].find(x => x.textContent.trim() === ex.reponse);
    if (b) b.click();
  } else if (ex.type === 'saisie_courte') {
    const i = document.querySelector('#exerciseHost .answer');
    i.value = ex.reponse;
    i.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('#exerciseHost .submit').click();
  }
});
await page.waitForTimeout(1400);
const progressed = await page.evaluate(() => document.querySelector('#exerciseHost .progress')?.textContent.trim());

const sw = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return 'non supporté';
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise(r => setTimeout(() => r(null), 15000)),
  ]);
  if (!reg) return 'non prêt après 15 s';
  return reg.active ? 'actif' : 'en attente';
});

const manifest = await page.evaluate(async () => {
  const r = await fetch('manifest.webmanifest');
  const j = await r.json();
  return { status: r.status, name: j.name, icons: j.icons.length, start: j.start_url };
});

let offline = '';
try {
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.village', { timeout: 10000 });
  offline = `${await page.locator('.village').count()} villages`;
} catch (e) {
  offline = 'ÉCHEC ' + String(e).slice(0, 120);
} finally {
  await context.setOffline(false);
}

await browser.close();
console.log(JSON.stringify({ landed, villages, premier: first.id, type: first.type, audio, progressed, sw, manifest, offline, errors, notFound }, null, 2));
