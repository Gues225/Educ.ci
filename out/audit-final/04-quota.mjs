// 04-quota.mjs — injection d'une QuotaExceededError sur educ_state_v1 (avant et après chargement).
import { launch, newContext, collect, gotoApp, jump, state, totalStars, answerCurrent, waitAdvance,
  reward, shot, writeJson } from './lib.mjs';

const browser = await launch();
const out = { auditedAt: new Date().toISOString(), scenarios: {} };

const INIT_OVERRIDE = () => {
  const orig = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (k === 'educ_state_v1') throw new DOMException('Quota exceeded (audit)', 'QuotaExceededError');
    return orig.call(this, k, v);
  };
};

async function playQuatreSurSix(page) {
  await jump(page, '1.5', 0);
  const pattern = [true, true, true, true, false, false];
  for (let i = 0; i < 6; i++) {
    await answerCurrent(page, pattern[i]);
    await waitAdvance(page, i);
  }
  await page.waitForSelector('#viewReward.active', { timeout: 12000 });
  return reward(page);
}

// ---- A. quota déjà active au chargement ----
{
  const ctx = await newContext(browser, { width: 390, height: 844 });
  await ctx.addInitScript(INIT_OVERRIDE);
  const page = await ctx.newPage();
  const col = collect(page);
  await gotoApp(page);
  const loaded = await page.evaluate(() => ({
    hasDebug: !!window.EDUC_DEBUG,
    villages: document.querySelectorAll('.village').length,
    stored: localStorage.getItem('educ_state_v1'),
  }));
  const r = await playQuatreSurSix(page);
  const st = await state(page);
  const starsTop = (await page.locator('#topStars').textContent()).trim();
  await page.locator('.bottomnav button[data-view="parent"]').click();
  await page.waitForSelector('#viewParent.active');
  await page.waitForTimeout(150);
  const parentText = (await page.locator('#parentHost').innerText()).replace(/\n+/g, ' | ');
  const warn = page.locator('#parentHost .version', { hasText: 'Stockage de l\'appareil plein' });
  const warnVisible = await warn.count();
  const warnColor = warnVisible ? await warn.first().evaluate(el => getComputedStyle(el).color) : null;
  const warnShot = await shot(page, 'quota-avant-chargement-parent.png');
  // Rechargement : la progression en mémoire doit être perdue sans planter.
  await page.reload({ waitUntil: 'load', timeout: 45000 });
  await page.waitForFunction(() => !!window.EDUC_DEBUG, null, { timeout: 20000 });
  const afterReload = { stars: (await page.locator('#topStars').textContent()).trim(), total: await totalStars(page) };
  out.scenarios.avantChargement = {
    loaded,
    reward: { title: r.title, stars: r.stars },
    epreuve: st.obstacles['1'].epreuves['1.5'],
    starsTop, parentText, warnVisible, warnColor,
    afterReload,
    errors: { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses },
    screenshot: warnShot,
  };
  await ctx.close();
}

// ---- B. quota activée après le chargement ----
{
  const ctx = await newContext(browser, { width: 390, height: 844 });
  const page = await ctx.newPage();
  const col = collect(page);
  await gotoApp(page);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load', timeout: 45000 });
  await page.waitForFunction(() => !!window.EDUC_DEBUG, null, { timeout: 20000 });
  await page.evaluate(INIT_OVERRIDE);
  const r = await playQuatreSurSix(page);
  const st = await state(page);
  await page.locator('.bottomnav button[data-view="parent"]').click();
  await page.waitForSelector('#viewParent.active');
  await page.waitForTimeout(150);
  const parentText = (await page.locator('#parentHost').innerText()).replace(/\n+/g, ' | ');
  const warn = page.locator('#parentHost .version', { hasText: 'Stockage de l\'appareil plein' });
  const warnVisible = await warn.count();
  const warnShot = await shot(page, 'quota-apres-chargement-parent.png');
  out.scenarios.apresChargement = {
    reward: { title: r.title, stars: r.stars },
    epreuve: st.obstacles['1'].epreuves['1.5'],
    starsTop: (await page.locator('#topStars').textContent()).trim(),
    parentText, warnVisible,
    errors: { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses },
    screenshot: warnShot,
  };
  await ctx.close();
}

out.summary = {
  avant: {
    noPageError: out.scenarios.avantChargement.errors.pageErrors.length === 0,
    noConsoleError: out.scenarios.avantChargement.errors.consoleErrors.length === 0,
    sessionStars: out.scenarios.avantChargement.starsTop,
    warningShown: out.scenarios.avantChargement.warnVisible === 1,
    reloadStars: out.scenarios.avantChargement.afterReload.stars,
  },
  apres: {
    noPageError: out.scenarios.apresChargement.errors.pageErrors.length === 0,
    noConsoleError: out.scenarios.apresChargement.errors.consoleErrors.length === 0,
    sessionStars: out.scenarios.apresChargement.starsTop,
    warningShown: out.scenarios.apresChargement.warnVisible === 1,
  },
};
const file = writeJson('quota.json', out);
console.log(JSON.stringify({ file, summary: out.summary }, null, 2));
await browser.close();
