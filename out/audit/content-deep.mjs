import fs from 'node:fs';

const obstacles = [];
for (let i = 1; i <= 5; i++) {
  obstacles.push(JSON.parse(fs.readFileSync(`content/cp1/obstacle-0${i}.json`, 'utf8').replace(/^\uFEFF/, '')));
}

const all = [];
for (const o of obstacles) for (const e of o.epreuves) for (const x of e.exercices) all.push({ ...x, obs: o.obstacle, ep: e.id });

const qcm = all.filter(x => ['qcm_audio', 'qcm_texte', 'comptage'].includes(x.type));
const idxDist = {};
for (const x of qcm) {
  const i = x.options.findIndex(o => String(o).trim().toLowerCase() === String(x.reponse).trim().toLowerCase());
  idxDist[i] = (idxDist[i] || 0) + 1;
}
const pair = all.filter(x => x.type === 'appariement');
const pairInfo = pair.map(x => {
  const rights = x.paires.map(p => p.droite);
  const uniq = [...new Set(rights)];
  return { id: x.id, paires: x.paires.length, uniqDroite: uniq.length, toutesMemeDroite: uniq.length === 1, ratio: +(uniq.length / x.paires.length).toFixed(2) };
});
const diff = {};
for (const x of all) {
  const k = `${x.obs}-d${x.difficulte}`;
  diff[k] = (diff[k] || 0) + 1;
}
const byType = {};
for (const x of all) byType[x.type] = (byType[x.type] || 0) + 1;

const promptCounts = {};
for (const x of all) promptCounts[x.prompt] = (promptCounts[x.prompt] || 0) + 1;
const repeatedPrompts = Object.entries(promptCounts).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]);

const fullSigs = {};
for (const x of all) {
  const sig = JSON.stringify([x.type, x.prompt, x.options || x.paires || x.elements || x.cible || x.reponse || x.lettre]);
  (fullSigs[sig] ||= []).push(x.id);
}
const exactDup = Object.values(fullSigs).filter(v => v.length > 1);

const answerFreq = {};
for (const x of qcm) {
  const a = String(x.reponse).trim().toLowerCase();
  answerFreq[a] = (answerFreq[a] || 0) + 1;
}
const topAnswers = Object.entries(answerFreq).sort((a, b) => b[1] - a[1]).slice(0, 12);

const typesPerObstacle = {};
for (const o of obstacles) {
  const t = {};
  for (const e of o.epreuves) for (const x of e.exercices) t[x.type] = (t[x.type] || 0) + 1;
  typesPerObstacle[o.obstacle] = t;
}

const letters = all.filter(x => x.type === 'trace').map(x => x.lettre);
const missingAudio = all.filter(x => x.type === 'qcm_audio' && !x.audio).map(x => x.id);

const shortAnswers = all.filter(x => x.type === 'saisie_courte').map(x => ({ id: x.id, rep: x.reponse, audio: x.audio || null, prompt: x.prompt }));

const optionsWithAccentOnlyDiff = qcm.filter(x => {
  const norm = x.options.map(o => String(o).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
  return new Set(norm).size !== norm.length;
}).map(x => x.id);

console.log(JSON.stringify({
  total: all.length, byType, idxDist, qcmTotal: qcm.length,
  idxDistPct: Object.fromEntries(Object.entries(idxDist).map(([k, v]) => [k, Math.round((v / qcm.length) * 1000) / 10])),
  pairInfo, pairToutesMemeDroite: pairInfo.filter(p => p.toutesMemeDroite).map(p => p.id),
  diff, repeatedPrompts: repeatedPrompts.map(([p, n]) => ({ n, p: p.slice(0, 70) })),
  exactDup, topAnswers, typesPerObstacle, letters, missingAudio, shortAnswers, optionsWithAccentOnlyDiff,
}, null, 2));
