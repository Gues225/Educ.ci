// 04b-pairing-bug.mjs — impact des mauvaises tentatives d'appariement sur le total et les étoiles.
import { launch, newContext, collect, gotoApp, reset, jump, current, state, answerCurrent,
  waitAdvance, reward, shot, writeJson } from './lib.mjs';

const browser = await launch();
const out = { auditedAt: new Date().toISOString(), scenarios: {} };

async function wrongPair(page) {
  return page.evaluate(() => {
    const items = [...document.querySelectorAll('#exerciseHost .pair-item')];
    const lefts = items.filter(x => x.dataset.side === 'L' && !x.disabled);
    const rights = items.filter(x => x.dataset.side === 'R' && !x.disabled);
    // choisit une gauche et une droite dont la paire est différente
    const host = document.getElementById('exerciseHost');
    const data = window.EDUC_DEBUG.current;
    const o = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === data.obstacle);
    const ex = o.epreuves.find(e => e.id === data.epreuve).exercices[data.index];
    for (const l of lefts) {
      const pair = ex.paires.find(p => p.gauche === l.dataset.val);
      const r = rights.find(x => x.dataset.val !== pair.droite);
      if (r) {
        l.click();
        r.click();
        return { left: l.dataset.val, right: r.dataset.val, expected: pair.droite };
      }
    }
    return null;
  });
}

async function scenario(nbFaux) {
  const ctx = await newContext(browser, { width: 390, height: 844 });
  const page = await ctx.newPage();
  const col = collect(page);
  await gotoApp(page);
  await reset(page);
  await jump(page, '1.1', 0);
  const wrongs = [];
  for (let i = 0; i < 4; i++) { await answerCurrent(page, true); await waitAdvance(page, i); }
  // index 4 = appariement : n mauvaises tentatives puis la bonne
  await page.waitForSelector('#exerciseHost .pair-item');
  for (let i = 0; i < nbFaux; i++) {
    const w = await wrongPair(page);
    wrongs.push(w);
    await page.waitForTimeout(80);
  }
  await answerCurrent(page, true);
  const afterPairing = await current(page);
  await waitAdvance(page, 4);
  // index 5 = trace
  await answerCurrent(page, true);
  await waitAdvance(page, 5);
  await page.waitForSelector('#viewReward.active', { timeout: 12000 });
  const r = await reward(page);
  const st = await state(page);
  const data = { wrongs, afterPairing, rewardTitle: r.title, rewardText: r.text, epreuve: st.obstacles['1'].epreuves['1.1'] };
  data.screenshot = await shot(page, `pairing-${nbFaux}-faux.png`);
  data.errors = { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses };
  await ctx.close();
  return data;
}

out.scenarios.deuxFaux = await scenario(2);
out.scenarios.cinqFaux = await scenario(5);
out.summary = {
  deuxFaux: { title: out.scenarios.deuxFaux.rewardTitle, stars: out.scenarios.deuxFaux.epreuve.stars, score: out.scenarios.deuxFaux.epreuve.lastScore },
  cinqFaux: { title: out.scenarios.cinqFaux.rewardTitle, stars: out.scenarios.cinqFaux.epreuve.stars, score: out.scenarios.cinqFaux.epreuve.lastScore, done: out.scenarios.cinqFaux.epreuve.done },
};
const file = writeJson('pairing-bug.json', out);
console.log(JSON.stringify({ file, summary: out.summary }, null, 2));
await browser.close();
