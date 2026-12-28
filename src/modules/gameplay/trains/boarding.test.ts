import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GameContext, GameModule, InputService, ModuleManifest, PlayerService, RailService } from '@contracts';
import { Kernel, type ModuleSource } from '@core';
import { buildModel } from '@kit/model/index.ts';
import { openRails } from '@kit/world/index.ts';
import type { Fleet } from './fleet.ts';
import type { Line } from './line/line.ts';
import { drawScene } from './scenery/draw.ts';
import { sceneOf, type Platform } from './scenery/stations.ts';
import type { Train } from './vehicle/train.ts';

globalThis.cancelAnimationFrame ??= () => {};
const manifests = import.meta.glob<ModuleManifest>('/src/modules/{engine/physics,gameplay/entities,gameplay/vehicles,gameplay/player,gameplay/interaction,gameplay/trains}/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/{engine/physics,gameplay/entities,gameplay/vehicles,gameplay/player,gameplay/interaction,gameplay/trains}/index.ts');
const network = import.meta.glob<{ RailNetwork: new (data: unknown) => RailService }>('/src/modules/engine/rails/network/rail-network.ts');

let pressed = '', roof = 0;
/** Enough of a world to be under the ground. */
const world = { pack: {}, isInsideBuilding: () => false, buildingAt: () => null, surfaceNormal: () => [0, 1, 0], roadsNear: () => [],  groundHeight: () => roof, surfaceHeight: () => roof, isWater: () => false, waterDepth: () => 0, isReady: () => true, prepare: async () => {}, poisNear: () => [], districtAt: () => null, surfaceType: () => 'stone', districts: new Map(), addLayer: () => () => {} };
const camera = { yaw: 0, pitch: 0, mode: 'follow', lookTo() {} };
const input = { device: 'keyboard', look: { x: 0, y: 0 }, context: 'foot', down: () => false, pressed: (a: string) => a === pressed, released: () => false, axis: () => 0, push: () => () => {}, onLetter: () => () => {}, label: () => 'F', inject() {}, bindings: () => ({}), rebind() {}, requestPointerLock() {}, releasePointerLock() {} } as unknown as InputService;

let kernel: Kernel, ctx: GameContext, player: PlayerService, fleet: Fleet, gone: number[] = [];
const said: string[] = [];
/** A machine that is never steady, seconds between two pictures. */
const UNEVEN = [0.012, 0.017, 0.033, 0.045, 0.033, 0.012];
let n = 0;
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
/** Workers and promises get their turn. */
const settle = async (steps = 12): Promise<void> => {
  for (let i = 0; i < steps; i++) {
    step();
    await new Promise((r) => setTimeout(r, 2));
  }
};
const F = (): void => void (pressed = 'enter-exit');

beforeAll(async () => {
  const b = readFileSync('public/worlds/istanbul/rails.owc'), { RailNetwork } = await Object.values(network)[0]!(), rails = new RailNetwork(await openRails(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer));
  const stub: ModuleSource = {
    manifest: { id: 'stub', layer: 'engine', title: { tr: '', en: '' }, summary: '', provides: ['rails', 'input', 'camera', 'world'], order: 1 },
    load: async () => ({ default: { init(c) { c.services.provide('rails', rails); c.services.provide('input', input); c.services.provide('camera', camera as never); c.services.provide('world', world as never); } } satisfies GameModule }),
  };
  kernel = new Kernel([stub, ...Object.entries(manifests).map(([path, manifest]) => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')]! }))], { logLevel: 'warn' });
  await kernel.boot();
  ctx = kernel.context;
  player = ctx.services.get('player');
  fleet = ((await import('./index.ts')) as unknown as { fleetOf(): Fleet }).fleetOf();
  ctx.events.on('vehicle:despawned', ({ vehicle }) => void gone.push(vehicle.id));
  ctx.events.on('ui:toast', ({ text }) => void said.push(text.tr));
}, 120_000);
afterAll(() => kernel.dispose());

/** Something to stand on where the city would be: the drawn platform, or a piece of street. */
function floor(p: Platform): () => void {
  const s = sceneOf(p), physics = ctx.services.get('physics');
  if (s) return physics.addStatic(buildModel((m) => drawScene(m, s.scene)).colliders, { position: s.origin, yaw: 0 });
  return physics.addStatic([{ shape: 'box', center: [0, -0.2, 0], halfExtents: [p.height < -1 ? 1.2 : 9, 0.2, 14] }], { position: p.position, yaw: p.yaw });
}

const standing = (p: Platform): Train | undefined => [...fleet.trains.values()].find((t) => t.line === p.line && t.run.stop === p.stop && t.decks.length);

/** For a failed test: who is where. */
const scene = (p: Platform): string => `; player ${player.mode} ${Object.values(player.position).map((v) => v.toFixed(1))} on ${fleet.deckOf(player.carrier)?.train.line.id}, platform ${p.stop}/${p.leg} ${p.position.map((v) => v.toFixed(1))} u ${p.u.toFixed(0)}; ${p.line.runs.map((r) => { const t = fleet.trains.get(r), v = t?.vehicle.position, d = t?.decks[0]?.position; return `run stop ${r.stop} leg ${r.leg} u ${r.u.toFixed(0)} v ${r.v.toFixed(1)}${v ? ` at ${v.x.toFixed(1)},${v.y.toFixed(1)},${v.z.toFixed(1)}` : ''}${d ? ` floor ${t!.coaches[0]!.doors[0]?.at}` : ''}`; }).join(', ')}; below ${fleet.below?.line.id}`;

/** The train of this platform comes and stands there for `seconds` already; negative = so long before it leaves. */
async function fetch(p: Platform, seconds: number): Promise<Train> {
  const { line, stop } = p, wait = line.arrivals(stop, 1)[0]!;
  for (const r of line.runs) r.skip(wait.in + 0.2);
  for (let i = 0; i < 150 && !standing(p); i++) await settle(4);
  const t = standing(p)!;
  expect(t, `${line.id} never came to ${p.name}${scene(p)}`).toBeDefined();
  const { arrives, leaves } = line.table.times[stop]!, goal = seconds >= 0 ? arrives + seconds : leaves + seconds - 1.5;
  for (const r of line.runs) if (r !== t.run) r.skip(goal - t.run.t);
  t.run.skip(goal - t.run.t);
  // The picture has to arrive as well before anybody looks for a door.
  run(seconds < 0 ? 1.5 : 0.1);
  return t;
}

const rides: Array<[string, number]> = [];
for (const path of Object.keys(import.meta.glob('/src/content/rail/*.json'))) for (const leg of [0, 1]) rides.push([/([^/]+)\.json$/.exec(path)![1]!, leg]);

describe('F at the door', () => {
  it.each(rides)('%s, direction %i: on, one stop, off, at three moments of the stop', async (id, leg) => {
    const line = fleet.lines.find((l) => l.id === id) as Line;
    expect(line, `line ${id} does not run`).toBeDefined();
    const all = fleet.platforms.filter((p) => p.line === line), mine = all.filter((p) => p.leg === leg);
    // A loop has one direction only.
    if (!mine.length) return void expect(line.circuit.loop).toBe(true);
    const here = mine[Math.floor((mine.length - 1) / 2)]!, there = all[(here.stop + 1) % all.length]!, ground = [floor(here), floor(there)];
    roof = here.under ? 900 : -900;
    for (const [moment, seconds] of [['just arrived', 0.05], ['waiting', 8], ['doors closing', -2.4]] as const) {
      const about = `${id} ${here.name} → ${there.name}, ${moment}`;
      await player.teleport([here.position[0], here.position[1] + 0.05, here.position[2]], here.yaw);
      await settle();
      const t = await fetch(here, seconds), { id: vehicle } = t.vehicle;
      // The jump of its clock may have swept the platform.
      void player.teleport([here.position[0], here.position[1] + 0.05, here.position[2]], here.yaw);
      await settle(4);
      gone = [];
      const way = ctx.services.get('transit').passage!(player);
      expect(way?.into, `${about}: nothing offered${scene(here)}`).toBe(true);
      expect(way!.refusal, about).toBeNull();
      F();
      expect(run(9, () => fleet.deckOf(player.carrier)?.train === t), `${about}: not aboard, ${player.mode} at ${JSON.stringify(player.position)}, ${said.at(-1)}`).toBe(true);
      // One ride per direction is enough for a test that has to be fast.
      if (moment !== 'doors closing') continue;
      // Held long enough that it did not leave without the player, and it goes on by itself.
      expect(run(line.table.habit.turn + 260, () => t.run.stop < 0 && t.run.v > 2.4), `${about}: does not leave`).toBe(true);
      F();
      run(0.5);
      if (t.coaches.some((c) => c.doors.length)) expect(fleet.deckOf(player.carrier)?.train, `${about}: got off under way`).toBe(t);
      // The ride itself is in ride.test.ts; here the clock jumps to the next stop.
      const left = line.arrivals(there.stop, 9).find((a) => a.run === t.run)!.in;
      if (left > 12) for (const r of line.runs) r.skip(left - 8);
      expect(run(60, () => t.run.stop === there.stop && t.run.v === 0), `${about}: does not arrive`).toBe(true);
      expect(fleet.deckOf(player.carrier)?.train, `${about}: lost on the way`).toBe(t);
      run(1);
      F();
      expect(run(9, () => !player.carrier && player.grounded === true), `${about}: does not get off, ${said.at(-1)}`).toBe(true);
      expect(Math.abs(player.position.y - there.position[1]), `${about}: not on the platform`).toBeLessThan(0.5);
      run(5);
      expect(gone, `${about}: the train vanished`).not.toContain(vehicle);
      expect(fleet.trains.get(t.run), about).toBe(t);
      expect(ctx.services.get('vehicles').all.has(t.vehicle), about).toBe(true);
      expect(t.run.late, `${about}: late`).toBeLessThan(25);
    }
    ground.forEach((off) => off());
  }, 60_000);

  it('the old tram waits at Taksim for whoever comes there, and leaves with them', async () => {
    const taksim = fleet.platforms.find((p) => p.line.id === 't2' && p.name.includes('Taksim'))!, off = floor(taksim);
    roof = -900;
    await player.teleport([taksim.position[0] + 3000, taksim.position[1] + 2, taksim.position[2]], 0);
    await settle(40);
    await player.teleport([taksim.position[0], taksim.position[1] + 0.05, taksim.position[2]], taksim.yaw);
    for (let i = 0; i < 100 && !standing(taksim); i++) await settle(4);
    const t = standing(taksim)!;
    expect(t).toBeDefined();
    run(70);
    expect(t.run.stop).toBe(taksim.stop);
    F();
    expect(run(6, () => fleet.deckOf(player.carrier)?.train === t)).toBe(true);
    expect(run(40, () => t.run.stop < 0 && t.run.v > 1)).toBe(true);
    expect(fleet.trains.get(t.run)).toBe(t);
    off();
  }, 60_000);

  it('a tram that belongs to no line stays when it is touched, driven and left', async () => {
    const at = fleet.platforms.find((p) => p.line.id === 't2' && p.name.includes('Taksim'))!, off = floor(at), vehicles = ctx.services.get('vehicles');
    await player.teleport([at.position[0], at.position[1] + 0.05, at.position[2]], at.yaw);
    await settle();
    const { x, y, z, yaw } = at.line.circuit.at(at.u - 21, at.leg, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 });
    const v = await vehicles.spawn('tram-nostalgic', { position: [x, y, z], yaw, mode: 'parked', tags: ['parked'] });
    await player.teleport([x + Math.cos(yaw) * 2.2, y + 0.05, z - Math.sin(yaw) * 2.2], yaw + Math.PI / 2);
    await settle();
    F();
    expect(run(8, () => player.vehicle === v), 'not in the cab').toBe(true);
    run(2);
    player.exitVehicle();
    run(4);
    await settle();
    expect(player.vehicle).toBeNull();
    expect(vehicles.all.has(v as never)).toBe(true);
    expect(v.alive).toBe(true);
    expect(Math.hypot(v.position.x - x, v.position.y - y, v.position.z - z)).toBeLessThan(1);
    vehicles.despawn(v);
    off();
  }, 60_000);
});
