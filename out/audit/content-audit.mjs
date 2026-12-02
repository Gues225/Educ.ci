import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
const dir = path.join(root, 'content', 'cp1');
const read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8').replace(/^\uFEFF/, ''));
const files = fs.readdirSync(dir).filter(f => /^obstacle-\d+\.json$/.test(f)).sort();
const obs = files.map(read).sort((a, b) => a.obstacle - b.obstacle);

const exos = [];
for (const o of obs) for (const e of o.epreuves) for (const x of e.exercices) exos.push({ o: o.obstacle, ep: e.id, ...x });

const mapRaw = fs.readFileSync(path.join(root, 'app', 'audio-map.js'), 'utf8');
const map = JSON.parse(mapRaw.match(/(?:window|self)\.EDUC_AUDIO\s*=\s*([\s\S]*);\s*$/)[1]);

const out = {};
out.counts = { obstacles: obs.length, epreuves: obs.reduce((n, o) => n + o.epreuves.length, 0), exercices: exos.length };
out.perObstacle = obs.map(o => ({ id: o.obstacle, titre: o.titre, ex: o.epreuves.reduce((n, e) => n + e.exercices.length, 0), diff: o.epreuves.flatMap(e => e.exercices.map(x => x.difficulte)) }));

// ids
out.ids = { unique: new Set(exos.map(x => x.id)).size, first: exos.slice(0, 3).map(x => x.id), last: exos.slice(-3).map(x => x.id) };

// exact duplicate prompts / duplicate answer-option sets
const byPrompt = {};
for (const x of exos) (byPrompt[x.prompt] ||= []).push(x.id);
out.dupPrompts = Object.entries(byPrompt).filter(([, v]) => v.length > 1);
const byOpts = {};
for (const x of exos) if (x.options) { const k = x.type + '|' + [...x.options].sort().join('|'); (byOpts[k] ||= []).push(x.id); }
out.dupOptionSets = Object.entries(byOpts).filter(([, v]) => v.length > 1);

// type distribution by obstacle
out.typesByObstacle = obs.map(o => ({ obstacle: o.obstacle, types: Object.fromEntries([...new Set(o.epreuves.flatMap(e => e.exercices.map(x => x.type)))].sort().map(t => [t, o.epreuves.flatMap(e => e.exercices).filter(x => x.type === t).length])) }));

// difficulty per epreuve
out.diffByEpreuve = obs.flatMap(o => o.epreuves.map(e => ({ ep: e.id, d: e.exercices.map(x => x.difficulte).join('') })));

// pairing detail
out.pairing = exos.filter(x => x.type === 'appariement').map(x => ({ id: x.id, n: x.paires.length, left: x.paires.map(p => p.gauche), right: x.paires.map(p => p.droite), shared: new Set(x.paires.map(p => p.droite)).size !== x.paires.length }));
out.pairingShared = out.pairing.filter(p => p.shared);

// drag detail
out.drag = exos.filter(x => x.type === 'glisser_deposer').map(x => ({ id: x.id, elements: x.elements, cible: x.cible, repeatedLetters: new Set(x.elements).size !== x.elements.length }));

// saisie detail
out.saisie = exos.filter(x => x.type === 'saisie_courte').map(x => ({ id: x.id, reponse: x.reponse, hasAccent: /[éèêàâçôûîïù]/.test(x.reponse), hasSpace: /\s/.test(x.reponse), upper: /[A-ZÉÈÀÂÇ]/.test(x.reponse) }));

// trace detail
out.trace = exos.filter(x => x.type === 'trace').map(x => ({ id: x.id, lettre: x.lettre }));

// audio coverage
const needed = new Set();
for (const x of exos) { if (x.audio) needed.add(x.audio); for (const k of ['syllabe_affichee', 'mot_affiche', 'phrase_affichee']) if (x[k]) needed.add(x[k]); }
out.audio = { mapKeys: Object.keys(map).length, needed: needed.size, missing: [...needed].filter(k => !map[k]), unused: Object.keys(map).filter(k => !needed.has(k)) };

// mojibake / suspicious chars
const allText = JSON.stringify(obs);
out.encoding = { replacementChar: (allText.match(/\uFFFD/g) || []).length, c3a9Mojibake: (allText.match(/Ã©|Ã¨|Ã |â€™|Â«|Â»/g) || []).length, accents: (allText.match(/[éèêàâçôûîïùÉÈÀÂÇ]/g) || []).length };
const apostrophes = {};
for (const x of exos) { const s = JSON.stringify(x); const straight = (s.match(/'/g) || []).length; const curly = (s.match(/’/g) || []).length; apostrophes.straight = (apostrophes.straight || 0) + straight; apostrophes.curly = (apostrophes.curly || 0) + curly; }
out.apostrophes = apostrophes;

// prompt lengths / empty fields
out.quality = {
  emptyPrompt: exos.filter(x => !x.prompt || !x.prompt.trim()).map(x => x.id),
  emptyIndice: exos.filter(x => x.indice !== undefined && !String(x.indice).trim()).map(x => x.id),
  veryLongPrompt: exos.filter(x => x.prompt && x.prompt.length > 90).map(x => ({ id: x.id, len: x.prompt.length, p: x.prompt })),
  duplicateWithinOptions: exos.filter(x => x.options && new Set(x.options).size !== x.options.length).map(x => x.id),
  answerNotInOptions: exos.filter(x => ['qcm_audio', 'qcm_texte', 'comptage'].includes(x.type) && !x.options?.includes(x.reponse)).map(x => x.id),
};

// sample across obstacles: 3 per obstacle, varied types
out.samples = obs.map(o => {
  const all = o.epreuves.flatMap(e => e.exercices);
  const picked = [];
  const types = ['qcm_audio', 'qcm_texte', 'appariement', 'glisser_deposer', 'saisie_courte', 'comptage', 'trace'];
  for (const t of types) { const x = all.find(y => y.type === t); if (x && picked.length < 3) picked.push(x); }
  return { obstacle: o.obstacle, titre: o.titre, competence: o.competence_fil_rouge, ex: picked };
});

console.log(JSON.stringify(out, null, 2));
