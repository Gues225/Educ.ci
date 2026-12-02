// 04d-drag-restart.mjs — le bouton « Recommencer » d'un glisser-déposer après une mauvaise réponse.
import { launch, newContext, collect, gotoApp, reset, jump, current, state, shot, writeJson } from './lib.mjs';

const browser = await launch();
const out = { auditedAt: new Date().toISOString() };
const ctx = await newContext(browser, { width: 390, height: 844 });
const page = await ctx.newPage();
const col = collect(page);
await gotoApp(page);
await reset(page);
await jump(page, '1.5', 2); // glisser-déposer
await page.waitForSelector('#exerciseHost .chip');
const ex = await page.evaluate(() => {
  const c = window.EDUC_DEBUG.current;
  const o = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle);
  return o.epreuves.find(e => e.id === c.epreuve).exercices[c.index];
});
// ordre volontairement faux : inverser les jetons
const order = [...ex.elements].reverse();
for (const t of order) {
  await page.evaluate((txt) => {
    const chips = [...document.querySelectorAll('#exerciseHost .chip')];
    const c = chips.find(x => !x.disabled && x.textContent === txt);
    if (c) c.click();
  }, t);
}
await page.waitForTimeout(150);
const before = await current(page);
const feedback = (await page.locator('#feedback').textContent()).trim();
const restart = page.locator('#exerciseHost button', { hasText: 'Recommencer' });
const restartVisible = await restart.count();
await restart.click();
await page.waitForTimeout(250);
const justAfterRestart = await current(page);
const dropAfter = (await page.locator('#exerciseHost .drop').textContent()).trim();
await page.waitForTimeout(2000);
const later = await current(page);
out.scenario = {
  exercise: ex.id, target: ex.cible, chosenOrder: order, feedback, before,
  restartVisible, justAfterRestart, dropAfter, later,
  advanced: later.index !== before.index,
  screenshot: await shot(page, 'drag-recommencer.png'),
  errors: { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses },
};
const file = writeJson('drag-restart.json', out);
console.log(JSON.stringify({ file, scenario: { feedback, restartVisible, indexBefore: before.index, indexJustAfter: justAfterRestart.index, dropAfter, indexLater: later.index, advanced: out.scenario.advanced, errors: out.scenario.errors } }, null, 2));
await browser.close();
