import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GameContext, GameModule, InputService, ModuleManifest, PlayerService, RailService } from '@contracts';
import { Kernel, type ModuleSource } from '@core';
import { buildModel } from '@kit/model/index.ts';
import { openRails } from '@kit/world/index.ts';
import type { Fleet } from './fleet.ts';
import { drawScene } from './scenery/draw.ts';
import { platformsOf, sceneOf } from './scenery/stations.ts';
import type { Deck } from './vehicle/deck.ts';
import type { Train } from './vehicle/train.ts';

globalThis.cancelAnimationFrame ??= () => {};
const manifests = import.meta.glob<ModuleManifest>('/src/modules/{engine/physics,gameplay/entities,gameplay/vehicles,gameplay/player,gameplay/trains}/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/{engine/physics,gameplay/entities,gameplay/vehicles,gameplay/player,gameplay/trains}/index.ts');
const network = import.meta.glob<{ RailNetwork: new (data: unknown) => RailService }>('/src/modules/engine/rails/network/rail-network.ts');

const keys = { x: 0, y: 0, throttle: 0, brake: 0, space: false }, camera = { yaw: 0, pitch: 0, mode: 'follow', lookTo() {} };
const input = {
  device: 'keyboard', look: { x: 0, y: 0 }, context: 'foot', down: (a: string) => a === 'handbrake' && keys.space, pressed: () => false, released: () => false,
  axis: (a: string) => (a === 'move-x' ? keys.x : a === 'move-y' ? keys.y : a === 'throttle' ? keys.throttle : a === 'brake' ? keys.brake : 0), push: () => () => {}, onLetter: () => () => {}, label: () => 'E', inject() {}, bindings: () => ({}), rebind() {}, requestPointerLock() {}, releasePointerLock() {},
} as unknown as InputService;

let kernel: Kernel, ctx: GameContext, player: PlayerService, heard: Array<[string, unknown]> = [];
const run = (seconds: number, each?: () => boolean | void): boolean => {
  for (let i = 0; i < seconds * 60; i++) {
    kernel.step(1 / 60);
    if (each?.()) return true;
  }
  return false;
};
/** Turns the camera to a point and walks. */
const walk = (x: number, z: number): void => {
  camera.yaw = Math.atan2(player.position.x - x, player.position.z - z);
  keys.y = Math.hypot(player.position.x - x, player.position.z - z) > 0.15 ? 1 : 0;
};
const fleet = (): Fleet => (ctx as unknown as { fleet: Fleet }).fleet;

beforeAll(async () => {
  const b = readFileSync('public/worlds/istanbul/rails.owc'), { RailNetwork } = await Object.values(network)[0]!(), rails = new RailNetwork(await openRails(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer));
  const stub: ModuleSource = {
    manifest: { id: 'stub', layer: 'engine', title: { tr: '', en: '' }, summary: '', provides: ['rails', 'input', 'camera'], order: 1 },
    load: async () => ({ default: { init(c) { c.services.provide('rails', rails); c.services.provide('input', input); c.services.provide('camera', camera as never); } } satisfies GameModule }),
  };
  kernel = new Kernel([stub, ...Object.entries(manifests).map(([path, manifest]) => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')]! }))], { logLevel: 'warn' });
  await kernel.boot();
  ctx = kernel.context;
  player = ctx.services.get('player');
  for (const e of ['transit:boarded', 'transit:left', 'transit:score', 'player:damaged', 'ui:subtitle', 'vehicle:crash'] as const) ctx.events.on(e, (p) => heard.push([e, p]));
}, 120_000);
afterAll(() => kernel.dispose());

const settle = async (): Promise<void> => {
  for (let i = 0; i < 40; i++) {
    kernel.step(1 / 60);
    await new Promise((r) => setTimeout(r, 5));
  }
};

describe('the player rides a tram', () => {
  it('waits, gets in, rides without a tremble and gets out', async () => {
    const transit = ctx.services.get('transit'), stop = transit.stops.find((s) => s.line === 't1' && s.name.tr === 'Beyazıt - Kapalı Çarşı')!;
    expect(stop).toBeDefined();
    expect(transit.arrivals(stop.id, 3)).toHaveLength(3);
    const { fleetOf } = await import('./index.ts').then((m) => ({ fleetOf: (m as unknown as { fleetOf: () => Fleet }).fleetOf }));
    (ctx as unknown as { fleet: Fleet }).fleet = fleetOf();
    const line = fleet().lines.find((l) => l.id === 't1')!, platforms = platformsOf(line), here = platforms.find((p) => p.id === stop.id)!;
    for (const p of platforms.slice(here.stop, here.stop + 7)) {
      const s = sceneOf(p)!;
      ctx.services.get('physics').addStatic(buildModel((m) => drawScene(m, s.scene)).colliders, { position: s.origin, yaw: 0 });
    }
    void player.teleport([here.position[0], here.position[1] + 0.05, here.position[2]], here.yaw);
    await settle();
    expect(Math.abs(player.position.y - here.position[1])).toBeLessThan(0.1);
    // Until a tram stands here with open doors.
    let train: Train | undefined;
    for (let i = 0; i < 40 && !(train = [...fleet().trains.values()].find((t) => t.line === line && t.run.stop === here.stop && t.doors > 0.9)); i++) {
      run(5, () => [...fleet().trains.values()].some((t) => t.run.stop === here.stop && t.doors > 0.9 && t.run.leavesIn > 12));
      await settle();
    }
    expect(train).toBeDefined();
    expect(train!.decks.length).toBe(5);
    expect(line.circuit.wrap(train!.run.u - here.u + 5) - 5).toBeCloseTo(0, 2);
    // Through the nearest door into the middle of the car.
    const at = { x: 0, y: 0, z: 0 }, doors = train!.decks.flatMap((d) => d.coach.doors.filter((o) => o.side === train!.doorSide * train!.sense).map((o) => ({ d, o })));
    const far = (d: Deck, o: { at: readonly [number, number, number] }): number => { d.toWorld(...o.at, at); return Math.hypot(at.x - player.position.x, at.z - player.position.z); };
    doors.sort((a, b) => far(a.d, a.o) - far(b.d, b.o));
    const { d, o } = doors[0]!, target = (k: number) => (): boolean => { d.toWorld(o.at[0] * k, o.at[1], o.at[2], at); walk(at.x, at.z); return keys.y === 0; };
    run(12, target(1.5));
    run(8, target(0.05));
    keys.y = 0;
    run(0.5);
    expect(player.carrier).toBe(d);
    expect(heard.some(([e]) => e === 'transit:boarded')).toBe(true);

    // The ride: seen from the car the body must not move at all.
    let most = 0, top = 0, last: [number, number, number] | null = null, still = 0;
    const back = (): [number, number, number] => {
      const q = d.turn, p = d.position, x = player.position.x - p.x, y = player.position.y - p.y, z = player.position.z - p.z, i = { x: -q.x, y: -q.y, z: -q.z, w: q.w };
      const tx = 2 * (i.y * z - i.z * y), ty = 2 * (i.z * x - i.x * z), tz = 2 * (i.x * y - i.y * x);
      return [x + i.w * tx + i.y * tz - i.z * ty, y + i.w * ty + i.z * tx - i.x * tz, z + i.w * tz + i.x * ty - i.y * tx];
    };
    const arrived = run(200, () => {
      const now = back();
      if (last) most = Math.max(most, Math.hypot(now[0] - last[0], now[1] - last[1], now[2] - last[2]));
      last = now;
      top = Math.max(top, train!.run.v);
      if (train!.run.v === 0) still++;
      return train!.run.stop === here.stop + 1 && train!.doors > 0.95;
    });
    process.stderr.write(`ride: top ${(top * 3.6).toFixed(0)} km/h, largest slip in one frame ${(most * 1000).toFixed(2)} mm\n`);
    expect(arrived).toBe(true);
    expect(top).toBeGreaterThan(8);
    expect(most).toBeLessThan(0.004);
    expect(player.carrier).toBe(d);

    const side = train!.doorSide * train!.sense, out = d.coach.doors.filter((q) => q.side === side)[0]!;
    run(5, () => { d.toWorld(0, out.at[1], out.at[2], at); walk(at.x, at.z); return keys.y === 0; });
    run(5, () => { d.toWorld(out.at[0] * 2.2, out.at[1], out.at[2], at); walk(at.x, at.z); return keys.y === 0; });
    keys.y = 0;
    run(0.5);
    expect(player.carrier ?? null).toBeNull();
    const left = heard.filter(([e]) => e === 'transit:left').at(-1)?.[1] as { stop: string; metres: number };
    expect(left.metres).toBeGreaterThan(200);
    expect(left.stop).toBe(line.circuit.stops[here.stop + 1]!.name);
    expect(heard.filter(([e]) => e === 'player:damaged')).toHaveLength(0);
  }, 120_000);

  it('drives, stops at the mark and earns a score; lets go and the timetable goes on', async () => {
    await settle();
    run(200, () => [...fleet().trains.values()].some((t) => t.line.id === 't1' && t.run.stop >= 0 && t.doors > 0.9 && Math.hypot(t.vehicle.position.x - player.position.x, t.vehicle.position.z - player.position.z) < 40));
    const train = [...fleet().trains.values()].find((t) => t.line.id === 't1' && t.run.stop >= 0 && t.doors > 0.9)!;
    expect(player.enterVehicle(train.vehicle, 'driver')).toBe(true);
    await settle();
    run(3);
    await settle();
    const cab = fleet().cab!;
    expect(cab).not.toBeNull();
    const press = (): void => { keys.space = true; run(0.1); keys.space = false; run(2.2); };
    if (train.doorsWanted) press();
    expect(train.doors).toBe(0);
    const first = cab.platform.name;
    // A careful driver: full power, then the brake that is just needed.
    const done = run(240, () => {
      // Away from the platform where it stands.
      if (cab.platform.name === first) { keys.throttle = 1; keys.brake = 0; return false; }
      const d = cab.off, v = train.run.v, need = d > 0 ? (v * v) / (2 * Math.max(0.05, d)) : 9;
      keys.throttle = d > 60 && v < 11 && need < 0.6 ? 1 : v < 0.6 && d > 0.25 ? 0.25 : 0;
      keys.brake = d < 0.12 ? 0.5 : need > 0.75 ? Math.min(1, need / 2.3) : 0;
      return v === 0 && Math.abs(d) < 1.5;
    });
    keys.throttle = keys.brake = 0;
    process.stderr.write(`drive: from ${first} to ${cab.platform.name}, ${cab.off.toFixed(2)} m from the mark\n`);
    expect(done).toBe(true);
    press();
    const score = heard.filter(([e]) => e === 'transit:score').at(-1)?.[1] as { score: number };
    expect(score.score).toBeGreaterThan(70);
    player.exitVehicle();
    await settle();
    expect(fleet().cab).toBeNull();
    expect(train.vehicle.mode).toBe('kinematic');
    const before = train.run.u;
    run(60);
    expect(train.line.circuit.wrap(train.run.u - before)).toBeGreaterThan(20);
  }, 120_000);
});
