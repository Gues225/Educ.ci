// icons.mjs — génère les icônes PWA (192 et 512) depuis un SVG, via Chromium.
// usage: node icons.mjs
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(import.meta.dirname, '..');
const appDir = path.join(root, 'app');

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#F6EEE0"/>
  <circle cx="352" cy="146" r="62" fill="#F2A03D"/>
  <circle cx="352" cy="146" r="62" fill="none" stroke="#BE4326" stroke-width="6" opacity=".25"/>
  <path d="M78 432 C 150 342, 214 404, 286 306 S 412 232, 440 146"
        fill="none" stroke="#104E42" stroke-width="44" stroke-linecap="round"/>
  <circle cx="78" cy="432" r="26" fill="#BE4326"/>
  <circle cx="440" cy="146" r="16" fill="#BE4326"/>
  <path d="M78 432 C 150 342, 214 404, 286 306" fill="none" stroke="#E3B23C"
        stroke-width="10" stroke-linecap="round" stroke-dasharray="2 26" opacity=".9"/>
</svg>`;

const localChrome = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe');
const opts = { args: ['--force-color-profile=srgb', '--font-render-hinting=none'] };
if (fs.existsSync(localChrome)) opts.executablePath = localChrome;

const browser = await chromium.launch(opts);
for (const size of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html><body style="margin:0;width:${size}px;height:${size}px;overflow:hidden">
    <div style="width:${size}px;height:${size}px">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</div>
  </body></html>`);
  await page.screenshot({ path: path.join(appDir, `icon-${size}.png`), omitBackground: false });
  await page.close();
}
await browser.close();
console.log('icônes écrites : app/icon-192.png, app/icon-512.png');
