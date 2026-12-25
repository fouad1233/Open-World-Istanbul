import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GameContext, GameModule, InputService, ModuleManifest, PlayerService } from '@contracts';
import '@contracts/ext/trains.ts';
import { Kernel, type ModuleSource } from '@core';
import type { Port } from './port.ts';

globalThis.cancelAnimationFrame ??= () => {};
const manifests = import.meta.glob<ModuleManifest>('/src/modules/gameplay/{entities,vehicles,boats,player,ferries}/manifest.json', { eager: true, import: 'default' });
const engine = import.meta.glob<ModuleManifest>('/src/modules/engine/physics/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>(['/src/modules/gameplay/{entities,vehicles,boats,player,ferries}/index.ts', '/src/modules/engine/physics/index.ts']);

const keys = { y: 0, throttle: 0, steer: 0 }, camera = { yaw: 0, pitch: 0, mode: 'follow', lookTo() {} };
const input = {
  device: 'keyboard', look: { x: 0, y: 0 }, context: 'foot', down: () => false, pressed: () => false, released: () => false, axis: (a: string) => (a === 'move-y' ? keys.y : a === 'throttle' ? keys.throttle : a === 'steer' ? keys.steer : 0),
  push: () => () => {}, onLetter: () => () => {}, label: () => 'E', inject() {}, bindings: () => ({}), rebind() {}, requestPointerLock() {}, releasePointerLock() {},
} as unknown as InputService;

let kernel: Kernel, ctx: GameContext, player: PlayerService, port: Port;
const heard: Array<[string, unknown]> = [];
const run = (seconds: number, each?: () => boolean | void): boolean => {
  for (let i = 0; i < seconds * 60; i++) {
    kernel.step(1 / 60);
    if (each?.()) return true;
  }
  return false;
};
const settle = async (n = 40): Promise<void> => {
  for (let i = 0; i < n; i++) {
    kernel.step(1 / 60);
    await new Promise((r) => setTimeout(r, 5));
  }
};

beforeAll(async () => {
  const stub: ModuleSource = {
    manifest: { id: 'stub', layer: 'engine', title: { tr: '', en: '' }, summary: '', provides: ['input', 'camera'], order: 1 },
    load: async () => ({ default: { init(c) { c.services.provide('input', input); c.services.provide('camera', camera as never); } } satisfies GameModule }),
  };
  kernel = new Kernel([stub, ...Object.entries({ ...engine, ...manifests }).map(([path, manifest]) => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')]! }))], { logLevel: 'warn' });
  await kernel.boot();
  ctx = kernel.context;
  player = ctx.services.get('player');
  port = (await import('./index.ts')).portOf();
  for (const e of ['transit:boarded', 'transit:left', 'player:damaged'] as const) ctx.events.on(e, (p) => heard.push([e, p]));
}, 120_000);
afterAll(() => kernel.dispose());

describe('a crossing', () => {
  it('goes aboard over the gangway, crosses and steps ashore on the other side', async () => {
    const line = port.harbour.lines.find((l) => l.id === 'uskudar-besiktas')!, ship = line.ships[0]!, here = line.berthOf(0), there = line.berthOf(1), physics = ctx.services.get('physics');
    // Quays: a slab of land beside every berth.
    for (const b of [here, there]) physics.addStatic([{ shape: 'box', center: [b.side * (line.size.b / 2 + 1.2 + 30), 0.2, 0], halfExtents: [30, 1, 60] }], { position: [b.x, 0, b.z], yaw: b.yaw });
    ship.put(0, 0, 0, 60);
    const at = (u: number, w: number): [number, number, number] => [here.x + Math.cos(here.yaw) * u + Math.sin(here.yaw) * w, 1.25, here.z - Math.sin(here.yaw) * u + Math.cos(here.yaw) * w];
    void player.teleport(at(here.side * (line.size.b / 2 + 5), line.size.gate), here.yaw + (here.side * Math.PI) / 2);
    await settle(160);
    const vessel = [...port.vessels.values()].find((v) => v.voyage === ship)!;
    expect(vessel?.vehicle).toBeTruthy();
    const walk = (goal: readonly [number, number, number]) => (): boolean => {
      camera.yaw = Math.atan2(player.position.x - goal[0], player.position.z - goal[2]);
      keys.y = Math.hypot(player.position.x - goal[0], player.position.z - goal[2]) > 0.3 ? 1 : 0;
      return keys.y === 0;
    };
    run(14, walk(at(here.side * 0.6, line.size.gate)));
    keys.y = 0;
    run(0.5);
    expect(player.carrier).toBe(vessel.vehicle);
    expect(heard.at(-1)?.[0]).toBe('transit:boarded');
    let slip = 0, top = 0, last: [number, number] | null = null;
    const v = vessel.vehicle!, landed = run(900, () => {
      const dx = player.position.x - v.position.x, dz = player.position.z - v.position.z, c = Math.cos(v.yaw), s = Math.sin(v.yaw), now: [number, number] = [dx * c - dz * s, dx * s + dz * c];
      if (last) slip = Math.max(slip, Math.hypot(now[0] - last[0], now[1] - last[1]));
      last = now;
      top = Math.max(top, ship.v);
      return ship.leg === 1 && ship.wait > 0;
    });
    process.stderr.write(`crossing: top ${(top * 1.944).toFixed(1)} kn, largest slip in one frame ${(slip * 1000).toFixed(2)} mm\n`);
    expect(landed).toBe(true);
    expect(slip).toBeLessThan(0.02);
    await settle();
    const off = (u: number): [number, number, number] => [there.x + Math.cos(there.yaw) * u + Math.sin(there.yaw) * line.size.gate, 1.2, there.z - Math.sin(there.yaw) * u + Math.cos(there.yaw) * line.size.gate];
    run(14, walk(off(0.4 * there.side)));
    run(14, walk(off(there.side * (line.size.b / 2 + 6))));
    keys.y = 0;
    run(0.5);
    const left = heard.filter(([e]) => e === 'transit:left').at(-1)?.[1] as { metres: number; stop: string };
    expect(player.carrier ?? null).toBeNull();
    expect(left.metres).toBeGreaterThan(1000);
    expect(left.stop).toBe('Beşiktaş');
    expect(heard.filter(([e]) => e === 'player:damaged')).toHaveLength(0);
  }, 240_000);

  it('hands the wheel to the player: the boat then obeys the boats module', async () => {
    const line = port.harbour.lines.find((l) => l.id === 'uskudar-besiktas')!, ship = line.ships[0]!, vessel = [...port.vessels.values()].find((v) => v.voyage === ship)!, v = vessel.vehicle!;
    ship.put(1, 600, 4, 0);
    await settle(10);
    expect(player.enterVehicle(v, 'driver')).toBe(true);
    await settle();
    expect(ship.taken).toBe(true);
    expect(v.mode).toBe('dynamic');
    const from = { ...v.position };
    keys.throttle = 1;
    run(30);
    keys.throttle = 0;
    expect(Math.hypot(v.position.x - from.x, v.position.z - from.z)).toBeGreaterThan(40);
    expect(Math.abs(v.position.y)).toBeLessThan(2);
  }, 120_000);
});
