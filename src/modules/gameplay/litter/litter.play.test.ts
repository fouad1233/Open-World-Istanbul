import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { GameModule, ModuleManifest } from '@contracts';
import '@contracts/ext/spots.ts';
import '@contracts/ext/world-items.ts';
import { Kernel, type ModuleSource } from '@core';

/** The real physics, player, backpack and wallet without a picture. */
const USED = ['physics', 'player', 'interaction', 'litter', 'inventory', 'economy'];
const manifests = import.meta.glob<ModuleManifest>('/src/modules/*/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/*/*/index.ts');
const DT = 1 / 30;

const down = new Set<string>(), camera = { yaw: 0, pitch: 0, mode: 'follow', shake: () => {} };
let before = new Set<string>();
const input = {
  device: 'keyboard', context: 'foot', look: { x: 0, y: 0 }, axis: () => 0, push: () => () => {}, inject: () => {}, bindings: () => [], onLetter: () => () => {},
  down: (a: string) => down.has(a), pressed: (a: string) => down.has(a) && !before.has(a), released: (a: string) => !down.has(a) && before.has(a),
};
const thrown: Array<{ item: string; tidy: boolean }> = [];

let kernel: Kernel;

function run(seconds: number): void {
  for (let t = 0; t < seconds; t += DT) {
    kernel.step(DT);
    before = new Set(down);
  }
}

function hold(action: string, seconds: number): void {
  down.add(action);
  run(seconds);
  down.delete(action);
  run(DT);
}

beforeAll(async () => {
  const sources = Object.entries(manifests).filter(([, m]) => USED.includes(m.id)).map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));
  const manifest: ModuleManifest = { id: 'input', layer: 'engine', title: { tr: 'Tuşlar', en: 'Keys' }, summary: 'Test keys.', provides: ['input', 'camera'] };
  sources.push({ manifest, load: () => Promise.resolve({ default: { init(ctx) {
    ctx.services.provide('input', input as never);
    ctx.services.provide('camera', camera as never);
  } } }) });
  kernel = new Kernel(sources, { params: new URLSearchParams(), logLevel: 'error' });
  await kernel.boot();
  for (const id of USED) expect(kernel.reports.get(id)?.state, `${id}: ${kernel.reports.get(id)?.reason ?? ''}`).not.toBe('failed');
  const { services, events } = kernel.context;
  services.get('physics').addStatic([{ shape: 'box', center: [0, -1, 0], halfExtents: [60, 1, 60] }], { position: [0, 0, 0], yaw: 0 });
  services.get('spots').add([{ kind: 'bin', position: [0, 0, -6], yaw: 0 }]);
  events.on('litter:thrown', ({ item, tidy }) => thrown.push({ item, tidy }));
  services.get('inventory').registerItem({ id: 'test-wrapper', name: { tr: 'Kâğıt', en: 'Paper' }, icon: 'paper', kind: 'trash', price: 0 });
  await services.get('player').respawn([0, 0, 0]);
  run(0.5);
}, 30000);

afterAll(() => {
  vi.stubGlobal('cancelAnimationFrame', () => {});
  kernel.dispose();
  vi.unstubAllGlobals();
});

describe('things in the world', () => {
  it('fall, come to rest on the ground and can be picked up', () => {
    const { services } = kernel.context, inventory = services.get('inventory');
    services.get('worldItems').drop({ item: 'test-wrapper', position: [0.3, 1.2, -0.6] });
    run(4);
    const current = services.get('interaction').current;
    expect(current?.id).toBe('item-test-wrapper');
    expect(current!.position.y).toBeGreaterThan(0);
    expect(current!.position.y).toBeLessThan(0.08);
    hold('interact', 0.1);
    expect(inventory.count('test-wrapper')).toBe(1);
    expect(services.get('interaction').current).toBeNull();
  });

  it('money is taken by walking over it', () => {
    const { services } = kernel.context, economy = services.get('economy'), had = economy.money;
    services.get('worldItems').drop({ item: 'money', count: 85, position: [0.4, 1, 0.3], auto: true });
    run(1.5);
    expect(economy.money - had).toBe(85);
  });

  it('a throw towards the bin lands in it, a throw elsewhere on the street', () => {
    const { services } = kernel.context, inventory = services.get('inventory');
    inventory.add('test-wrapper', 1);
    expect(inventory.count('test-wrapper')).toBe(2);
    // The arc of a level look ends about nine metres ahead; look down for the bin six metres away.
    camera.pitch = -0.32;
    hold('reload', 0.5);
    run(3);
    expect(thrown).toEqual([{ item: 'test-wrapper', tidy: true }]);
    camera.yaw = Math.PI / 2;
    hold('reload', 0.5);
    run(8);
    expect(thrown.slice(1)).toEqual([{ item: 'test-wrapper', tidy: false }]);
    expect(inventory.count('test-wrapper')).toBe(0);
  });

  it('the bin takes everything at once', async () => {
    const { services } = kernel.context, inventory = services.get('inventory');
    thrown.length = 0;
    inventory.add('test-wrapper', 3);
    camera.yaw = camera.pitch = 0;
    await services.get('player').respawn([0, 0, -5.6]);
    run(0.6);
    expect(services.get('interaction').current?.id).toBe('bin');
    hold('interact', 0.1);
    expect(thrown).toHaveLength(3);
    expect(inventory.count('test-wrapper')).toBe(0);
  });

  it('300 things at rest cost next to nothing', () => {
    const items = kernel.context.services.get('worldItems');
    for (let i = 0; i < 300; i++) items.drop({ item: 'test-wrapper', position: [(i % 20) * 2 - 20, 0.1, Math.floor(i / 20) * 2 + 8] });
    run(10);
    const litter = kernel.reports.get('litter')!;
    console.log(`300 things: ${litter.frameMs.toFixed(3)} ms per frame`);
    expect(litter.frameMs).toBeLessThan(0.5);
  });
});
