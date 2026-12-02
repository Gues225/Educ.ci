import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..', '..');
const map = JSON.parse(fs.readFileSync(path.join(root, 'app', 'audio-map.js'), 'utf8').match(/=\s*([\s\S]*);\s*$/)[1]);
const rows = [];
for (const [key, rel] of Object.entries(map)) {
  const file = path.join(root, 'app', rel);
  const buf = fs.readFileSync(file);
  const hash = crypto.createHash('sha1').update(buf).digest('hex');
  let probe = {};
  try {
    probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file], { encoding: 'utf8' }));
  } catch (e) { probe = { error: String(e).slice(0, 200) }; }
  let vol = '';
  try {
    vol = execFileSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) { vol = (e.stderr || '') + (e.stdout || ''); }
  const mean = (vol.match(/mean_volume:\s*([-\d.]+) dB/) || [])[1];
  const max = (vol.match(/max_volume:\s*([-\d.]+) dB/) || [])[1];
  const stream = probe.streams?.[0] || {};
  rows.push({
    key, rel, bytes: buf.length, hash: hash.slice(0, 12),
    duration: Number(probe.format?.duration || 0).toFixed(3),
    codec: stream.codec_name, sampleRate: stream.sample_rate, channels: stream.channels,
    bitrate: Number(probe.format?.bit_rate || 0),
    meanDb: mean, maxDb: max,
  });
}
const byHash = {};
for (const r of rows) (byHash[r.hash] ||= []).push(r.key);
const dup = Object.entries(byHash).filter(([, v]) => v.length > 1);
const sorted = [...rows].sort((a, b) => Number(a.duration) - Number(b.duration));
console.log(JSON.stringify({
  count: rows.length,
  totalBytes: rows.reduce((n, r) => n + r.bytes, 0),
  durations: { min: sorted[0], max: sorted[sorted.length - 1] },
  veryShort: rows.filter(r => Number(r.duration) < 0.35),
  silent: rows.filter(r => r.meanDb && Number(r.meanDb) < -40),
  lowVolume: rows.filter(r => r.meanDb && Number(r.meanDb) < -30),
  duplicates: dup,
  rows,
}, null, 2));
