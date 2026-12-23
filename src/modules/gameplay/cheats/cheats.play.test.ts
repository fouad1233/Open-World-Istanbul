import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameModule, ModuleManifest, Vehicle, VehicleSpawn } from '@contracts';
import '@contracts/ext/cheats.ts';
import { Kernel, type ModuleSource } from '@core';

vi.mock('./console/console.css', () => ({}));

/** The real physics, player, cars and cheats on an endless plain; everything west of x = -200 is sea. */
const USED = ['physics', 'player', 'vehicles', 'cars', 'cheats', 'entities', 'economy'];
const manifests = import.meta.glob<ModuleManifest>('/src/modules/*/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/*/*/index.ts');
const DT = 1 / 60;

const down = new Set<string>(), axes: Record<string, number> = {}, camera = { yaw: 0, pitch: 0, mode: 'follow', shake: () => {} };
let before = new Set<string>(), letter: (l: string) => void = () => {};
const input = {
  device: 'keyboard', context: 'foot', look: { x: 0, y: 0 }, axis: (a: string) => axes[a] ?? 0, push: () => () => {}, inject: () => {}, bindings: () => ({}),
  onLetter: (f: typeof letter) => ((letter = f), () => {}),
  down: (a: string) => down.has(a), pressed: (a: string) => down.has(a) && !before.has(a), released: (a: string) => !down.has(a) && before.has(a),
};
const sea = (x: number): boolean => x < -200;
const world = {
  pack: { spawn: { at: [41, 29], headingDeg: 0 } },
  isWater: sea, waterDepth: (x: number) => (sea(x) ? 20 : 0), groundHeight: (x: number) => (sea(x) ? -20 : 0), surfaceHeight: (x: number) => (sea(x) ? -20 : 0), isReady: () => true, prepare: async () => {}, isInsideBuilding: () => false,
  surfaceType: (x: number) => (sea(x) ? 'water' : 'asphalt'), addLayer: () => () => {}, toLocal: ([lat, lon]: [number, number]) => ({ x: (lon - 29) * 100, z: (41 - lat) * 100 }), districtAt: () => null, groundNormal: () => ({ x: 0, y: 1, z: 0 }),
};

let kernel: Kernel;
const get = <K extends Parameters<Kernel['context']['services']['get']>[0]>(name: K) => kernel.context.services.get(name);
const type = (text: string): void => [...text].forEach((l) => letter(l));

function run(seconds: number, watch?: () => void): void {
  for (let t = 0; t < seconds; t += DT) {
    kernel.step(DT);
    before = new Set(down);
    watch?.();
  }
}

beforeAll(async () => {
  const sources = Object.entries(manifests).filter(([, m]) => USED.includes(m.id)).map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));
  const manifest: ModuleManifest = { id: 'input', layer: 'engine', title: { tr: 'Tuşlar', en: 'Keys' }, summary: 'Test keys.', provides: ['input', 'camera', 'world'] };
  sources.push({ manifest, load: () => Promise.resolve({ default: { init(ctx) {
    ctx.services.provide('input', input as never);
    ctx.services.provide('camera', camera as never);
    ctx.services.provide('world', world as never);
  } } }) });
  kernel = new Kernel(sources, { params: new URLSearchParams(), logLevel: 'error' });
  await kernel.boot();
  for (const id of USED) expect(kernel.reports.get(id)?.state, `${id}: ${kernel.reports.get(id)?.reason ?? ''}`).not.toBe('failed');
  get('physics').addStatic([{ shape: 'box', center: [800, -1, 0], halfExtents: [1000, 1, 1500] }, { shape: 'box', center: [40, 5, 0], halfExtents: [1, 5, 40] }], { position: [0, 0, 0], yaw: 0 });
}, 60000);

afterAll(() => {
  vi.stubGlobal('cancelAnimationFrame', () => {});
  kernel.dispose();
  vi.unstubAllGlobals();
});

beforeEach(async () => {
  get('cheats').stopAll();
  down.clear();
  camera.yaw = 0;
  for (const k of Object.keys(axes)) delete axes[k];
  if (get('player').vehicle) get('vehicles').leave(get('player'));
  await get('player').respawn([0, 0, 0]);
  run(1);
});

describe('on foot', () => {
  it('typed letters fill the purse', () => {
    const had = get('economy').money;
    type('parababasi');
    expect(get('economy').money - had).toBe(250_000);
    expect(get('player').armor).toBe(100);
  });

  const height = (seconds = 3): number => {
    let top = 0;
    down.add('jump');
    run(seconds, () => (top = Math.max(top, get('player').position.y)));
    down.delete('jump');
    run(0.1);
    return top;
  };

  it('the super jump goes over a house and lands on both feet, also with the key held', () => {
    expect(height(1.5)).toBeLessThan(1.3);
    type('kanguru');
    const top = height();
    expect(top).toBeGreaterThan(7);
    expect(top).toBeLessThan(10);
    run(1);
    expect(get('player').grounded).toBe(true);
    expect(get('player').health).toBe(100);
    expect(get('player').invincible).toBe(false);
    run(0.5);
    // And again.
    expect(height()).toBeGreaterThan(7);
    type('kanguru');
    run(1);
    expect(height(1.5)).toBeLessThan(1.3);
  });

  it('super speed runs like a car, stops at a wall and ends with the key', () => {
    axes['move-y'] = 1;
    down.add('sprint');
    type('ruzgargibi');
    run(3);
    const z = get('player').position.z;
    run(1);
    expect(z - get('player').position.z).toBeGreaterThan(20);
    expect(z - get('player').position.z).toBeLessThan(27);
    expect(Math.abs(get('player').position.y)).toBeLessThan(0.08);
    down.delete('sprint');
    run(1);
    const slow = get('player').position.z;
    run(1);
    expect(slow - get('player').position.z).toBeLessThan(5);
  });

  it('a wall stops the runner', () => {
    camera.yaw = -Math.PI / 2;
    axes['move-y'] = 1;
    down.add('sprint');
    type('ruzgargibi');
    run(5);
    camera.yaw = 0;
    expect(get('player').position.x).toBeGreaterThan(37);
    expect(get('player').position.x).toBeLessThan(39);
  });

  it('the jet pack takes off, flies, hovers, stops at a wall and lands', () => {
    type('roketadam');
    down.add('jump');
    run(1.5);
    down.delete('jump');
    const p = get('player').position;
    expect(p.y).toBeGreaterThan(9);
    run(1);
    const y = p.y;
    run(1);
    expect(Math.abs(p.y - y)).toBeLessThan(0.1);
    axes['move-y'] = 1;
    const z = p.z;
    run(2);
    expect(z - p.z).toBeGreaterThan(30);
    expect(Math.abs(p.y - y)).toBeLessThan(0.1);
    delete axes['move-y'];
    down.add('crouch');
    run(3);
    down.delete('crouch');
    run(0.5);
    expect(Math.abs(p.y)).toBeLessThan(0.1);
    expect(get('player').grounded).toBe(true);
    axes['move-y'] = 1;
    const walk = p.z;
    run(1);
    expect(walk - p.z).toBeGreaterThan(3);
  });
});

describe('at the wheel', () => {
  async function drive(at: VehicleSpawn['position'], yaw = 0): Promise<Vehicle> {
    const car = await get('vehicles').spawn('taxi', { position: at, yaw, mode: 'dynamic' });
    run(1);
    expect(get('player').enterVehicle(car, 'driver')).toBe(true);
    car.engineOn = true;
    return car;
  }

  it('brings a taxi in front of the player', async () => {
    const n = get('vehicles').all.size;
    await get('cheats').bring({ ids: ['taxi'] });
    expect(get('vehicles').all.size).toBe(n + 1);
    const taxi = [...get('vehicles').all].at(-1)!;
    expect(taxi.position.z).toBeLessThan(-3);
    expect(taxi.position.z).toBeGreaterThan(-12);
    get('vehicles').despawn(taxi);
  });

  it('flies with the handbrake and comes down again', async () => {
    const car = await drive([0, 0.3, 0]);
    type('ucanaraba');
    axes.throttle = 1;
    run(6);
    down.add('handbrake');
    run(4);
    expect(car.position.y).toBeGreaterThan(30);
    axes.steer = 1;
    const yaw = car.yaw;
    run(1);
    expect(car.yaw).not.toBeCloseTo(yaw, 1);
    delete axes.steer;
    down.delete('handbrake');
    axes.throttle = 0;
    axes.brake = 1;
    let bottom = Infinity;
    run(8, () => (bottom = Math.min(bottom, car.position.y)));
    expect(car.position.y).toBeLessThan(1);
    expect(bottom).toBeGreaterThan(-0.6);
    expect(car.body.gravityScale()).toBe(1);
    get('vehicles').leave(get('player'));
    get('vehicles').despawn(car);
  });

  it('drives over the sea', async () => {
    const car = await drive([-190, 0.3, 0], Math.PI / 2);
    type('sudayurur');
    axes.throttle = 1;
    run(7);
    expect(car.position.x).toBeLessThan(-240);
    expect(Math.abs(car.position.y)).toBeLessThan(0.6);
    expect(car.health).toBeGreaterThan(500);
    get('vehicles').leave(get('player'));
    get('vehicles').despawn(car);
  });
});
