// build-data.mjs — assemble app/data.js depuis content/cp1/*.json
// usage: node tools/build-data.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const contentDir = path.join(root, 'content', 'cp1');
const outFile = path.join(root, 'app', 'data.js');

const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));

const files = fs.readdirSync(contentDir)
  .filter(f => /^obstacle-\d+\.json$/.test(f))
  .sort();

if (!files.length) {
  console.error('Aucun fichier obstacle-*.json dans content/cp1');
  process.exit(1);
}

const obstacles = files.map(f => readJson(path.join(contentDir, f)));
obstacles.sort((a, b) => a.obstacle - b.obstacle);

// garde-fous minimaux : le validateur complet est tools/validate.mjs
for (const o of obstacles) {
  if (!o.obstacle || !Array.isArray(o.epreuves)) {
    console.error('Obstacle invalide :', o.obstacle);
    process.exit(1);
  }
  o.nb_epreuves = o.epreuves.length;
  o.nb_exercices = o.epreuves.reduce((n, e) => n + e.exercices.length, 0);
}

const data = { palier: 'CP1', obstacles };
const js = 'window.EDUC_DATA = ' + JSON.stringify(data) + ';\n';
fs.writeFileSync(outFile, js, 'utf8');

const exos = obstacles.reduce((n, o) => n + o.nb_exercices, 0);
const epr = obstacles.reduce((n, o) => n + o.nb_epreuves, 0);
console.log(`app/data.js : ${obstacles.length} obstacles, ${epr} épreuves, ${exos} exercices, ${(js.length / 1024).toFixed(1)} Ko`);
