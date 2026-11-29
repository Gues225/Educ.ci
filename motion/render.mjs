// render.mjs — rendu déterministe d'une scène HTML animée vers MP4
// usage: node render.mjs <scene.html> <out.mp4> [duration] [fps] [width] [height]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const [, , htmlArg, outArg, durArg, fpsArg, wArg, hArg] = process.argv;
if (!htmlArg || !outArg) {
  console.error('usage: node render.mjs <scene.html> <out.mp4> [duration] [fps] [w] [h]');
  process.exit(1);
}
const html = path.resolve(htmlArg);
const out = path.resolve(outArg);
const duration = Number(durArg || 30);
const fps = Number(fpsArg || 30);
const W = Number(wArg || 1920);
const H = Number(hArg || 1080);

fs.mkdirSync(path.dirname(out), { recursive: true });

const ff = spawn('ffmpeg', [
  '-y', '-hide_banner', '-loglevel', 'error',
  '-f', 'image2pipe', '-framerate', String(fps), '-i', '-',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '16',
  '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
  out,
], { stdio: ['pipe', 'inherit', 'inherit'] });

const ffDone = new Promise((res, rej) => ff.on('close', c => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))));

// Le cache local contient un build Chromium plus récent que celui attendu par la
// version de Playwright installée : on pointe explicitement dessus.
const localChrome = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe');
const launchOpts = { args: ['--force-color-profile=srgb', '--font-render-hinting=none'] };
if (fs.existsSync(localChrome)) launchOpts.executablePath = localChrome;

const browser = await chromium.launch(launchOpts);
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(html).href, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', null, { timeout: 30000 });
await page.evaluate(() => document.fonts.ready);

const total = Math.round(duration * fps);
const t0 = Date.now();
for (let i = 0; i < total; i++) {
  const t = i / fps;
  await page.evaluate(tt => window.seek(tt), t);
  const buf = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: W, height: H } });
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  if (i % 60 === 0) {
    const el = ((Date.now() - t0) / 1000).toFixed(0);
    process.stdout.write(`\r${path.basename(out)}  ${i}/${total} frames  ${el}s`);
  }
}
ff.stdin.end();
await ffDone;
await browser.close();
console.log(`\n✓ ${out}  (${total} frames, ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
