// 02-scoring.mjs — seuil 4/6, étoiles, déblocage, libellés audio, tracé clavier, cas limites.
import { launch, newContext, collect, gotoApp, reset, jump, state, current, totalStars, data,
  answerCurrent, waitAdvance, reward, shot, writeJson } from './lib.mjs';

const browser = await launch();
const out = { auditedAt: new Date().toISOString(), scenarios: {}, audioLabels: {}, traceKeyboard: {}, edge: {}, errors: {} };

async function fresh(width = 390, height = 844) {
  const ctx = await newContext(browser, { width, height });
  const page = await ctx.newPage();
  const col = collect(page);
  await gotoApp(page);
  await reset(page);
  return { ctx, page, col };
}
function mergeErrors(key, col) {
  out.errors[key] = { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses };
}
async function playPattern(page, epId, pattern) {
  await jump(page, epId, 0);
  const outcomes = [];
  for (let i = 0; i < 6; i++) {
    const want = pattern[i] !== false;
    await answerCurrent(page, want);
    await waitAdvance(page, i);
    outcomes.push(want);
  }
  await page.waitForSelector('#viewReward.active', { timeout: 12000 });
  return outcomes;
}

// ---------- 0/6 sur 1.5 (épreuve entièrement contrôlable) ----------
{
  const { ctx, page, col } = await fresh();
  const outcomes = await playPattern(page, '1.5', [false, false, false, false, false, false]);
  const r = await reward(page);
  const st = await state(page);
  const top = (await page.locator('#topStars').textContent()).trim();
  out.scenarios.zeroSurSix = {
    outcomes, reward: r, epreuve: st.obstacles['1'].epreuves['1.5'], obstacleDone: st.obstacles['1'].done,
    nextUnlocked: st.obstacles['1'].epreuves['1.2'].unlocked, topStars: top,
    screenshot: await shot(page, 'scoring-0sur6-presque.png'),
  };
  mergeErrors('zeroSurSix', col); await ctx.close();
}

// ---------- 3/6 sur 1.5 ----------
{
  const { ctx, page, col } = await fresh();
  const outcomes = await playPattern(page, '1.5', [true, true, true, false, false, false]);
  const r = await reward(page);
  const st = await state(page);
  out.scenarios.troisSurSix = {
    outcomes, reward: r, epreuve: st.obstacles['1'].epreuves['1.5'], obstacleDone: st.obstacles['1'].done,
    topStars: (await page.locator('#topStars').textContent()).trim(),
    screenshot: await shot(page, 'scoring-3sur6-presque.png'),
  };
  mergeErrors('troisSurSix', col); await ctx.close();
}

// ---------- 4/6 sur 1.1 : exactement 1 étoile + déblocage 1.2 ----------
{
  const { ctx, page, col } = await fresh();
  const outcomes = await playPattern(page, '1.1', [true, true, false, false, true, true]);
  const r = await reward(page);
  const st = await state(page);
  const rewardShot = await shot(page, 'scoring-4sur6-1etoile.png');
  // Vérifier le déblocage dans l'interface réelle : bouton "Continuer" puis carte 1.2
  await page.locator('#rewardHost button', { hasText: 'Continuer' }).click();
  await page.waitForSelector('#viewObstacle.active');
  const card12 = page.locator('.epreuve').filter({ hasText: '1.2' });
  const btn12 = card12.locator('button[data-ep="1.2"]');
  const unlockUi = {
    button12Count: await btn12.count(),
    cardClass: await card12.getAttribute('class'),
    buttonText: await btn12.count() ? (await btn12.textContent()).trim() : null,
  };
  out.scenarios.quatreSurSix = {
    outcomes, reward: r, epreuve: st.obstacles['1'].epreuves['1.1'],
    nextUnlocked: st.obstacles['1'].epreuves['1.2'].unlocked, topStars: (await page.locator('#topStars').textContent()).trim(),
    unlockUi, rewardScreenshot: rewardShot,
    unlockScreenshot: await shot(page, 'scoring-4sur6-deblocage.png'),
  };
  mergeErrors('quatreSurSix', col); await ctx.close();
}

// ---------- 5/6 sur 1.1 : 2 étoiles ----------
{
  const { ctx, page, col } = await fresh();
  const outcomes = await playPattern(page, '1.1', [true, true, true, false, true, true]);
  const r = await reward(page);
  const st = await state(page);
  out.scenarios.cinqSurSix = {
    outcomes, reward: r, epreuve: st.obstacles['1'].epreuves['1.1'],
    nextUnlocked: st.obstacles['1'].epreuves['1.2'].unlocked,
    screenshot: await shot(page, 'scoring-5sur6-2etoiles.png'),
  };
  mergeErrors('cinqSurSix', col); await ctx.close();
}

// ---------- 6/6 sur 1.1 : 3 étoiles ----------
{
  const { ctx, page, col } = await fresh();
  const outcomes = await playPattern(page, '1.1', [true, true, true, true, true, true]);
  const r = await reward(page);
  const st = await state(page);
  out.scenarios.sixSurSix = {
    outcomes, reward: r, epreuve: st.obstacles['1'].epreuves['1.1'],
    nextUnlocked: st.obstacles['1'].epreuves['1.2'].unlocked,
    screenshot: await shot(page, 'scoring-6sur6-3etoiles.png'),
  };
  mergeErrors('sixSurSix', col); await ctx.close();
}

// ---------- Échec 3/6 puis "Réessayer" puis réussite ----------
{
  const { ctx, page, col } = await fresh();
  await playPattern(page, '1.1', [true, false, false, false, true, true]);
  const fail = await reward(page);
  const stFail = await state(page);
  const failShot = await shot(page, 'edge-echec-reessayer.png');
  await page.locator('#rewardHost button', { hasText: 'Réessayer' }).click();
  await page.waitForSelector('#viewExercise.active');
  await page.waitForFunction(() => document.querySelector('#exerciseHost .progress')?.textContent.includes('Exercice 1 / 6'));
  const afterRetry = { index: (await current(page)).index, results: (await current(page)).results.length };
  for (let i = 0; i < 6; i++) {
    await answerCurrent(page, true);
    await waitAdvance(page, i);
  }
  await page.waitForSelector('#viewReward.active');
  const r2 = await reward(page);
  const st2 = await state(page);
  out.edge.repriseApresEchec = {
    fail: { title: fail.title, stars: stFail.obstacles['1'].epreuves['1.1'].stars, done: stFail.obstacles['1'].epreuves['1.1'].done, nextUnlocked: stFail.obstacles['1'].epreuves['1.2'].unlocked },
    failScreenshot: failShot,
    afterRetry,
    success: { title: r2.title, stars: st2.obstacles['1'].epreuves['1.1'].stars, done: st2.obstacles['1'].epreuves['1.1'].done, nextUnlocked: st2.obstacles['1'].epreuves['1.2'].unlocked },
    successScreenshot: await shot(page, 'edge-reprise-reussie.png'),
  };
  mergeErrors('reprise', col); await ctx.close();
}

// ---------- Épreuve quittée en cours (retour) ----------
{
  const { ctx, page, col } = await fresh();
  await jump(page, '1.1', 0);
  for (let i = 0; i < 2; i++) { await answerCurrent(page, true); await waitAdvance(page, i); }
  const before = await current(page);
  await page.locator('#backFromExercise').click();
  await page.waitForSelector('#viewObstacle.active');
  const st = await state(page);
  const quit = {
    beforeIndex: before.index, resultsBefore: before.results.length,
    view: await page.evaluate(() => document.querySelector('.view.active')?.id),
    attempts: st.obstacles['1'].epreuves['1.1'].attempts,
    stars: st.obstacles['1'].epreuves['1.1'].stars,
    done: st.obstacles['1'].epreuves['1.1'].done,
    nextUnlocked: st.obstacles['1'].epreuves['1.2'].unlocked,
    history: st.meta.history.length,
    screenshot: await shot(page, 'edge-retour-en-cours.png'),
  };
  // Relancer l'épreuve depuis l'interface
  await page.locator('button[data-ep="1.1"]').click();
  await page.waitForSelector('#viewExercise.active');
  await page.waitForFunction(() => document.querySelector('#exerciseHost .progress')?.textContent.includes('Exercice 1 / 6'));
  const restart = { index: (await current(page)).index, results: (await current(page)).results.length };
  out.edge.retourEnCours = { quit, restart };
  mergeErrors('retour', col); await ctx.close();
}

// ---------- Libellés audio génériques (38 qcm_audio) ----------
{
  const { ctx, page, col } = await fresh();
  const d = await data(page);
  const list = [];
  d.obstacles.forEach(o => o.epreuves.forEach(e => e.exercices.forEach((x, i) => {
    if (x.type === 'qcm_audio') list.push({ ep: e.id, index: i, id: x.id, answer: x.reponse });
  })));
  const bad = [];
  const samples = [];
  for (const item of list) {
    await jump(page, item.ep, item.index);
    const labels = page.locator('#exerciseHost .audio-label');
    const count = await labels.count();
    const label = count ? (await labels.first().textContent()).trim() : null;
    const aria = await page.locator('#exerciseHost .audio-btn').first().getAttribute('aria-label');
    const stimulusCount = await page.locator('#exerciseHost .stimulus').count();
    const ok = count === 1 && label === 'Écouter le son' && aria === 'Écouter le son' && stimulusCount === 0;
    if (!ok) bad.push({ ...item, count, label, aria, stimulusCount });
    if (samples.length < 4) samples.push({ ...item, label, aria });
  }
  out.audioLabels = { total: list.length, badCount: bad.length, bad, samples, screenshot: await shot(page, 'audio-label-generique.png') };
  mergeErrors('audioLabels', col); await ctx.close();
}

// ---------- Tracé au clavier : flèches puis Entrée ----------
{
  const { ctx, page, col } = await fresh();
  await jump(page, '1.1', 0);
  for (let i = 0; i < 5; i++) { await answerCurrent(page, true); await waitAdvance(page, i); }
  await page.waitForSelector('#exerciseHost .trace-canvas');
  const canvas = page.locator('#exerciseHost .trace-canvas');
  const tabIndex = await canvas.getAttribute('tabindex');
  await canvas.focus();
  const focused = await page.evaluate(() => document.activeElement?.classList.contains('trace-canvas'));
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown']) await page.keyboard.press(k);
  const submit = page.locator('#exerciseHost .trace-actions .submit');
  const submitDisabledAfterArrows = await submit.isDisabled();
  const resultsBefore = (await current(page)).results.length;
  const beforeShot = await shot(page, 'trace-clavier-avant-entree.png');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  const after = await current(page);
  const submitStateAfterEnter = { resultsLength: after.results.length, last: after.results[after.results.length - 1] };
  await page.waitForSelector('#viewReward.active', { timeout: 12000 });
  const r = await reward(page);
  const st = await state(page);
  out.traceKeyboard = {
    tabIndex, focused, submitDisabledAfterArrows, resultsBefore, submitStateAfterEnter,
    reward: { title: r.title, stars: st.obstacles['1'].epreuves['1.1'].stars },
    screenshotBefore: beforeShot,
    screenshotReward: await shot(page, 'trace-clavier-recompense.png'),
  };
  mergeErrors('traceKeyboard', col); await ctx.close();
}

// ---------- Saisie : majuscules / espaces ----------
{
  const { ctx, page, col } = await fresh();
  await jump(page, '1.5', 5);
  const ex = await page.evaluate(() => {
    const c = window.EDUC_DEBUG.current;
    const o = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle);
    return o.epreuves.find(e => e.id === c.epreuve).exercices[c.index];
  });
  await page.locator('#exerciseHost input.answer').fill('  ' + ex.reponse.toUpperCase() + '  ');
  await page.locator('#exerciseHost button.submit').click();
  await page.waitForTimeout(100);
  const feedback = await page.locator('#feedback').textContent();
  const results = (await current(page)).results;
  out.edge.saisieMajusculesEspaces = { reponse: ex.reponse, saisie: '  ' + ex.reponse.toUpperCase() + '  ', feedback: feedback.trim(), results, screenshot: await shot(page, 'edge-saisie-majuscules.png') };
  mergeErrors('saisie', col); await ctx.close();
}

// ---------- Double-clic / double validation sur une saisie ----------
{
  const { ctx, page, col } = await fresh();
  await jump(page, '1.4', 4); // saisie en position 5/6, suivie d'un glisser-déposer
  const ex = await page.evaluate(() => {
    const c = window.EDUC_DEBUG.current;
    const o = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle);
    return o.epreuves.find(e => e.id === c.epreuve).exercices[c.index];
  });
  await page.locator('#exerciseHost input.answer').fill(ex.reponse);
  const btn = page.locator('#exerciseHost button.submit');
  await btn.dblclick({ delay: 40 });
  await page.waitForTimeout(250);
  const justAfter = await current(page);
  await page.waitForTimeout(2200);
  const later = await current(page);
  const rewardVisible = await page.locator('#viewReward.active').count();
  const r = rewardVisible ? await reward(page) : null;
  out.edge.doubleValidationSaisie = {
    exercise: ex.id, resultsJustAfter: justAfter.results, indexJustAfter: justAfter.index,
    resultsLater: later.results, indexLater: later.index, rewardVisible: !!rewardVisible,
    reward: r ? { title: r.title, stars: r.stars } : null,
    screenshot: await shot(page, 'edge-double-validation.png'),
  };
  mergeErrors('doubleValidation', col); await ctx.close();
}

// ---------- Totaux ----------
out.summary = {
  zeroSurSixPass: out.scenarios.zeroSurSix?.reward?.title === 'Presque !',
  troisSurSixPass: out.scenarios.troisSurSix?.reward?.title === 'Presque !',
  quatreSurSixStars: out.scenarios.quatreSurSix?.epreuve?.stars,
  cinqSurSixStars: out.scenarios.cinqSurSix?.epreuve?.stars,
  sixSurSixStars: out.scenarios.sixSurSix?.epreuve?.stars,
  audioLabelsBad: out.audioLabels?.badCount,
  traceKeyboard: out.traceKeyboard,
};
const file = writeJson('scoring.json', out);
console.log(JSON.stringify({ file, summary: out.summary }, null, 2));
await browser.close();
