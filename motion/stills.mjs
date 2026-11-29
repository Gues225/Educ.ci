// stills.mjs — capture des images fixes à des instants précis (contrôle qualité)
// usage: node stills.mjs <scene.html> <prefix> <t1,t2,t3...> [w] [h]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const [, , htmlArg, prefix, timesArg, wArg, hArg] = process.argv;
const html = path.resolve(htmlArg);
const W = Number(wArg || 1920), H = Number(hArg || 1080);
const times = timesArg.split(',').map(Number);
fs.mkdirSync(path.dirname(prefix), { recursive: true });

const localChrome = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe');
const opts = { args: ['--force-color-profile=srgb', '--font-render-hinting=none'] };
if (fs.existsSync(localChrome)) opts.executablePath = localChrome;

const browser = await chromium.launch(opts);
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(html).href, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', null, { timeout: 30000 });
await page.evaluate(() => document.fonts.ready);
for (const t of times) {
  await page.evaluate(tt => window.seek(tt), t);
  await page.screenshot({ path: `${prefix}-${String(t).replace('.', '_')}.png` });
}
await browser.close();
console.log('ok', times.join(', '));
