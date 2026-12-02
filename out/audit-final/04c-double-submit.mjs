// 04c-double-submit.mjs — doubles validations Entrée + clic (saisie) et double Entrée (tracé).
import { launch, newContext, collect, gotoApp, reset, jump, current, state, answerCurrent,
  waitAdvance, reward, shot, writeJson } from './lib.mjs';

const browser = await launch();
const out = { auditedAt: new Date().toISOString(), scenarios: {} };

// ---- Saisie : Entrée puis clic sur Valider dans la même fenêtre de 900 ms ----
{
  const ctx = await newContext(browser, { width: 390, height: 844 });
  const page = await ctx.newPage();
  const col = collect(page);
  await gotoApp(page);
  await reset(page);
  await jump(page, '1.4', 4); // saisie en 5/6, suivie d'un glisser-déposer
  const ex = await page.evaluate(() => {
    const c = window.EDUC_DEBUG.current;
    const o = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle);
    return o.epreuves.find(e => e.id === c.epreuve).exercices[c.index];
  });
  await page.locator('#exerciseHost input.answer').fill(ex.reponse);
  await page.locator('#exerciseHost input.answer').press('Enter');
  await page.locator('#exerciseHost button.submit').click();
  await page.waitForTimeout(250);
  const justAfter = await current(page);
  await page.waitForTimeout(2500);
  const later = await current(page);
  const rewardVisible = await page.locator('#viewReward.active').count();
  const r = rewardVisible ? await reward(page) : null;
  const st = await state(page);
  out.scenarios.saisieEntreePuisClic = {
    exercise: ex.id, resultsJustAfter: justAfter.results, indexJustAfter: justAfter.index,
    resultsLater: later.results, indexLater: later.index,
    rewardVisible: !!rewardVisible, rewardTitle: r ? r.title : null,
    epreuve: st.obstacles['1'].epreuves['1.4'],
    screenshot: await shot(page, 'double-submit-saisie.png'),
    errors: { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses },
  };
  await ctx.close();
}

// ---- Tracé : deux Entrée rapides ----
{
  const ctx = await newContext(browser, { width: 390, height: 844 });
  const page = await ctx.newPage();
  const col = collect(page);
  await gotoApp(page);
  await reset(page);
  await jump(page, '1.1', 5); // dernier exercice = tracé
  await page.waitForSelector('#exerciseHost .trace-canvas');
  const canvas = page.locator('#exerciseHost .trace-canvas');
  await canvas.focus();
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown']) await page.keyboard.press(k);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  const justAfter = await current(page);
  await page.waitForTimeout(2600);
  const later = await current(page);
  const st = await state(page);
  out.scenarios.traceDoubleEntree = {
    resultsJustAfter: justAfter.results, indexJustAfter: justAfter.index,
    resultsLater: later.results, indexLater: later.index,
    attempts: st.obstacles['1'].epreuves['1.1'].attempts,
    history: st.meta.history.filter(h => h.ep === '1.1'),
    rewardVisible: await page.locator('#viewReward.active').count(),
    screenshot: await shot(page, 'double-submit-trace.png'),
    errors: { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses },
  };
  await ctx.close();
}

out.summary = {
  saisie: { results: out.scenarios.saisieEntreePuisClic.resultsJustAfter.length, index: out.scenarios.saisieEntreePuisClic.indexLater, title: out.scenarios.saisieEntreePuisClic.rewardTitle, stars: out.scenarios.saisieEntreePuisClic.epreuve.stars },
  trace: { results: out.scenarios.traceDoubleEntree.resultsLater.length, index: out.scenarios.traceDoubleEntree.indexLater, attempts: out.scenarios.traceDoubleEntree.attempts, history: out.scenarios.traceDoubleEntree.history.length },
};
const file = writeJson('double-submit.json', out);
console.log(JSON.stringify({ file, summary: out.summary }, null, 2));
await browser.close();
