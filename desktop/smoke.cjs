/**
 * Started with --smoke=<folder> the program plays its own first minute and writes pictures and log.json into the folder.
 * This is how we see it on machines we do not have. Ends with 0 when the city stood and was to be seen, otherwise with 1.
 */
const { app } = require('electron');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { setTimeout: sleep } = require('node:timers/promises');
const { askCard } = require('./card.cjs');

/** Seconds: the longest wait for the city (without a graphics card it takes many minutes), and how long the pictures are counted. */
const LIMIT = 1500, COUNT = 10;

async function smoke(win, target, load) {
  const page = win.webContents, folder = resolve(target), born = process.getCreationTime() ?? Date.now(), errors = new Map();
  const log = {
    version: app.getVersion(), system: `${process.platform} ${process.getSystemVersion()} ${process.arch}`,
    electron: process.versions.electron, chromium: process.versions.chrome,
  };
  const seconds = () => Number(((Date.now() - born) / 1000).toFixed(1));
  const note = (text) => errors.set(text, (errors.get(text) ?? 0) + 1);
  /** Runs a function in the page. */
  const ask = (what, ...values) => page.executeJavaScript(`(${what})(...${JSON.stringify(values)})`, true);
  const until = async (what) => {
    while (!(await ask(what))) await sleep(500);
  };
  const picture = async (name) => {
    const image = await page.capturePage();
    writeFileSync(join(folder, `${name}.png`), image.toPNG());
    return image;
  };
  mkdirSync(folder, { recursive: true });

  const trouble = new Promise((_done, fail) => {
    setTimeout(() => fail(new Error(`no city after ${LIMIT} s`)), LIMIT * 1000);
    page.on('render-process-gone', (_event, { reason }) => fail(new Error(`the page died: ${reason}`)));
  });
  app.on('child-process-gone', (_event, { type, reason }) => reason !== 'clean-exit' && note(`${type} process: ${reason}`));
  page.on('console-message', ({ level, message }) => level === 'error' && note(message.slice(0, 400)));

  // Temporary, for one measurement on this chip: single plants instead of the game.
  const play = async () => {
    const { ADDRESS } = require('./serve.cjs');
    win.setAlwaysOnTop(true);
    app.focus({ steal: true });
    page.setBackgroundThrottling(false);
    await load();
    log.card = await askCard(page);
    log.rows = {};
    for (const [variant, query] of [['as it was', ''], ['derivative before the and', '&hoist=1']]) {
      await win.loadURL(new URL(`bench.html?quality=low&renderScale=0.925${query}`, ADDRESS).href);
      await until(() => !!(window.__shot?.done || window.__shot?.error));
      const state = await ask(() => window.__shot);
      if (state.error) throw new Error(state.error);
      for (const shape of [5, 4, 0, 7, 24]) {
        const r = await ask(async (shape) => {
          const b = window.bench, f = b.sizeFactor(b.SHAPES[shape].height), rows = [], pics = [];
          b.plant([{ x: 0, y: 0, z: 0, shape, yaw: 1, scale: 1, rank: 0 }]);
          const size = [Math.min(1008, Math.ceil(((b.SHAPES[shape].radius * 2.6) / (24 * f)) * 530 / 16) * 16), Math.min(640, Math.ceil(((b.SHAPES[shape].height * 1.25) / (24 * f)) * 530))];
          const shot = async (distance, as) => (b.look(shape, { distance, around: 50, as }), await b.steps(1), b.alone(size));
          let bright = 0;
          for (let i = 0; i < 8; i++) {
            const d = (23.5 + i * 0.75) * f, near = await shot(d, 10 * f), far = await shot(d, 60 * f), mix = await shot(d), n = [near, far, mix].map(b.numbers), s = b.shared(near, far, mix);
            bright ||= n[0].light * 3;
            const t = Math.min(1, Math.max(0, (d / f - 28 * 0.86) / (28 * 0.14))), u = t * t * (3 - 2 * t);
            rows.push([+(d / f).toFixed(2), +u.toFixed(2), n[0].area, n[1].area, n[2].area, Math.round(n[0].area * (1 - u) + n[1].area * u), +s.holes.toFixed(4)].join(' '));
            pics.push(await b.png(mix, bright));
          }
          return { rows, pics };
        }, shape);
        (log.rows[variant] ??= {})[`shape ${shape}: distance, change, near, far, mix, fair, holes`] = r.rows;
        r.pics.forEach((p, i) => writeFileSync(join(folder, `${query ? 'hoist' : 'was'}-${shape}-${i}.png`), Buffer.from(p, 'base64')));
      }
    }
  };

  try {
    await Promise.race([trouble, play()]);
  } catch (error) {
    log.trouble = error.message;
    await Promise.race([picture('end').catch(() => {}), sleep(30000)]);
  }
  // Leaves as a player does, by closing the window. The game must hear of it while it can still save.
  log.toldBeforeClosing = false;
  page.on('console-message', ({ message }) => (log.toldBeforeClosing ||= message === 'smoke: out of sight'));
  const end = () => {
    log.errors = Object.fromEntries(errors);
    writeFileSync(join(folder, 'log.json'), JSON.stringify(log, null, 2));
    app.exit(log.trouble ? 1 : 0);
  };
  app.on('will-quit', end);
  setTimeout(() => {
    log.trouble ??= 'the window does not close';
    end();
  }, 20000);
  win.close();
}

/** Runs in the page: the game has begun and has been drawn a few times, no cover lies over it, the ground is there. */
function stands() {
  const { services, time } = window.owi, { x, z } = services.get('player').position;
  return time.frame > window.startedAt + 6 && !services.tryGet('loading')?.visible && services.get('world').isReady(x, z, 100);
}

/** Runs in the page: pictures the game draws in so many seconds, and what it draws them with. */
function count(seconds) {
  const { services, time } = window.owi, render = services.get('render'), first = time.frame, begin = performance.now();
  let covered = false, refreshes = 0, counting = true, last = 0, drawn = time.frame;
  // Milliseconds since the refresh before, `*` = with a picture. One picture at every second refresh of 60 Hz reads "16.7* 16.7 16.7* 16.7".
  const rhythm = [];
  requestAnimationFrame(function tick(now) {
    if (refreshes++ && rhythm.length < 300) rhythm.push(`${(now - last).toFixed(1)}${time.frame > drawn ? '*' : ''}`);
    last = now, drawn = time.frame;
    if (counting) requestAnimationFrame(tick);
  });
  const watch = setInterval(() => (covered ||= services.tryGet('loading')?.visible === true), 200);
  return new Promise((done) => setTimeout(() => {
    clearInterval(watch);
    counting = false;
    // The game draws a picture at every second refresh of a screen of 60 Hz. The screens of the test machines have odd rates.
    const each = (n) => Number(((n * 1000) / (performance.now() - begin)).toFixed(1));
    done({
      covered, framesPerSecond: each(time.frame - first), refreshesPerSecond: each(refreshes), rhythm: rhythm.join(' '),
      game: { ...render.gpu, quality: render.quality.level, size: render.size, ...render.stats },
    });
  }, seconds * 1000));
}

/** One colour where the city should be: in the middle of the picture, away from the texts at the edges. */
function isSheet(image) {
  const { width, height } = image.getSize(), third = (n) => Math.round(n / 3);
  const pixels = image.crop({ x: third(width), y: third(height), width: third(width), height: third(height) }).toBitmap();
  let low = 255, high = 0;
  for (let i = 1; i < pixels.length; i += 4) {
    low = Math.min(low, pixels[i]);
    high = Math.max(high, pixels[i]);
  }
  return high - low < 30;
}

module.exports = { smoke };
