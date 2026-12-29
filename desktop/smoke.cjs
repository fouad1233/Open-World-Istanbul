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
    await page.debugger.sendCommand('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
    page.on('console-message', async ({ message }) => {
      if (!message.startsWith('picture: ')) return;
      const { data } = await page.debugger.sendCommand('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
      writeFileSync(join(folder, `${message.slice(9)}.jpg`), Buffer.from(data, 'base64'));
      await ask(() => window.pictureDone());
    });
    await ask(() => localStorage.clear());
    const again = Date.now();
    await load();
    await until(() => window.owi?.services.tryGet('menus')?.current === 'start');
    log.secondsToStart = Number(((Date.now() - again) / 1000).toFixed(1));
    log.calibrated = await ask(() => ({ memory: JSON.stringify(localStorage), pixels: window.owi.services.get('render').sceneSize, quality: window.owi.services.get('render').quality.level, ratio: devicePixelRatio, window: [innerWidth, innerHeight] }));
    await sleep(3000);
    await ask(() => {
      window.owi.events.on('game:started', () => (window.startedAt = window.owi.time.frame));
      [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Yeni oyun')).click();
    });
    await until(stands);
    log.secondsToCity = seconds();
    await ask(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Eğitimi geç'))?.click());
    await sleep(3000);
    await until(stands);
    await ask(() => void (window.picture = (name) => new Promise((done) => ((window.pictureDone = done), console.log(`picture: ${name}`)))));
    const found = await ask(measure, PLAN);
    writeFileSync(join(folder, 'measure.json'), JSON.stringify(found));
    log.layers = found.layers;
    page.debugger.detach();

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

/** Runs in the page. Draws the same standing picture at different paces and writes down when the card began and ended each. */
async function measure({ places, configs, rounds, seconds, light }) {
  const { owi } = window, { services, settings } = owi, render = services.get('render'), { renderer } = render, { backend } = renderer, { device } = backend, { queue } = device;
  const nap = (ms) => new Promise((r) => setTimeout(r, ms)), out = { exact: render.exactClock, sets: [], notes: [] }, r2 = (v) => Math.round(v * 100) / 100;

  // Ballast and gauge: always the same work in a small picture. Layers are added up, otherwise the card would leave the hidden ones out.
  const code = `@vertex fn v(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0.0, 1.0); }
    @fragment fn f(@builtin(position) at: vec4f) -> @location(0) vec4f {
      var x = at.xy * 0.001;
      for (var i = 0; i < 64; i++) { x = fract(sin(x.yx * 12.9898 + 0.1) * 437.585453) + x * 0.5; }
      return vec4f(x * 0.01, 0.0, 1.0);
    }`;
  const module = device.createShaderModule({ code }), add = { srcFactor: 'one', dstFactor: 'one' }, SIZE = 512, MOST = 2000;
  const pipeline = await device.createRenderPipelineAsync({ layout: 'auto', vertex: { module }, fragment: { module, targets: [{ format: 'rgba8unorm', blend: { color: add, alpha: add } }] } });
  const view = device.createTexture({ size: [SIZE, SIZE], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT }).createView();
  const set = device.createQuerySet({ type: 'timestamp', count: MOST * 2 });
  const sum = device.createBuffer({ size: MOST * 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }), read = device.createBuffer({ size: MOST * 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  let used = 0;
  const work = (layers) => {
    const i = used < MOST ? used++ : -1, encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }],
      ...(i >= 0 ? { timestampWrites: { querySet: set, beginningOfPassWriteIndex: i * 2, endOfPassWriteIndex: i * 2 + 1 } } : {}),
    });
    pass.setPipeline(pipeline);
    pass.draw(3, layers);
    pass.end();
    queue.submit([encoder.finish()]);
    return i;
  };
  /** Milliseconds of every piece of work since the last call: [begin, end, begin, end, ...]. */
  const times = async () => {
    const n = used;
    if (!n) return [];
    const encoder = device.createCommandEncoder();
    encoder.resolveQuerySet(set, 0, n * 2, sum, 0);
    encoder.copyBufferToBuffer(sum, 0, read, 0, n * 16);
    queue.submit([encoder.finish()]);
    await read.mapAsync(GPUMapMode.READ, 0, n * 16);
    const t = Array.from(new BigUint64Array(read.getMappedRange(0, n * 16).slice(0)), (v) => Number(v) / 1e6);
    read.unmap();
    used = 0;
    return t;
  };
  const middle = (list) => list.slice().sort((a, b) => a - b)[list.length >> 1] ?? 0;
  /** Milliseconds for so many layers while the card has no pause. */
  const pure = async (layers, n) => {
    for (let i = 0; i < n; i++) work(layers);
    const t = await times();
    return middle(Array.from({ length: n - 1 }, (_, i) => t[i * 2 + 3] - t[i * 2 + 1]).slice(n >> 1));
  };
  let layers = light ? 1 : 8;
  if (!light) for (let i = 0; i < 4; i++) layers = Math.max(1, Math.min(4000, Math.round((layers * 3) / Math.max(0.05, await pure(layers, 80)))));
  const GAUGE = Math.max(1, layers >> 1), CHUNK = layers;
  out.layers = { gauge: GAUGE, chunk: CHUNK, chunkMs: r2(await pure(CHUNK, light ? 6 : 80)) };

  let suns = [], pictures = [], waiting = 0, count = 0, typical = 8;
  const draw = (dt, every) => {
    // As environment/light/cascades.ts does while riding: the nearest map 30 times a second, one of the others in turn.
    if (count++ % every === 0 && suns.length) {
      suns[0].shadow.needsUpdate = true;
      if (suns.length > 1) suns[1 + (Math.floor(count / every) % (suns.length - 1))].shadow.needsUpdate = true;
    }
    const p = { from: used - 1, begun: performance.now() }, timer = backend.beginTimer();
    render.render(dt);
    p.cpu = performance.now() - p.begun;
    typical += (p.cpu - typical) * 0.2;
    waiting++;
    backend.endTimer(timer).then((r) => {
      waiting--;
      if (r) [p.start, p.end] = [r.start, r.end];
    });
    pictures.push(p);
    return p;
  };
  const settle = async () => {
    for (let i = 0; i < 2000 && waiting; i++) {
      backend.resolveTimestamps();
      await nap(5);
    }
    const t = await times(), zero = pictures[0]?.begun ?? 0, first = pictures[0]?.start ?? 0;
    // [ordered at, start, end, processor, end of the ballast before it, begin and end of the gauge after it]; the first by the clock of the page, the rest by that of the card.
    const list = pictures.filter((p) => p.end).map((p) => [p.begun - zero, p.start - first, p.end - first, p.cpu, p.from >= 0 ? t[p.from * 2 + 1] - first : null, p.gauge >= 0 ? t[p.gauge * 2] - first : null, p.gauge >= 0 ? t[p.gauge * 2 + 1] - first : null].map((v) => (v === null ? null : r2(v))));
    pictures = [];
    return list;
  };
  const refreshes = (each, long) => new Promise((done) => {
    const until = performance.now() + long * 1000;
    const tick = () => {
      if (performance.now() > until) return done();
      requestAnimationFrame(tick);
      each();
    };
    requestAnimationFrame(tick);
  });
  /** One picture at every so many refreshes; the card rests in between. */
  const rest = (every, long) => {
    let n = 0;
    return refreshes(() => {
      if (n++ % every) return;
      draw((every * 16.7) / 1000, every === 1 ? 2 : 1).gauge = work(GAUGE);
    }, long);
  };
  /** The same with ballast in every pause, also in those in which the processor is still ordering. */
  const full = async (every, long) => {
    let n = 0, open = 0, on = true;
    const load = () => {
      open++;
      work(CHUNK);
      void queue.onSubmittedWorkDone().then(() => {
        open--;
        while (on && open < 2) load();
      });
    };
    load();
    await refreshes(() => {
      if (n++ % every) return;
      for (let i = Math.ceil(typical / 3) + 1 - open; i > 0; i--) load();
      draw((every * 16.7) / 1000, every === 1 ? 2 : 1).gauge = work(GAUGE);
    }, long);
    on = false;
  };
  /** Pictures without any pause, three on their way at once. */
  const chain = (long) => new Promise((done) => {
    const until = performance.now() + long * 1000;
    let open = 0;
    const more = () => {
      if (performance.now() > until) return void (open || done());
      while (open < 3) {
        open++;
        draw(0.0167, 2);
        void queue.onSubmittedWorkDone().then(() => {
          open--;
          more();
        });
      }
    };
    more();
  });

  for (const [name, at, heading] of places) {
    if (at) {
      const yaw = (-heading * Math.PI) / 180, p = services.get('world').toLocal(at);
      await services.get('player').teleport({ x: p.x, z: p.z }, yaw);
      services.get('camera').lookTo(yaw, 0.05);
      await nap(2000);
    }
    services.tryGet('environment')?.setTime(12);
    services.tryGet('environment')?.setWeather?.('clear', 0);
    for (let round = 0; round < rounds; round++) for (const [quality, scale] of configs) {
      settings.set('renderScale', scale);
      settings.set('quality', quality);
      await nap(300);
      const since = performance.now();
      while ((services.tryGet('loading')?.visible || render.busy) && performance.now() - since < 60000) await nap(100);
      await nap(light ? 100 : 1500);
      if (!round) await window.picture?.(`${name}-${quality}-${Math.round(scale * 100)}`);
      owi.halt();
      suns = [];
      render.scene.traverse((o) => void (o.isDirectionalLight && o.castShadow && suns.push(o)));
      const entry = { place: name, round, quality, scale, pixels: render.sceneSize, canvas: [renderer.domElement.width, renderer.domElement.height], calls: render.stats.drawCalls, triangles: render.stats.triangles, suns: suns.length, built: r2(performance.now() - since) };
      for (const [mode, run] of [['rest30', () => rest(2, seconds * 1.2)], ['full30', () => full(2, seconds)], ['rest60', () => rest(1, seconds * 1.2)], ['chain', () => chain(seconds * 0.8)]]) {
        await run();
        entry[mode] = await settle();
        await nap(200);
      }
      out.sets.push(entry);
      owi.run();
    }
  }
  return out;
}



const PLAN = { places: [["start", null, 0], ["ciragan", [41.0440, 29.0155], 60]], configs: [["low", 1], ["medium", 1], ["high", 1], ["medium", 0.8], ["high", 0.8]], rounds: 3, seconds: 2.5 };

module.exports = { smoke };
