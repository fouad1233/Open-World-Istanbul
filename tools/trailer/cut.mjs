#!/usr/bin/env node
/**
 * The film: clips, graphics and sound in the order of cut.json.
 *
 *   node tools/trailer/cut.mjs --media <folder with clips/, graphics/, sound/> --lang tr -o film-tr.mp4
 *
 * --cut reel.json  the upright film
 * --draft       half the size, quickly        --from 40 --to 62   only these seconds, without sound
 * --sheet x.jpg  one picture per half second of the film, to look at
 * --list        what is missing or too short, and nothing else
 * Parts that have not changed since the last run are taken from <media>/parts.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { layersOf, partsOf } from './timeline.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const { values: o } = parseArgs({
  options: {
    media: { type: 'string' }, cut: { type: 'string', default: join(HERE, 'cut.json') }, lang: { type: 'string', default: 'tr' }, out: { type: 'string', short: 'o', default: 'film.mp4' }, draft: { type: 'boolean', default: false },
    from: { type: 'string' }, to: { type: 'string' }, sheet: { type: 'string' }, list: { type: 'boolean', default: false }, crf: { type: 'string', default: '16' }, jobs: { type: 'string', default: '3' },
  },
});
if (!o.media) throw new Error('--media: the folder with clips/, graphics/ and sound/');
const media = resolve(o.media), cut = JSON.parse(readFileSync(o.cut, 'utf8')), { fps } = cut, [W, H] = o.draft ? cut.size.map((n) => n / 2) : cut.size;

function run(name, args, quiet = false) {
  return new Promise((ok, no) => {
    const child = spawn(name, args, { stdio: ['ignore', 'pipe', quiet ? 'pipe' : 'inherit'] });
    let text = '';
    child.stdout.on('data', (d) => (text += d));
    child.on('error', no);
    child.on('close', (code) => (code ? no(new Error(`${name} ended with ${code}: ${args.join(' ').slice(0, 2000)}`)) : ok(text)));
  });
}
const fileOf = (item) => (item.clip ? join(media, 'clips', `${item.clip}.mp4`) : join(media, 'graphics', item.piece.replaceAll('{lang}', o.lang)));
const lengths = new Map();
async function framesIn(file) {
  if (!lengths.has(file)) lengths.set(file, existsSync(file) ? Math.round(Number.parseFloat(await run('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=duration', '-of', 'csv=p=0', file])) * fps) : 0);
  return lengths.get(file);
}

/** Pictures on which something happens when a part begins: a jump towards us that fades, a flash. */
function blow({ punch = 0, flash = 0, grade = '' }) {
  const out = [];
  if (grade) out.push(cut.grades[grade]);
  if (flash) out.push(`eq=eval=frame:brightness='${flash}*exp(-n/2.2)'`);
  if (punch) out.push(`scale=eval=frame:flags=bicubic:w='2*trunc(${W}*(1+${punch}*exp(-n/3.5))/2)':h='2*trunc(${H}*(1+${punch}*exp(-n/3.5))/2)'`, `crop=${W}:${H}`);
  return out;
}

/** One part of the film as a file of its own. */
async function part(p, layers) {
  const files = [fileOf(p), ...layers.map(fileOf)], there = await framesIn(files[0]);
  const settings = JSON.stringify([p, layers, W, H, fps, cut.grades, there, files.map((f) => existsSync(f) && [f, statSync(f).size, statSync(f).mtimeMs])]);
  const file = join(media, 'parts', `${createHash('sha1').update(settings).digest('hex').slice(0, 16)}.mp4`);
  if (existsSync(file)) return file;
  const inputs = [], chain = [], seek = (frame) => (frame > 0 ? ['-ss', ((frame - 0.25) / fps).toFixed(4)] : []);
  if (there) inputs.push(...seek(p.first), '-i', files[0]);
  // A place for what has not been filmed yet.
  else inputs.push('-f', 'lavfi', '-i', `color=0x24404f:s=${W}x${H}:r=${fps}:d=${p.frames / fps},drawtext=text='${p.clip ?? p.piece}':fontsize=${H / 12}:fontcolor=white:x=(w-tw)/2:y=(h-th)/2`);
  const same = `scale=${W}:${H}:flags=lanczos,setsar=1`;
  chain.push(`[0:v]setpts=PTS-STARTPTS,${[same, ...blow(p)].join(',')},tpad=stop_mode=clone:stop=-1,trim=end_frame=${p.frames},format=yuv444p[v0]`);
  layers.forEach((l, i) => {
    inputs.push(...seek(l.first), '-i', files[i + 1]);
    chain.push(`[${i + 1}:v]trim=end_frame=${l.show},setpts=PTS-STARTPTS+${l.wait}/${fps}/TB,${same}[l${i}]`, `[v${i}][l${i}]overlay=format=yuv444p10:eof_action=pass[v${i + 1}]`);
  });
  const last = `[v${layers.length}]trim=end_frame=${p.frames},format=yuv420p[out]`;
  await run('ffmpeg', ['-y', '-v', 'error', ...inputs, '-filter_complex', [...chain, last].join(';'), '-map', '[out]', '-r', String(fps), '-c:v', 'libx264', '-preset', o.draft ? 'ultrafast' : 'veryfast', '-crf', o.draft ? '20' : '9', '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-video_track_timescale', '90000', '-threads', '2', `${file}.part.mp4`]);
  renameSync(`${file}.part.mp4`, file);
  return file;
}

const parts = partsOf(cut), window = [Number(o.from ?? 0) * fps, Number(o.to ?? cut.seconds) * fps];
const wanted = parts.filter((p) => p.start + p.frames > window[0] && p.start < window[1]);
let bad = 0;
for (const p of wanted) {
  const there = await framesIn(fileOf(p)), name = p.clip ?? p.piece, at = (p.start / fps).toFixed(2);
  if (!there) console.log(`${at}  ${name}: missing`);
  else if (there < p.first + p.frames) console.log(`${at}  ${name}: ${((p.first + p.frames - there) / fps).toFixed(2)} s too short, its last picture stays`);
  else continue;
  bad++;
}
const layers = cut.over.filter((l) => existsSync(fileOf(l)) || (console.log(`${l.at}  ${l.piece}: missing, left out`), bad++, false));
if (o.list) process.exit(bad ? 1 : 0);

mkdirSync(join(media, 'parts'), { recursive: true });
const files = [], queue = wanted.map((p, i) => [p, i]);
await Promise.all(Array.from({ length: Number(o.jobs) }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) files[next[1]] = await part(next[0], await layersOf(next[0], layers, fps, (l) => framesIn(fileOf(l))));
}));
const list = join(media, 'parts', `list-${o.lang}.txt`), sound = join(media, 'sound', 'mix.wav'), whole = !o.from && !o.to && existsSync(sound);
writeFileSync(list, files.map((f) => `file '${f}'`).join('\n'));
await run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, ...(whole ? ['-i', sound] : []), '-map', '0:v', ...(whole ? ['-map', '1:a', '-c:a', 'aac', '-b:a', '320k'] : []), '-vf', o.draft ? 'null' : cut.finish,
  '-c:v', 'libx264', '-preset', o.draft ? 'veryfast' : 'slow', '-crf', o.draft ? '23' : o.crf, '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', resolve(o.out)]);
if (o.sheet) await run('ffmpeg', ['-y', '-v', 'error', '-i', resolve(o.out), '-frames:v', '1', '-vf', `fps=2,scale=240:-1,tile=12x${Math.ceil(((window[1] - window[0]) / fps) * 2 / 12)}`, '-q:v', '3', resolve(o.sheet)]);
console.log(`${resolve(o.out)}: ${wanted.length} parts, ${(wanted.reduce((n, p) => n + p.frames, 0) / fps).toFixed(2)} s${bad ? `, ${bad} faults above` : ''}`);
