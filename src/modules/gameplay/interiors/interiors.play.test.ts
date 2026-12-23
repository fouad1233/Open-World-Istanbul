import { BufferGeometry, PerspectiveCamera, Scene, type Mesh, type Object3D } from 'three/webgpu';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { GameModule, ModuleManifest, Vec3 } from '@contracts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/player.ts';
import { Kernel, type ModuleSource } from '@core';
import { teaStage } from './cooking/tea.ts';
import type { Interiors } from './interiors.ts';

/** The real physics, player, backpack and rooms without a picture: a day at home from the door to the last glass of tea. */
const USED = ['physics', 'player', 'interaction', 'inventory', 'economy', 'interiors'];
const manifests = import.meta.glob<ModuleManifest>('/src/modules/*/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/*/*/index.ts');
const DT = 1 / 30;

const scene = new Scene(), camera = new PerspectiveCamera(), lamps = new Set<object>();
const render = { scene, camera, precompile: () => Promise.resolve(), stats: {} };
const lights = { add: (l: { color: string }) => {
  const handle = { intensity: 0, visible: true, color: { set: () => {} }, position: { set: () => {} }, look: l, remove: () => void lamps.delete(handle) };
  lamps.add(handle);
  return handle;
} };
/** Any element that swallows whatever is done to it. */
const element = (): unknown => new Proxy(() => {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => '' : element()), apply: () => element(), set: () => true });

let kernel: Kernel, interiors: Interiors;

/** Steps the game while real time runs, too: fades and pauses are timers. */
async function run(seconds: number): Promise<void> {
  for (let t = 0; t < seconds; t += DT) kernel.step(DT);
  await new Promise((r) => setTimeout(r, 1));
}
async function until(done: () => boolean, limit = 15000): Promise<void> {
  const start = performance.now();
  while (!done()) {
    if (performance.now() - start > limit) throw new Error(`waited in vain for ${done}`);
    await run(0.1);
    await new Promise((r) => setTimeout(r, 15));
  }
}
/** Stands at x, z of the room, looks at the thing, and presses the key. */
async function use(id: string, x: number, z: number): Promise<void> {
  const room = interiors.room!, { services } = kernel.context, at = room.model.anchor(`fixture.${id.slice(0, id.lastIndexOf('/'))}`)!.position;
  await services.get('player').teleport(room.toWorld([x, 0.05, z]), Math.atan2(x - at[0], z - at[2]) + room.frame.yaw);
  await run(0.4);
  const now = services.get('interaction').current;
  expect(now?.id).toBe(`${room.id}/${id}`);
  void now!.use(kernel.context);
  await run(0.2);
}
const count = (): { objects: number; lamps: number; colliders: number } => {
  let objects = 0;
  scene.traverse(() => objects++);
  const { physics } = { physics: kernel.context.services.get('physics') };
  return { objects, lamps: lamps.size, colliders: (physics as unknown as { world?: { colliders: { len(): number } } }).world?.colliders.len() ?? 0 };
};

beforeAll(async () => {
  vi.stubGlobal('document', { createElement: element, body: element(), activeElement: null });
  const sources = Object.entries(manifests).filter(([, m]) => USED.includes(m.id)).map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));
  const manifest: ModuleManifest = { id: 'stage', layer: 'engine', title: { tr: 'Sahne', en: 'Stage' }, summary: 'Test services.', provides: ['input', 'camera', 'render', 'lights'] };
  sources.push({ manifest, load: () => Promise.resolve({ default: { init(ctx) {
    const input = { device: 'keyboard', context: 'foot', look: { x: 0, y: 0 }, axis: () => 0, push: () => () => {}, inject: () => {}, bindings: () => [], onLetter: () => () => {}, down: () => false, pressed: () => false, released: () => false };
    ctx.services.provide('input', input as never);
    ctx.services.provide('camera', { yaw: 0, pitch: 0, mode: 'follow', distance: 4, shake: () => {} } as never);
    ctx.services.provide('render', render as never);
    ctx.services.provide('lights', lights as never);
  } } }) });
  kernel = new Kernel(sources, { params: new URLSearchParams(), logLevel: 'error' });
  await kernel.boot();
  for (const id of USED) expect(kernel.reports.get(id)?.state, `${id}: ${kernel.reports.get(id)?.reason ?? ''}`).not.toBe('failed');
  const { services } = kernel.context;
  services.get('physics').addStatic([{ shape: 'box', center: [0, -1, 0], halfExtents: [60, 1, 60] }], { position: [0, 0, 0], yaw: 0 });
  await services.get('player').respawn([3, 0, 0]);
  interiors = services.get('interiors') as Interiors;
  await run(0.5);
}, 60000);

afterAll(() => {
  vi.stubGlobal('cancelAnimationFrame', () => {});
  kernel.dispose();
  vi.unstubAllGlobals();
});

it('cooks from the fridge to the table', async () => {
  const { services, events } = kernel.context, player = services.get('player'), cooked: number[] = [], eaten: string[] = [];
  events.on('home:cooked', ({ quality }) => cooked.push(quality));
  events.on('home:ate', ({ dish }) => eaten.push(dish));
  await interiors.enter('home-cihangir', { exitTo: [3, 0, 0], exitYaw: 1 });
  await run(1);
  const room = interiors.room!, { home, kitchen } = room;
  // Stands on the planks, 600 m up.
  expect(player.position.y).toBeCloseTo(600, 0);

  const dish = [...kitchen.dishes.values()].find((d) => d.on === 'oven' && d.servings > 0 && home.fridge[d.id])!;
  expect(dish).toBeDefined();
  const before = home.fridge[dish.id]!;
  expect(kitchen.fill(home.oven, dish)).toBe(true);
  expect(home.fridge[dish.id] ?? 0).toBe(before - 1);
  Object.assign(home.oven, { on: true, set: dish.ideal });
  await until(() => home.oven.done > 0.98);
  home.oven.on = false;
  kitchen.takeOut(home.oven);
  expect(cooked[0]).toBeGreaterThan(0.6);
  expect(kitchen.carried?.dish).toBe(dish.id);

  await use('table/serve', 3.55, 1.2);
  expect(home.served?.servings).toBe(dish.servings);
  player.hunger = 0.8;
  await use('table/eat', 3.55, 1.2);
  await until(() => eaten.length > 0);
  expect(player.hunger).toBeLessThan(0.8);
  expect(home.served?.servings ?? 0).toBe(dish.servings - 1);
}, 60000);

it('makes tea', async () => {
  const { home } = interiors.room!, ask = vi.spyOn(kernel.context.services.get('dialog'), 'ask').mockResolvedValue(2);
  await use('cooker/cook', 4.75, -2.36);
  expect(ask).toHaveBeenCalledOnce();
  expect(home.tea.on).toBe(true);
  await until(() => teaStage(home.tea) === 'ready', 40000);
  // Now there is only one sensible thing to do: no question any more.
  await use('cooker/cook', 4.75, -2.36);
  expect(ask).toHaveBeenCalledOnce();
  expect(home.glass).toBe(true);
  ask.mockRestore();
}, 60000);

it('goes in and out ten times and leaves nothing behind', async () => {
  const player = kernel.context.services.get('player');
  await interiors.leave();
  await run(0.5);
  expect(player.position.y).toBeLessThan(1);
  expect(player.position.x).toBeCloseTo(3, 0);
  const outside = count(), alive = new Set<BufferGeometry>();
  let inside: ReturnType<typeof count> | null = null;
  for (let i = 0; i < 10; i++) {
    await interiors.enter('home-cihangir', { exitTo: [3, 0, 0], exitYaw: 1 });
    await run(0.3);
    inside ??= count();
    expect(count()).toEqual(inside);
    scene.traverse((o: Object3D) => {
      const g = (o as Mesh).geometry;
      if (!g || alive.has(g)) return;
      alive.add(g);
      g.addEventListener('dispose', () => alive.delete(g));
    });
    await interiors.leave();
    await run(0.3);
    expect(count()).toEqual(outside);
  }
  expect(inside!.lamps).toBeGreaterThan(5);
  expect([...alive].map((g) => g.name || g.type)).toEqual([]);
}, 90000);
