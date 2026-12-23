import type { Kernel } from '@core';

/** What the camera should show: `at=lat,lon&heading=&pitch=&height=&time=&weather=&fov=&radius=`, angles in degrees. */
type Wish = URLSearchParams;

/**
 * Screenshot mode, driven by `npm run -s shot -- game` (tools/qa/shot.mjs): `?shot&at=lat,lon&heading=...&hud`.
 * Places the camera, waits until the world around it is built, then reports through `window.__shot`.
 * `window.__view('at=...')` shows the next place in the same session, so several pictures share one start.
 */
export async function takeShot(kernel: Kernel): Promise<void> {
  const { params, services } = kernel.context;
  if (!services.tryGet('render')) throw new Error(`No render module: ${JSON.stringify([...kernel.reports.values()].filter((r) => r.state !== 'running'))}`);
  const ui = services.tryGet('ui'), environment = services.tryGet('environment');
  if (ui && !params.has('hud')) ui.hudVisible = false;
  if (environment) environment.timeScale = 0;
  const done = await show(kernel, params);
  Object.assign(window, { __shot: { done }, __view: (query: string) => show(kernel, new URLSearchParams(query), true) });
}

async function show(kernel: Kernel, wish: Wish, again = false): Promise<object> {
  const { params, services, events } = kernel.context;
  const num = (name: string, fallback: number): number => Number(wish.get(name) ?? params.get(name) ?? fallback);
  const render = services.get('render'), world = services.tryGet('world'), environment = services.tryGet('environment');
  const camera = render.camera, started = performance.now(), draw = kernel.hold('render');

  if (environment && (!again || wish.has('time'))) environment.setTime(num('time', 11));
  const weather = wish.get('weather') ?? (again ? null : params.get('weather'));
  if (environment && weather) environment.setWeather(weather as Parameters<typeof environment.setWeather>[0], 0);

  const at = wish.get('at')?.split(',').map(Number);
  // Without a place the game's own camera stays in charge: a picture of real play.
  if (at || !world) {
    const p = at && world ? world.toLocal([at[0]!, at[1]!]) : { x: 0, z: 0 };
    const heading = (num('heading', 0) * Math.PI) / 180, pitch = (num('pitch', 0) * Math.PI) / 180;
    const controls = services.tryGet('camera');
    if (controls) controls.mode = 'scripted';
    world?.setFocus(() => camera.position);
    camera.position.set(p.x, num('height', 1.7), p.z);
    if (world) {
      await world.prepare(p.x, p.z, num('radius', 300));
      camera.position.y = Math.max(world.surfaceHeight(p.x, p.z, num('ymax', 9999)), 0) + num('height', 1.7);
    }
    camera.rotation.set(pitch, -heading, 0, 'YXZ');
    camera.fov = num('fov', camera.fov);
    camera.updateProjectionMatrix();
  }

  // Wait until streaming has been quiet for a while.
  const jobs = services.tryGet('jobs');
  const frames = (n: number): Promise<void> => new Promise((done) => {
    const end = kernel.time.frame + n;
    const poll = (): void => void (kernel.time.frame >= end ? done() : setTimeout(poll, 20));
    poll();
  });
  let quiet = 0;
  let last = performance.now();
  const off = events.on('world:tile', () => (last = performance.now()));
  const limit = num('wait', 60) * 1000;
  while (performance.now() - started < limit) {
    await frames(1);
    const busy = (jobs?.pending.worker ?? 0) + (jobs?.pending.main ?? 0) > 0 || performance.now() - last < 400;
    quiet = busy ? 0 : quiet + 1;
    if (quiet >= 4) break;
  }
  off();
  const loaded = performance.now();
  // Drawing starts here: shaders compile, exposure and antialiasing come to rest.
  draw();
  await frames(num('settle', params.get('quality') === 'low' ? 3 : 5));

  const failed = [...kernel.reports.values()].filter((r) => r.state === 'failed').map((r) => `${r.id}: ${r.reason}`);
  return {
    backend: render.backend, ...render.stats, loading: Number(((loaded - started) / 1000).toFixed(1)), drawing: Number(((performance.now() - loaded) / 1000).toFixed(1)), settled: quiet > 0,
    camera: camera.position.toArray().map((v) => Number(v.toFixed(1))), ...(failed.length ? { failed } : {}),
  };
}
