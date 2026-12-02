// lib.mjs — harnais autonome d'audit Educ.ci (production https://educci.vercel.app)
// Ne modifie aucun fichier de l'application. Écrit uniquement dans out/audit-final/.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'C:/Users/DELL/Documents/Projet par défaut/Educ.ci';
export const OUT = path.join(ROOT, 'out', 'audit-final');
export const BASE = 'https://educci.vercel.app';
fs.mkdirSync(OUT, { recursive: true });

const req = createRequire(pathToFileURL(path.join(ROOT, 'motion', 'package.json')));
const { chromium } = req('playwright');

const CHROME = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe');

export async function launch() {
  const opts = { args: ['--autoplay-policy=no-user-gesture-required'] };
  if (fs.existsSync(CHROME)) opts.executablePath = CHROME;
  return chromium.launch(opts);
}

export async function newContext(browser, { width = 390, height = 844, mobile = true } = {}) {
  return browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: mobile,
    hasTouch: mobile,
    locale: 'fr-FR',
  });
}

export function collect(page) {
  const c = { consoleErrors: [], pageErrors: [], failedRequests: [], badResponses: [] };
  page.on('console', m => { if (m.type() === 'error') c.consoleErrors.push(m.text()); });
  page.on('pageerror', e => c.pageErrors.push(String(e)));
  page.on('requestfailed', r => {
    const err = r.failure()?.errorText || '';
    // Les médias interrompus par une navigation ne sont pas des erreurs applicatives.
    if (/\.(mp4|mp3)$/.test(r.url()) && /ERR_ABORTED/.test(err)) return;
    c.failedRequests.push({ url: r.url(), error: err });
  });
  page.on('response', r => {
    if (r.status() >= 400) c.badResponses.push({ url: r.url(), status: r.status() });
  });
  return c;
}

export async function gotoApp(page) {
  await page.goto(`${BASE}/app/index.html`, { waitUntil: 'load', timeout: 45000 });
  await page.waitForFunction(() => !!(window.EDUC_DEBUG && window.EDUC_DEBUG.DATA), null, { timeout: 20000 });
  await page.waitForSelector('.village', { timeout: 15000 });
}

export async function reset(page) {
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load', timeout: 45000 });
  await page.waitForFunction(() => !!(window.EDUC_DEBUG && window.EDUC_DEBUG.DATA), null, { timeout: 20000 });
  await page.waitForSelector('.village', { timeout: 15000 });
}

export async function state(page) { return page.evaluate(() => window.EDUC_DEBUG.state); }
export async function current(page) { return page.evaluate(() => ({ ...window.EDUC_DEBUG.current })); }
export async function totalStars(page) { return page.evaluate(() => window.EDUC_DEBUG.totalStars()); }
export async function data(page) { return page.evaluate(() => window.EDUC_DEBUG.DATA); }

export async function jump(page, epId, idx = 0) {
  await page.evaluate(([e, i]) => window.EDUC_DEBUG.jump(e, i), [epId, idx]);
  await page.waitForSelector('#viewExercise.active #exerciseHost .progress', { timeout: 10000 });
}

export async function exercise(page) {
  return page.evaluate(() => {
    const c = window.EDUC_DEBUG.current;
    const o = window.EDUC_DEBUG.DATA.obstacles.find(o => o.obstacle === c.obstacle);
    const e = o.epreuves.find(e => e.id === c.epreuve);
    return e.exercices[c.index];
  });
}

export function perms(arr) {
  if (arr.length <= 1) return [arr.slice()];
  const out = [];
  arr.forEach((v, i) => {
    const rest = arr.slice(0, i).concat(arr.slice(i + 1));
    for (const p of perms(rest)) out.push([v, ...p]);
  });
  return out;
}
export function orderForTarget(elements, target) {
  const t = String(target).replace(/\s/g, '');
  for (const p of perms(elements)) if (p.join('') === t) return p;
  return null;
}
export function wrongOrder(elements, target) {
  const t = String(target).replace(/\s/g, '');
  for (const p of perms(elements)) if (p.join('') !== t) return p;
  return null;
}

export async function waitAdvance(page, prevIndex, timeout = 9000) {
  await page.waitForFunction((prev) => {
    const c = window.EDUC_DEBUG.current;
    return c.index > prev || document.getElementById('viewReward').classList.contains('active');
  }, prevIndex, { timeout });
}

// Répond à l'exercice courant. correct=false ne fonctionne que pour les types
// où une mauvaise réponse est possible (qcm, saisie, glisser-déposer).
export async function answerCurrent(page, correct) {
  const ex = await exercise(page);
  if (ex.type === 'qcm_audio' || ex.type === 'qcm_texte' || ex.type === 'comptage') {
    const opts = page.locator('#exerciseHost .opt');
    const n = await opts.count();
    let chosen = -1;
    for (let i = 0; i < n; i++) {
      const t = (await opts.nth(i).textContent()).trim();
      if ((t === String(ex.reponse)) === !!correct) { chosen = i; break; }
    }
    if (chosen < 0) throw new Error(`Aucune option ${correct ? 'correcte' : 'fausse'} pour ${ex.id}`);
    const text = (await opts.nth(chosen).textContent()).trim();
    await opts.nth(chosen).click();
    return { type: ex.type, id: ex.id, chosen: text, correct: !!correct };
  }
  if (ex.type === 'saisie_courte') {
    const val = correct ? ex.reponse : 'zzzz';
    await page.locator('#exerciseHost input.answer').fill(val);
    await page.locator('#exerciseHost button.submit').click();
    return { type: ex.type, id: ex.id, chosen: val, correct: !!correct };
  }
  if (ex.type === 'appariement') {
    for (const p of ex.paires) {
      const ok = await page.evaluate(([l, r]) => {
        const items = [...document.querySelectorAll('#exerciseHost .pair-item')];
        const lb = items.find(x => x.dataset.side === 'L' && x.dataset.val === l && !x.disabled);
        if (!lb) return false;
        lb.click();
        const rb = items.find(x => x.dataset.side === 'R' && x.dataset.val === r && !x.disabled);
        if (!rb) return false;
        rb.click();
        return true;
      }, [p.gauche, p.droite]);
      if (!ok) throw new Error(`Appariement impossible ${ex.id} ${p.gauche}->${p.droite}`);
    }
    return { type: ex.type, id: ex.id, correct: true, forced: true };
  }
  if (ex.type === 'glisser_deposer') {
    const order = correct ? orderForTarget(ex.elements, ex.cible) : wrongOrder(ex.elements, ex.cible);
    if (!order) throw new Error(`Ordre ${correct ? 'correct' : 'faux'} introuvable ${ex.id}`);
    for (const t of order) {
      const ok = await page.evaluate((txt) => {
        const chips = [...document.querySelectorAll('#exerciseHost .chip')];
        const c = chips.find(x => !x.disabled && x.textContent === txt);
        if (!c) return false;
        c.click();
        return true;
      }, t);
      if (!ok) throw new Error(`Jeton introuvable ${ex.id} ${t}`);
    }
    return { type: ex.type, id: ex.id, order, correct: !!correct };
  }
  if (ex.type === 'trace') {
    await page.waitForFunction(() => {
      const c = document.querySelector('#exerciseHost .trace-canvas');
      return c && c.width > 0;
    }, null, { timeout: 5000 });
    const canvas = page.locator('#exerciseHost .trace-canvas');
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + 30, box.y + 40);
    await page.mouse.down();
    await page.mouse.move(box.x + 110, box.y + 100, { steps: 8 });
    await page.mouse.up();
    await page.locator('#exerciseHost .trace-actions .submit').click();
    return { type: ex.type, id: ex.id, correct: true, forced: true };
  }
  throw new Error(`Type inconnu ${ex.type}`);
}

// Joue une épreuve entière depuis l'index 0 via EDUC_DEBUG.jump.
// pattern : tableau de 6 booléens (true = bonne réponse). Les types
// appariement/trace sont forcément réussis.
export async function completeEpreuve(page, epId, pattern) {
  await jump(page, epId, 0);
  const outcomes = [];
  for (let i = 0; i < 6; i++) {
    const ex = await exercise(page);
    let want = pattern[i] !== false;
    if (ex.type === 'appariement' || ex.type === 'trace') want = true;
    await answerCurrent(page, want);
    await waitAdvance(page, i);
    outcomes.push(want);
  }
  await page.waitForSelector('#viewReward.active', { timeout: 12000 });
  return outcomes;
}

export async function reward(page) {
  return page.evaluate(() => {
    const host = document.getElementById('rewardHost');
    const h2 = host.querySelector('h2');
    const video = host.querySelector('video');
    const frag = host.querySelector('.fragment');
    const img = host.querySelector('.fragment img');
    return {
      title: h2 ? h2.textContent.trim() : null,
      text: host.innerText.replace(/\n+/g, ' | ').trim(),
      buttons: [...host.querySelectorAll('button')].map(b => b.textContent.trim()),
      stars: (() => {
        const c = window.EDUC_DEBUG.current;
        const o = window.EDUC_DEBUG.state.obstacles[c.obstacle];
        const e = o && c.epreuve ? o.epreuves[c.epreuve] : null;
        return e ? { stars: e.stars, done: e.done, attempts: e.attempts, lastScore: e.lastScore } : null;
      })(),
      video: video ? { src: video.getAttribute('src'), readyState: video.readyState, duration: video.duration, width: video.videoWidth, paused: video.paused, controls: video.controls } : null,
      fragment: frag ? { text: frag.innerText.replace(/\n+/g, ' | ').trim(), img: img ? { src: img.getAttribute('src'), naturalWidth: img.naturalWidth } : null } : null,
    };
  });
}

export async function shot(page, name, fullPage = false) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage });
  return file;
}

export function writeJson(name, obj) {
  const file = path.join(OUT, name);
  fs.writeFileSync(file, JSON.stringify(obj, null, 2), 'utf8');
  return file;
}

export function log(...args) { console.log(...args); }
