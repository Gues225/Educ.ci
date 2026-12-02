// 03-ui.mjs — clavier carte, cibles tactiles, contrastes, débordement, erreurs console.
import { launch, newContext, collect, gotoApp, reset, jump, shot, writeJson, BASE } from './lib.mjs';

const browser = await launch();
const out = { auditedAt: new Date().toISOString(), url: `${BASE}/app/index.html`, viewports: {}, keyboard: {}, screenshots: [] };

async function measure(page) {
  return page.evaluate(() => {
    // ---- débordement horizontal ----
    const iw = window.innerWidth;
    const offenders = [];
    const sels = ['.topbar', '.village', '.epreuve', '.exercise', '.reward', '.fragment-card', '.parent', '.bottomnav', '.trace-canvas', '.pair-zone', '.options', '.drag-zone', '.drop'];
    for (const sel of sels) {
      document.querySelectorAll(sel).forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return;
        if (r.right > iw + 1 || r.left < -1) offenders.push({ sel, cls: String(el.className), left: +r.left.toFixed(1), right: +r.right.toFixed(1), width: +r.width.toFixed(1) });
      });
    }
    const active = document.querySelector('.view.active');
    const overflow = {
      innerWidth: iw,
      docScrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      activeView: active ? active.id : null,
      activeViewScrollWidth: active ? active.scrollWidth : null,
      offenders,
    };

    // ---- cibles tactiles ----
    const targetSel = ['.back', '.epreuve button', '.pair-item', '.chip', '.opt', '.audio-btn', '.trace-canvas', '.submit', '.ghost-btn'];
    const targets = {};
    for (const sel of targetSel) {
      targets[sel] = [...document.querySelectorAll(sel)].filter(el => el.offsetParent !== null).map(el => {
        const r = el.getBoundingClientRect();
        return { text: (el.textContent || '').trim().slice(0, 40), w: +r.width.toFixed(1), h: +r.height.toFixed(1), disabled: !!el.disabled, tag: el.tagName, cls: String(el.className) };
      });
    }

    // ---- contrastes WCAG (couleur calculée, fond composite, opacité cumulée) ----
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
    const contrast = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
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
      const textOverBg = over(fg, bg);
      const effective = over({ ...textOverBg, a: opacity }, bg);
      const L1 = lum(effective), L2 = lum(bg);
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const size = parseFloat(cs.fontSize);
      const weight = parseInt(cs.fontWeight, 10) || 400;
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      return {
        ratio: +ratio.toFixed(2),
        required: large ? 3.0 : 4.5,
        pass: ratio >= (large ? 3.0 : 4.5),
        color: cs.color,
        background: 'rgb(' + Math.round(bg.r) + ', ' + Math.round(bg.g) + ', ' + Math.round(bg.b) + ')',
        fontSize: cs.fontSize, fontWeight: weight, opacity: +opacity.toFixed(2), large,
      };
    };
    const contrasts = {};
    for (const s of ['.topbar .stars', '.village:not(.locked) .sub', '.village:not(.locked) .badge', '.village.locked .sub', '.village.locked .name']) contrasts[s] = contrast(s);

    return { overflow, targets, contrasts };
  });
}

for (const vp of [{ w: 320, h: 568, mobile: true }, { w: 390, h: 844, mobile: true }]) {
  const ctx = await newContext(browser, { width: vp.w, height: vp.h, mobile: vp.mobile });
  const page = await ctx.newPage();
  const col = collect(page);
  await gotoApp(page);
  await reset(page);
  const key = String(vp.w);
  out.viewports[key] = { viewport: vp, screens: {}, errors: null };

  // Carte
  await page.waitForSelector('.village');
  const mapStructure = await page.evaluate(() => {
    const playable = document.querySelector('.village[role="button"]');
    return {
      villages: document.querySelectorAll('.village').length,
      playableCount: document.querySelectorAll('.village[role="button"]').length,
      role: playable ? playable.getAttribute('role') : null,
      tabIndex: playable ? playable.tabIndex : null,
      ariaLabel: playable ? playable.getAttribute('aria-label') : null,
      badge: playable ? (playable.querySelector('.badge')?.textContent || '').trim() : null,
    };
  });
  out.viewports[key].screens.map = { ...(await measure(page)), structure: mapStructure };
  out.screenshots.push(await shot(page, `ui-${vp.w}-map.png`));

  // Vue obstacle
  await page.locator('.village[role="button"]').click();
  await page.waitForSelector('#viewObstacle.active');
  out.viewports[key].screens.obstacle = await measure(page);
  out.screenshots.push(await shot(page, `ui-${vp.w}-obstacle.png`));

  // Exercices : qcm, appariement, glisser-déposer, tracé, saisie
  const screens = [
    { name: 'qcm', ep: '1.1', idx: 0, wait: '#exerciseHost .opt' },
    { name: 'pairing', ep: '1.1', idx: 4, wait: '#exerciseHost .pair-item' },
    { name: 'drag', ep: '1.5', idx: 2, wait: '#exerciseHost .chip' },
    { name: 'trace', ep: '1.1', idx: 5, wait: '#exerciseHost .trace-canvas' },
    { name: 'saisie', ep: '1.5', idx: 5, wait: '#exerciseHost input.answer' },
  ];
  for (const s of screens) {
    await jump(page, s.ep, s.idx);
    await page.waitForSelector(s.wait);
    if (s.name === 'qcm') {
      out.viewports[key].screens[s.name] = {
        ...(await measure(page)),
        audioLabel: (await page.locator('#exerciseHost .audio-label').first().textContent()).trim(),
        audioAria: await page.locator('#exerciseHost .audio-btn').first().getAttribute('aria-label'),
      };
    } else {
      out.viewports[key].screens[s.name] = await measure(page);
    }
    out.screenshots.push(await shot(page, `ui-${vp.w}-${s.name}.png`));
  }

  // Récompense (sans vidéo, pour la mise en page) puis carnet et parent
  await jump(page, '1.1', 0);
  await page.evaluate(() => window.EDUC_DEBUG.reward(1, false));
  await page.waitForSelector('#viewReward.active');
  out.viewports[key].screens.reward = await measure(page);
  out.screenshots.push(await shot(page, `ui-${vp.w}-reward.png`));

  await page.locator('.bottomnav button[data-view="carnet"]').click();
  await page.waitForSelector('#viewCarnet.active');
  out.viewports[key].screens.carnet = await measure(page);
  out.screenshots.push(await shot(page, `ui-${vp.w}-carnet.png`));

  await page.locator('.bottomnav button[data-view="parent"]').click();
  await page.waitForSelector('#viewParent.active');
  out.viewports[key].screens.parent = await measure(page);
  out.screenshots.push(await shot(page, `ui-${vp.w}-parent.png`));

  out.viewports[key].errors = { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses };
  await ctx.close();
}

// ---------- Clavier desktop 1280x800 ----------
{
  const ctx = await newContext(browser, { width: 1280, height: 800, mobile: false });
  const page = await ctx.newPage();
  const col = collect(page);
  await gotoApp(page);
  await reset(page);
  const village = page.locator('.village[role="button"]');
  await page.evaluate(() => document.body.focus());
  await page.keyboard.press('Tab');
  const firstTab = await page.evaluate(() => ({ tag: document.activeElement?.tagName, cls: String(document.activeElement?.className), role: document.activeElement?.getAttribute('role'), text: (document.activeElement?.textContent || '').trim().slice(0, 40) }));
  const enterShotBefore = await shot(page, 'keyboard-desktop-map-focus.png');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  const enterOpens = await page.locator('#viewObstacle.active').count();
  const enterShot = await shot(page, 'keyboard-desktop-enter-obstacle.png');
  if (enterOpens) {
    await page.locator('#backFromObstacle').click();
    await page.waitForSelector('#viewMap.active');
  }
  await village.focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(250);
  const spaceOpens = await page.locator('#viewObstacle.active').count();
  const spaceShot = await shot(page, 'keyboard-desktop-space-obstacle.png');
  const focusStyle = await page.evaluate(() => {
    const v = document.querySelector('.village[role="button"]');
    v.focus();
    const cs = getComputedStyle(v);
    return { outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor };
  });
  out.keyboard = {
    viewport: { width: 1280, height: 800 },
    firstTab, tabStartsOnVillage: firstTab.role === 'button' && /village/.test(firstTab.cls),
    enterOpens: !!enterOpens, spaceOpens: !!spaceOpens, focusStyle,
    screenshots: [enterShotBefore, enterShot, spaceShot],
    errors: { consoleErrors: col.consoleErrors, pageErrors: col.pageErrors, failedRequests: col.failedRequests, badResponses: col.badResponses },
  };
  await ctx.close();
}

// ---------- Synthèse ----------
const touchSpecs = ['.pair-item', '.chip', '.back', '.epreuve button'];
const touchSummary = {};
for (const sel of touchSpecs) {
  const all = [];
  for (const vp of ['320', '390']) {
    for (const [screen, m] of Object.entries(out.viewports[vp].screens)) {
      for (const t of (m.targets?.[sel] || [])) all.push({ vp, screen, ...t });
    }
  }
  touchSummary[sel] = {
    count: all.length,
    minW: all.length ? Math.min(...all.map(t => t.w)) : null,
    minH: all.length ? Math.min(...all.map(t => t.h)) : null,
    below48: all.filter(t => t.w < 48 || t.h < 48),
    samples: all.slice(0, 8),
  };
}
const contrastSummary = {};
for (const vp of ['320', '390']) {
  contrastSummary[vp] = {};
  for (const sel of ['.topbar .stars', '.village:not(.locked) .sub', '.village:not(.locked) .badge', '.village.locked .sub']) {
    contrastSummary[vp][sel] = out.viewports[vp].screens.map.contrasts[sel];
  }
}
out.touchSummary = touchSummary;
out.contrastSummary = contrastSummary;
const file = writeJson('ui.json', out);
console.log(JSON.stringify({ file, keyboard: out.keyboard, touch: Object.fromEntries(Object.entries(touchSummary).map(([k, v]) => [k, { count: v.count, minW: v.minW, minH: v.minH, below48: v.below48.length }])), contrast: contrastSummary }, null, 2));
await browser.close();
