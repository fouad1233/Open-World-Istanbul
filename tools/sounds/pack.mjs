/**
 * Draws every computed sound of the game once and stores the takes one behind the other in a few small MP3 files, so that no device
 * has to calculate them while the city loads.
 *   node tools/sounds/pack.mjs [--real <folder>] [--dry]
 * Writes `public/sounds/pack-*.mp3` and the lists of places in them (`pack.ts` of the audio and of the ambience module).
 *
 * A RECORDING TAKES THE PLACE OF A COMPUTED SOUND: `<folder>` holds files `<id>-<n>.wav` (also flac, mp3, ogg), for example
 * `step.asphalt-1.wav` to `step.asphalt-6.wav`; as many as there are become the takes of that id. They are written to
 * `public/sounds/real-*.mp3`, the computed sound of the same id is left out, and nothing else in the game has to change. The folder must hold
 * all recordings that shall be used; without `--real` those of the last time stay as they are.
 * `sources.json` in the same folder is optional, one entry per file: `level` (dB; a take stays as much louder or softer than its family as it
 * says) and `encode` (`{ rate, kbps }`; ids that want another quality than their group get a file of their own).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = fileURLToPath(new URL('../..', import.meta.url)), dry = process.argv.includes('--dry'), at = process.argv.indexOf('--real'), folder = at < 0 ? null : process.argv[at + 1];
/** Silence around a shot: an MP3 decoder that does not know the delay of the encoder starts 25 ms late. A loop gets its own ends instead. */
const PAD = 0.06;
/** Name -> what goes in, in Hz and kbit/s. The first match wins; `near` is loaded first. */
const BUNDLES = [
  { name: 'wide', stereo: true, take: (r) => r.stereo, rate: 24000, kbps: 40 },
  { name: 'near', take: (_r, id) => /^(ui|step|body|vehicle|crash)\./.test(id), rate: 32000, kbps: 48 },
  { name: 'fight', take: (_r, id) => /^(weapon|impact)\./.test(id), rate: 32000, kbps: 48 },
  { name: 'home', take: (_r, id) => id.startsWith('home.'), rate: 24000, kbps: 32 },
  { name: 'city', take: () => true, rate: 24000, kbps: 40 },
];

const vite = await createServer({ root: ROOT, server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom', logLevel: 'error' });
const load = (path) => vite.ssrLoadModule(path);
const { recipes } = await load('/src/modules/engine/audio/recipes/index.ts'), { bake } = await load('/src/modules/engine/audio/dsp/bake.ts');
const { normalise } = await load('/src/modules/engine/audio/dsp/level.ts'), { OTHER_TAKES } = await load('/src/modules/engine/audio/samples/takes.ts');
const ambience = await load('/src/modules/gameplay/ambience/sounds/recipes.ts'), { level } = await load('/src/modules/gameplay/ambience/sounds/dsp.ts');
const TABLES = { audio: '/src/modules/engine/audio/samples/pack.ts', ambience: '/src/modules/gameplay/ambience/sounds/pack.ts' };

/** Id -> its recordings, in the order of their numbers. */
const real = new Map(), kept = { audio: {}, ambience: {} }, notes = folder && existsSync(join(folder, 'sources.json')) ? JSON.parse(readFileSync(join(folder, 'sources.json'), 'utf8')) : [];
if (folder) {
  const names = readdirSync(folder).map((name) => /^(.+)-(\d+)\.(wav|flac|mp3|ogg)$/.exec(name)).filter(Boolean).sort((a, b) => a[2] - b[2]);
  for (const [name, id] of names) real.set(id, [...(real.get(id) ?? []), join(folder, name)]);
  const strange = [...real.keys()].filter((id) => !(id in recipes) && !(id in ambience.RECIPES));
  if (strange.length) console.log(`no recipe (it says loop, level, length), left out: ${strange.join(', ')}`);
} else for (const [module, path] of Object.entries(TABLES)) for (const [id, place] of Object.entries((await load(path)).PACK)) if (place.file.startsWith('real-')) kept[module][id] = place;
/** How many dB a take is off the middle of its family. */
function shade(id, path) {
  const family = notes.filter((n) => n.id === id && Number.isFinite(n.level)), own = family.find((n) => path.endsWith(`/${n.file}`));
  return own ? own.level - family.reduce((a, n) => a + n.level, 0) / family.length : 0;
}
const isReal = (module, id) => real.has(id) || id in kept[module];

function ffmpeg(args, input) {
  const r = spawnSync('ffmpeg', ['-v', 'error', ...args], { input, maxBuffer: 1e9 });
  if (r.status) throw new Error(String(r.stderr));
  return r.stdout;
}
const floats = (b) => new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const bytes = (f) => Buffer.from(f.buffer, f.byteOffset, f.byteLength);
const files = new Map();
/** A take of a recording, as loud as its recipe says. */
function recorded(id, variant, level) {
  const { file, takes } = OTHER_TAKES[id], { at, length } = takes[variant % takes.length], rate = 48000;
  if (!files.has(file)) files.set(file, floats(ffmpeg(['-i', `${ROOT}public/sounds/${file}.mp3`, '-f', 'f32le', '-ac', '1', '-ar', String(rate), '-'])));
  const channels = [files.get(file).slice(Math.round(at * rate), Math.round((at + length) * rate))];
  normalise(channels, rate, level, false);
  return { channels, sampleRate: rate };
}
/** Both channels of a file at 48 kHz. */
function decode(path) {
  const both = floats(ffmpeg(['-i', path, '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'])), out = [new Float32Array(both.length / 2), new Float32Array(both.length / 2)];
  for (let i = 0; i < both.length; i++) out[i & 1][i >> 1] = both[i];
  return out;
}
/** Other sample rate. A loop is wrapped around itself first, so its ends meet at every rate. */
function convert(channel, from, to, loop) {
  const pad = loop ? Math.round(PAD * from) : 0, n = channel.length, wide = new Float32Array(n + 2 * pad);
  for (let i = 0; i < wide.length; i++) wide[i] = channel[(i - pad + n * 4) % n];
  return from === to ? wide : floats(ffmpeg(['-f', 'f32le', '-ar', String(from), '-ac', '1', '-i', '-', '-f', 'f32le', '-ar', String(to), '-'], bytes(wide)));
}

class Bundle {
  constructor(o) {
    Object.assign(this, { file: `pack-${o.name}`, ...o, parts: [], seconds: 0, places: {} });
  }
  add(id, { channels, sampleRate }, loop) {
    const stereo = this.stereo ? [channels[0], channels[1] ?? channels[0]] : [channels.length > 1 ? channels[0].map((x, i) => (x + channels[1][i]) / 2) : channels[0]];
    const parts = stereo.map((c) => convert(c, sampleRate, this.rate, loop)), gap = loop ? 0 : Math.round(PAD * this.rate), n = parts[0].length + gap, start = this.seconds;
    const out = new Float32Array(n * parts.length);
    parts.forEach((p, k) => p.forEach((x, i) => (out[i * parts.length + k] = x)));
    this.parts.push(out);
    this.seconds += n / this.rate;
    const length = channels[0].length / sampleRate, at = start + (loop ? PAD : 0);
    (this.places[id] ??= []).push([Number(at.toFixed(5)), Number(length.toFixed(5))]);
  }
  write() {
    const all = new Float32Array(this.parts.reduce((a, p) => a + p.length, 0));
    let i = 0, peak = 0;
    for (const p of this.parts) {
      all.set(p, i);
      i += p.length;
    }
    for (const x of all) peak = Math.max(peak, Math.abs(x));
    const path = `${ROOT}public/sounds/${this.file}.mp3`;
    if (!dry) ffmpeg(['-y', '-f', 'f32le', '-ar', String(this.rate), '-ac', this.stereo ? '2' : '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', `${this.kbps}k`, '-map_metadata', '-1', path], bytes(all));
    console.log(`${this.file.padEnd(13)} ${Object.keys(this.places).length} sounds ${this.seconds.toFixed(0)} s, peak ${peak.toFixed(2)}, ${dry ? Math.round(this.seconds * this.kbps / 8) : Math.round(statSync(path).size / 1000)} kB`);
  }
}
const table = (bundles, old, note) => `// Written by tools/sounds/pack.mjs: do not edit by hand.\n\n/** ${note} */\nexport const PACK: Record<string, { file: string; rate: number; takes: ReadonlyArray<readonly [at: number, length: number]> }> = {\n${bundles
  .flatMap((b) => Object.entries(b.places).map(([id, takes]) => [id, { file: b.file, rate: b.rate, takes }])).concat(Object.entries(old)).map(([id, p]) => `  '${id}': { file: '${p.file}', rate: ${p.rate}, takes: ${JSON.stringify(p.takes).replaceAll(',', ', ')} },`).join('\n')}\n};\n`;

const bundles = BUNDLES.map((b) => new Bundle(b)), recordings = { audio: new Map(), ambience: new Map() };
/** The file a recording goes into. */
function shelf(module, group, id) {
  const { rate, kbps } = { ...group, ...notes.find((n) => n.id === id)?.encode }, usual = rate === group.rate && kbps === group.kbps;
  const file = `real-${group.name}${usual ? '' : `-${rate / 1000}k${kbps}`}`, shelves = recordings[module];
  if (!shelves.has(file)) shelves.set(file, new Bundle({ ...group, file, rate, kbps }));
  return shelves.get(file);
}
for (const [id, r] of Object.entries(recipes)) {
  if (real.has(id)) for (const path of real.get(id)) {
    const channels = decode(path);
    normalise(channels, 48000, r.level + shade(id, path), !!r.loop);
    shelf('audio', BUNDLES.find((x) => x.take(r, id)), id).add(id, { channels, sampleRate: 48000 }, !!r.loop);
  }
  if (isReal('audio', id)) continue;
  const b = bundles.find((x) => x.take(r, id));
  if (r.draw || id in OTHER_TAKES) for (let v = 0; v < (r.variants ?? 1); v++) b.add(id, r.draw ? bake(id, v) : recorded(id, v, r.level), !!r.loop);
}
const AIR = { name: 'ambience', rate: 24000, kbps: 40 }, air = new Bundle(AIR);
for (const [id, r] of Object.entries(ambience.RECIPES)) {
  for (const path of real.get(id) ?? []) {
    const [l, right] = decode(path);
    shelf('ambience', AIR, id).add(id, { channels: [level(l.map((x, i) => (x + right[i]) / 2), r.db + shade(id, path))], sampleRate: 48000 }, r.loop);
  }
  for (let v = 0; v < (ambience.VARIANTS[id] ?? 1) && !isReal('ambience', id); v++) {
    const w = ambience.render(id, v);
    air.add(id, { channels: [w.samples], sampleRate: w.rate }, r.loop);
  }
}
const shelves = [...bundles, ...recordings.audio.values(), air, ...recordings.ambience.values()].filter((b) => b.parts.length);
for (const b of shelves) b.write();
if (!dry) for (const old of readdirSync(`${ROOT}public/sounds`)) {
  const file = old.slice(0, -4), needed = shelves.some((b) => b.file === file) || Object.values(kept).some((k) => Object.values(k).some((p) => p.file === file));
  if (/^(pack|real)-.*\.mp3$/.test(old) && !needed) rmSync(`${ROOT}public/sounds/${old}`);
}
if (!dry) {
  writeFileSync(ROOT + TABLES.audio.slice(1), table([...bundles, ...recordings.audio.values()], kept.audio, 'Sound id -> file in `public/sounds` and its takes in seconds.'));
  writeFileSync(ROOT + TABLES.ambience.slice(1), table([air, ...recordings.ambience.values()], kept.ambience, 'Sound id -> file in `public/sounds` and its takes in seconds.'));
}
await vite.close();
