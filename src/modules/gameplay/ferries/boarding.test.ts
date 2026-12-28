import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GameContext, GameModule, InputService, ModuleManifest, PlayerService } from '@contracts';
import '@contracts/ext/boarding.ts';
import { Kernel, type ModuleSource } from '@core';
import type { Port } from './port.ts';
import routes from './data/routes.json' with { type: 'json' };

globalThis.cancelAnimationFrame ??= () => {};
const manifests = import.meta.glob<ModuleManifest>(['/src/modules/gameplay/{entities,vehicles,boats,player,ferries}/manifest.json', '/src/modules/engine/physics/manifest.json'], { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>(['/src/modules/gameplay/{entities,vehicles,boats,player,ferries}/index.ts', '/src/modules/engine/physics/index.ts']);

let pressed = '', n = 0;
const camera = { yaw: 0, pitch: 0, mode: 'follow', lookTo() {} };
const input = { device: 'keyboard', look: { x: 0, y: 0 }, context: 'foot', down: () => false, pressed: (a: string) => a === pressed, released: () => false, axis: () => 0, push: () => () => {}, onLetter: () => () => {}, label: () => 'F', inject() {}, bindings: () => ({}), rebind() {}, requestPointerLock() {}, releasePointerLock() {} } as unknown as InputService;
let kernel: Kernel, ctx: GameContext, player: PlayerService, port: Port;
/** Seconds between two pictures of an unsteady machine. */
const UNEVEN = [0.012, 0.017, 0.033, 0.045];
const step = (): number => {
  const dt = UNEVEN[n++ % UNEVEN.length]!;
  kernel.step(dt);
  pressed = '';
  return dt;
};
const run = (seconds: number, until?: () => boolean): boolean => {
  for (let t = 0; t < seconds; t += step()) if (until?.()) return true;
  return until?.() ?? true;
};
const settle = async (steps: number, until?: () => boolean): Promise<void> => {
  for (let i = 0; i < steps && !until?.(); i++) {
    step();
    await new Promise((r) => setTimeout(r, 3));
  }
};

beforeAll(async () => {
  const stub: ModuleSource = {
    manifest: { id: 'stub', layer: 'engine', title: { tr: '', en: '' }, summary: '', provides: ['input', 'camera', 'transit'], order: 1 },
    load: async () => ({ default: { init(c) {
      let ferries: Port;
      c.services.provide('input', input);
      c.services.provide('camera', camera as never);
      c.services.provide('transit', { register: (p: Port) => void (ferries = p), stops: [], arrivals: () => [], carrying: () => null, passage: (who: PlayerService) => ferries.passage(who) } as never);
    } } satisfies GameModule }),
  };
  kernel = new Kernel([stub, ...Object.entries(manifests).map(([path, manifest]) => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')]! }))], { logLevel: 'warn' });
  await kernel.boot();
  ctx = kernel.context;
  player = ctx.services.get('player');
  port = (await import('./index.ts')).portOf();
}, 120_000);
afterAll(() => kernel.dispose());

/** The clock jumps: away from the old quay first, so that its gangway is taken in. */
function put(ship: { put(leg: number, s: number, v: number, wait: number): void }, leg: number, wait: number): void {
  // Not beside the player: a ship that jumps would sweep the quay.
  ship.put(leg, 300, 3, 0);
  run(0.1);
  ship.put(leg, 0, 0, wait);
  run(0.1);
}

const legs = (routes as unknown as { lines: Array<{ id: string; berths: unknown[] }> }).lines.flatMap((l) => l.berths.map((_, i): [string, number] => [l.id, i]));

describe('F at the gangway', () => {
  it.each(legs)('%s from berth %i: on, across, off, at three moments of the stay', async (id, leg) => {
    const line = port.harbour.lines.find((l) => l.id === id)!, ship = line.ships[0]!, count = line.data.berths.length, next = (leg + 1) % count, physics = ctx.services.get('physics');
    // The others keep out of the way.
    for (const [i, s] of line.ships.entries()) if (i) s.taken = true;
    for (const [moment, wait] of [['just arrived', line.courses[leg]!.habit.stay], ['waiting', 25], ['casting off', 3]] as const) {
      const about = `${id} ${leg} ${moment}`;
      await player.teleport([0, 50, 0]);
      put(ship, leg, wait + 8);
      const { x, z, yaw } = ship.at, b = line.berthOf(leg), bow = b.side === 0, out = bow ? line.size.l / 2 + 14 : line.size.b / 2 + 5, side = b.side || 1;
      const point = (o: { x: number; z: number; yaw: number }, u: number, w: number): [number, number, number] => [o.x + Math.cos(o.yaw) * u + Math.sin(o.yaw) * w, 1.3, o.z - Math.sin(o.yaw) * u + Math.cos(o.yaw) * w];
      const slab = (o: { x: number; z: number; yaw: number }, s: number): (() => void) => {
        const ends = s ? [physics.addStatic([{ shape: 'box', center: [s * (line.size.b / 2 + 31.2), 0.2, 0], halfExtents: [30, 1, 60] }], { position: [o.x, 0, o.z], yaw: o.yaw })] : [-1, 1].map((e) => physics.addStatic([{ shape: 'box', center: [0, 0.2, e * (line.size.l * 0.485 + 31.2)], halfExtents: [30, 1, 30] }], { position: [o.x, 0, o.z], yaw: o.yaw }));
        return () => ends.forEach((off) => off());
      };
      const quay = slab({ x, z, yaw }, b.side);
      const along = leg === 0 ? -1 : 1;
      await player.teleport(bow ? point({ x, z, yaw }, 0, along * (out - 9)) : point({ x, z, yaw }, side * out, line.size.gate), yaw);
      const vessel = (): ReturnType<Port['vesselUnder']> => [...port.vessels.values()].find((v) => v.voyage === ship) ?? null;
      await settle(500, () => !!vessel() && !!port.gangway(vessel()!));
      run(0.4);
      ship.wait = wait;
      const v = vessel()!, way = port.passage(player);
      expect(way?.into, `${about}: nothing offered, ${JSON.stringify(player.position)} ship ${x.toFixed(0)},${z.toFixed(0)}`).toBe(true);
      expect(way!.refusal, about).toBeNull();
      pressed = 'enter-exit';
      expect(run(16, () => player.carrier === v.platform), `${about}: not aboard, ${player.mode} ${JSON.stringify(player.position)}`).toBe(true);
      if (moment !== 'casting off') {
        // One crossing per direction is enough for a test that has to be fast.
        quay();
        continue;
      }
      ship.wait = Math.min(ship.wait, 4.5);
      expect(run(line.courses[leg]!.habit.stay + 30, () => ship.wait <= 0 && ship.v > 0.5), `${about}: does not leave, ${JSON.stringify(v.position)} ${JSON.stringify(player.position)}`).toBe(true);
      pressed = 'enter-exit';
      run(0.5);
      expect(player.carrier, `${about}: overboard, ${JSON.stringify(v.position)} ${JSON.stringify(player.position)} ${(player.carrier as { def?: { id: string } } | null)?.def?.id}`).toBe(v.platform);
      quay();
      // The crossing itself is in crossing.test.ts.
      put(ship, next, 30);
      const far = slab({ ...ship.at }, line.berthOf(next).side);
      await settle(60, () => !!port.gangway(v));
      run(0.5);
      expect(player.carrier, `${about}: lost on the way`).toBe(v.platform);
      pressed = 'enter-exit';
      expect(run(60, () => !player.carrier && player.grounded === true), `${about}: does not get off, ${player.mode} ${JSON.stringify(player.position)}, ${JSON.stringify(port.passage(player)?.refusal)}`).toBe(true);
      expect(player.position.y, about).toBeGreaterThan(0.9);
      run(3);
      expect(vessel(), `${about}: the ferry vanished`).toBe(v);
      expect(v.vehicle?.alive ?? true).toBe(true);
      expect(ship.wait).toBeGreaterThan(0);
      far();
    }
  }, 60_000);
});
