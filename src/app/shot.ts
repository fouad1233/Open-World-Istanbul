import type { VehicleKind } from '@contracts';
import '@contracts/ext/render.ts';
import type { Kernel } from '@core';

/** What the camera should show: `at=lat,lon&heading=&pitch=&height=&time=&weather=&fov=&radius=`, angles in degrees. */
type Wish = URLSearchParams;

/**
 * Screenshot mode, driven by `npm run -s shot -- game` (tools/qa/shot.mjs): `?shot&at=lat,lon&heading=...&hud`.
 * Places the camera, waits until the world around it is built, then reports through `window.__shot`.
 * `window.__view('at=...')` shows the next place in the same session, so several pictures share one start.
 * `vehicles=taxi,ferry-classic` parks these in front of the camera, side by side, boats on the nearest water.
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
  const parade = wish.get('vehicles')?.split(',').filter(Boolean);
  if (parade?.length) {
    // The sky needs a frame to know that it is night.
    await frames(2);
    await park(kernel, parade);
  }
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
  // Things without a finished shader are left out of the picture.
  const patience = performance.now() + 90000;
  await frames(1);
  while (render.busy && performance.now() < patience) await frames(1);
  await frames(num('settle', params.get('quality') === 'low' ? 3 : 5));

  const failed = [...kernel.reports.values()].filter((r) => r.state === 'failed').map((r) => `${r.id}: ${r.reason}`);
  return {
    backend: render.backend, ...render.stats, loading: Number(((loaded - started) / 1000).toFixed(1)), drawing: Number(((performance.now() - loaded) / 1000).toFixed(1)), settled: quiet > 0,
    camera: camera.position.toArray().map((v) => Number(v.toFixed(1))), ...(failed.length ? { failed } : {}),
  };
}

const FLOATS: ReadonlySet<VehicleKind> = new Set(['boat']);

/** Puts vehicles in a row across the view, three quarters towards the camera, lamps on at night, and steps back until all of them fit. */
async function park(kernel: Kernel, ids: string[]): Promise<void> {
  const { services } = kernel.context;
  const vehicles = services.get('vehicles'), world = services.get('world'), camera = services.get('render').camera, night = (services.tryGet('environment')?.night ?? 0) > 0.4;
  const known = ids.filter((id) => vehicles.catalogue.has(id) || console.error(`No vehicle "${id}"`));
  const sizes = known.map((id) => vehicles.catalogue.get(id)!.dimensions), widths = sizes.map((d) => d.length * 0.62 + d.width * 0.75 + 0.8);
  const row = widths.reduce((sum, w) => sum + w, 0), back = Math.max((row / 2) / Math.tan(((camera.fov * Math.PI) / 360)) / camera.aspect + Math.max(...sizes.map((d) => d.length)) * 0.5, 6);
  const afloat = known.some((id) => FLOATS.has(vehicles.catalogue.get(id)!.kind));
  let { x, z } = camera.position;
  if (afloat) {
    // Rings outwards until the whole row lies in water deep enough to float.
    search: for (let r = 0; r < 3000; r += 40) for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      const clear = [-1, 0, 1].every((k) => [-1, 0, 1].every((l) => world.isWater(px + k * row * 0.6, pz + l * back) && world.waterDepth(px + k * row * 0.6, pz + l * back) > 2));
      if (!clear) continue;
      ({ x, z } = { x: px, z: pz });
      break search;
    }
    await world.prepare(x, z, 300);
  }
  const yaw = camera.rotation.y, side = { x: Math.cos(yaw), z: -Math.sin(yaw) }, ahead = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  let at = -row / 2, highest = -Infinity;
  for (const [i, id] of known.entries()) {
    const s = at + widths[i]! / 2, px = x + side.x * s + ahead.x * back, pz = z + side.z * s + ahead.z * back;
    at += widths[i]!;
    const y = afloat ? 0.2 : world.surfaceHeight(px, pz, camera.position.y + 30) + 0.25;
    highest = Math.max(highest, y);
    // The front (-Z) looks at the camera, turned a little aside.
    const v = await vehicles.spawn(id, { position: [px, y, pz], yaw: yaw + Math.PI + 0.62, mode: 'dynamic' }).catch((e: unknown) => void console.error(`${id}: ${String(e)}`));
    if (v && night) Object.assign(v, { engineOn: true, lights: 'low', siren: true });
  }
  const tall = Math.max(...sizes.map((d) => d.height));
  camera.position.set(x, (afloat ? 0 : Math.max(highest, world.surfaceHeight(x, z, highest + 30))) + 1.2 + tall * 0.45, z);
  camera.rotation.set(-0.06, yaw, 0, 'YXZ');
}
