// 03d-map-fold.mjs — position du seul village jouable (CP1) sur petits écrans.
import { launch, newContext, gotoApp, reset, shot, writeJson } from './lib.mjs';

const browser = await launch();
const out = { auditedAt: new Date().toISOString(), viewports: {} };
for (const vp of [{ w: 320, h: 568 }, { w: 390, h: 844 }]) {
  const ctx = await newContext(browser, { width: vp.w, height: vp.h });
  const page = await ctx.newPage();
  await gotoApp(page);
  await reset(page);
  const info = await page.evaluate(() => {
    const topbar = document.querySelector('.topbar').getBoundingClientRect();
    const nav = document.querySelector('.bottomnav').getBoundingClientRect();
    const visibleBottom = nav.top;
    const items = [...document.querySelectorAll('.village')].map(v => {
      const r = v.getBoundingClientRect();
      return {
        name: (v.querySelector('.name')?.textContent || '').trim(),
        cls: String(v.className), role: v.getAttribute('role'),
        top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1), height: +r.height.toFixed(1),
        fullyVisible: r.top >= topbar.bottom && r.bottom <= visibleBottom,
        partiallyVisible: r.bottom > topbar.bottom && r.top < visibleBottom,
      };
    });
    return { innerHeight: window.innerHeight, topbarBottom: +topbar.bottom.toFixed(1), navTop: +nav.top.toFixed(1), items, scrollHeight: document.documentElement.scrollHeight };
  });
  info.screenshot = await shot(page, `map-fold-${vp.w}.png`);
  info.fullScreenshot = await shot(page, `map-fold-${vp.w}-full.png`, true);
  out.viewports[vp.w] = info;
  await ctx.close();
}
out.summary = Object.fromEntries(Object.entries(out.viewports).map(([k, v]) => [k, {
  firstPlayable: v.items.find(i => i.role === 'button'),
  fullyVisible: v.items.filter(i => i.fullyVisible).map(i => i.name),
  partiallyVisible: v.items.filter(i => i.partiallyVisible).map(i => i.name),
}]));
const file = writeJson('map-fold.json', out);
console.log(JSON.stringify({ file, summary: out.summary }, null, 2));
await browser.close();
