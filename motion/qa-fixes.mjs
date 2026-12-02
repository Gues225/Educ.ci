// qa-fixes.mjs — vérifie les correctifs issus de l'audit QA (local, Chromium mobile).
// usage: node motion/qa-fixes.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png',
  '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.svg': 'image/svg+xml',
};
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.join(root, url);
  if (url.endsWith('/')) file = path.join(file, 'index.html');
  if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const localChrome = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe');
const opts = {};
if (fs.existsSync(localChrome)) opts.executablePath = localChrome;
const browser = await chromium.launch(opts);

const out = {};
const fails = [];

async function newPage(extraCtx = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: 'fr-FR', ...extraCtx,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${base}/app/index.html`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  return { context, page, errors };
}

// ---------- 1. carte : clavier + contrastes + cibles ----------
{
  const { context, page, errors } = await newPage();
  out.h1 = await page.locator('h1').count();

  const village = page.locator('.village:not(.locked)');
  out.village = await village.evaluate(el => ({ tabIndex: el.tabIndex, role: el.getAttribute('role'), label: el.getAttribute('aria-label') }));

  await village.focus();
  const focused = await page.evaluate(() => document.activeElement?.classList.contains('village'));
  await page.keyboard.press('Enter');
  await page.waitForSelector('#viewObstacle.active', { timeout: 5000 });
  out.keyboardOpensSentier = focused && await page.locator('#viewObstacle.active').count() === 1;

  const contrast = await page.evaluate(() => {
    const lum = c => {
      const [r, g, b] = c.replace(/rgba?\(|\)/g, '').split(',').slice(0, 3).map(Number).map(v => {
        v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const blend = (fg, bg) => {
      const f = fg.replace(/rgba?\(|\)/g, '').split(',').map(Number);
      const b = bg.replace(/rgba?\(|\)/g, '').split(',').map(Number);
      const a = f.length > 3 ? f[3] : 1;
      return `rgb(${f[0] * a + b[0] * (1 - a)},${f[1] * a + b[1] * (1 - a)},${f[2] * a + b[2] * (1 - a)})`;
    };
    const bgOf = el => {
      let n = el;
      while (n) {
        const c = getComputedStyle(n).backgroundColor;
        if (c && !c.includes('rgba(0, 0, 0, 0)')) return c;
        n = n.parentElement;
      }
      return 'rgb(246,238,224)';
    };
    const ratio = el => {
      const s = getComputedStyle(el);
      const bg = bgOf(el);
      const fg = s.color.startsWith('rgba') ? blend(s.color, bg) : s.color;
      const L1 = lum(fg), L2 = lum(bg);
      return Math.round(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)) * 100) / 100;
    };
    const pick = sel => { const el = document.querySelector(sel); return el ? { sel, ratio: ratio(el), size: getComputedStyle(el).fontSize } : null; };
    return ['.topbar .stars', '.village .sub', '.village .badge', '.epreuve .stars', '.bottomnav button', '.back']
      .map(pick).filter(Boolean);
  });
  out.contrast = contrast;
  for (const c of contrast) if (c.ratio < 4.5) fails.push(`contraste ${c.sel} = ${c.ratio}`);

  const targets = await page.evaluate(() => [...document.querySelectorAll('#epreuveList button, .back')]
    .filter(b => b.getBoundingClientRect().height > 0)
    .map(b => ({ t: b.textContent.trim(), h: Math.round(b.getBoundingClientRect().height) })));
  out.obstacleTargets = targets;
  for (const t of targets) if (t.h < 44) fails.push(`cible ${t.t} = ${t.h}px`);

  out.console1 = errors;
  await context.close();
}

// ---------- 2. épreuve : échec, réessai, seuil 4/6, libellé audio ----------
{
  const { context, page, errors } = await newPage();
  await page.click('.village:not(.locked)');
  await page.click('button[data-obs="1"]');
  await page.click('button[data-ep="1.1"]');

  const answerOne = async (mode) => page.evaluate((mode) => {
    const c = window.EDUC_DEBUG.current;
    const d = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle);
    const ex = d.epreuves.find(e => e.id === c.epreuve).exercices[c.index];
    const host = document.querySelector('#exerciseHost');
    if (ex.type === 'qcm_audio' || ex.type === 'qcm_texte' || ex.type === 'comptage') {
      const opts = [...host.querySelectorAll('.opt')];
      const b = mode === 'good'
        ? opts.find(x => x.textContent.trim() === ex.reponse)
        : opts.find(x => x.textContent.trim() !== ex.reponse);
      b.click(); return ex.id;
    }
    if (ex.type === 'appariement') {
      // l'appariement exige de trouver toutes les paires : on le termine toujours
      for (const p of ex.paires) {
        const left = [...host.querySelectorAll('.pair-item[data-side="L"]')].find(x => x.dataset.val === p.gauche && !x.disabled);
        if (!left) continue;
        left.click();
        const right = [...host.querySelectorAll('.pair-item[data-side="R"]')].find(x => x.dataset.val === p.droite);
        if (right) right.click();
      }
      return ex.id;
    }
    if (ex.type === 'glisser_deposer') {
      const parts = mode === 'good' ? ex.elements : [...ex.elements].reverse();
      for (const part of parts) {
        const chip = [...host.querySelectorAll('.chip')].find(c => c.textContent.trim() === part && !c.disabled);
        if (chip) chip.click();
      }
      return ex.id;
    }
    if (ex.type === 'saisie_courte') {
      const i = host.querySelector('.answer');
      i.value = mode === 'good' ? ex.reponse : 'zzz';
      i.dispatchEvent(new Event('input', { bubbles: true }));
      host.querySelector('.submit').click();
      return ex.id;
    }
    if (ex.type === 'trace') {
      const cv = host.querySelector('.trace-canvas');
      const r = cv.getBoundingClientRect();
      const ev = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true,
        clientX: r.left + x, clientY: r.top + y,
      }));
      ev('pointerdown', 20, 20); ev('pointermove', 60, 60); ev('pointerup', 60, 60);
      [...host.querySelectorAll('.submit')].find(b => /tracé/i.test(b.textContent)).click();
      return ex.id;
    }
    return null;
  }, mode);

  const step = async (mode) => {
    const before = await page.evaluate(() => window.EDUC_DEBUG.current.index);
    await answerOne(mode);
    try {
      await page.waitForFunction(b => {
        if (document.querySelector('#viewReward.active')) return true;
        return window.EDUC_DEBUG.current.index > b;
      }, before, { timeout: 12000 });
    } catch (e) {
      const st = await page.evaluate(() => ({
        index: window.EDUC_DEBUG.current.index,
        epreuve: window.EDUC_DEBUG.current.epreuve,
        progress: document.querySelector('#exerciseHost .progress')?.textContent,
        fb: document.querySelector('#feedback')?.textContent,
        reward: !!document.querySelector('#viewReward.active'),
        html: document.querySelector('#exerciseHost')?.innerHTML.slice(0, 300),
      }));
      throw new Error(`blocage mode=${mode} avant=${before} état=${JSON.stringify(st)}`);
    }
  };

  // libellé audio au premier exercice (qcm_audio, la réponse est « a »)
  out.audioLabel = await page.evaluate(() => {
    const l = document.querySelector('#exerciseHost .audio-label');
    const b = document.querySelector('#exerciseHost .audio-btn');
    return { label: l && l.textContent, aria: b && b.getAttribute('aria-label') };
  });
  if (/:\s*a$/i.test(out.audioLabel.label || '') || /:\s*a$/i.test(out.audioLabel.aria || '')) {
    fails.push('le libellé audio divulgue la réponse');
  }

  // 6 exercices faux (le tracé reste « réussi ») → 1/6
  for (let i = 0; i < 6; i++) await step('bad');
  await page.waitForSelector('#viewReward.active', { timeout: 10000 });
  out.fail = {
    titre: (await page.locator('#rewardHost h2').textContent()).trim(),
    detail: (await page.locator('#rewardHost .episode').textContent()).trim(),
    state: await page.evaluate(() => window.EDUC_DEBUG.state.obstacles[1].epreuves['1.1']),
    nextLocked: await page.evaluate(() => !window.EDUC_DEBUG.state.obstacles[1].epreuves['1.2'].unlocked),
  };
  if (out.fail.titre !== 'Presque !') fails.push('échec non détecté');
  if (out.fail.state.done) fails.push('épreuve validée malgré 1/6');
  if (out.fail.state.stars !== 0) fails.push('étoile donnée malgré 1/6');
  if (!out.fail.nextLocked) fails.push('épreuve suivante débloquée malgré échec');

  // réessai : 4/6 → 1 étoile, 1.2 débloquée
  await page.click('#rewardHost .reward-actions button');
  await page.waitForSelector('#viewExercise.active');
  out.retryProgress = await page.locator('#exerciseHost .progress').textContent();
  const plan = ['good', 'good', 'bad', 'bad', 'good', 'good'];
  for (let i = 0; i < 6; i++) await step(plan[i]);
  await page.waitForSelector('#viewReward.active', { timeout: 10000 });
  out.pass = {
    titre: (await page.locator('#rewardHost h2').textContent()).trim(),
    state: await page.evaluate(() => window.EDUC_DEBUG.state.obstacles[1].epreuves['1.1']),
    nextUnlocked: await page.evaluate(() => !!window.EDUC_DEBUG.state.obstacles[1].epreuves['1.2'].unlocked),
    starsShown: await page.locator('#rewardHost div[style*="font-size"]').first().textContent().catch(() => null),
  };
  if (out.pass.state.stars !== 1) fails.push(`4/6 devrait donner 1 étoile (obtenu ${out.pass.state.stars})`);
  if (!out.pass.state.done) fails.push('4/6 non validé');

  out.console2 = errors;
  await context.close();
}

// ---------- 3. tracé au clavier + cibles d'exercice ----------
{
  const { context, page, errors } = await newPage();
  await page.evaluate(() => window.EDUC_DEBUG.jump('1.1', 5));
  await page.waitForSelector('.trace-canvas');
  const before = await page.evaluate(() => ({
    tab: document.querySelector('.trace-canvas').tabIndex,
    disabled: [...document.querySelectorAll('#exerciseHost .submit')].find(b => /tracé/i.test(b.textContent)).disabled,
    pairs: 0,
  }));
  await page.focus('.trace-canvas');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  const after = await page.evaluate(() => ({
    disabled: [...document.querySelectorAll('#exerciseHost .submit')].find(b => /tracé/i.test(b.textContent)).disabled,
  }));
  out.traceKeyboard = { before, after };
  if (before.tab !== 0) fails.push('canvas non focusable');
  if (!before.disabled) fails.push('bouton tracé actif avant de dessiner');
  if (after.disabled) fails.push('le clavier ne débloque pas le bouton tracé');

  await page.evaluate(() => window.EDUC_DEBUG.jump('1.1', 4)); // appariement
  await page.waitForSelector('.pair-item');
  const sizes = await page.evaluate(() => [...document.querySelectorAll('.pair-item')]
    .map(b => Math.round(b.getBoundingClientRect().height)));
  out.pairHeights = [...new Set(sizes)];
  if (sizes.some(h => h < 44)) fails.push('cibles d’appariement < 44 px');

  await page.evaluate(() => window.EDUC_DEBUG.jump('1.3', 1)); // glisser-déposer
  await page.waitForSelector('.chip');
  out.chipHeights = [...new Set(await page.evaluate(() => [...document.querySelectorAll('.chip')]
    .map(b => Math.round(b.getBoundingClientRect().height))))];
  if (out.chipHeights.some(h => h < 44)) fails.push('jetons < 44 px');

  out.console3 = errors;
  await context.close();
}

// ---------- 4. quota localStorage simulé ----------
{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'fr-FR',
  });
  await context.addInitScript(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'educ_state_v1') throw new DOMException('Quota exceeded', 'QuotaExceededError');
      return orig.call(this, k, v);
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`${base}/app/index.html`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.village');
  await page.evaluate(() => window.EDUC_DEBUG.jump('1.1', 0));
  await page.evaluate(() => window.EDUC_DEBUG.save());
  await page.waitForTimeout(200);
  await page.click('.bottomnav button[data-view="parent"]');
  await page.waitForSelector('#viewParent.active');
  await page.waitForTimeout(500); // renderParent est différé de 50 ms
  const text = await page.locator('#parentHost').innerText();
  out.quota = { pageErrors: errors, warned: /Stockage de l'appareil plein/.test(text) };
  if (errors.length) fails.push(`quota : ${errors.length} erreur(s) JS non capturée(s)`);
  if (!out.quota.warned) fails.push('quota : aucun avertissement parent');
  await context.close();
}

await browser.close();
server.close();

console.log(JSON.stringify(out, null, 2));
if (fails.length) {
  console.log('\nÉCHECS :\n- ' + fails.join('\n- '));
  process.exit(1);
}
console.log('\nOK — correctifs d’audit vérifiés');
