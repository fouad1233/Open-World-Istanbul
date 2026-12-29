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
    log.first = await ask(() => ({ memory: JSON.stringify(localStorage), fit: window.owi.services.get('render').fit, scene: window.owi.services.get('render').sceneSize }));
    await sleep(3000);
    await ask(() => {
      window.owi.events.on('game:started', () => (window.startedAt = window.owi.time.frame));
      [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Yeni oyun')).click();
    });
    await until(stands);
    await ask(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Eğitimi geç'))?.click());
    await sleep(3000);
    await until(stands);
    await ask(() => void (window.picture = (name) => new Promise((done) => ((window.pictureDone = done), console.log(`picture: ${name}`)))));
    log.steps = [];
    let n = 0;
    const step = async (what, keep) => {
      const found = await ask(shadeStep, what), name = `${String(n++).padStart(2, '0')}-${what.old ? 'old' : 'repaired'}-${found.level}`;
      if (keep) await ask((x) => window.picture(x), name);
      log.steps.push({ name, ...found });
      writeFileSync(join(folder, 'steps.json'), JSON.stringify(log.steps, null, 1));
    };
    const HERE = [41.0440, 29.0155, 60], AWAY = [41.0370, 28.9850, 20];
    // The first build of a preset takes this machine half a minute.
    for (const quality of ['medium', 'low', 'high']) await step({ old: false, quality });
    await step({ old: false, go: HERE });
    const round = async (old) => {
      for (const quality of ['low', 'high', 'medium', 'high', 'low', 'medium', 'low', 'high']) await step({ old, quality }, quality !== 'high');
      await step({ old, quality: 'medium', leave: AWAY, go: HERE }, true);
      await step({ old, quality: 'high' });
    };
    for (const old of [true, false, true, false]) await round(old);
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
  const module = device.createShaderModule({ code }), add = { srcFactor: 'one', dstFactor: 'one' }, SIZE = 512;
  const pipeline = await device.createRenderPipelineAsync({ layout: 'auto', vertex: { module }, fragment: { module, targets: [{ format: 'rgba8unorm', blend: { color: add, alpha: add } }] } });
  const view = device.createTexture({ size: [SIZE, SIZE], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT }).createView();
  /** A piece of work; `end` is set when the page hears that the card has finished it. */
  const heard = () => {
    const w = { end: 0 };
    w.over = queue.onSubmittedWorkDone().then(() => (w.end = performance.now()));
    return w;
  };
  const work = (layers) => {
    const encoder = device.createCommandEncoder(), pass = encoder.beginRenderPass({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }] });
    pass.setPipeline(pipeline);
    pass.draw(3, layers);
    pass.end();
    queue.submit([encoder.finish()]);
    return heard();
  };
  const middle = (list) => list.slice().sort((a, b) => a - b)[list.length >> 1] ?? 0;
  /** Milliseconds for so many layers while the card has no pause; the second half counts. */
  const pure = async (layers, n) => {
    const all = Array.from({ length: n }, () => work(layers));
    await all.at(-1).over;
    return (all.at(-1).end - all[n >> 1].end) / (n - 1 - (n >> 1));
  };
  let layers = light ? 1 : 8;
  if (!light) for (let i = 0; i < 4; i++) layers = Math.max(1, Math.min(4000, Math.round((layers * 3) / Math.max(0.05, await pure(layers, 120)))));
  const GAUGE = layers * 2, CHUNK = layers;
  let turn = 0;
  out.layers = { gauge: GAUGE, chunk: CHUNK, chunkMs: r2(await pure(CHUNK, light ? 6 : 80)) };

  let suns = [], pictures = [], before = null, count = 0, typical = 8;
  const draw = (dt, every) => {
    // As environment/light/cascades.ts does while riding: the nearest map 30 times a second, one of the others in turn.
    if (count++ % every === 0 && suns.length) {
      suns[0].shadow.needsUpdate = true;
      if (suns.length > 1) suns[1 + (Math.floor(count / every) % (suns.length - 1))].shadow.needsUpdate = true;
    }
    const p = { begun: performance.now(), before };
    render.render(dt);
    p.cpu = performance.now() - p.begun;
    typical += (p.cpu - typical) * 0.2;
    p.told = heard();
    pictures.push(p);
    return p;
  };
  const settle = async () => {
    await queue.onSubmittedWorkDone();
    await nap(20);
    const zero = pictures[0]?.begun ?? 0;
    // [begun, processor, done, done with the ballast before it, done with the gauge after it], milliseconds of the page.
    const list = pictures.map((p) => [p.begun - zero, p.cpu, p.told.end - zero, p.before ? p.before.end - zero : null, p.gauge ? p.gauge.end - zero : null].map((v) => (v === null ? null : r2(v))));
    pictures = [];
    before = null;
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
      const p = draw((every * 16.7) / 1000, every === 1 ? 2 : 1);
      if (turn++ % 4 === 0) p.gauge = work(GAUGE);
    }, long);
  };
  /** The same with ballast in every pause, also in those in which the processor is still ordering. */
  const full = async (every, long) => {
    let n = 0, open = 0, on = true;
    const load = () => {
      open++;
      before = work(CHUNK);
      void before.over.then(() => {
        open--;
        while (on && open < 2) load();
      });
    };
    load();
    await refreshes(() => {
      if (n++ % every) return;
      for (let i = Math.ceil(typical / 3) + 1 - open; i > 0; i--) load();
      const p = draw((every * 16.7) / 1000, every === 1 ? 2 : 1);
      if (turn++ % 4 === 0) p.gauge = work(GAUGE);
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

/** Runs in the page: one change of preset, then every shader that is in use. `old` = as before the repair, a record is asked for its attributes when its geometry goes. */
async function shadeStep({ old, quality, go, leave }) {
  const { services, settings, time } = window.owi, r = services.get('render'), { renderer } = r, { backend, _objects: objects, _nodes: nodes } = renderer, nap = (ms) => new Promise((d) => setTimeout(d, ms));
  if (!window.made) {
    window.made = { old: false, outside: 0 };
    const make = objects.createRenderObject, build = nodes.getForRender;
    objects.createRenderObject = (...a) => {
      const o = make.apply(objects, a), clear = o.onGeometryDispose;
      o.geometry.removeEventListener('dispose', clear);
      o.onGeometryDispose = () => {
        if (window.made.old) o.getAttributes();
        clear();
      };
      o.geometry.addEventListener('dispose', o.onGeometryDispose);
      return o;
    };
    nodes.getForRender = function (o) {
      if (!renderer._currentRenderContext && nodes.get(o).nodeBuilderState === undefined) window.made.outside++;
      return build.call(this, o);
    };
  }
  Object.assign(window.made, { old, outside: 0 });
  const from = performance.now(), jump = async ([lat, lon, heading]) => {
    const yaw = (-heading * Math.PI) / 180, p = services.get('world').toLocal([lat, lon]);
    await services.get('player').teleport({ x: p.x, z: p.z }, yaw);
    services.get('camera').lookTo(yaw, 0.02);
  };
  if (quality) settings.set('quality', quality);
  if (leave) await jump(leave);
  if (go) await jump(go);
  services.get('environment').setTime(12);
  services.get('environment').setWeather?.('clear', 0);
  await nap(300);
  while ((r.busy || services.get('loading').visible) && performance.now() - from < 45000) await nap(50);
  await nap(1500);
  // Everything that is drawn in the next pictures.
  const used = new Set(), draw = backend.draw, first = time.frame;
  backend.draw = function (o, info) {
    used.add(o);
    return draw.call(this, o, info);
  };
  while (time.frame < first + 3) await nap(10);
  backend.draw = draw;
  const sunless = new Set(), lit = new Set();
  for (const o of used) {
    if (o.scene !== r.scene || o.material.isShadowPassMaterial || !o.object.receiveShadow) continue;
    (o.getNodeBuilderState().fragmentShader.includes('textureSampleCompare') ? lit : sunless).add(o.object.name || o.object.type);
  }
  return { old, quality, level: r.quality.level, jumped: !!(go || leave), seconds: Math.round(performance.now() - from) / 1000, outside: window.made.outside, lit: lit.size, sunless: [...sunless] };
}

const PLAN = {};

module.exports = { smoke };
