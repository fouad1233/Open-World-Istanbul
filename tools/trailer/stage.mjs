/** The running game as a film studio: opens it, puts the camera of a shot in the place of the game's own and hands out picture by picture. */
import { launchBrowser } from '../lib/browser.mjs';
import { Session } from '../qa/play/session.mjs';
import { pose } from './path.mjs';
import { shutter } from './shutter.mjs';

// The Mac of the runner has a real card only for the full browser, and only through Metal.
const MAC_FLAGS = ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal', '--autoplay-policy=no-user-gesture-required'];

/** Lives in the page. */
function director() {
  let shot = null, own = null, eye = null, swing = null;
  const point = { x: 0, y: 0, z: 0 };
  const moving = () => shot.follow ?? shot.watch;
  const thing = () => {
    const o = moving() === 'vehicle' ? window.__qa.player.vehicle : window.__qa.player;
    if (!o) throw new Error(`nothing to follow: the player is ${window.__qa.player.mode}, in no vehicle`);
    return o;
  };
  /** The way the thing looks, with `lag` seconds of delay, as a cameraman would. */
  const heading = (o, t) => {
    if (shot.turn === false) return 0;
    if (!shot.lag) return o.yaw;
    swing ??= { yaw: o.yaw, t };
    const gap = Math.atan2(Math.sin(o.yaw - swing.yaw), Math.cos(o.yaw - swing.yaw));
    swing.yaw += gap * (1 - Math.exp(-Math.max(0, t - swing.t) / shot.lag));
    swing.t = t;
    return swing.yaw;
  };
  /** [e, u, n] of the shot to the world. */
  const there = ([e, u, n]) => [shot.x + e, u, shot.z - n];
  /** [right, up, ahead] of a thing to the world. */
  const beside = (o, yaw) => ([a, u, b]) => {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    return [o.position.x + c * a - s * b, o.position.y + u, o.position.z - s * a - c * b];
  };
  /** Moves the eye over the glass of a lens: what lies `sharp` metres ahead stays where it is, everything else becomes soft. */
  const throughLens = (from, look, [a, b]) => {
    const way = look.map((v, i) => v - from[i]), far = Math.hypot(...way), [x, y, z] = way.map((v) => v / far), flat = Math.hypot(x, z) || 1, sharp = shot.sharp ?? far;
    const right = [-z / flat, 0, x / flat], up = [(-x * y) / flat, flat, (-z * y) / flat];
    for (let i = 0; i < 3; i++) {
      look[i] = from[i] + [x, y, z][i] * sharp;
      from[i] += right[i] * a + up[i] * b;
    }
  };
  const director = (window.__director = {
    t: 0,
    glass: null,
    apply() {
      const { camera } = window.__qa.service('render'), p = window.__pose(shot.keys, director.t);
      const o = moving() && thing(), from = (shot.follow ? beside(o, heading(o, director.t)) : there)(p.from), look = (shot.follow ? beside(o, heading(o, director.t)) : shot.watch ? beside(o, 0) : there)(p.look);
      if (director.glass) throughLens(from, look, director.glass);
      camera.position.set(...from);
      camera.lookAt(...look);
      if (Math.abs(camera.fov - p.fov) > 0.01) {
        camera.fov = p.fov;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
      if (moving()) return;
      const focus = shot.focus === 'camera' ? from : shot.focus === 'look' ? look : [shot.x + shot.focus[0], 0, shot.z - shot.focus[1]];
      [point.x, point.z] = [focus[0], focus[2]];
    },
    /** From now on the camera is ours; called again, it starts the same shot over. */
    take(options) {
      const qa = window.__qa, camera = qa.service('camera'), world = qa.service('world');
      shot = options;
      swing = null;
      eye?.away();
      const p = world.toLocal(shot.at);
      [shot.x, shot.z] = [p.x, p.z];
      camera.mode = 'scripted';
      // The module calls `update` after everything has moved: what is followed does not lag a step behind.
      own ??= camera.update;
      camera.update = () => director.apply();
      qa.player.character.visible = shot.player;
      qa.player.invincible = true;
      director.t = 0;
      director.apply();
      if (!moving()) world.setFocus(() => point);
    },
    give() {
      if (!shot) return;
      const qa = window.__qa, camera = qa.service('camera');
      eye?.away();
      camera.update = own;
      camera.release();
      qa.player.character.visible = true;
      qa.service('world').setFocus(() => qa.player.position);
      shot = null;
    },
    /** Steps without drawing until the streets around the focus are there. Returns the seconds it took, real ones. */
    async settle(limit = 90) {
      const qa = window.__qa, world = qa.service('world'), jobs = qa.service('jobs'), from = performance.now();
      for (let quiet = 0; quiet < 10;) {
        window.owi.step(1 / 240);
        await new Promise((r) => setTimeout(r, 8));
        const at = moving() ? thing().position : point, { pending } = jobs;
        // A wider circle than the near ring of the weakest preset would never be ready.
        quiet = world.isReady(at.x, at.z, 150) && pending.worker + pending.main === 0 ? quiet + 1 : 0;
        if (performance.now() - from > limit * 1000) break;
      }
      return (performance.now() - from) / 1000;
    },
    /**
     * One step of `dt` seconds to the second `t` of the film. `samples` 0 draws nothing and is much faster; more than one are spread over the
     * second half of the step, as long as the shutter is open, and mixed.
     */
    async step(t, dt, code, arg, samples) {
      const steer = code && (0, eval)(`(${code})`);
      const go = (at, seconds) => {
        // What `each` leads by hand leans by the way it has made in this step, and the steps of the shutter are uneven.
        window.owi.time.dt = seconds;
        steer?.(arg, at);
        director.t = at;
        window.owi.step(seconds);
      };
      await window.__machine.tick(dt * 1000);
      if (samples > 1) {
        eye ??= window.__shutter(window.__qa.service('render').renderer.domElement);
        go(t - dt / 2, dt / 2);
        eye.open();
        for (let k = 0; k < samples; k++) {
          const wide = (shot.lens ?? 0) * Math.sqrt((k + 0.5) / samples);
          director.glass = shot.lens ? [wide * Math.cos(k * 2.4), wide * Math.sin(k * 2.4)] : null;
          window.owi.hold('render')();
          go(t - (dt / 2) * (1 - (k + 1) / samples), dt / 2 / samples);
          eye.add(1 / samples);
          window.owi.hold('render');
        }
        director.glass = null;
        eye.close();
      } else {
        if (samples) {
          window.owi.hold('render')();
          await new Promise((r) => requestAnimationFrame(r));
        }
        go(t, dt);
        window.owi.hold('render');
      }
      const s = window.owi.services, render = s.get('render');
      return { compiling: render.compiling, loading: !!s.tryGet('loading')?.visible, menu: s.tryGet('menus')?.current ?? null, lost: !!document.getElementById('gpu-lost') };
    },
  });
}

/** Starts the game up to the first street and returns `{ g, browser, card }`. */
export async function openStudio(playwright, { url, width, height, scale, quality }) {
  const mac = process.platform === 'darwin';
  const browser = mac ? await playwright.chromium.launch({ channel: 'chromium', args: MAC_FLAGS }) : await launchBrowser(playwright);
  const tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  const g = new Session(tab, '/tmp/owi-trailer/shot', performance.now() + 3600000);
  await g.prepare();
  await tab.addInitScript(`window.__pose = ${pose.toString()}; window.__shutter = ${shutter.toString()}`);
  await tab.addInitScript(director);
  tab.on('pageerror', (e) => console.log(`page error: ${e.message}`));
  tab.on('console', (m) => {
    // three.js says this about every shader with an early return, a hundred times.
    if (/^(warning|error)$/.test(m.type()) && !m.text().includes('inline \'Fn()\'')) console.log(`page ${m.type()}: ${m.text().slice(0, 300)}`);
  });
  await tab.goto(`${url}${url.includes('?') ? '&' : '?'}quality=${quality}`, { waitUntil: 'commit' });
  if (!await g.until(() => window.owi?.services.tryGet('menus')?.current === 'start', null, 600)) throw new Error('no start screen');
  await g.eval(() => window.owi.events.on('game:started', () => (window.__started = true)));
  await tab.getByText('Yeni oyun').first().click({ timeout: 60000 });
  if (!await g.until(() => window.__started === true, null, 120)) throw new Error('the game does not start');
  await g.until((n) => window.owi.time.frame > n, await g.eval(() => window.owi.time.frame + 6), 300);
  await g.eval(() => window.__qa.freeze());
  // A new game asks whether the player wants to be shown around.
  const asks = () => !!window.owi.services.tryGet('dialog')?.open;
  await g.run(3, asks);
  for (let i = 0; i < 5 && (await g.eval(asks)); i++) {
    await g.tap('skip');
    await g.run(0.6);
  }
  const card = await g.eval(async () => {
    const info = (await navigator.gpu?.requestAdapter())?.info, render = window.__qa.service('render');
    const name = [info?.vendor, info?.architecture, info?.device, info?.description].filter(Boolean).join(' ');
    return { name, fallback: info?.isFallbackAdapter === true, backend: render.backend, quality: render.quality.level };
  });
  card.software = card.fallback || /swiftshader|llvmpipe|warp|software|basic render/i.test(card.name);
  return { g, browser, card };
}
