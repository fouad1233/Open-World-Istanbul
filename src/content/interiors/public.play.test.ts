import { PerspectiveCamera, Scene } from 'three/webgpu';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { GameModule, InteriorDef, InteriorRoom, ModuleManifest, Vec3 } from '@contracts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/interiors.ts';
import '@contracts/ext/transit.ts';
import { Kernel, type ModuleSource } from '@core';

/** Real physics, player, backpack and rooms without a picture: whoever goes into a public room can use everything in it. */
const ROOMS = ['tea-house', 'eatery', 'fish-restaurant', 'patisserie', 'bakery', 'corner-shop', 'clothes-shop', 'barber', 'bookshop', 'hunting-shop', 'hospital', 'police-station', 'hamam', 'meyhane', 'nargile-garden', 'carpet-shop', 'metro-hall', 'mosque-ayasofya', 'mosque-sultanahmet', 'mosque-suleymaniye'];
const USED = ['physics', 'player', 'interaction', 'inventory', 'economy', 'interiors'];
const manifests = import.meta.glob<ModuleManifest>('/src/modules/*/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/*/*/index.ts');
const defs = import.meta.glob<InteriorDef>('./*/index.ts', { import: 'default' });
const DT = 1 / 30;

let kernel: Kernel, forward = 0;
const camera = { yaw: 0, pitch: 0, mode: 'follow', distance: 4, shake: () => {} };
const stops = [{ id: 'far', name: { tr: 'Uzak', en: 'Far' }, kind: 'metro', line: 'M', position: [900, 0, 40] as Vec3 }];
const element = (): unknown => new Proxy(() => {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => '' : element()), apply: () => element(), set: () => true });

async function run(seconds: number): Promise<void> {
  for (let t = 0; t < seconds; t += DT) kernel.step(DT);
  await new Promise((r) => setTimeout(r, 1));
}
async function finish(work: unknown): Promise<void> {
  let done = false;
  const end = Promise.resolve(work).finally(() => (done = true));
  while (!done) {
    await run(0.1);
    await new Promise((r) => setTimeout(r, 20));
  }
  await end;
}

beforeAll(async () => {
  vi.stubGlobal('document', { createElement: element, body: element(), activeElement: null });
  const sources = Object.entries(manifests).filter(([, m]) => USED.includes(m.id)).map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));
  const manifest: ModuleManifest = { id: 'stage', layer: 'engine', title: { tr: 'Sahne', en: 'Stage' }, summary: 'Test services.', provides: ['input', 'camera', 'render', 'lights', 'transit'] };
  sources.push({ manifest, load: () => Promise.resolve({ default: { init({ services }) {
    services.provide('input', { device: 'keyboard', context: 'foot', look: { x: 0, y: 0 }, axis: (id: string) => (id === 'move-y' ? forward : 0), push: () => () => {}, inject: () => {}, bindings: () => [], onLetter: () => () => {}, down: () => false, pressed: () => false, released: () => false } as never);
    services.provide('camera', camera as never);
    services.provide('render', { scene: new Scene(), camera: new PerspectiveCamera(), precompile: () => Promise.resolve(), stats: {} } as never);
    services.provide('lights', { add: () => ({ intensity: 0, visible: true, color: { set: () => {} }, position: { set: () => {} }, remove: () => {} }) } as never);
    services.provide('transit', { stops } as never);
  } } }) });
  kernel = new Kernel(sources, { params: new URLSearchParams(), logLevel: 'error' });
  await kernel.boot();
  const { services } = kernel.context;
  services.get('physics').addStatic([{ shape: 'box', center: [0, -1, 0], halfExtents: [2000, 1, 60] }], { position: [0, 0, 0], yaw: 0 });
  await services.get('player').respawn([3, 0, 0]);
  await run(0.5);
}, 60000);

afterAll(() => {
  vi.stubGlobal('cancelAnimationFrame', () => {});
  kernel.dispose();
  vi.unstubAllGlobals();
});

const enter = async (id: string): Promise<InteriorRoom> => {
  const interiors = kernel.context.services.get('interiors');
  await finish(interiors.enter(id, { exitTo: [3, 0, 0], exitYaw: 1 }));
  expect(interiors.current).toBe(id);
  await run(0.5);
  return (interiors as unknown as { room: InteriorRoom }).room;
};

it.each(ROOMS)('%s: everything on offer works', async (id) => {
  const { context } = kernel, { services } = context, def = await defs[`./${id}/index.ts`]!(), room = await enter(id);
  services.get('economy').earn(50000, 'cheat:money');
  let answers = 0;
  // First choice the first time, then the polite way out.
  const ask = vi.spyOn(services.get('dialog'), 'ask').mockImplementation(({ options }) => Promise.resolve(answers++ ? options.length - 1 : 0));
  const items = def.interactables(context, room).filter((i) => i.id !== 'stairs' && !i.id.startsWith('board'));
  expect(items.length).toBeGreaterThan(0);
  for (const item of items) {
    answers = 0;
    if (item.enabled && !item.enabled()) continue;
    const prompt = typeof item.prompt === 'function' ? item.prompt() : item.prompt;
    expect(prompt.tr && prompt.en, item.id).toBeTruthy();
    await finish(item.use(context));
    await run(0.3);
    expect(services.get('interiors').current, item.id).toBe(id);
  }
  ask.mockRestore();
  await finish(services.get('interiors').leave());
}, 90000);

it('goes from the street to the train', async () => {
  const { context } = kernel, { services } = context, room = await enter('metro-hall'), player = services.get('player'), economy = services.get('economy');
  const inside = (): Vec3 => {
    const [ox, oy, oz] = room.toWorld([0, 0, 0]), [ax, , az] = room.toWorld([1, 0, 0]), dx = player.position.x - ox, dz = player.position.z - oz, c = ax - ox, s = az - oz;
    return [dx * c + dz * s, player.position.y - oy, -dx * s + dz * c];
  };
  const walk = async (seconds: number): Promise<void> => {
    forward = 1;
    await run(seconds);
    forward = 0;
    await run(0.4);
  };
  const [ox, , oz] = room.toWorld([0, 0, 0]), [bx, , bz] = room.toWorld([0, 0, 1]);
  camera.yaw = Math.atan2(-(bx - ox), -(bz - oz));
  await player.teleport(room.toWorld([-1.9, 0.05, -5.4]), camera.yaw);
  await walk(2);
  expect(inside()[2]).toBeLessThan(-4);
  const offers = (await defs['./metro-hall/index.ts']!()).interactables(context, room), before = economy.money;
  await finish(offers.find((o) => o.id === 'gate-in-0')!.use(context));
  expect(economy.money).toBeLessThan(before);
  await walk(2);
  expect(inside()[2]).toBeGreaterThan(-3);
  // On the escalator without a step of one's own.
  await player.teleport(room.toWorld([-1.95, -0.9, 1.9]), camera.yaw);
  await run(0.5);
  const [, y0, z0] = inside();
  await run(6);
  const [, y1, z1] = inside();
  expect(z1 - z0).toBeGreaterThan(2);
  expect(z1 - z0).toBeLessThan(3.2);
  expect((y0 - y1) / (z1 - z0)).toBeCloseTo(0.575, 1);
  await walk(3);
  expect(inside()[1]).toBeLessThan(-4.2);
  // The train calls once in 43 seconds.
  const door = offers.find((o) => o.id === 'board-1')!;
  for (let t = 0; t < 45 && !door.enabled!(); t++) await run(1);
  const ask = vi.spyOn(services.get('dialog'), 'ask').mockResolvedValue(0);
  await finish(door.use(context));
  ask.mockRestore();
  expect(services.get('interiors').current).toBeNull();
  expect(Math.hypot(player.position.x - 900, player.position.z - 40)).toBeLessThan(5);
}, 60000);
