// 03e-contrast-unlocked.mjs — contrastes des éléments réellement actifs (village débloqué, épreuves débloquées, carnet).
import { launch, newContext, collect, gotoApp, reset, jump, shot, writeJson } from './lib.mjs';

const browser = await launch();
const out = { auditedAt: new Date().toISOString() };
const ctx = await newContext(browser, { width: 390, height: 844 });
const page = await ctx.newPage();
const col = collect(page);
await gotoApp(page);
await reset(page);

const MEASURE = (sels) => page.evaluate((sels) => {
  const parse = (s) => {
    const m = String(s).match(/rgba?\(([^)]+)\)/);
    if (!m) return { r: 0, g: 0, b: 0, a: 0 };
    const p = m[1].split(',').map(x => parseFloat(x.trim()));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const one = (el) => {
    const cs = getComputedStyle(el);
    const fg = parse(cs.color);
    const chain = []; let n = el; while (n) { chain.push(n); n = n.parentElement; }
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    for (const node of chain.reverse()) { const b = parse(getComputedStyle(node).backgroundColor); if (b.a > 0) bg = over(b, bg); }
    let opacity = 1; n = el; while (n) { opacity *= parseFloat(getComputedStyle(n).opacity || '1'); n = n.parentElement; }
    const eff = over({ ...over(fg, bg), a: opacity }, bg);
    const L1 = lum(eff), L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(cs.fontSize), weight = parseInt(cs.fontWeight, 10) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    return { ratio: +ratio.toFixed(2), required: large ? 3 : 4.5, pass: ratio >= (large ? 3 : 4.5), fontSize: cs.fontSize, fontWeight: weight, opacity: +opacity.toFixed(2), text: (el.textContent || '').trim().slice(0, 40) };
  };
  const res = {};
  for (const s of sels) res[s] = [...document.querySelectorAll(s)].map(one);
  return res;
}, sels);

out.unlockedVillage = await MEASURE(['.village:not(.locked) .name', '.village:not(.locked) .sub', '.village:not(.locked) .badge', '.village:not(.locked) .cta']);
out.unlockedVillageScreenshot = await shot(page, 'contrast-village-debloque.png');

// Carnet : classes réelles
await page.locator('.bottomnav button[data-view="carnet"]').click();
await page.waitForSelector('#viewCarnet.active');
await page.waitForTimeout(400); // le rendu du carnet est différé de 50 ms
out.carnetDom = await page.evaluate(() => {
  const host = document.getElementById('carnetHost');
  const walk = (el, d = 0) => d > 2 ? [] : [el.tagName.toLowerCase() + '.' + String(el.className).replace(/\s+/g, '.'), ...[...el.children].flatMap(c => walk(c, d + 1))];
  return [...new Set(walk(host))].slice(0, 40);
});
out.carnet = await MEASURE(['#carnetHost .fc-kicker', '#carnetHost .fc-phrase', '#carnetHost .fragment-card.locked .fc-kicker', '#carnetHost .fragment-card.locked .fc-phrase', '#carnetHost .empty', '#carnetHost .fc-lock']);
out.carnetScreenshot = await shot(page, 'contrast-carnet-debloque.png');

// Carnet avec un fragment débloqué (obstacle 1 terminé via l'état)
await page.evaluate(() => {
  const s = window.EDUC_DEBUG.state;
  s.obstacles['1'].done = true;
  Object.values(s.obstacles['1'].epreuves).forEach(e => { e.done = true; e.stars = 3; });
  window.EDUC_DEBUG.save();
  window.EDUC_DEBUG.refresh();
});
await page.evaluate(() => document.querySelector('[data-view="carnet"]').click());
await page.waitForTimeout(500);
out.carnetUnlocked = await MEASURE(['#carnetHost .fragment-card:not(.locked) .fc-kicker', '#carnetHost .fragment-card:not(.locked) .fc-phrase', '#carnetHost .empty']);
out.carnetUnlockedScreenshot = await shot(page, 'contrast-carnet-1fragment.png');

out.errors = { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses };
const file = writeJson('contrast-unlocked.json', out);
console.log(JSON.stringify({ file, unlockedVillage: out.unlockedVillage, carnetDom: out.carnetDom, carnet: out.carnet, errors: out.errors }, null, 2));
await browser.close();
