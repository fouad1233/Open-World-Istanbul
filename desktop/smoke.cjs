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

  const play = async () => {
    // Nobody sits at a test machine: the game must not take the window for hidden or forgotten and slow down.
    win.setAlwaysOnTop(true);
    app.focus({ steal: true });
    page.setBackgroundThrottling(false);
    await load();
    // Only a loaded page answers the debugger.
    page.debugger.attach();
    await page.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
    log.card = await askCard(page);
    const { webgpu, webgl2, gpu_compositing: windows } = app.getGPUFeatureStatus();
    log.chromiumSays = { webgpu, webgl2, windows };
    if (!log.card) throw new Error('no graphics card: neither WebGPU nor WebGL2');
    await until(() => window.owi?.services.tryGet('menus')?.current === 'start');
    log.secondsToStart = seconds();
    // The loading cover fades slowly.
    await sleep(3000);
    await picture('1-start');
    log.notRunning = await ask(() => [...window.owi.reports.values()].filter((r) => r.state !== 'running').map((r) => `${r.id} ${r.state}: ${r.reason ?? ''}`));
    await ask(() => {
      window.owi.events.on('game:started', () => (window.startedAt = window.owi.time.frame));
      [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Yeni oyun')).click();
    });
    await until(stands);
    log.secondsToCity = seconds();
    await picture('2-city');
    // The question of a new game covers half of the street.
    await ask(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Eğitimi geç'))?.click());
    // Temporary: the search with a clock, in a window as large as that of a MacBook, and what is left of its answer at the next starts.
    page.on('console-message', ({ message }) => /quality /.test(message) && (log.said ??= []).push(`${seconds()} s: ${message.replace(/%c/g, '').slice(0, 200)}`));
    const note = () => ask(() => { const r = window.owi.services.get('render'), n = JSON.parse(localStorage.getItem('owi.render.fit2') ?? 'null'); for (const f of Object.values(n?.fits ?? {})) f.days = Math.round((f.until - Date.now()) / 8640) / 1e4 * 1e3 / 1e3, delete f.until; return { level: r.quality.level, fit: r.fit, scene: r.sceneSize, canvas: [r.renderer.domElement.width, r.renderer.domElement.height], busy: r.busy, note: n?.fits }; });
    log.runs = [];
    const tell = async (what) => { log.runs.push({ what, at: seconds(), ...(await note()) }); writeFileSync(join(folder, 'runs.json'), JSON.stringify(log.runs, null, 1)); };
    await sleep(3000);
    await tell('first start, no clock');
    await page.debugger.sendCommand('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
    await sleep(2000);
    await ask(standIn);
    for (const limit of ['30', '60']) {
      const from = Date.now();
      await ask((l) => { const { settings } = window.owi; window.trace.length = 0; settings.set('quality', 'high'); settings.set('fpsLimit', l); localStorage.removeItem('owi.render.fit2'); }, limit);
      await ask((r) => new Function(`return (${r})(120)`)(), String(ready));
      await ask(() => window.owi.settings.set('quality', 'auto'));
      const took = await ask((r) => new Function(`return (${r})(150)`)(), String(ready));
      await sleep(1500);
      await tell(`search with a clock at ${limit}, ${took} s, ${Math.round((Date.now() - from) / 1000)} s with the shaders of high`);
      await picture(`search-${limit}`);
      if (limit === '30') log.kept = await ask(() => localStorage.getItem('owi.render.fit2'));
      log[`trace${limit}`] = await ask(() => window.trace.map((t) => [t[0], t[1], Math.round(t[4] - t[2])]).reduce((all, [l, p, ms]) => { const k = `${l} ${p}`; (all[k] ??= []).push(ms); return all; }, {}));
    }
    // The next starts, with the answer for 30 pictures.
    for (const n of [2, 3]) {
      await ask((k) => { localStorage.setItem('owi.render.fit2', k); window.owi.settings.set('fpsLimit', '30'); }, log.kept);
      await ask((k) => localStorage.setItem('owi.render.fit2', k), log.kept);
      const from = Date.now();
      await load();
      await until(() => window.owi?.services.tryGet('menus')?.current === 'start');
      const start = (Date.now() - from) / 1000;
      await tell(`start ${n}: menu after ${start.toFixed(1)} s`);
      await ask(() => { window.owi.events.on('game:started', () => (window.startedAt = window.owi.time.frame)); [...document.querySelectorAll('button')].find((b) => /Yeni oyun|Devam/.test(b.textContent)).click(); });
      await until(stands);
      await ask(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Eğitimi geç'))?.click());
      await sleep(25000);
      await tell(`start ${n}: after 25 s of play`);
      await picture(`start-${n}`);
    }
    page.debugger.detach();
    page.setBackgroundThrottling(true);
    await ask(() => document.addEventListener('visibilitychange', () => console.log('smoke: out of sight')));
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

function standIn() {
  const r = window.owi.services.get('render'), b = r.renderer.backend, q = b.device.queue, trace = (window.trace = []);
  Object.defineProperty(b, 'hasTimestamp', { configurable: true, get: () => true });
  b.beginTimer = () => ({ from: performance.now(), level: r.quality.level, pixels: r.sceneSize.join('x') });
  b.endTimer = (t) => {
    const ordered = performance.now();
    return q.onSubmittedWorkDone().then(() => {
      const end = performance.now();
      trace.push([t.level, t.pixels, Math.round(t.from * 10) / 10, Math.round((ordered - t.from) * 10) / 10, Math.round(end * 10) / 10]);
      return { start: t.from, end, delta: end - t.from };
    });
  };
}
async function ready(seconds) {
  const { services } = window.owi, r = services.get('render'), from = performance.now();
  await new Promise((d) => setTimeout(d, 200));
  while ((r.busy || services.get('loading').visible) && performance.now() - from < seconds * 1000) await new Promise((d) => setTimeout(d, 20));
  return Math.round(performance.now() - from) / 1000;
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
