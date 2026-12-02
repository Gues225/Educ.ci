// 06-progression-ui.mjs — déblocage réel dans l'interface (épreuve suivante, obstacle suivant, carte).
import { launch, newContext, collect, gotoApp, reset, jump, current, state, answerCurrent,
  waitAdvance, reward, shot, writeJson } from './lib.mjs';

const browser = await launch();
const out = { auditedAt: new Date().toISOString(), scenarios: {} };

async function fresh() {
  const ctx = await newContext(browser, { width: 390, height: 844 });
  const page = await ctx.newPage();
  const col = collect(page);
  await gotoApp(page);
  await reset(page);
  return { ctx, page, col };
}
async function play(page, epId, pattern) {
  await jump(page, epId, 0);
  for (let i = 0; i < 6; i++) {
    await answerCurrent(page, pattern[i] !== false);
    await waitAdvance(page, i);
  }
  await page.waitForSelector('#viewReward.active', { timeout: 12000 });
  return reward(page);
}

// A. 4/6 sur 1.1 : 1.2 doit être cliquable et démarrer réellement
{
  const { ctx, page, col } = await fresh();
  await play(page, '1.1', [true, true, false, false, true, true]);
  await page.locator('#rewardHost button', { hasText: 'Continuer' }).click();
  await page.waitForSelector('#viewObstacle.active');
  const card12 = page.locator('.epreuve').filter({ hasText: '1.2 —' });
  const btn12 = card12.locator('button[data-ep="1.2"]');
  const before = { count: await btn12.count(), text: await btn12.count() ? (await btn12.textContent()).trim() : null, cls: await card12.getAttribute('class') };
  await btn12.click();
  await page.waitForSelector('#viewExercise.active');
  const after = await current(page);
  const progress = (await page.locator('#exerciseHost .progress').textContent()).trim();
  out.scenarios.quatreSurSixVers12 = {
    card: before, started: { epreuve: after.epreuve, index: after.index, progress },
    screenshot: await shot(page, 'progression-4sur6-vers-1.2.png'),
    errors: { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses },
  };
  await ctx.close();
}

// B. 3/6 sur 1.1 : 1.2 doit rester verrouillée après « Retour au sentier »
{
  const { ctx, page, col } = await fresh();
  await play(page, '1.1', [true, false, false, false, true, true]);
  await page.locator('#rewardHost button', { hasText: 'Retour au sentier' }).click();
  await page.waitForSelector('#viewObstacle.active');
  const card12 = page.locator('.epreuve').filter({ hasText: '1.2 —' });
  const btn12 = card12.locator('button[data-ep="1.2"]');
  const st = await state(page);
  out.scenarios.troisSurSixVerrou = {
    view: await page.evaluate(() => document.querySelector('.view.active')?.id),
    buttonCount: await btn12.count(),
    cardClass: await card12.getAttribute('class'),
    unlocked: st.obstacles['1'].epreuves['1.2'].unlocked,
    done11: st.obstacles['1'].epreuves['1.1'].done,
    stars11: st.obstacles['1'].epreuves['1.1'].stars,
    screenshot: await shot(page, 'progression-3sur6-verrou.png'),
    errors: { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses },
  };
  await ctx.close();
}

// C. Obstacle 1 complet : retour carte, village 2 jouable, 2.1 démarre
{
  const { ctx, page, col } = await fresh();
  for (const ep of ['1.1', '1.2', '1.3', '1.4', '1.5']) await play(page, ep, [true, true, true, true, true, true]);
  const r = await reward(page);
  const st = await state(page);
  await page.locator('#rewardHost button', { hasText: 'Retour à la carte' }).click();
  await page.waitForSelector('#viewMap.active');
  const villages = await page.evaluate(() => [...document.querySelectorAll('.village')].map(v => ({
    cls: String(v.className), role: v.getAttribute('role'), label: v.getAttribute('aria-label'),
    badge: (v.querySelector('.badge')?.textContent || '').trim(),
  })));
  const playableCount = await page.locator('.village[role="button"]').count();
  // La carte montre les paliers : un seul village jouable (CP1). Les obstacles sont dans la vue suivante.
  await page.locator('.village[role="button"]').click();
  await page.waitForSelector('#viewObstacle.active');
  const obstacleCards = await page.evaluate(() => [...document.querySelectorAll('#epreuveList .epreuve')].map(c => ({
    cls: String(c.className), title: (c.querySelector('.title')?.textContent || '').trim(),
    hasPlay: !!c.querySelector('button[data-obs]'), playText: (c.querySelector('button[data-obs]')?.textContent || '').trim(),
  })));
  await page.locator('button[data-obs="2"]').click();
  await page.waitForSelector('#viewObstacle.active');
  const title = (await page.locator('#obstacleTitle').textContent()).trim();
  const btn21 = page.locator('button[data-ep="2.1"]');
  const btn21Count = await btn21.count();
  await btn21.click();
  await page.waitForSelector('#viewExercise.active');
  const after = await current(page);
  out.scenarios.obstacle1VersObstacle2 = {
    reward: { title: r.title, text: r.text },
    obstacle1Done: st.obstacles['1'].done,
    obstacle2Unlocked: st.obstacles['2'].unlocked,
    villages, playableCount,
    obstacleCards,
    obstacleTitle: title, btn21Count,
    started: { epreuve: after.epreuve, index: after.index },
    screenshot: await shot(page, 'progression-carte-obstacle2.png'),
    errors: { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses },
  };
  await ctx.close();
}

out.summary = {
  quatreSurSix: { card: out.scenarios.quatreSurSixVers12.card, started: out.scenarios.quatreSurSixVers12.started },
  troisSurSix: { buttonCount: out.scenarios.troisSurSixVerrou.buttonCount, unlocked: out.scenarios.troisSurSixVerrou.unlocked, cls: out.scenarios.troisSurSixVerrou.cardClass },
  obstacle: { playableCount: out.scenarios.obstacle1VersObstacle2.playableCount, title: out.scenarios.obstacle1VersObstacle2.obstacleTitle, btn21: out.scenarios.obstacle1VersObstacle2.btn21Count, started: out.scenarios.obstacle1VersObstacle2.started },
};
const file = writeJson('progression-ui.json', out);
console.log(JSON.stringify({ file, summary: out.summary }, null, 2));
await browser.close();
