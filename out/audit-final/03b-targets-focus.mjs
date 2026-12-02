// 03b-targets-focus.mjs — toutes les cibles .chip/.pair-item, boutons d'épreuve, focus-visible.
import { launch, newContext, collect, gotoApp, reset, jump, data, shot, writeJson } from './lib.mjs';

const browser = await launch();
const out = { auditedAt: new Date().toISOString(), focus: {}, chips: {}, pairing: {}, epreuveButtons: {}, errors: {} };

// ---- focus-visible réel après Tab (desktop) ----
{
  const ctx = await newContext(browser, { width: 1280, height: 800, mobile: false });
  const page = await ctx.newPage();
  const col = collect(page);
  await gotoApp(page);
  await reset(page);
  await page.evaluate(() => document.body.focus());
  await page.keyboard.press('Tab');
  const focus = await page.evaluate(() => {
    const el = document.activeElement;
    const cs = getComputedStyle(el);
    return {
      tag: el.tagName, cls: String(el.className), role: el.getAttribute('role'),
      matchesFocusVisible: el.matches(':focus-visible'),
      outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor,
      outlineOffset: cs.outlineOffset,
    };
  });
  out.focus = focus;
  out.focusScreenshot = await shot(page, 'focus-visible-tab-village.png');
  out.errors.focus = { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors };
  await ctx.close();
}

// ---- inventaire de toutes les cibles ----
for (const vp of [{ w: 320, h: 568 }, { w: 390, h: 844 }]) {
  const ctx = await newContext(browser, { width: vp.w, height: vp.h });
  const page = await ctx.newPage();
  const col = collect(page);
  await gotoApp(page);
  await reset(page);
  const d = await data(page);
  const chips = [];
  const pairs = [];
  for (const o of d.obstacles) {
    for (const e of o.epreuves) {
      for (let i = 0; i < e.exercices.length; i++) {
        const ex = e.exercices[i];
        if (ex.type === 'glisser_deposer') {
          await jump(page, e.id, i);
          await page.waitForSelector('#exerciseHost .chip');
          const items = await page.evaluate(() => [...document.querySelectorAll('#exerciseHost .chip')].map(el => {
            const r = el.getBoundingClientRect();
            return { text: el.textContent.trim(), w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
          }));
          chips.push({ vp: vp.w, ep: e.id, idx: i, id: ex.id, items });
        }
        if (ex.type === 'appariement') {
          await jump(page, e.id, i);
          await page.waitForSelector('#exerciseHost .pair-item');
          const items = await page.evaluate(() => [...document.querySelectorAll('#exerciseHost .pair-item')].map(el => {
            const r = el.getBoundingClientRect();
            return { text: el.textContent.trim(), w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
          }));
          pairs.push({ vp: vp.w, ep: e.id, idx: i, id: ex.id, items });
        }
      }
    }
  }
  out.chips[vp.w] = chips;
  out.pairing[vp.w] = pairs;
  out.errors[String(vp.w)] = { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses };
  await ctx.close();
}

// ---- boutons d'épreuve : débloquer en mémoire pour mesurer les 5 ----
{
  const ctx = await newContext(browser, { width: 390, height: 844 });
  const page = await ctx.newPage();
  const col = collect(page);
  await gotoApp(page);
  await reset(page);
  await page.locator('.village[role="button"]').click();
  await page.waitForSelector('#viewObstacle.active');
  await page.locator('button[data-obs="1"]').click();
  await page.waitForSelector('button[data-ep="1.1"]');
  // marquer les épreuves comme terminées pour faire apparaître les 5 boutons "Rejouer"
  await page.evaluate(() => {
    const o = window.EDUC_DEBUG.state.obstacles['1'];
    Object.keys(o.epreuves).forEach(k => { o.epreuves[k].done = true; });
  });
  await page.locator('#backFromObstacle').click();
  await page.waitForSelector('#viewMap.active');
  await page.locator('.village[role="button"]').click();
  await page.waitForSelector('#viewObstacle.active');
  await page.locator('button[data-obs="1"]').click();
  await page.waitForSelector('button[data-ep="1.5"]');
  const buttons = await page.evaluate(() => [...document.querySelectorAll('#epreuveList button[data-ep]')].map(el => {
    const r = el.getBoundingClientRect();
    return { text: el.textContent.trim(), w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
  }));
  out.epreuveButtons = { viewport: 390, buttons, screenshot: await shot(page, 'targets-boutons-epreuve.png') };
  out.errors.epreuveButtons = { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses };
  await ctx.close();
}

// ---- synthèse ----
const allChips = [...out.chips[320], ...out.chips[390]].flatMap(x => x.items.map(it => ({ ...it, ep: x.ep })));
const allPairs = [...out.pairing[320], ...out.pairing[390]].flatMap(x => x.items.map(it => ({ ...it, ep: x.ep })));
out.summary = {
  focusVisible: out.focus,
  chips: { count: allChips.length, minW: Math.min(...allChips.map(c => c.w)), minH: Math.min(...allChips.map(c => c.h)), below48: allChips.filter(c => c.w < 48 || c.h < 48) },
  pairing: { count: allPairs.length, minW: Math.min(...allPairs.map(c => c.w)), minH: Math.min(...allPairs.map(c => c.h)), below48: allPairs.filter(c => c.w < 48 || c.h < 48) },
  epreuveButtons: out.epreuveButtons.buttons,
};
const file = writeJson('targets-focus.json', out);
console.log(JSON.stringify({ file, summary: out.summary }, null, 2));
await browser.close();
