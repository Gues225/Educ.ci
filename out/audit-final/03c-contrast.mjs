// 03c-contrast.mjs — contrastes WCAG sur tous les écrans + tailles de cibles à 390 px.
import { launch, newContext, collect, gotoApp, reset, jump, shot, writeJson } from './lib.mjs';

const browser = await launch();
const out = { auditedAt: new Date().toISOString(), contrast: {}, targets: {}, errors: {} };
const ctx = await newContext(browser, { width: 390, height: 844 });
const page = await ctx.newPage();
const col = collect(page);
await gotoApp(page);
await reset(page);

async function measure(selectors) {
  return page.evaluate((sels) => {
    const parse = (s) => {
      const m = String(s).match(/rgba?\(([^)]+)\)/);
      if (!m) return { r: 0, g: 0, b: 0, a: 0 };
      const p = m[1].split(',').map(x => parseFloat(x.trim()));
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    };
    const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
    const lum = (c) => {
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const ratioFor = (el) => {
      const cs = getComputedStyle(el);
      const fg = parse(cs.color);
      const chain = [];
      let n = el;
      while (n) { chain.push(n); n = n.parentElement; }
      let bg = { r: 255, g: 255, b: 255, a: 1 };
      for (const node of chain.reverse()) {
        const b = parse(getComputedStyle(node).backgroundColor);
        if (b.a > 0) bg = over(b, bg);
      }
      let opacity = 1;
      n = el;
      while (n) { opacity *= parseFloat(getComputedStyle(n).opacity || '1'); n = n.parentElement; }
      const effective = over({ ...over(fg, bg), a: opacity }, bg);
      const L1 = lum(effective), L2 = lum(bg);
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const size = parseFloat(cs.fontSize);
      const weight = parseInt(cs.fontWeight, 10) || 400;
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      return {
        ratio: +ratio.toFixed(2), required: large ? 3 : 4.5, pass: ratio >= (large ? 3 : 4.5),
        color: cs.color, background: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`,
        fontSize: cs.fontSize, fontWeight: weight, opacity: +opacity.toFixed(2), large,
        text: (el.textContent || '').trim().slice(0, 50),
      };
    };
    const res = {};
    for (const s of sels) {
      const els = [...document.querySelectorAll(s)].filter(e => e.offsetParent !== null || e.getClientRects().length);
      res[s] = els.slice(0, 3).map(ratioFor);
    }
    return res;
  }, selectors);
}

async function targets(selectors) {
  return page.evaluate((sels) => {
    const res = {};
    for (const s of sels) {
      res[s] = [...document.querySelectorAll(s)].filter(e => e.offsetParent !== null || e.getClientRects().length).map(e => {
        const r = e.getBoundingClientRect();
        return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), text: (e.textContent || '').trim().slice(0, 30), disabled: !!e.disabled };
      });
    }
    return res;
  }, selectors);
}

const SEL_ALL = ['.topbar .title', '.topbar .stars', '.village .name', '.village .sub', '.village.locked .name', '.village.locked .sub',
  '.obstacle-head h2', '#obstacleSub', '.epreuve .title', '.epreuve .meta', '.epreuve .stars', '.epreuve.locked .title', '.epreuve.locked .meta',
  '.progress', '.q', '.stimulus', '.audio-label', '.opt', '.pair-item', '.chip', '.drop', '#feedback',
  '.reward h2', '.reward .episode', '.reward .fragment', '.reward-actions button', '.reward .badge',
  '.fragment-card .fc-kicker', '.fragment-card .fc-phrase', '.fragment-card.locked .fc-phrase', '.empty',
  '.parent h3', '.parent .row span', '.version', '.bottomnav button', '.back', '.primary-btn', '.danger-btn'];

out.contrast.map = await measure(SEL_ALL);
out.targets.map = await targets(['.village', '.bottomnav button']);

// Vue obstacle (liste des 5 obstacles)
await page.locator('.village[role="button"]').click();
await page.waitForSelector('#viewObstacle.active');
out.contrast.obstacleList = await measure(SEL_ALL);
out.targets.obstacleList = await targets(['.epreuve button', '.back']);

// Vue épreuves de l'obstacle 1 (cartes débloquées + verrouillées)
await page.locator('button[data-obs="1"]').click();
await page.waitForSelector('button[data-ep="1.1"]');
out.contrast.epreuveList = await measure(SEL_ALL);
out.targets.epreuveList = await targets(['.epreuve button', '.back']);

// Exercice QCM : feedback KO puis OK
await jump(page, '1.1', 0);
await page.waitForSelector('#exerciseHost .opt');
out.contrast.exercise = await measure(SEL_ALL);
out.targets.exercise = await targets(['.opt', '.audio-btn', '.back']);
const opts = page.locator('#exerciseHost .opt');
const n = await opts.count();
const ex = await page.evaluate(() => {
  const c = window.EDUC_DEBUG.current;
  const o = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle);
  return o.epreuves.find(e => e.id === c.epreuve).exercices[c.index];
});
for (let i = 0; i < n; i++) {
  const t = (await opts.nth(i).textContent()).trim();
  if (t !== String(ex.reponse)) { await opts.nth(i).click(); break; }
}
await page.waitForTimeout(200);
out.contrast.feedbackKO = await measure(['#feedback']);
out.feedbackKO = { text: (await page.locator('#feedback').textContent()).trim(), screenshot: await shot(page, 'contrast-feedback-ko.png') };
await page.waitForTimeout(1800);
await page.waitForSelector('#exerciseHost .opt');
const opts2 = page.locator('#exerciseHost .opt');
const n2 = await opts2.count();
for (let i = 0; i < n2; i++) {
  const t = (await opts2.nth(i).textContent()).trim();
  if (t === String(ex.reponse)) { await opts2.nth(i).click(); break; }
}
await page.waitForTimeout(200);
out.contrast.feedbackOK = await measure(['#feedback']);
out.feedbackOK = { text: (await page.locator('#feedback').textContent()).trim(), screenshot: await shot(page, 'contrast-feedback-ok.png') };

// Récompense (succès générique)
await jump(page, '1.1', 0);
await page.evaluate(() => window.EDUC_DEBUG.reward(1, false));
await page.waitForSelector('#viewReward.active');
out.contrast.reward = await measure(SEL_ALL);
out.targets.reward = await targets(['.reward-actions button']);
out.rewardScreenshot = await shot(page, 'contrast-reward.png');

// Carnet (verrouillé au départ)
await page.locator('.bottomnav button[data-view="carnet"]').click();
await page.waitForSelector('#viewCarnet.active');
out.contrast.carnet = await measure(SEL_ALL);
out.targets.carnet = await targets(['.bottomnav button']);
out.carnetScreenshot = await shot(page, 'contrast-carnet.png');

// Parent
await page.locator('.bottomnav button[data-view="parent"]').click();
await page.waitForSelector('#viewParent.active');
await page.waitForTimeout(150);
out.contrast.parent = await measure(SEL_ALL);
out.targets.parent = await targets(['.primary-btn', '.danger-btn']);
out.parentText = (await page.locator('#parentHost').innerText()).replace(/\n+/g, ' | ');
out.parentScreenshot = await shot(page, 'contrast-parent.png');

// Synthèse : tous les échecs
const fails = [];
for (const [screen, groups] of Object.entries(out.contrast)) {
  for (const [sel, arr] of Object.entries(groups)) {
    for (const m of arr) if (!m.pass) fails.push({ screen, sel, ...m });
  }
}
const tgt = [];
for (const [screen, groups] of Object.entries(out.targets)) {
  for (const [sel, arr] of Object.entries(groups)) {
    for (const m of arr) if (m.w < 24 || m.h < 24) tgt.push({ screen, sel, ...m, level: 'WCAG 2.2 2.5.8 (24px)' });
    else if (m.w < 44 || m.h < 44) tgt.push({ screen, sel, ...m, level: 'recommandation 44px' });
  }
}
out.summary = { contrastFails: fails, targetBelow44: tgt };
out.errors = { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses };
const file = writeJson('contrast.json', out);
console.log(JSON.stringify({ file, contrastFails: fails, targetBelow44: tgt, errors: out.errors }, null, 2));
await browser.close();
