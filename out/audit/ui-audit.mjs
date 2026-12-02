import { chromium } from '../../motion/node_modules/playwright/index.mjs';
import path from 'node:path';
import fs from 'node:fs';

const base = 'https://educci.vercel.app/app/index.html';
const outDir = path.resolve(import.meta.dirname);
const localChrome = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe');
const opts = {};
if (fs.existsSync(localChrome)) opts.executablePath = localChrome;
const browser = await chromium.launch(opts);
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR' });
const page = await context.newPage();
const consoleErrors = [];
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', e => consoleErrors.push('PAGEERROR ' + e));

await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle', timeout: 60000 });

const result = {};

// ---------- map structure / keyboard ----------
result.mapStructure = await page.evaluate(() => {
  const v = document.querySelector('.village:not(.locked)');
  return {
    villageTag: v?.tagName, role: v?.getAttribute('role'), tabIndex: v?.tabIndex,
    hasClick: !!v && v.onclick !== null, cursor: v ? getComputedStyle(v).cursor : null,
    focusables: [...document.querySelectorAll('button,a[href],input,[tabindex]:not([tabindex="-1"])')].map(e => ({ tag: e.tagName, cls: e.className, text: (e.textContent || '').trim().slice(0, 30) })),
  };
});
const tabSeq = [];
for (let i = 0; i < 12; i++) {
  await page.keyboard.press('Tab');
  tabSeq.push(await page.evaluate(() => {
    const e = document.activeElement;
    return { tag: e?.tagName, cls: e?.className, text: (e?.textContent || '').trim().slice(0, 30), role: e?.getAttribute('role') };
  }));
}
result.tabSeq = tabSeq;
try { result.ariaMap = await page.locator('#viewMap').ariaSnapshot(); } catch (e) { result.ariaMap = 'ariaSnapshot indisponible: ' + String(e).slice(0, 120); }

// ---------- touch targets + contrast + overflow per viewport ----------
const viewports = [320, 390, 768];
result.viewports = {};
for (const width of viewports) {
  await page.setViewportSize({ width, height: 844 });
  await page.waitForTimeout(250);
  result.viewports[width] = await page.evaluate(() => {
    const parse = (s) => {
      const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null;
      const p = m[1].split(',').map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] };
    };
    const comp = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
    const lum = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
    const bgOf = (el) => {
      let cur = el;
      while (cur && cur !== document.documentElement) {
        const c = parse(getComputedStyle(cur).backgroundColor);
        if (c && c.a > 0) return c.a < 1 ? comp(c, { r: 246, g: 238, b: 224, a: 1 }) : c;
        cur = cur.parentElement;
      }
      return { r: 246, g: 238, b: 224, a: 1 };
    };
    const contrast = (el) => {
      const fg0 = parse(getComputedStyle(el).color); if (!fg0) return null;
      const bg = bgOf(el); const fg = fg0.a < 1 ? comp(fg0, bg) : fg0;
      const l1 = lum(fg), l2 = lum(bg); return Math.round(((Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05)) * 100) / 100;
    };
    const targets = [...document.querySelectorAll('button, a[href], input, [role="button"]')].map(e => {
      const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      return { text: (e.textContent || e.getAttribute('aria-label') || e.placeholder || '').trim().slice(0, 34), tag: e.tagName, cls: e.className, w: Math.round(r.width), h: Math.round(r.height), visible: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' };
    }).filter(t => t.visible);
    const small = targets.filter(t => t.w < 48 || t.h < 48);
    const overflow = [...document.querySelectorAll('body *')].filter(e => {
      const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1);
    }).slice(0, 10).map(e => ({ tag: e.tagName, cls: e.className, right: Math.round(e.getBoundingClientRect().right), left: Math.round(e.getBoundingClientRect().left), w: Math.round(e.getBoundingClientRect().width) }));
    const contrastSel = ['.village .name', '.village .sub', '.topbar .stars', '.bottomnav button', '.epreuve .meta', '.epreuve .title', '.exercise .q', '.exercise .audio-label', '.parent .row', '.version', '.back'];
    const contrasts = {};
    for (const sel of contrastSel) { const el = document.querySelector(sel); if (el) contrasts[sel] = { ratio: contrast(el), size: getComputedStyle(el).fontSize, weight: getComputedStyle(el).fontWeight, color: getComputedStyle(el).color, bg: getComputedStyle(el).backgroundColor }; }
    return {
      innerWidth: window.innerWidth, docScrollWidth: document.documentElement.scrollWidth, bodyScrollWidth: document.body.scrollWidth,
      overflow, smallTargets: small, targetCount: targets.length, contrasts,
      villageBox: (() => { const v = document.querySelector('.village:not(.locked)'); const r = v.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) }; })(),
    };
  });
  await page.screenshot({ path: path.join(outDir, `ui-map-${width}.png`), fullPage: false });
}

// reset to 390 for view checks
await page.setViewportSize({ width: 390, height: 844 });

// ---------- obstacle list touch targets ----------
await page.click('.village:not(.locked)');
await page.waitForSelector('#viewObstacle.active');
result.obstacleTargets = await page.evaluate(() => [...document.querySelectorAll('#viewObstacle button')].map(e => { const r = e.getBoundingClientRect(); return { text: e.textContent.trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }));
result.obstacleOverflow = await page.evaluate(() => ({ innerWidth: innerWidth, scrollWidth: document.documentElement.scrollWidth }));

// ---------- exercise types: targets, overflow, accessibility ----------
const jump = async (ep, idx) => { await page.evaluate(([e, i]) => window.EDUC_DEBUG.jump(e, i), [ep, idx]); await page.waitForSelector('#viewExercise.active'); await page.waitForTimeout(200); };
result.exercises = {};
for (const [name, ep, idx] of [['qcm', '1.1', 0], ['pairing', '1.1', 4], ['drag', '1.3', 1], ['input', '1.3', 4], ['counting', '1.5', 4], ['trace', '1.1', 5]]) {
  await jump(ep, idx);
  result.exercises[name] = await page.evaluate(() => {
    const host = document.querySelector('#exerciseHost');
    const targets = [...host.querySelectorAll('button, input, canvas, [role="button"]')].map(e => { const r = e.getBoundingClientRect(); return { tag: e.tagName, cls: e.className, text: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height), disabled: e.disabled, tabIndex: e.tabIndex }; });
    const fb = document.querySelector('#feedback');
    return {
      targets, overflow: { innerWidth: innerWidth, scrollWidth: document.documentElement.scrollWidth },
      feedback: fb ? { ariaLive: fb.getAttribute('aria-live'), role: fb.getAttribute('role'), display: getComputedStyle(fb).display } : null,
      audioButtons: [...host.querySelectorAll('.audio-btn')].map(b => ({ label: b.getAttribute('aria-label'), text: b.textContent })),
    };
  });
  await page.screenshot({ path: path.join(outDir, `ui-${name}.png`) });
}

// ---------- trace keyboard / no-drawing state ----------
await jump('1.1', 5);
result.trace = await page.evaluate(() => {
  const cv = document.querySelector('.trace-canvas');
  const btn = [...document.querySelectorAll('#exerciseHost .submit')].find(b => /tracé/i.test(b.textContent));
  return { canvasTabIndex: cv.tabIndex, canvasRole: cv.getAttribute('role'), canvasLabel: cv.getAttribute('aria-label'), submitDisabled: btn.disabled, submitText: btn.textContent };
});
await page.evaluate(() => document.querySelector('.trace-canvas').focus());
result.trace.focusAfterFocusCall = await page.evaluate(() => document.activeElement.className);

// ---------- wrong answer feedback / aria-live ----------
await jump('1.1', 0);
const wrong = await page.evaluate(() => {
  const ex = window.EDUC_DEBUG.DATA.obstacles[0].epreuves[0].exercices[0];
  const b = [...document.querySelectorAll('#exerciseHost .opt')].find(x => x.textContent.trim() !== ex.reponse);
  b.click();
  const fb = document.querySelector('#feedback');
  return { text: fb.textContent, cls: fb.className, ariaLive: fb.getAttribute('aria-live'), announcer: document.querySelector('[aria-live]')?.textContent };
});
result.wrongFeedback = wrong;

// ---------- reduced motion ----------
await page.emulateMedia({ reducedMotion: 'reduce' });
result.reducedMotion = await page.evaluate(() => {
  const v = document.querySelector('.village');
  const cs = v ? getComputedStyle(v) : null;
  return { transition: cs?.transition, animation: cs?.animation, anyTransition: [...document.querySelectorAll('*')].some(e => getComputedStyle(e).transitionDuration !== '0s'), anyAnimation: [...document.querySelectorAll('*')].some(e => getComputedStyle(e).animationName !== 'none') };
});

// ---------- language / alt / headings ----------
result.semantics = await page.evaluate(() => ({
  lang: document.documentElement.lang,
  title: document.title,
  h1: document.querySelectorAll('h1').length,
  h2: [...document.querySelectorAll('h2')].map(e => e.textContent.trim()),
  images: [...document.images].map(i => ({ src: i.getAttribute('src'), alt: i.alt, w: i.naturalWidth, h: i.naturalHeight })),
  liveRegions: [...document.querySelectorAll('[aria-live]')].map(e => ({ tag: e.tagName, live: e.getAttribute('aria-live'), cls: e.className })),
}));

result.consoleErrors = consoleErrors;
fs.writeFileSync(path.join(outDir, 'ui-audit.json'), JSON.stringify(result, null, 2), 'utf8');
console.log(JSON.stringify(result, null, 2).slice(0, 20000));
await browser.close();
