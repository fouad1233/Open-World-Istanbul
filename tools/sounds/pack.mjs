/**
 * Draws every computed sound of the game once and stores the takes one behind the other in a few small MP3 files, so that no device
 * has to calculate them while the city loads.
 *   node tools/sounds/pack.mjs [--dry]
 * Writes `public/sounds/pack-*.mp3` and the lists of places in them (`pack.ts` of the audio and of the ambience module).
 */
import { spawnSync } from 'node:child_process';
import { statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = fileURLToPath(new URL('../..', import.meta.url)), dry = process.argv.includes('--dry');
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
const ambience = await load('/src/modules/gameplay/ambience/sounds/recipes.ts');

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
/** Other sample rate. A loop is wrapped around itself first, so its ends meet at every rate. */
function convert(channel, from, to, loop) {
  const pad = loop ? Math.round(PAD * from) : 0, n = channel.length, wide = new Float32Array(n + 2 * pad);
  for (let i = 0; i < wide.length; i++) wide[i] = channel[(i - pad + n * 4) % n];
  return from === to ? wide : floats(ffmpeg(['-f', 'f32le', '-ar', String(from), '-ac', '1', '-i', '-', '-f', 'f32le', '-ar', String(to), '-'], bytes(wide)));
}

class Bundle {
  constructor(o) {
    Object.assign(this, { ...o, parts: [], seconds: 0, places: {} });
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
    const path = `${ROOT}public/sounds/pack-${this.name}.mp3`;
    if (!dry) ffmpeg(['-y', '-f', 'f32le', '-ar', String(this.rate), '-ac', this.stereo ? '2' : '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', `${this.kbps}k`, '-map_metadata', '-1', path], bytes(all));
    console.log(`${this.name.padEnd(9)} ${Object.keys(this.places).length} sounds ${this.seconds.toFixed(0)} s, peak ${peak.toFixed(2)}, ${dry ? Math.round(this.seconds * this.kbps / 8) : Math.round(statSync(path).size / 1000)} kB`);
  }
}
const table = (bundles, note) => `// Written by tools/sounds/pack.mjs: do not edit by hand.\n\n/** ${note} */\nexport const PACK: Record<string, { file: string; rate: number; takes: ReadonlyArray<readonly [at: number, length: number]> }> = {\n${bundles
  .flatMap((b) => Object.entries(b.places).map(([id, takes]) => `  '${id}': { file: 'pack-${b.name}', rate: ${b.rate}, takes: ${JSON.stringify(takes).replaceAll(',', ', ')} },`)).join('\n')}\n};\n`;

const bundles = BUNDLES.map((b) => new Bundle(b));
for (const [id, r] of Object.entries(recipes)) {
  const b = bundles.find((x) => x.take(r, id));
  for (let v = 0; v < (r.variants ?? 1); v++) b.add(id, r.draw ? bake(id, v) : recorded(id, v, r.level), !!r.loop);
}
const air = new Bundle({ name: 'ambience', rate: 24000, kbps: 40 });
for (const [id, r] of Object.entries(ambience.RECIPES)) for (let v = 0; v < (ambience.VARIANTS[id] ?? 1); v++) {
  const w = ambience.render(id, v);
  air.add(id, { channels: [w.samples], sampleRate: w.rate }, r.loop);
}
for (const b of [...bundles, air]) b.write();
if (!dry) {
  writeFileSync(`${ROOT}src/modules/engine/audio/samples/pack.ts`, table(bundles, 'Sound id -> file in `public/sounds` and its takes in seconds.'));
  writeFileSync(`${ROOT}src/modules/gameplay/ambience/sounds/pack.ts`, table([air], 'Sound id -> file in `public/sounds` and its takes in seconds.'));
}
await vite.close();
