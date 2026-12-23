import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { GameModule, ModuleManifest } from '@contracts';
import { Kernel, type ModuleSource } from '@core';

/** The real player, backpack, wallet and save together, without a picture and without IndexedDB. */
const USED = ['physics', 'player', 'inventory', 'economy', 'save'];
const manifests = import.meta.glob<ModuleManifest>('/src/modules/*/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/*/*/index.ts');
const DT = 1 / 30;
const input = { device: 'keyboard', context: 'foot', look: { x: 0, y: 0 }, axis: () => 0, push: () => () => {}, inject() {}, bindings: () => [], onLetter: () => () => {}, down: () => false, pressed: () => false, released: () => false };

let kernel: Kernel;
const run = (seconds: number): void => {
  for (let t = 0; t < seconds; t += DT) kernel.step(DT);
};

beforeAll(async () => {
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
  const sources = Object.entries(manifests).filter(([, m]) => USED.includes(m.id)).map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));
  const manifest: ModuleManifest = { id: 'input', layer: 'engine', title: { tr: 'Tuşlar', en: 'Keys' }, summary: 'Test keys.', provides: ['input'] };
  sources.push({ manifest, load: () => Promise.resolve({ default: { init: (ctx) => ctx.services.provide('input', input as never) } }) });
  kernel = new Kernel(sources, { params: new URLSearchParams(), logLevel: 'error' });
  await kernel.boot();
  for (const id of USED) expect(kernel.reports.get(id)?.state, `${id}: ${kernel.reports.get(id)?.reason ?? ''}`).not.toBe('failed');
  kernel.context.services.get('physics').addStatic([{ shape: 'box', center: [0, -1, 0], halfExtents: [600, 1, 600] }], { position: [0, 0, 0], yaw: 0 });
  await kernel.context.services.get('player').respawn([0, 0, 0]);
  run(0.5);
}, 30000);

afterAll(() => {
  vi.stubGlobal('cancelAnimationFrame', () => {});
  kernel.dispose();
  vi.unstubAllGlobals();
});

it('a simit takes a moment, feeds, is counted and leaves its paper', () => {
  const { services } = kernel.context, inventory = services.get('inventory'), player = services.get('player');
  const leaves = inventory.items.get('simit')!.leaves!;
  player.health = 50;
  player.hunger = 0.6;
  expect(inventory.use('simit')).toBe(true);
  run(1);
  expect(inventory.busy?.item).toBe('simit');
  expect([player.health, inventory.count('simit'), inventory.count(leaves)]).toEqual([50, 1, 0]);
  run(3);
  expect(inventory.busy).toBeNull();
  expect(player.hunger).toBeLessThan(0.5);
  expect(player.health).toBeGreaterThan(50);
  expect([inventory.count('simit'), inventory.count(leaves)]).toEqual([0, 1]);
  expect(services.get('save').statistics!.count('item:simit')).toBe(1);
});

it('a saved game brings back place, body, money and backpack', async () => {
  const { services } = kernel.context, save = services.get('save'), player = services.get('player'), economy = services.get('economy'), inventory = services.get('inventory');
  await player.teleport([40, 0, -25], 1);
  run(1.2);
  player.health = 73;
  economy.earn(400, 'job:taxi');
  inventory.add('baklava', 3);
  const money = economy.money, moves = economy.history!.length;
  await save.save('1');

  await player.teleport([300, 0, 0]);
  run(1.2);
  player.health = 20;
  economy.spend(1000, 'buy:umbrella');
  inventory.remove('baklava', 3);
  expect(await save.load('1')).toBe(true);
  run(0.2);
  expect(player.position.x).toBeCloseTo(40, 0);
  expect(player.position.z).toBeCloseTo(-25, 0);
  expect(player.yaw).toBeCloseTo(1, 3);
  expect(player.health).toBeCloseTo(73, 0);
  expect([economy.money, economy.history!.length, inventory.count('baklava')]).toEqual([money, moves, 3]);
});

it('saves by itself after buying, not while hurt', async () => {
  const { services, events } = kernel.context, written: string[] = [];
  events.on('save:written', ({ slot, auto }) => auto && written.push(slot));
  events.emit('player:damaged', { amount: 5, health: 60 } as never);
  services.get('economy').spend(50, 'buy:simit');
  run(5);
  await services.get('save').slots();
  expect(written).toEqual([]);
  run(30);
  await services.get('save').slots();
  expect(written).toEqual(['auto']);
});
