import { chromium } from '../../motion/node_modules/playwright/index.mjs';
import path from 'node:path';
import fs from 'node:fs';
const base = 'https://educci.vercel.app/app/index.html';
const outDir = path.resolve(import.meta.dirname);
const localChrome = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe');
const opts = {}; if (fs.existsSync(localChrome)) opts.executablePath = localChrome;
const browser = await chromium.launch(opts);
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR' });
const page = await ctx.newPage();
await page.goto(base, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
const res = {};
for (const [name, ep, i] of [['qcm_audio', '1.1', 0], ['saisie', '1.3', 4], ['pairing_same', '4.1', 3]]) {
  await page.evaluate(([e, x]) => window.EDUC_DEBUG.jump(e, x), [ep, i]);
  await page.waitForSelector('#viewExercise.active');
  await page.waitForTimeout(250);
  res[name] = {
    text: await page.locator('#exerciseHost').innerText(),
    html: (await page.locator('#exerciseHost').innerHTML()).slice(0, 1600),
    answer: await page.evaluate(() => {
      const c = window.EDUC_DEBUG.current;
      const ex = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle).epreuves.find(e => e.id === c.epreuve).exercices[c.index];
      return { type: ex.type, reponse: ex.reponse, audio: ex.audio || null, cible: ex.cible || null, paires: ex.paires || null, options: ex.options || null };
    }),
  };
  await page.screenshot({ path: path.join(outDir, `leak-${name}.png`) });
}
fs.writeFileSync(path.join(outDir, 'leak.json'), JSON.stringify(res, null, 2), 'utf8');
console.log(JSON.stringify(res, null, 2).slice(0, 6000));
await browser.close();
