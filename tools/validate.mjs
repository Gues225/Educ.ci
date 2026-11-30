// validate.mjs — contrôle d'intégrité du projet Educ.ci
// usage: node tools/validate.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const errors = [];
const warnings = [];
const ok = [];

const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
const exists = p => fs.existsSync(path.join(root, p));

/* ---------- 1. contenu ---------- */
const contentDir = path.join(root, 'content', 'cp1');
const files = fs.readdirSync(contentDir).filter(f => /^obstacle-\d+\.json$/.test(f)).sort();
const obstacles = files.map(f => readJson(path.join(contentDir, f))).sort((a, b) => a.obstacle - b.obstacle);

if (obstacles.length !== 5) errors.push(`5 obstacles attendus, ${obstacles.length} trouvés`);
else ok.push('5 obstacles');

const ids = new Set();
let exoCount = 0;
let eprCount = 0;
const types = new Set();
const audioKeys = new Set();
const stimulusKeys = new Set();

for (const o of obstacles) {
  if (o.palier !== 'CP1') errors.push(`Obstacle ${o.obstacle} : palier ${o.palier} au lieu de CP1`);
  if (o.epreuves.length !== 5) errors.push(`Obstacle ${o.obstacle} : ${o.epreuves.length} épreuves au lieu de 5`);
  if (o.nb_exercices !== 30) errors.push(`Obstacle ${o.obstacle} : nb_exercices=${o.nb_exercices} au lieu de 30`);
  eprCount += o.epreuves.length;

  for (const e of o.epreuves) {
    if (!/^\d+\.\d+$/.test(e.id)) errors.push(`Épreuve id invalide : ${e.id}`);
    if (e.exercices.length !== 6) errors.push(`Épreuve ${e.id} : ${e.exercices.length} exercices au lieu de 6`);
    if (!e.titre) errors.push(`Épreuve ${e.id} sans titre`);

    for (const x of e.exercices) {
      exoCount++;
      types.add(x.type);
      if (!x.id || ids.has(x.id)) errors.push(`Exercice id dupliqué/manquant : ${x.id}`);
      ids.add(x.id);
      if (!x.id.startsWith(e.id + '.')) errors.push(`Exercice ${x.id} hors de l'épreuve ${e.id}`);
      if (!x.prompt) errors.push(`Exercice ${x.id} sans prompt`);
      if (!Number.isInteger(x.difficulte) || x.difficulte < 1 || x.difficulte > 3) {
        errors.push(`Exercice ${x.id} : difficulté invalide`);
      }
      if (x.audio) audioKeys.add(x.audio);
      for (const k of ['syllabe_affichee', 'mot_affiche', 'phrase_affichee']) if (x[k]) stimulusKeys.add(x[k]);

      if (['qcm_audio', 'qcm_texte', 'comptage'].includes(x.type)) {
        if (!Array.isArray(x.options) || x.options.length < 2) errors.push(`Exercice ${x.id} : options manquantes`);
        else if (!x.options.includes(x.reponse)) errors.push(`Exercice ${x.id} : réponse absente des options`);
        if (new Set(x.options).size !== x.options.length) errors.push(`Exercice ${x.id} : options dupliquées`);
      }
      if (x.type === 'appariement') {
        if (!Array.isArray(x.paires) || x.paires.length < 2) errors.push(`Exercice ${x.id} : paires manquantes`);
        else {
          const g = x.paires.map(p => p.gauche);
          // la colonne droite peut être partagée (plusieurs mots → un même son)
          if (new Set(g).size !== g.length) errors.push(`Exercice ${x.id} : colonne gauche dupliquée`);
          if (x.paires.some(p => !p.gauche || !p.droite)) errors.push(`Exercice ${x.id} : paire incomplète`);
        }
      }
      if (x.type === 'glisser_deposer') {
        if (!Array.isArray(x.elements) || !x.cible) errors.push(`Exercice ${x.id} : glisser-déposer incomplet`);
        else if (x.elements.join('') !== x.cible.replace(/\s/g, '')) {
          errors.push(`Exercice ${x.id} : éléments (${x.elements.join('+')}) ≠ cible (${x.cible})`);
        }
      }
      if (x.type === 'saisie_courte' && !x.reponse) errors.push(`Exercice ${x.id} : saisie sans réponse`);
      if (x.type === 'trace' && !x.lettre) errors.push(`Exercice ${x.id} : tracé sans lettre`);
    }
  }
}

if (exoCount !== 150) errors.push(`150 exercices attendus, ${exoCount} trouvés`);
else ok.push('150 exercices');
if (eprCount !== 25) errors.push(`25 épreuves attendues, ${eprCount} trouvées`);
else ok.push('25 épreuves');
if (ids.size !== 150) errors.push(`IDs uniques : ${ids.size}/150`);

const expectedTypes = ['qcm_audio', 'qcm_texte', 'appariement', 'glisser_deposer', 'saisie_courte', 'comptage', 'trace'];
for (const t of expectedTypes) if (!types.has(t)) errors.push(`Type d'exercice absent : ${t}`);
ok.push(`7 types d'exercices (${[...types].sort().join(', ')})`);

/* ---------- 2. data.js synchronisé ---------- */
const dataPath = path.join(root, 'app', 'data.js');
if (!fs.existsSync(dataPath)) errors.push('app/data.js manquant');
else {
  const raw = fs.readFileSync(dataPath, 'utf8');
  const m = raw.match(/window\.EDUC_DATA\s*=\s*([\s\S]*);\s*$/);
  if (!m) errors.push('app/data.js : format inattendu');
  else {
    const embedded = JSON.parse(m[1]);
    const expected = { palier: 'CP1', obstacles: obstacles.map(o => ({ ...o })) };
    // nb_epreuves / nb_exercices sont recalculés par build-data
    for (const o of expected.obstacles) {
      o.nb_epreuves = o.epreuves.length;
      o.nb_exercices = o.epreuves.reduce((n, e) => n + e.exercices.length, 0);
    }
    if (JSON.stringify(embedded) !== JSON.stringify(expected)) {
      errors.push('app/data.js n’est pas synchronisé avec content/cp1 (lancer node tools/build-data.mjs)');
    } else ok.push('app/data.js synchronisé');
  }
}

/* ---------- 3. fichiers livrables ---------- */
const required = [
  'index.html', 'vercel.json', 'README.md', 'SPEC.md', 'TEST-PROTOCOL.md',
  'app/index.html', 'app/app.js', 'app/style.css', 'app/data.js', 'app/sw.js', 'app/manifest.webmanifest',
  'app/icon-192.png', 'app/icon-512.png',
  'out/01-pitch.mp4',
  'out/02-conte-ep01.mp4', 'out/02-conte-ep02.mp4', 'out/02-conte-ep03.mp4',
  'out/02-conte-ep04.mp4', 'out/02-conte-ep05.mp4',
  'out/posters/01-pitch.png',
  'out/posters/02-conte-ep01.png', 'out/posters/02-conte-ep02.png',
  'out/posters/02-conte-ep03.png', 'out/posters/02-conte-ep04.png',
  'out/posters/02-conte-ep05.png',
];
for (const f of required) if (!exists(f)) errors.push(`Fichier livrable manquant : ${f}`);
if (!errors.some(e => e.includes('Fichier livrable manquant'))) ok.push('livrables présents');

/* ---------- 4. médias audio ---------- */
const mapPath = path.join(root, 'app', 'audio-map.js');
if (!fs.existsSync(mapPath)) {
  warnings.push('app/audio-map.js absent : l’app utilisera uniquement la synthèse vocale');
} else {
  const raw = fs.readFileSync(mapPath, 'utf8');
  const m = raw.match(/(?:window|self)\.EDUC_AUDIO\s*=\s*([\s\S]*);\s*$/);
  const map = m ? JSON.parse(m[1]) : null;
  if (!map) errors.push('app/audio-map.js : format inattendu');
  else {
    const all = new Set([...audioKeys, ...stimulusKeys]);
    const missing = [...all].filter(k => !map[k]);
    if (missing.length) errors.push(`Clips audio manquants : ${missing.join(' | ')}`);
    const broken = Object.entries(map).filter(([, src]) => !fs.existsSync(path.join(root, 'app', src)));
    if (broken.length) errors.push(`Fichiers audio introuvables : ${broken.map(([k]) => k).join(' | ')}`);
    if (!missing.length && !broken.length) ok.push(`${all.size} clips audio couverts`);
  }
}

/* ---------- 5. service worker ---------- */
const sw = fs.readFileSync(path.join(root, 'app', 'sw.js'), 'utf8');
if (/^\s*EOF\s*$/m.test(sw)) errors.push('app/sw.js contient une ligne parasite « EOF »');
if (!sw.includes('audio-map.js')) warnings.push('app/sw.js ne précache pas audio-map.js');

/* ---------- rapport ---------- */
console.log('\n=== Educ.ci — validation ===\n');
for (const o of ok) console.log('  OK   ' + o);
for (const w of warnings) console.log('  WARN ' + w);
for (const e of errors) console.log('  FAIL ' + e);
console.log('');
if (errors.length) {
  console.log(`${errors.length} erreur(s), ${warnings.length} avertissement(s)`);
  process.exit(1);
}
console.log(`Projet valide — ${warnings.length} avertissement(s)`);
