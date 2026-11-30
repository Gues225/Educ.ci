// gen-audio.mjs — génère les clips audio réels (SAPI fr-FR → MP3) pour tous les
// sons et stimuli du contenu CP1, puis écrit app/audio-map.js.
// usage: node tools/gen-audio.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const contentDir = path.join(root, 'content', 'cp1');
const audioDir = path.join(root, 'app', 'audio');
const tmpDir = path.join(root, '.tmp-audio');
const mapFile = path.join(root, 'app', 'audio-map.js');

const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));

/* Prononciation : le texte affiché n'est pas toujours ce qu'il faut lire.
   On garde la clé d'affichage (utilisée par l'app) et on synthétise une forme
   phonétique quand le TTS lirait des lettres isolées. */
const SAY = {
  ch: 'che',
  gn: 'gne',
  oi: 'oie',
  ai: 'aie',
  eu: 'euh',
  am: 'âme',
  ap: 'appe',
  at: 'atte',
  al: 'ale',
  ar: 'are',
  m: 'emme',
  p: 'pé',
  l: 'elle',
  r: 'erre',
};

const files = fs.readdirSync(contentDir).filter(f => /^obstacle-\d+\.json$/.test(f)).sort();
const keys = new Set();
for (const f of files) {
  const o = readJson(path.join(contentDir, f));
  for (const e of o.epreuves) for (const x of e.exercices) {
    if (x.audio) keys.add(x.audio);
    for (const k of ['syllabe_affichee', 'mot_affiche', 'phrase_affichee']) if (x[k]) keys.add(x[k]);
  }
}

const slug = s => s
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || 'clip';

fs.rmSync(tmpDir, { recursive: true, force: true });
fs.mkdirSync(tmpDir, { recursive: true });
fs.mkdirSync(audioDir, { recursive: true });

const items = [...keys].sort().map(key => {
  const hash = crypto.createHash('sha1').update(key).digest('hex').slice(0, 6);
  const base = `${slug(key)}-${hash}`;
  return { key, say: SAY[key] || key, wav: path.join(tmpDir, base + '.wav'), mp3: base + '.mp3' };
});

fs.writeFileSync(path.join(tmpDir, 'list.json'), JSON.stringify(items, null, 2), 'utf8');

console.log(`Synthèse de ${items.length} clips (SAPI fr-FR)…`);
execFileSync('powershell.exe', [
  '-NoProfile', '-ExecutionPolicy', 'Bypass',
  '-File', path.join(root, 'tools', 'sapi.ps1'),
  '-ListPath', path.join(tmpDir, 'list.json'),
], { stdio: 'inherit' });

let total = 0;
for (const it of items) {
  const out = path.join(audioDir, it.mp3);
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-i', it.wav,
    '-ac', '1', '-ar', '44100', '-b:a', '64k',
    '-af', 'volume=1.25',
    out,
  ], { stdio: 'inherit' });
  total += fs.statSync(out).size;
}

const map = {};
for (const it of items) map[it.key] = 'audio/' + it.mp3;
fs.writeFileSync(mapFile, 'self.EDUC_AUDIO = ' + JSON.stringify(map) + ';\n', 'utf8');

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log(`app/audio : ${items.length} MP3, ${(total / 1024).toFixed(0)} Ko — app/audio-map.js écrit`);
