/** The running game as a film studio: opens it, puts the camera of a shot in the place of the game's own and hands out picture by picture. */
import { launchBrowser } from '../lib/browser.mjs';
import { Session } from '../qa/play/session.mjs';
import { pose } from './path.mjs';

// The Mac of the runner has a real card only for the full browser, and only through Metal.
const MAC_FLAGS = ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal', '--autoplay-policy=no-user-gesture-required'];

/** Lives in the page. */
function director() {
  let shot = null, own = null;
  const point = { x: 0, y: 0, z: 0 };
  const thing = () => (shot.follow === 'vehicle' ? window.__qa.player.vehicle : window.__qa.player);
  /** [e, u, n] of the shot to the world; with `follow`, [right, up, ahead] of that thing. */
  const place = ([a, u, b]) => {
    if (!shot.follow) return [shot.x + a, u, shot.z - b];
    const o = thing();
    if (!o) throw new Error(`nothing to follow: the player is ${window.__qa.player.mode}, in no vehicle`);
    const s = Math.sin(o.yaw), c = Math.cos(o.yaw);
    return [o.position.x + c * a - s * b, o.position.y + u, o.position.z - s * a - c * b];
  };
  const director = (window.__director = {
    t: 0,
    apply() {
      const { camera } = window.__qa.service('render'), p = window.__pose(shot.keys, director.t);
      const from = place(p.from), look = place(p.look);
      camera.position.set(...from);
      camera.lookAt(...look);
      if (Math.abs(camera.fov - p.fov) > 0.01) {
        camera.fov = p.fov;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
      if (shot.follow) return;
      const focus = shot.focus === 'camera' ? from : shot.focus === 'look' ? look : [shot.x + shot.focus[0], 0, shot.z - shot.focus[1]];
      [point.x, point.z] = [focus[0], focus[2]];
    },
    /** From now on the camera is ours; called again, it starts the same shot over. */
    take(options) {
      const qa = window.__qa, camera = qa.service('camera'), world = qa.service('world');
      shot = options;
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
      if (!shot.follow) world.setFocus(() => point);
    },
    give() {
      if (!shot) return;
      const qa = window.__qa, camera = qa.service('camera');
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
        const at = shot.follow ? thing().position : point, { pending } = jobs;
        // A wider circle than the near ring of the weakest preset would never be ready.
        quiet = world.isReady(at.x, at.z, 150) && pending.worker + pending.main === 0 ? quiet + 1 : 0;
        if (performance.now() - from > limit * 1000) break;
      }
      return (performance.now() - from) / 1000;
    },
    /** One step of `dt` seconds to the second `t` of the film; `drawn` false is much faster. */
    async step(t, dt, code, arg, drawn) {
      await window.__machine.tick(dt * 1000);
      if (code) (0, eval)(`(${code})`)(arg, t);
      director.t = t;
      const release = drawn && window.owi.hold('render');
      if (release) {
        release();
        await new Promise((r) => requestAnimationFrame(r));
      }
      window.owi.step(dt);
      window.owi.hold('render');
      const s = window.owi.services, render = s.get('render');
      return { compiling: render.compiling, loading: !!s.tryGet('loading')?.visible, menu: s.tryGet('menus')?.current ?? null };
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
  await tab.addInitScript(`window.__pose = ${pose.toString()}`);
  await tab.addInitScript(director);
  tab.on('pageerror', (e) => console.log(`page error: ${e.message}`));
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
