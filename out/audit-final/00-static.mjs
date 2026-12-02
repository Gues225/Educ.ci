// 00-static.mjs — empreintes production vs local, version, inventaire des données.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { BASE, writeJson } from './lib.mjs';

const ROOT = 'C:/Users/DELL/Documents/Projet par défaut/Educ.ci';
const files = ['app/app.js', 'app/style.css', 'app/sw.js', 'app/data.js', 'app/audio-map.js', 'app/index.html'];
const out = { auditedAt: new Date().toISOString(), files: [], appVersion: null, data: {} };
for (const f of files) {
  const local = fs.readFileSync(path.join(ROOT, f));
  const prod = Buffer.from(await (await fetch(`${BASE}/${f}`)).arrayBuffer());
  out.files.push({
    file: f,
    localBytes: local.length,
    prodBytes: prod.length,
    localSha256: createHash('sha256').update(local).digest('hex').toUpperCase(),
    prodSha256: createHash('sha256').update(prod).digest('hex').toUpperCase(),
    identical: local.equals(prod),
  });
}
const appjs = fs.readFileSync(path.join(ROOT, 'app/app.js'), 'utf8');
out.appVersion = (appjs.match(/APP_VERSION\s*=\s*'([^']+)'/) || [])[1] || null;

global.window = {};
eval(fs.readFileSync(path.join(ROOT, 'app/data.js'), 'utf8'));
const D = window.EDUC_DATA;
const types = {};
let exercises = 0;
const epreuves = [];
D.obstacles.forEach(o => o.epreuves.forEach(e => {
  epreuves.push(e.id);
  e.exercices.forEach(x => { exercises++; types[x.type] = (types[x.type] || 0) + 1; });
}));
out.data = { obstacles: D.obstacles.length, epreuves: epreuves.length, exercises, types, epreuveIds: epreuves };
out.fragments = D.obstacles.map(o => o.fragment || null).filter(Boolean);
out.summary = {
  allIdentical: out.files.every(f => f.identical),
  appVersion: out.appVersion,
  obstacles: out.data.obstacles, epreuves: out.data.epreuves, exercises: out.data.exercises, types,
};
const file = writeJson('static.json', out);
console.log(JSON.stringify({ file, summary: out.summary, files: out.files.map(f => ({ file: f.file, identical: f.identical, bytes: f.prodBytes, sha: f.prodSha256 })) }, null, 2));
