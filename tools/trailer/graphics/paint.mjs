#!/usr/bin/env node
/**
 * Paints one piece of graphics picture by picture, the same every time.
 *
 *   node tools/trailer/graphics/paint.mjs hook -o hook.mov
 *   node tools/trailer/graphics/paint.mjs words --lang en --set word=drive -o drive.mov
 *   node tools/trailer/graphics/paint.mjs call --still 11.5 --under docs/pictures/golden-horn.jpg -o call.png
 *   node tools/trailer/graphics/paint.mjs words --set word=drive --sheet 12 --under docs/pictures/karakoy-taxi.jpg -o look.jpg
 *
 * --seconds s     length; every piece has its own           --lang tr|en        --size 1920x1080    --fps 30
 * --set a=b       a value of the piece, as often as needed; `--list` prints what there is
 * --still t,t     one picture, or several as a contact sheet --sheet n          n moments of the whole length
 * --columns n     of the contact sheet
 * --from a --to b only this part of the length               --under picture     lies behind a transparent piece
 * --film clip     the film inside the screens of `hook` and `devices` (`clip.mp4@2.5` starts at 2.5 s), as often as the piece has screens
 * --shot id       the shot of ../shots.mjs in whose first picture `roads` ends; galata-golden unless told otherwise
 * --data folder   where `roads` keeps the city it has simplified
 *
 * .mov: ProRes 4444 with straight alpha. .mp4: x264 crf 10. .png, .jpg: pictures.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { launchBrowser, loadPlaywright } from '../../lib/browser.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../../..');
const text = (d) => ({ type: 'string', default: d });
const { values: o, positionals: [piece] } = parseArgs({
  allowPositionals: true,
  options: {
    seconds: text(), lang: text('tr'), size: text('1920x1080'), fps: text('30'), set: { type: 'string', multiple: true, default: [] }, still: text(), sheet: text(), columns: text(), from: text(), to: text(),
    under: text(), shot: text('galata-golden'), film: { type: 'string', multiple: true, default: [] }, data: text(join(tmpdir(), 'owi-trailer')), list: { type: 'boolean' }, out: { type: 'string', short: 'o' },
  },
});
if (!piece || !existsSync(join(HERE, `${piece}.html`))) throw new Error('which piece? hook, roads, code, words, devices, call, comment');
if (!o.out && !o.list) throw new Error('-o file is missing');
const [width, height] = o.size.split('x').map(Number), fps = Number(o.fps), bytes = width * height * 4;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png' };

/** ffmpeg that takes raw pictures and writes `file`. */
function sink(args, file) {
  const child = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${width}x${height}`, '-framerate', String(fps), '-i', '-', ...args, file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => child.on('error', no).on('close', (code) => (code ? no(new Error(`ffmpeg ended with ${code}`)) : ok())));
  child.stdin.on('error', () => {});
  return { write: (picture) => new Promise((r) => (child.stdin.write(picture) ? r() : child.stdin.once('drain', r))), end: () => (child.stdin.end(), done) };
}

const BT709 = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];
const VIDEO = {
  '.mov': ['-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuva444p10le', '-c:v', 'prores_ks', '-profile:v', '4444', '-vendor', 'apl0', '-alpha_bits', '8', '-qscale:v', '8', ...BT709],
  '.mp4': ['-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '10', ...BT709, '-movflags', '+faststart'],
};

/**
 * Hands out the pictures of a film; quickest one after the other. After the last one it stays there. Each has the size of the paper: what lies
 * under everything fills it and loses its edges; a film for a screen (`whole`) is pressed into it and drawn by the piece in its own proportion again.
 */
function film(spec, whole = false) {
  const [, file, start = 0] = /^(.+?)(?:@([\d.]+))?$/.exec(spec), still = /\.(png|jpe?g)$/i.test(file);
  if (!existsSync(file)) throw new Error(`no such film: ${file}`);
  let child = null, source = null, rest = Buffer.alloc(0), at = -1, picture = null, ended = false;
  const open = (place, n) => {
    child?.kill('SIGKILL');
    const fill = whole ? '' : `:force_original_aspect_ratio=increase`, fit = `${still ? '' : `fps=${fps},`}scale=${width}:${height}${fill}:flags=lanczos,crop=${width}:${height},format=rgba`;
    child = spawn('ffmpeg', ['-v', 'error', ...place, '-i', file, '-vf', fit, '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'ignore'] });
    [source, rest, at, ended] = [child.stdout[Symbol.asyncIterator](), Buffer.alloc(0), n - 1, false];
  };
  const next = async () => {
    const parts = [rest];
    for (let have = rest.length; have < bytes;) {
      const { value, done } = await source.next();
      if (done) return void (ended = true);
      parts.push(value);
      have += value.length;
    }
    const all = Buffer.concat(parts);
    [picture, rest] = [all.subarray(0, bytes), all.subarray(bytes)];
    at++;
  };
  return {
    async get(n) {
      if (!child || (!still && !ended && (n < at || n > at + 40))) {
        picture = null;
        open(still ? [] : ['-ss', String(Number(start) + n / fps)], still ? 0 : n);
      }
      while (at < n && !ended) await next();
      if (!picture) { open(['-sseof', '-0.2'], n - 40); while (!ended) await next(); }
      return picture;
    },
    // A polite signal would not do: ffmpeg waits until somebody has read its last pictures.
    close: () => child?.kill('SIGKILL'),
  };
}

const films = o.film.map((spec) => film(spec, true));
let take = async () => {};
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (req.method === 'POST') {
    const parts = [];
    for await (const part of req) parts.push(part);
    await take(Buffer.concat(parts));
    return void res.writeHead(204).end();
  }
  const moving = /^\/film\/(\d+)\/(\d+)$/.exec(path);
  if (moving) return void res.writeHead(200, { 'Content-Type': 'application/octet-stream' }).end(await films[moving[1]].get(Number(moving[2])));
  const [base, name] = path.startsWith('/repo/') ? [ROOT, path.slice(6)] : path.startsWith('/data/') ? [resolve(o.data), path.slice(6)] : path.startsWith('/under') ? [dirname(resolve(o.under)), o.under.split('/').at(-1)] : [HERE, path.slice(1)];
  const file = resolve(base, name);
  if (!file.startsWith(base + sep) || !existsSync(file) || !statSync(file).isFile()) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

if (piece === 'roads') await (await import('./make-city.mjs')).city(o.data);
const browser = await launchBrowser(loadPlaywright());
try {
  const tab = await browser.newPage({ viewport: { width, height } });
  let broken = null, fail = null;
  const failed = new Promise((_, no) => (fail = no));
  failed.catch(() => {});
  tab.on('pageerror', (e) => fail((broken = e))).on('console', (m) => ['error', 'log'].includes(m.type()) && console.log(`page: ${m.text()}`));
  const query = new URLSearchParams({ width, height, fps, lang: o.lang, films: films.length, ...(o.seconds && { seconds: o.seconds }), ...(o.under && { under: 1 }) });
  if (piece === 'roads') {
    const shot = (await import('../shots.mjs')).SHOTS[o.shot];
    if (!shot) throw new Error(`no such shot: ${o.shot}`);
    query.set('shot', JSON.stringify({ at: shot.at, keys: shot.camera }));
  }
  for (const s of o.set) query.set(s.slice(0, s.indexOf('=')), s.slice(s.indexOf('=') + 1));
  await tab.goto(`http://127.0.0.1:${server.address().port}/${piece}.html?${query}`);
  await Promise.race([failed, tab.waitForFunction(() => window.stage, null, { timeout: 120000 })]);
  const about = await tab.evaluate(() => window.stage);
  if (o.list) console.log(about);
  else {
    const last = Math.round(about.seconds * fps) - 1, type = extname(o.out);
    mkdirSync(dirname(resolve(o.out)), { recursive: true });
    const moments = o.still ? o.still.split(',').map((t) => Math.round(Number(t) * fps)) : o.sheet ? Array.from({ length: Number(o.sheet) }, (_, i) => Math.round((last * i) / (o.sheet - 1))) : null;
    const first = Math.round(Number(o.from ?? 0) * fps), end = o.to ? Math.round(Number(o.to) * fps) - 1 : last;
    const frames = moments ?? Array.from({ length: end - first + 1 }, (_, i) => first + i);
    const columns = moments && Number(o.columns ?? Math.ceil(Math.sqrt(moments.length))), quality = type === '.jpg' ? ['-q:v', '3'] : [];
    const args = !moments ? VIDEO[type] : moments.length === 1 ? ['-frames:v', '1', ...quality] : ['-vf', `scale=${Math.round(1920 / columns / 2) * 2}:-2:flags=area,tile=${columns}x${Math.ceil(moments.length / columns)}`, '-frames:v', '1', ...quality];
    if (!args) throw new Error(`cannot write ${type}`);
    const to = sink(args, o.out), start = performance.now();
    let count = 0;
    take = async (picture) => {
      await to.write(picture);
      if (++count % 30 === 0 && !moments) console.log(`${piece}: ${count} of ${frames.length}, ${((performance.now() - start) / count / 1000).toFixed(2)} s each`);
    };
    await tab.evaluate(([list, label]) => window.paint(list, label), [frames, !!moments && moments.length > 1]);
    if (broken) throw broken;
    await to.end();
    console.log(`${o.out}: ${count} pictures, ${((performance.now() - start) / 1000).toFixed(0)} s, ${(statSync(o.out).size / 1e6).toFixed(1)} MB`);
  }
} finally {
  await browser.close();
  films.forEach((f) => f.close());
  server.close();
  server.closeAllConnections();
}
