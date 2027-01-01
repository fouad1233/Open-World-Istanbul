#!/usr/bin/env node
/**
 * Films shots of shots.mjs from the running game, picture by picture with a fixed step, straight into ffmpeg.
 *
 *   node tools/trailer/shoot.mjs galata-golden bridge-night          the built game in dist/ (npx vite build)
 *   node tools/trailer/shoot.mjs galata-golden --url http://127.0.0.1:5173/index.html
 *   node tools/trailer/shoot.mjs galata-golden --stills --size 640x360 --quality low
 *
 * --stills  only the first, middle and last picture, as a contact sheet <id>.jpg, one above the other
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
    url: { type: 'string' }, dist: { type: 'string', default: 'dist' }, out: { type: 'string', short: 'o', default: 'shots/trailer' }, stills: { type: 'boolean', default: false },
    size: { type: 'string', default: '1920x1080' }, scale: { type: 'string', default: '1' }, quality: { type: 'string', default: 'ultra' }, fps: { type: 'string', default: '30' },
    'real-card': { type: 'boolean', default: false }, shots: { type: 'string' },
  },
});
const [width, height] = o.size.split('x').map(Number), scale = Number(o.scale), fps = Number(o.fps), out = resolve(o.out);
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

function take(g, shot, focus) {
  const { at, camera: keys, follow, player } = shot;
  return g.eval((options) => window.__director.take(options), { at, keys, follow: follow ?? null, player: player ?? !!follow, focus });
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
    if (shot.follow) {
      // What is followed has to drive there.
      for (let i = t ? 1 : 30; i <= 30; i++) await g.eval(([a, dt, c, arg]) => window.__director.step(a, dt, c, arg, false), [t - 1 + i / 30, 1 / 30, code, shot.arg ?? null]);
    } else await g.eval((at) => (window.__director.t = at, window.__director.apply()), t);
    await g.eval(() => window.__director.settle());
    await g.eval(() => window.__qa.draw(2));
    if (t >= shot.seconds) break;
  }
  if (shot.follow) await stand(g, shot);
  await take(g, shot, focus);
  await g.eval(() => window.__director.settle());
}

async function film(g, id, card) {
  const shot = SHOTS[id], total = Math.round(shot.seconds * fps), dt = 1 / fps, code = shot.each?.toString() ?? null;
  const wanted = o.stills ? [0, Math.floor(total / 2), total - 1] : null;
  const from = performance.now(), focus = focusOf(shot);
  await stand(g, shot);
  await rehearse(g, shot, focus);
  await g.tab.evaluate((hud) => {
    const style = document.getElementById('owi-film') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'owi-film' }));
    style.textContent = `* { cursor: none !important } vite-error-overlay${hud ? '' : ', body > :not(#game)'} { display: none !important }`;
    window.__machine.start();
  }, !!shot.hud);
  // Before the first picture: exposure, shadows and the smoothing over many frames find their rest. With `follow` the thing drives meanwhile.
  await g.eval((t) => (window.__director.t = t, window.__director.apply()), 0);
  await g.eval((s) => window.__qa.draw(Math.ceil(s * 30)), shot.preroll ?? 1);

  const file = `${out}/${id}.${o.stills ? 'jpg' : 'mp4'}`;
  const sink = ffmpeg(o.stills ? ['-vf', `scale=${width}:${height}:flags=lanczos,tile=1x3`, '-frames:v', '1', '-q:v', '2'] : VIDEO, file);
  let shooting = 0, taken = 0, compiling = 0;
  for (let i = 0; i < total; i++) {
    const keep = !wanted || wanted.includes(i), t0 = performance.now();
    // The smoothing over many frames needs a few drawn ones before a still.
    const drawn = !wanted || wanted.some((w) => i <= w && w - i < 8);
    const state = await g.eval(([t, d, c, arg, show]) => window.__director.step(t, d, c, arg, show), [i * dt, dt, code, shot.arg ?? null, drawn]);
    if (!keep) continue;
    if (state.loading || state.menu) throw new Error(`picture ${i} would show ${state.loading ? 'a loading screen' : `the menu "${state.menu}"`}`);
    if (state.compiling) compiling++;
    await sink.write(await g.tab.screenshot({ type: 'jpeg', quality: 96, timeout: 300000 }));
    shooting += performance.now() - t0;
    if (++taken % 30 === 0) console.log(`${id}: picture ${i + 1} of ${total}, ${(shooting / taken / 1000).toFixed(2)} s each`);
  }
  await sink.end();
  await g.eval(() => {
    window.__machine.stop();
    window.__director.give();
  });
  const report = { id, card: card.name, backend: card.backend, quality: card.quality, size: o.size, scale, fps, pictures: taken, secondsPerPicture: Number((shooting / taken / 1000).toFixed(3)), seconds: Math.round((performance.now() - from) / 1000), stillCompiling: compiling };
  writeFileSync(`${out}/${id}.json`, `${JSON.stringify(report)}\n`);
  console.log(`${id}: ${file}; ${report.secondsPerPicture} s a picture, ${report.seconds} s in all${compiling ? `; ${compiling} pictures with shaders still being written` : ''}`);
}

mkdirSync(out, { recursive: true });
const server = o.url ? null : await serve(o.dist);
const { g, browser, card } = await openStudio(loadPlaywright(), { url: o.url ?? server.url, width, height, scale, quality: o.quality });
let failed = 0;
try {
  console.log(`card: ${card.name || 'unnamed'} (${card.backend}${card.software ? ', SOFTWARE' : ''}), quality ${card.quality}`);
  if (o['real-card'] && (card.software || card.backend !== 'webgpu')) throw new Error('no real graphics card');
  for (const id of ids) {
    try {
      await film(g, id, card);
    } catch (error) {
      failed++;
      console.error(`${id}: ${error.message}`);
      rmSync(`${out}/${id}.${o.stills ? 'jpg' : 'mp4'}`, { force: true });
      // A page that has crashed takes no more shots.
      if (g.tab.isClosed()) break;
      await g.eval(() => (window.__machine.stop(), window.__director.give())).catch(() => {});
    }
  }
} finally {
  await browser.close();
  server?.close();
}
process.exit(failed ? 1 : 0);
