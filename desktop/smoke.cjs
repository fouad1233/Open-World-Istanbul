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
    // The first click on the picture catches the mouse, so that it turns the view.
    const [width, height] = win.getContentSize(), at = { x: width >> 1, y: height >> 1, button: 'left', clickCount: 1 };
    await sleep(2000);
    page.sendInputEvent({ type: 'mouseDown', ...at });
    page.sendInputEvent({ type: 'mouseUp', ...at });
    await sleep(2000);
    log.mouseCaught = await ask(() => document.pointerLockElement !== null);
    // On a weak card the game covers itself for a moment to change its preset; that is not a picture to count.
    for (let tries = 0; tries < 5; tries++) {
      await until(stands);
      const { covered, ...seen } = await ask(count, COUNT);
      Object.assign(log, seen);
      if (!covered) break;
    }
    await page.debugger.sendCommand('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
    await sleep(3000);
    log.smoothing = await ask(passes);
    await until(stands);
    if (isSheet(await picture('3-later'))) throw new Error('the picture is empty');
    if (log.notRunning.length) throw new Error('modules do not run');
    win.setFullScreen(true);
    // A Mac takes its time to slide the window over, and a larger picture needs new shaders.
    await sleep(4000);
    await Promise.race([until(() => window.owi.services.get('render').compiling === 0).then(() => until(stands)), sleep(60000)]);
    log.fullScreen = win.isFullScreen() && (await ask(() => document.fullscreenElement !== null));
    await picture('4-full-screen');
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

/** Runs in the page: every pass after the scene, drawn again and again until the card is done: milliseconds for one. */
async function passes() {
  const { settings, services, debug } = window.owi.context, render = services.get('render'), { renderer } = render, wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = {};
  settings.set('quality', 'low'); settings.set('renderScale', 0.925);
  await wait(9000);
  const slider = debug.items.find((i) => i.label.startsWith('antialias')), real = renderer.render, middle = (list) => list.toSorted((a, b) => a - b)[list.length >> 1];
  for (const mode of [1, 2, 1, 2]) {
    slider.set(mode);
    await wait(2500);
    for (let i = 0; i < 60 && render.compiling; i++) await wait(200);
    await wait(2500);
    const seen = [];
    renderer.render = function (scene, camera) {
      if (scene.isQuadMesh || (scene.children?.length === 2 && scene.children[1].geometry?.isInstancedBufferGeometry)) seen.push({ scene, camera, target: renderer.getRenderTarget() });
      return real.call(renderer, scene, camera);
    };
    for (const from = window.owi.time.frame; window.owi.time.frame < from + 2;) await wait(10);
    window.owi.halt();
    delete renderer.render;
    await wait(300);
    const kept = [renderer.toneMapping, renderer.outputColorSpace], list = [], known = new Set();
    renderer.toneMapping = 0;
    renderer.outputColorSpace = 'srgb-linear';
    for (const { scene, camera, target } of seen) {
      if (known.has(scene)) continue;
      known.add(scene);
      const times = [];
      for (let k = 0; k < 12; k++) {
        const begin = performance.now();
        for (let i = 0; i < 80; i++) {
          renderer.setRenderTarget(target);
          if (scene.isQuadMesh) scene.render(renderer);
          else real.call(renderer, scene, camera);
        }
        renderer.setRenderTarget(null);
        const sent = performance.now();
        await renderer.backend.device.queue.onSubmittedWorkDone();
        if (k > 1) times.push([(performance.now() - begin) / 80, (sent - begin) / 80]);
      }
      list.push({ name: `${scene.name}/${scene.material?.name ?? 'way'}`, into: target ? [target.texture.name, target.width, target.height] : 'canvas', ms: Number(middle(times.map((t) => t[0])).toFixed(3)), processor: Number(middle(times.map((t) => t[1])).toFixed(3)), all: times.map((t) => Number(t[0].toFixed(3))) });
    }
    [renderer.toneMapping, renderer.outputColorSpace] = kept;
    (out[mode] ??= []).push({ canvas: [render.canvas.width, render.canvas.height], scene: render.sceneSize, list });
    window.owi.run();
  }
  return out;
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
