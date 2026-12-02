// Audit QA indépendant — cas limites et régressions sur la production.
import { chromium } from '../../motion/node_modules/playwright/index.mjs';
import path from 'node:path';
import fs from 'node:fs';

const base = 'https://educci.vercel.app';
const appUrl = `${base}/app/index.html`;
const outDir = path.resolve(import.meta.dirname);
const localChrome = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe');

const launch = async (extraArgs = []) => {
  const opts = { args: extraArgs };
  if (fs.existsSync(localChrome)) opts.executablePath = localChrome;
  return chromium.launch(opts);
};

const out = { tests: {}, erreurs: {} };
const noteErrors = (page, bucket) => {
  const rec = { console: [], page: [], failed: [], bad: [] };
  page.on('console', m => { if (m.type() === 'error') rec.console.push(m.text()); });
  page.on('pageerror', e => rec.page.push(String(e)));
  page.on('requestfailed', r => {
    const t = r.failure()?.errorText || '';
    if (t === 'net::ERR_ABORTED' && /\.(mp3|mp4)$/.test(r.url())) return;
    rec.failed.push(`${r.url()} — ${t}`);
  });
  page.on('response', r => { if (r.status() >= 400) rec.bad.push(`${r.status()} ${r.url()}`); });
  out.erreurs[bucket] = rec;
  return rec;
};

const freshPage = async (browser, opts = {}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-FR', ...opts,
  });
  const page = await context.newPage();
  noteErrors(page, `ctx${Object.keys(out.erreurs).length}`);
  await page.goto(appUrl, { waitUntil: 'networkidle', timeout: 60000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
  return { context, page };
};

const jump = async (page, ep, idx = 0) => {
  await page.evaluate(([e, i]) => window.EDUC_DEBUG.jump(e, i), [ep, idx]);
  await page.waitForSelector('#viewExercise.active');
  await page.waitForTimeout(120);
};
const epState = (page, obs, ep) => page.evaluate(([o, e]) => window.EDUC_DEBUG.state.obstacles[o].epreuves[e], [obs, ep]);

const waitProgress = async (page, n, total) => {
  await page.waitForFunction(({ n, total }) => {
    if (document.querySelector('#viewReward.active')) return true;
    const p = document.querySelector('#exerciseHost .progress');
    return p && p.textContent.trim() === `Exercice ${n} / ${total}`;
  }, { n, total }, { timeout: 15000 });
};

let browser = await launch();
let { context, page } = await freshPage(browser);

/* ---------- 1. cibles tactiles et débordement, sur les 150 exercices ---------- */
out.tests.cibles = {};
for (const width of [320, 390, 768]) {
  await page.setViewportSize({ width, height: 844 });
  out.tests.cibles[width] = await page.evaluate(async () => {
    // neutralise audio/TTS pendant la boucle de mesure
    const realPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
    const realSpeak = window.speechSynthesis && window.speechSynthesis.speak;
    if (window.speechSynthesis) window.speechSynthesis.speak = () => {};
    const small = [], overflow = [], perType = {};
    const D = window.EDUC_DEBUG.DATA;
    for (const o of D.obstacles) {
      for (const e of o.epreuves) {
        for (let i = 0; i < e.exercices.length; i++) {
          const ex = e.exercices[i];
          window.EDUC_DEBUG.jump(e.id, i);
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          const host = document.querySelector('#exerciseHost');
          const targets = [...host.querySelectorAll('button, input, canvas, [role="button"]')]
            .filter(x => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
          for (const t of targets) {
            const r = t.getBoundingClientRect();
            if (Math.round(r.width) < 48 || Math.round(r.height) < 48) {
              small.push({ id: ex.id, type: ex.type, tag: t.tagName, cls: t.className, w: Math.round(r.width), h: Math.round(r.height) });
              perType[ex.type] = (perType[ex.type] || 0) + 1;
            }
          }
          const sw = document.documentElement.scrollWidth, iw = window.innerWidth;
          if (sw > iw) overflow.push({ id: ex.id, type: ex.type, scrollWidth: sw, innerWidth: iw });
        }
      }
    }
    HTMLMediaElement.prototype.play = realPlay;
    if (window.speechSynthesis && realSpeak) window.speechSynthesis.speak = realSpeak;
    return {
      nbExercices: D.obstacles.reduce((n, o) => n + o.epreuves.reduce((m, e) => m + e.exercices.length, 0), 0),
      nbCiblesSous48: small.length, parType: perType,
      exemples: small.slice(0, 12), exercicesConcernes: [...new Set(small.map(s => s.id))].length,
      debordements: overflow,
    };
  });
}
await page.setViewportSize({ width: 390, height: 844 });

/* ---------- 2. pollution des résultats en appariement ---------- */
await jump(page, '1.1', 4);
out.tests.appariement = await page.evaluate(async () => {
  const ex = window.EDUC_DEBUG.DATA.obstacles[0].epreuves[0].exercices[4];
  const host = document.querySelector('#exerciseHost');
  const click = (side, val) => {
    const b = [...host.querySelectorAll(`.pair-item[data-side="${side}"]`)].find(x => x.dataset.val === val);
    if (!b) return false; b.click(); return true;
  };
  // 4 erreurs volontaires
  const wrongRight = ex.paires.map(p => p.droite).find(d => d !== ex.paires[0].droite);
  for (let i = 0; i < 4; i++) { click('L', ex.paires[0].gauche); click('R', wrongRight); }
  const resApresErreurs = [...window.EDUC_DEBUG.current.results];
  // puis on résout tout
  for (const p of ex.paires) { click('L', p.gauche); click('R', p.droite); }
  return { paires: ex.paires.length, resApresErreurs, feedback: document.querySelector('#feedback').textContent };
});
// termine l'épreuve (exercice 6 = tracé)
await page.waitForFunction(() => /Exercice 6 \/ 6/.test(document.querySelector('#exerciseHost .progress')?.textContent || ''), null, { timeout: 8000 });
await page.evaluate(() => {
  const cv = document.querySelector('.trace-canvas');
  const r = cv.getBoundingClientRect();
  const ev = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: r.left + x, clientY: r.top + y }));
  ev('pointerdown', 20, 20); ev('pointerup', 20, 20);
  [...document.querySelectorAll('#exerciseHost .submit')].find(b => /tracé/i.test(b.textContent)).click();
});
await page.waitForSelector('#viewReward.active', { timeout: 15000 });
out.tests.appariement.etatFinal = await epState(page, 1, '1.1');
out.tests.appariement.historique = await page.evaluate(() => window.EDUC_DEBUG.state.meta.history.slice(-1)[0]);
out.tests.appariement.etoilesAffichees = await page.locator('#rewardHost').innerText();

/* ---------- 3. Recommencer pendant le délai de validation ---------- */
await page.click('#rewardHost .reward-actions button');
await page.waitForSelector('#viewObstacle.active');
await jump(page, '1.3', 1);
out.tests.recommencer = await page.evaluate(async () => {
  const ex = window.EDUC_DEBUG.DATA.obstacles[0].epreuves.find(e => e.id === '1.3').exercices[1];
  const host = document.querySelector('#exerciseHost');
  const chips = () => [...host.querySelectorAll('.chip')];
  const clickChip = (t) => { const c = chips().find(x => x.textContent === t && !x.disabled); if (!c) return false; c.click(); return true; };
  const wrong = [...ex.elements].reverse();
  const wrongOk = wrong.every(clickChip);
  const joined = wrong.join('');
  await new Promise(r => setTimeout(r, 120));
  const again = [...host.querySelectorAll('button')].find(b => b.textContent.trim() === 'Recommencer');
  again.click();
  const resetOk = [...ex.elements].every(clickChip);
  return { ex: ex.id, elements: ex.elements, cible: ex.cible, wrong, joined, wrongOk, resetOk, resultsAfterCorrect: [...window.EDUC_DEBUG.current.results], progressApresCorrect: document.querySelector('#exerciseHost .progress')?.textContent };
});
await page.waitForTimeout(2600);
out.tests.recommencer.apres2600ms = await page.evaluate(() => ({
  index: window.EDUC_DEBUG.current.index,
  progress: document.querySelector('#exerciseHost .progress')?.textContent || null,
  vueReward: document.querySelector('#viewReward.active') ? document.querySelector('#rewardHost').innerText.slice(0, 120) : null,
  results: window.EDUC_DEBUG.current.results,
}));

/* ---------- 4. tracé sans dessin ---------- */
await jump(page, '1.1', 5);
out.tests.trace = await page.evaluate(async () => {
  const cv = document.querySelector('.trace-canvas');
  const btn = [...document.querySelectorAll('#exerciseHost .submit')].find(b => /tracé/i.test(b.textContent));
  const initial = { disabled: btn.disabled };
  const r = cv.getBoundingClientRect();
  cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 2, pointerType: 'touch', isPrimary: true, clientX: r.left + 5, clientY: r.top + 5 }));
  cv.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 2, pointerType: 'touch', isPrimary: true, clientX: r.left + 5, clientY: r.top + 5 }));
  const apresSimpleToucher = { disabled: btn.disabled };
  btn.click();
  return { initial, apresSimpleToucher, feedback: document.querySelector('#feedback').textContent, results: [...window.EDUC_DEBUG.current.results] };
});
await page.waitForTimeout(1200);
out.tests.trace.vueApres = await page.evaluate(() => ({ reward: document.querySelector('#viewReward.active'), progress: document.querySelector('#exerciseHost .progress')?.textContent || null }));

/* ---------- 5. saisie : casse / espaces ---------- */
await page.click('#rewardHost .reward-actions button').catch(() => {});
await page.waitForTimeout(300);
out.tests.saisie = {};
for (const [label, value] of [['MAMAN', 'MAMAN'], ['espaces', '  maman  '], ['faute', 'mamman']]) {
  await jump(page, '3.4', 4);
  await page.fill('#exerciseHost .answer', value);
  await page.click('#exerciseHost .submit');
  out.tests.saisie[label] = await page.evaluate(() => ({
    feedback: document.querySelector('#feedback').textContent,
    cls: document.querySelector('#feedback').className,
    results: [...window.EDUC_DEBUG.current.results],
  }));
  await page.waitForTimeout(1800);
  await page.evaluate(() => { if (document.querySelector('#viewReward.active')) document.querySelector('#rewardHost .reward-actions button')?.click(); });
}

/* ---------- 6. épreuve entièrement ratée : étoiles et déblocage ---------- */
await page.reload({ waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await jump(page, '1.5', 0);
out.tests.toutFaux = { reponses: [] };
for (let i = 0; i < 6; i++) {
  const info = await page.evaluate(() => {
    const c = window.EDUC_DEBUG.current;
    const ex = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle).epreuves.find(e => e.id === c.epreuve).exercices[c.index];
    const host = document.querySelector('#exerciseHost');
    const clickWrongOpt = () => {
      const b = [...host.querySelectorAll('.opt')].find(x => x.textContent.trim() !== ex.reponse);
      if (!b) return false; b.click(); return true;
    };
    if (ex.type === 'qcm_audio' || ex.type === 'qcm_texte' || ex.type === 'comptage') return { id: ex.id, type: ex.type, action: clickWrongOpt() };
    if (ex.type === 'glisser_deposer') {
      const wrong = [...ex.elements].reverse();
      for (const t of wrong) { const c2 = [...host.querySelectorAll('.chip')].find(x => x.textContent === t && !x.disabled); if (c2) c2.click(); }
      return { id: ex.id, type: ex.type, action: wrong.join('') !== ex.cible.replace(/\s/g, ''), wrong };
    }
    if (ex.type === 'saisie_courte') {
      document.querySelector('#exerciseHost .answer').value = 'zzz';
      document.querySelector('#exerciseHost .submit').click();
      return { id: ex.id, type: ex.type, action: true };
    }
    return { id: ex.id, type: ex.type, action: null };
  });
  out.tests.toutFaux.reponses.push(info);
  await page.waitForTimeout(2000);
  if (await page.locator('#viewReward.active').count()) break;
}
out.tests.toutFaux.etat1_5 = await epState(page, 1, '1.5');
out.tests.toutFaux.etat2_1 = await epState(page, 2, '2.1');
out.tests.toutFaux.historique = await page.evaluate(() => window.EDUC_DEBUG.state.meta.history.slice(-1)[0]);
out.tests.toutFaux.rewardTexte = await page.locator('#viewReward.active #rewardHost').innerText().catch(() => null);

/* ---------- 7. rechargement en cours d'épreuve ---------- */
await page.reload({ waitUntil: 'networkidle' });
await jump(page, '1.2', 0);
await page.waitForTimeout(200);
await page.evaluate(() => { const ex = window.EDUC_DEBUG.DATA.obstacles[0].epreuves.find(e => e.id === '1.2').exercices[0]; document.querySelectorAll('#exerciseHost .opt').forEach(b => { if (b.textContent.trim() === ex.reponse) b.click(); }); });
await waitProgress(page, 2, 6).catch(() => {});
out.tests.reloadEpreuve = { avant: await page.evaluate(() => ({ progress: document.querySelector('#exerciseHost .progress')?.textContent, stars: window.EDUC_DEBUG.state.obstacles[1].epreuves['1.2'].stars })) };
await page.reload({ waitUntil: 'networkidle' });
out.tests.reloadEpreuve.apres = await page.evaluate(() => ({
  vueCarte: !!document.querySelector('#viewMap.active'),
  villages: document.querySelectorAll('.village').length,
  stars12: window.EDUC_DEBUG.state.obstacles[1].epreuves['1.2'].stars,
  done12: window.EDUC_DEBUG.state.obstacles[1].epreuves['1.2'].done,
  current: window.EDUC_DEBUG.current,
}));

/* ---------- 8. localStorage corrompu puis ancien format ---------- */
out.tests.storage = {};
await page.evaluate(() => localStorage.setItem('educ_state_v1', '"{bad'));
await page.reload({ waitUntil: 'networkidle' });
out.tests.storage.corrompu = await page.evaluate(() => ({
  villages: document.querySelectorAll('.village').length,
  stars: window.EDUC_DEBUG.totalStars(),
  raw: localStorage.getItem('educ_state_v1').slice(0, 40),
  parse: (() => { try { JSON.parse(localStorage.getItem('educ_state_v1')); return 'ok'; } catch (e) { return 'ko'; } })(),
}));
await page.evaluate(() => localStorage.setItem('educ_state_v1', JSON.stringify({ obstacles: { 1: { epreuves: { '1.1': { stars: 2, done: true } }, done: false, unlocked: true } }, meta: { sessions: 3 } })));
await page.reload({ waitUntil: 'networkidle' });
out.tests.storage.ancienFormat = await page.evaluate(() => ({
  stars: window.EDUC_DEBUG.totalStars(),
  e11: window.EDUC_DEBUG.state.obstacles[1].epreuves['1.1'],
  sessions: window.EDUC_DEBUG.state.meta.sessions,
  villages: document.querySelectorAll('.village').length,
}));

/* ---------- 9. quota localStorage plein ---------- */
await page.evaluate(() => { Storage.prototype.setItem = function () { throw new DOMException('Quota exceeded', 'QuotaExceededError'); }; });
await jump(page, '1.5', 5);
await page.fill('#exerciseHost .answer', 'zzz');
await page.click('#exerciseHost .submit');
await page.waitForTimeout(2600);
out.tests.quota = await page.evaluate(() => ({
  vueReward: !!document.querySelector('#viewReward.active'),
  vueExercise: !!document.querySelector('#viewExercise.active'),
  feedback: document.querySelector('#feedback')?.textContent || null,
  progress: document.querySelector('#exerciseHost .progress')?.textContent || null,
}));
out.tests.quota.erreurs = out.erreurs[Object.keys(out.erreurs).pop()];

/* ---------- 10. double clic sur une option ---------- */
await page.reload({ waitUntil: 'networkidle' });
await jump(page, '1.1', 0);
out.tests.doubleClic = await page.evaluate(() => {
  const ex = window.EDUC_DEBUG.DATA.obstacles[0].epreuves[0].exercices[0];
  const b = [...document.querySelectorAll('#exerciseHost .opt')].find(x => x.textContent.trim() === ex.reponse);
  b.click(); b.click(); b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  return { results: [...window.EDUC_DEBUG.current.results], desactives: [...document.querySelectorAll('#exerciseHost .opt')].every(x => x.disabled) };
});

/* ---------- 11. retour arrière depuis une épreuve ---------- */
await page.reload({ waitUntil: 'networkidle' });
await jump(page, '1.2', 0);
await page.click('#backFromExercise');
await page.waitForSelector('#viewObstacle.active');
const retour = { vueObstacle: true, boutons: await page.locator('#viewObstacle button[data-ep]').count() };
await page.click('button[data-ep="1.2"]');
await page.waitForSelector('#viewExercise.active');
retour.reprise = await page.evaluate(() => document.querySelector('#exerciseHost .progress')?.textContent);
out.tests.retour = retour;

/* ---------- 12. contraste ---------- */
out.tests.contraste = {};
const contrastScan = async () => page.evaluate(() => {
  const parse = (s) => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }; };
  const comp = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const bgOf = (el) => { let cur = el; while (cur && cur !== document.documentElement) { const c = parse(getComputedStyle(cur).backgroundColor); if (c && c.a > 0) return c.a < 1 ? comp(c, { r: 246, g: 238, b: 224, a: 1 }) : c; cur = cur.parentElement; } return { r: 246, g: 238, b: 224, a: 1 }; };
  const seen = new Map();
  for (const el of document.querySelectorAll('body *')) {
    const txt = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('');
    if (!txt) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const fg0 = parse(cs.color); if (!fg0) continue;
    const bg = bgOf(el); const fg = fg0.a < 1 ? comp(fg0, bg) : fg0;
    const l1 = lum(fg), l2 = lum(bg); const ratio = (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05);
    const size = parseFloat(cs.fontSize); const bold = Number(cs.fontWeight) >= 700;
    const large = size >= 24 || (bold && size >= 18.66);
    const need = large ? 3 : 4.5;
    if (ratio < need) {
      const key = `${el.className || el.tagName}|${Math.round(size)}|${cs.color}|${txt.slice(0, 22)}`;
      if (!seen.has(key)) seen.set(key, { tag: el.tagName, cls: String(el.className).slice(0, 40), text: txt.slice(0, 40), size: Math.round(size), bold, ratio: Math.round(ratio * 100) / 100, need });
    }
  }
  return [...seen.values()];
});
await page.reload({ waitUntil: 'networkidle' });
out.tests.contraste.carte = await contrastScan();
await jump(page, '1.1', 0);
out.tests.contraste.qcm = await contrastScan();
await page.evaluate(() => { const ex = window.EDUC_DEBUG.DATA.obstacles[0].epreuves[0].exercices[0]; const b = [...document.querySelectorAll('#exerciseHost .opt')].find(x => x.textContent.trim() !== ex.reponse); b.click(); });
await page.waitForTimeout(150);
out.tests.contraste.qcmErreur = await contrastScan();
await page.reload({ waitUntil: 'networkidle' });
await jump(page, '1.1', 4);
out.tests.contraste.appariement = await contrastScan();

/* ---------- 13. audio : autoplay bloqué, repli TTS, lecture au clic ---------- */
await browser.close();
browser = await launch(['--autoplay-policy=document-user-activation-required']);
context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'fr-FR' });
page = await context.newPage();
noteErrors(page, 'audio');
await context.addInitScript(() => {
  window.__tts = [];
  window.__audio = [];
  try {
    const proto = SpeechSynthesis.prototype;
    const real = proto.speak;
    proto.speak = function (u) { window.__tts.push({ text: u.text, lang: u.lang }); return real.call(this, u); };
  } catch (e) { window.__ttsErr = String(e); }
  const OrigAudio = window.Audio;
  window.Audio = class extends OrigAudio {
    constructor(src) {
      super(src);
      window.__audio.push({ src: String(src), events: [] });
      this.addEventListener('playing', () => window.__audio[window.__audio.length - 1].events.push('playing'));
      this.addEventListener('error', () => window.__audio[window.__audio.length - 1].events.push('error'));
      this.addEventListener('abort', () => window.__audio[window.__audio.length - 1].events.push('abort'));
    }
  };
});
await page.goto(appUrl, { waitUntil: 'networkidle', timeout: 60000 });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.evaluate(() => { window.__tts.length = 0; window.__audio.length = 0; });
await page.evaluate(() => window.EDUC_DEBUG.jump('1.1', 0));
await page.waitForTimeout(2200);
out.tests.audio = { auto: await page.evaluate(() => ({ tts: [...window.__tts], audio: window.__audio.map(a => ({ src: a.src.split('/').pop(), events: a.events })) })) };
await page.evaluate(() => { window.__tts.length = 0; window.__audio.length = 0; });
await page.click('#exerciseHost .audio-btn');
await page.waitForTimeout(1800);
out.tests.audio.apresClic = await page.evaluate(() => ({ tts: [...window.__tts], audio: window.__audio.map(a => ({ src: a.src.split('/').pop(), events: a.events, currentTime: (() => { try { return null; } catch (e) { return null; } })() })) }));

/* ---------- 14. premier chargement hors-ligne sans cache ---------- */
const offlineCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const offlinePage = await offlineCtx.newPage();
await offlineCtx.setOffline(true);
try {
  await offlinePage.goto(appUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
  out.tests.premierHorsLigne = { ok: true, url: offlinePage.url(), texte: (await offlinePage.locator('body').innerText().catch(() => '')).slice(0, 160) };
} catch (e) {
  out.tests.premierHorsLigne = { ok: false, error: String(e).slice(0, 200) };
}
await offlineCtx.setOffline(false);

/* ---------- 15. en-têtes HTTP et ressources ---------- */
const reqCtx = await browser.newContext();
const rq = reqCtx.request;
const checks = ['/', '/app/index.html', '/app/app.js', '/app/data.js', '/app/style.css', '/app/sw.js', '/app/manifest.webmanifest', '/favicon.ico', '/robots.txt', '/app/audio/a-86f7e4.mp3', '/out/02-conte-ep01.mp4'];
out.tests.http = {};
for (const p of checks) {
  try {
    const r = await rq.get(base + p, { maxRedirects: 0 });
    out.tests.http[p] = { status: r.status(), location: r.headers()['location'] || null, cache: r.headers()['cache-control'] || null, type: r.headers()['content-type'] || null, csp: r.headers()['content-security-policy'] || null, xcto: r.headers()['x-content-type-options'] || null, frame: r.headers()['x-frame-options'] || null, nosniff: r.headers()['x-content-type-options'] || null };
  } catch (e) { out.tests.http[p] = { error: String(e).slice(0, 120) }; }
}

fs.writeFileSync(path.join(outDir, 'edge-audit.json'), JSON.stringify(out, null, 2), 'utf8');
console.log(JSON.stringify(out, null, 2).slice(0, 30000));
await browser.close();
