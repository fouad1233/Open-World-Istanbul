#!/usr/bin/env node
/**
 * Films shots of shots.mjs from the running game, picture by picture with a fixed step, straight into ffmpeg.
 *
 *   node tools/trailer/shoot.mjs galata-golden bridge-night          the built game in dist/ (npx vite build)
 *   node tools/trailer/shoot.mjs galata-golden --url http://127.0.0.1:5173/index.html
 *   node tools/trailer/shoot.mjs galata-golden --stills 3 --size 640x360 --quality low
 *
 * --stills 3  only so many pictures, evenly spread, no film; every run ends with sheet.jpg, one row per shot
 * --samples 8  drawn pictures in one of the film, spread over the time the shutter is open (4 for stills, 1: no shutter; before `samples` of a shot)
 * --scale 1.5  draws 1.5 times as large and scales down    --fps 30  --quality ultra  --size 1920x1080  -o shots/trailer
 * --real-card  fails when the browser draws with the processor    --shots file.mjs  other shots than shots.mjs
 */
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { loadPlaywright } from '../lib/browser.mjs';
import { serve } from './serve.mjs';
import { openStudio } from './stage.mjs';

const { values: o, positionals: ids } = parseArgs({
  allowPositionals: true,
  options: {
    url: { type: 'string' }, dist: { type: 'string', default: 'dist' }, out: { type: 'string', short: 'o', default: 'shots/trailer' }, stills: { type: 'string', default: '0' }, samples: { type: 'string' },
    size: { type: 'string', default: '1920x1080' }, scale: { type: 'string', default: '1' }, quality: { type: 'string', default: 'ultra' }, fps: { type: 'string', default: '30' },
    'real-card': { type: 'boolean', default: false }, shots: { type: 'string' },
  },
});
const [width, height] = o.size.split('x').map(Number), scale = Number(o.scale), fps = Number(o.fps), stills = Number(o.stills), out = resolve(o.out);
const { SHOTS } = await import(o.shots ? pathToFileURL(resolve(o.shots)).href : './shots.mjs');
const unknown = ids.filter((id) => !SHOTS[id]);
if (!ids.length || unknown.length) {
  console.error(`${unknown.length ? `no shot ${unknown.join(', ')}; ` : ''}there are: ${Object.keys(SHOTS).join(', ')}`);
  process.exit(2);
}

/** Pictures come in as JPEG through the pipe; `done` resolves when the file is written. */
function ffmpeg(args, file) {
  const child = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', ...args, file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => {
    child.on('error', no);
    child.on('close', (code) => (code ? no(new Error(`ffmpeg ended with ${code}`)) : ok()));
  });
  // A dead ffmpeg is reported by `done`.
  child.stdin.on('error', () => {});
  const write = (picture) => new Promise((r) => (child.stdin.write(picture) ? r() : child.stdin.once('drain', r)));
  return { write, end: () => (child.stdin.end(), done) };
}
// JPEG is full range BT.601; the film is BT.709 as every player expects for this size.
const colour = `scale=${width}:${height}:flags=lanczos:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709`;
const VIDEO = ['-vf', `${colour},format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '10', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart'];

/** Everything from a clean body to the first picture of the shot. */
async function stand(g, shot) {
  const start = await g.eval(([at, [e, n]]) => {
    // `go` wants [lat, lon]: it then stands the body on the ground.
    const world = window.__qa.service('world'), p = world.toLocal(at);
    return world.toLatLon(p.x + e, p.z - n);
  }, [shot.at, shot.stand ?? [0, 0]]);
  await g.eval(() => window.__director.give());
  await g.go(start, shot.heading ?? 0);
  // Before the setup, which may film-ride away and wants the light of the shot, and after it, because `go` inside it resets both.
  const sky = () => g.eval(([time, weather]) => {
    const env = window.__qa.service('environment');
    env.timeScale = 0;
    env.setTime(time);
    env.setWeather(weather, 0);
  }, [shot.time ?? 14, shot.weather ?? 'clear']);
  await sky();
  if (!shot.setup) return;
  await shot.setup(g);
  await sky();
}

const moves = (shot) => shot.follow ?? shot.watch;

function take(g, shot, focus) {
  const { at, camera: keys, follow = null, watch = null, turn = true, lag = 0, lens = 0, sharp = null, player = !!(follow ?? watch) } = shot;
  return g.eval((options) => window.__director.take(options), { at, keys, follow, watch, turn, lag, lens, sharp, player, focus });
}

/** The point the streets are loaded around. It stays put when the camera always looks at much the same place, and nothing pops. */
function focusOf(shot) {
  if (shot.focus) return shot.focus;
  const looks = shot.camera.map((k) => [k.look[0], k.look[2]]);
  const middle = [0, 1].map((i) => looks.reduce((sum, p) => sum + p[i], 0) / looks.length);
  return looks.every((p) => Math.hypot(p[0] - middle[0], p[1] - middle[1]) < 300) ? middle : 'look';
}

/** Flies the whole way once, so that streets are loaded and shaders written before the first picture counts. */
async function rehearse(g, shot, focus) {
  await take(g, shot, focus);
  const code = shot.each?.toString() ?? null;
  for (let t = 0; ; t = Math.min(shot.seconds, t + 1)) {
    if (moves(shot)) {
      // What is followed has to drive there.
      for (let i = t ? 1 : 30; i <= 30; i++) await g.eval(([a, dt, c, arg]) => window.__director.step(a, dt, c, arg, 0), [t - 1 + i / 30, 1 / 30, code, shot.arg ?? null]);
    } else await g.eval((at) => (window.__director.t = at, window.__director.apply()), t);
    await g.eval(() => window.__director.settle());
    await g.eval(() => window.__qa.draw(2));
    if (t >= shot.seconds) break;
  }
  if (moves(shot)) await stand(g, shot);
  await take(g, shot, focus);
  await g.eval(() => window.__director.settle());
}

/** Rows of pictures with a line of text below each, as one JPEG: what a person or an agent looks at instead of the film. */
async function sheet(browser, rows, file) {
  const page = await browser.newPage(), wide = Math.max(...rows.map((row) => row.length));
  await page.setViewportSize({ width: 640 * wide, height: 100 });
  const cell = ({ picture, text }) => `<figure><img src="data:image/jpeg;base64,${picture.toString('base64')}"><figcaption>${text}</figcaption></figure>`;
  await page.setContent(`<style>body{margin:0;background:#111;display:grid;grid-template-columns:repeat(${wide},640px)}figure{margin:0;position:relative}img{width:640px;display:block}
    figcaption{position:absolute;left:0;bottom:0;padding:1px 6px;font:13px monospace;color:#fff;background:#000a}</style>${rows.map((row) => row.map(cell).join('') + '<i></i>'.repeat(wide - row.length)).join('')}`);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  await page.screenshot({ path: file, type: 'jpeg', quality: 88, fullPage: true });
  await page.close();
}

/** Drawn pictures in one of the film: what the command says, then what the shot wishes. */
const samplesOf = (shot) => Number(o.samples ?? shot.samples ?? (stills ? 4 : 8));

/** From then on the game shows only its message, and every further shot would be a film of that. */
const LOST = 'the graphics card was lost';

/** Returns a few of the pictures for the sheet. */
async function film(g, id, card) {
  const shot = SHOTS[id], total = Math.round(shot.seconds * fps), dt = 1 / fps, code = shot.each?.toString() ?? null, samples = samplesOf(shot);
  const spread = (n) => (n < 2 ? [Math.floor(total / 2)] : Array.from({ length: n }, (_, i) => Math.round((i * (total - 1)) / (n - 1))));
  const wanted = stills ? spread(stills) : null, shown = spread(stills || 8), row = [];
  const from = performance.now(), focus = focusOf(shot);
  // The shutter does better what the game does for a player.
  await g.eval((v) => window.owi.settings.set('motionBlur', v), samples > 1 ? 'off' : 'light');
  await stand(g, shot);
  if (wanted) {
    await take(g, shot, focus);
    await g.eval(() => window.__director.settle());
  } else await rehearse(g, shot, focus);
  await g.eval(([hud, real]) => {
    const style = document.getElementById('owi-film') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'owi-film' }));
    style.textContent = `* { cursor: none !important } vite-error-overlay${hud ? '' : ', body > :not(#game)'} { display: none !important }`;
    if (real) window.__machine.start();
  }, [!!shot.hud, !wanted]);
  // Before the first picture: exposure, shadows and the smoothing over many frames find their rest. With `follow` the thing drives meanwhile.
  await g.eval((t) => (window.__director.t = t, window.__director.apply()), 0);
  await g.eval((s) => window.__qa.draw(Math.ceil(s * 30)), shot.preroll ?? 1);

  const sink = wanted ? null : ffmpeg(VIDEO, `${out}/${id}.mp4`);
  let shooting = 0, taken = 0, compiling = 0;
  for (let i = 0; i < total; i++) {
    const next = wanted?.find((w) => w >= i), keep = !wanted || i === next, t0 = performance.now();
    if (wanted && next === undefined) break;
    if (wanted && next - i === 7) {
      await g.eval(() => window.__director.settle());
      await g.eval(() => window.__qa.draw(4));
    }
    // The smoothing over many frames needs a few drawn ones before a still.
    const state = await g.eval(([t, d, c, arg, n]) => window.__director.step(t, d, c, arg, n), [i * dt, dt, code, shot.arg ?? null, keep ? samples : next - i < 8 ? 1 : 0]);
    if (state.lost) throw new Error(LOST);
    if (!keep) continue;
    if (state.loading || state.menu) throw new Error(`picture ${i} would show ${state.loading ? 'a loading screen' : `the menu "${state.menu}"`}`);
    if (state.compiling) compiling++;
    const picture = await g.tab.screenshot({ type: 'jpeg', quality: 96, timeout: 300000 });
    await sink?.write(picture);
    if (shown.includes(i)) row.push({ picture, text: `${id} ${(i * dt).toFixed(1)} s` });
    shooting += performance.now() - t0;
    if (++taken % 30 === 0) console.log(`${id}: picture ${i + 1} of ${total}, ${(shooting / taken / 1000).toFixed(2)} s each`);
  }
  await sink?.end();
  await g.eval(() => {
    window.__machine.stop();
    window.__director.give();
  });
  await shot.after?.(g);
  const report = { id, card: card.name, backend: card.backend, quality: card.quality, size: o.size, scale, fps, samples, pictures: taken, secondsPerPicture: Number((shooting / taken / 1000).toFixed(3)), seconds: Math.round((performance.now() - from) / 1000), stillCompiling: compiling };
  writeFileSync(`${out}/${id}.json`, `${JSON.stringify(report)}\n`);
  console.log(`${id}: ${taken} pictures; ${report.secondsPerPicture} s each, ${report.seconds} s in all${compiling ? `; ${compiling} with shaders still being written` : ''}`);
  return row;
}

mkdirSync(out, { recursive: true });
const server = o.url ? null : await serve(o.dist);
const open = () => openStudio(loadPlaywright(), { url: o.url ?? server.url, width, height, scale, quality: o.quality });
let studio = await open(), failed = 0;
const rows = [];
try {
  const { card } = studio;
  console.log(`card: ${card.name || 'unnamed'} (${card.backend}${card.software ? ', SOFTWARE' : ''}), quality ${card.quality}`);
  if (o['real-card'] && (card.software || card.backend !== 'webgpu')) throw new Error('no real graphics card');
  for (const id of ids) for (let again = true; again;) {
    again = false;
    try {
      rows.push(await film(studio.g, id, card));
    } catch (error) {
      console.error(`${id}: ${error.message}`);
      if (studio.g.tab.isClosed() || error.message === LOST || /capture screenshot|crashed|has been closed/.test(error.message)) {
        // A new game, and the shot once more; the second time it is the fault of the shot.
        again = studio.retry !== id;
        await studio.browser.close().catch(() => {});
        studio = Object.assign(await open(), { retry: id });
      } else await studio.g.eval(() => (window.__machine.stop(), window.__director.give())).catch(() => {});
      if (!again) failed++;
    }
  }
  // A film has more pictures than fit in a row.
  const short = rows.filter((row) => row.length).flatMap((row) => (row.length > 4 ? [row.slice(0, 4), row.slice(4)] : [row]));
  if (short.length) await sheet(studio.browser, short, `${out}/sheet.jpg`);
} finally {
  await studio.browser.close();
  server?.close();
}
process.exit(failed ? 1 : 0);
