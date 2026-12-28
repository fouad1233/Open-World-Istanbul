/**
 * Whoever sits in a vehicle sits still in it, at every speed. The real modules in the real order, pictures at uneven distances; hip, head and hands are
 * taken from the numbers that go to the graphics card, the vehicle from the matrix it is drawn with.
 */
import { readFileSync } from 'node:fs';
import { Matrix4, Quaternion, Vector3, type Object3D } from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CharacterHandle, EntityRef, GameModule, PlayerService, VehicleManifest } from '@contracts';
import { boneIndex } from '@kit/person/skeleton.ts';
import type { VehicleActor } from './actor.ts';
import { Catalogue, type CodeLoader } from './catalogue.ts';
import { Keys, openYard, type TestYard } from './yard.ts';

const manifests = import.meta.glob<VehicleManifest>('/src/content/vehicles/*/vehicle.json', { eager: true, import: 'default' });
const code = import.meta.glob('/src/content/vehicles/*/index.ts') as Record<string, CodeLoader>;
/** Milliseconds between two pictures. */
const UNEVEN = [12, 17, 33, 45, 17, 12, 45, 33];
const PARTS = ['hips', 'head', 'hand.l', 'hand.r'] as const;
/** Numbers per line of a person, and per bone. */
const LINE = 12, BONE = 12;

/** What this test reads of a person and of the service. */
interface Drawn { row: number; distance: number; live: { line: number } | null; shape: { body: { origins: Float32Array } } | null; models: ({ root: Object3D } | null)[] }
interface Tables { peopleData: Float32Array; liveData: Float32Array }
interface People { tables: Tables; picture: { root: { position: Vector3 } }; ready: boolean }

let keys: Keys, yard: TestYard, player: PlayerService, people: People;
/** Leads vehicles, as traffic does: in `update`, after `vehicles`. */
let lead: ((dt: number) => void) | null = null;
/** The first lamp of all vehicles, as the module of the lights reads it in its turn. */
const lamp = new Vector3(), lamps = new Set<{ position: Vector3 }>(), LIGHTS = 'lights';
const lights = {
  add: (o: { position: [number, number, number]; direction?: [number, number, number] }) => {
    const light = { ...o, position: new Vector3(...o.position), direction: o.direction && new Vector3(...o.direction), remove: () => void lamps.delete(light) };
    lamps.add(light);
    return light;
  },
};

beforeAll(async () => {
  vi.stubGlobal('document', { baseURI: 'http://test/' });
  vi.stubGlobal('createImageBitmap', () => new Promise(() => {}));
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(readFileSync(new URL('../../../../public/characters/people.bin.gz', import.meta.url)))));
  keys = new Keys();
  const bumps = Array.from({ length: 60 }, (_, i) => ({ shape: 'box' as const, center: [0, -0.96, -30 - i * 17] as [number, number, number], halfExtents: [40, 1, 0.6] as [number, number, number] }));
  yard = await openYard({
    people: true, player: true, catalogue: new Catalogue(manifests, code, () => {}), ground: [{ shape: 'box', center: [0, -1, 0], halfExtents: [3000, 1, 3000] }, ...bumps],
    more: [keys.module, {
      manifest: { id: 'lights', layer: 'engine', title: { tr: '', en: '' }, summary: '', provides: [LIGHTS], order: 4 },
      load: async () => ({ default: { init: (ctx) => ctx.services.provide(LIGHTS, lights as never), lateUpdate: () => void (lamps.size && lamp.copy([...lamps][0]!.position)) } satisfies GameModule }),
    }, { manifest: { id: 'leader', layer: 'gameplay', title: { tr: '', en: '' }, summary: '', order: 90 }, load: async () => ({ default: { update: (dt) => lead?.(dt) } satisfies GameModule }) }],
  });
  player = yard.ctx.services.get('player');
  // Every test ends with a jump out of a car at full speed.
  player.invincible = true;
  people = yard.ctx.services.get('characters') as unknown as People;
}, 60000);
afterAll(() => {
  yard.kernel.dispose();
  vi.unstubAllGlobals();
});

const world = new Matrix4(), out = new Vector3(), unit = new Vector3(1, 1, 1);
/** The vehicle as it is drawn: far away as one of many, from place and turn. */
function intoVehicle(v: VehicleActor): Matrix4 {
  const { x, y, z, w } = v.turn;
  return (v.model.root.parent ? world.copy(v.model.root.matrixWorld) : world.compose(out.copy(v.position as Vector3), new Quaternion(x, y, z, w), unit)).invert();
}

/** Place of every part in the frame of the drawn vehicle, metres; `feet` for people who only have a clip. */
function seen(who: CharacterHandle, v: VehicleActor): Map<string, Vector3> | null {
  const p = who as unknown as Drawn, { tables: { peopleData: d, liveData: l }, picture: { root } } = people, all = new Map<string, Vector3>();
  let o = 0;
  while (o < d.length && !(d[o + 6] === p.row && d[o + 3]! > 0)) o += LINE;
  if (o >= d.length) return null;
  intoVehicle(v);
  const place = (x: number, y: number, z: number): Vector3 => out.set(x * d[o + 5]! + z * d[o + 4]!, y, z * d[o + 5]! - x * d[o + 4]!).multiplyScalar(d[o + 3]!).add(root.position).add(new Vector3(d[o], d[o + 1], d[o + 2])).applyMatrix4(world).clone();
  if (!p.live) return all.set('feet', place(0, 0, 0));
  const from = p.shape!.body.origins, thing = p.models[0]?.root;
  for (const part of PARTS) {
    const b = boneIndex[part], m = p.live.line * 28 * BONE + b * BONE, [x, y, z] = [from[b * 3]!, from[b * 3 + 1]!, from[b * 3 + 2]!];
    const [px, py, pz] = [0, 4, 8].map((r) => l[m + r]! * x + l[m + r + 1]! * y + l[m + r + 2]! * z + l[m + r + 3]!);
    all.set(part, place(px!, py!, pz!));
  }
  // What the hand holds, seen from the hand.
  if (thing) all.set('thing', new Vector3().setFromMatrixPosition(thing.matrixWorld).applyMatrix4(world).sub(all.get('hand.r')!));
  return all;
}

interface Shake {
  /** Millimetres between the two outermost places of a part in the vehicle. */
  range: Record<string, number>;
  /** Largest way from one picture to the next. */
  step: Record<string, number>;
}

/** `away` = metres of the camera behind the vehicle. */
async function ride(v: VehicleActor, who: CharacterHandle, seconds: number, each: (t: number) => void = () => {}, away = 5): Promise<Shake> {
  const low = new Map<string, Vector3>(), high = new Map<string, Vector3>(), step: Record<string, number> = {}, { camera } = yard;
  let i = 0, last: Map<string, Vector3> | null = null;
  for (let t = 0; t < seconds; i++) {
    const dt = UNEVEN[i % UNEVEN.length]! / 1000, p = v.position;
    each(t);
    camera.position.set(p.x + Math.sin(v.yaw) * away, p.y + 1.5, p.z + Math.cos(v.yaw) * away);
    camera.rotation.y = v.yaw;
    camera.updateMatrixWorld();
    yard.kernel.step(dt);
    t += dt;
    // The jobs need a moment.
    if (i % 4 === 0) await new Promise((r) => setTimeout(r));
    const now = seen(who, v);
    for (const [part, at] of now ?? []) {
      if (!low.has(part)) low.set(part, at.clone());
      if (!high.has(part)) high.set(part, at.clone());
      low.get(part)!.min(at);
      high.get(part)!.max(at);
      const before = last?.get(part);
      if (before) step[part] = Math.max(step[part] ?? 0, before.distanceTo(at) * 1000);
    }
    last = now;
  }
  return { range: Object.fromEntries([...low].map(([part, a]) => [part, high.get(part)!.distanceTo(a) * 1000])), step };
}

/**
 * The hips stay where they are; head and hands only do what the clip does, a few millimetres from picture to picture: breath, a glance, the wheel.
 * `clip` = millimetres that the hips move in the clip itself: somebody who pedals.
 */
function sitsStill({ range, step }: Shake, clip = 0): void {
  expect(range.hips, 'hips').toBeLessThan(3 + clip);
  for (const part of ['head', 'hand.l', 'hand.r']) expect(step[part], part).toBeLessThan(CALM);
}
/** Millimetres in 45 ms. */
const CALM = 9;

/** Bodies and movements are there, which takes real time, and the figure has slipped into its seat. `part` = what comes last. */
async function settled(v: VehicleActor, who: CharacterHandle, away?: number, part = away && away > 14 ? 'feet' : 'hips'): Promise<void> {
  const { live } = who as unknown as Drawn, end = performance.now() + 20000;
  if (!live) while (performance.now() < end && !(await ride(v, who, 0.2, undefined, away)).range[part]) await new Promise((r) => setTimeout(r, 20));
  await ride(v, who, 1.2, undefined, away);
}

/** The player on a seat. */
async function board(id: string, role: 'driver' | 'passenger' = 'driver'): Promise<VehicleActor> {
  const v = await yard.vehicles.spawn(id, { position: [0, 0.05, 0], yaw: 0, mode: 'parked', tags: ['owned'] });
  yard.run(0.2);
  await player.teleport([60, 0.02, 60], 0);
  expect(player.enterVehicle(v, v.def.seats.find((s) => s.role === role)!.id)).toBe(true);
  await settled(v, player.character);
  return v;
}

function done(v: VehicleActor): void {
  keys.axes = {};
  lead = null;
  player.exitVehicle();
  yard.vehicles.despawn(v);
  yard.run(0.1);
}

/** Moves a body that has no controller here, as waves and air would. */
function drift(v: VehicleActor, speed: number): (t: number) => void {
  v.body.setGravityScale(0, true);
  v.body.setTranslation({ x: 0, y: 60, z: 0 }, true);
  v.motion.jump(v.body);
  return (t) => {
    v.body.setLinvel({ x: -Math.sin(v.yaw) * speed, y: Math.sin(t * 5), z: -Math.cos(v.yaw) * speed }, true);
    v.body.setAngvel({ x: Math.sin(t * 7) * 0.5, y: 0.4, z: Math.cos(t * 6) * 0.4 }, true);
  };
}

/** Along a bend, placed once per picture. */
function follow(v: VehicleActor, speed: number): (dt: number) => void {
  let [x, z, yaw] = [0, 0, 0];
  return (dt) => {
    yaw += (dt * speed) / 200;
    x -= Math.sin(yaw) * speed * dt;
    z -= Math.cos(yaw) * speed * dt;
    v.place([x, 0, z], yaw, [-Math.sin(yaw) * speed, 0, -Math.cos(yaw) * speed]);
  };
}

describe('the player at the wheel', () => {
  it.each([5, 30, 60])('of a car at %i m/s: over bumps, in a curve, braking hard', async (speed) => {
    const v = await board('egeli-sedan'), who = player.character;
    yard.vehicles.setMode(v, 'dynamic');
    v.body.setLinvel({ x: 0, y: 0, z: -speed }, true);
    keys.axes = { throttle: 0.6 };
    sitsStill(await ride(v, who, 1.5));
    expect(v.speed).toBeGreaterThan(speed * 0.8);
    keys.axes = { throttle: 0.4, steer: speed > 20 ? 0.25 : 1 };
    sitsStill(await ride(v, who, 1.5));
    keys.axes = { brake: 1 };
    sitsStill(await ride(v, who, 0.8));
    done(v);
  }, 60000);

  it.each([['superbike', 45, 0], ['scooter-courier', 20, 0], ['city-bike', 7, 25], ['speedboat', 25, 0], ['helicopter-news', 60, 0], ['trainer-plane', 60, 0]])('of %s at %i m/s', async (id, speed, clip) => {
    const v = await board(id), move = drift(v, speed);
    await ride(v, player.character, 0.5, move);
    sitsStill(await ride(v, player.character, 2, move), clip);
    done(v);
  }, 60000);
});

describe('the player on another seat', () => {
  it.each([['taxi', 30], ['dolmus', 25], ['city-bus', 20]])('of %s at %i m/s', async (id, speed) => {
    const v = await board(id, 'passenger');
    yard.vehicles.setMode(v, 'kinematic');
    lead = follow(v, speed);
    await ride(v, player.character, 0.5);
    sitsStill(await ride(v, player.character, 2));
    done(v);
  }, 60000);
});

describe('somebody else in a led car', () => {
  it.each([['driver', 5], ['driver', 60], ['passenger', 5]] as const)('a %s seen from %i m', async (role, away) => {
    const v = await yard.vehicles.spawn('taxi', { position: [0, 0, 0], yaw: 0, mode: 'kinematic' }), characters = yard.ctx.services.get('characters');
    const handle = characters.create(characters.randomLook('local', 5), { detail: 'crowd' }), driver = Object.assign(yard.person('npc'), { handle }) as EntityRef;
    handle.hold('tea');
    yard.vehicles.enter(driver, v, v.def.seats.find((s) => s.role === role)!.id);
    lead = follow(v, 20);
    // The glass is loaded for itself and may arrive after the body.
    await settled(v, handle, away, role === 'passenger' ? 'thing' : undefined);
    const { range, step } = await ride(v, handle, 2, undefined, away);
    // Far away the figure is stiff: the lean of the car is left out.
    if (away > 14) expect(range.feet).toBeLessThan(12);
    else {
      sitsStill({ range, step });
      // The hand turns a little and the glass with it.
      if (role === 'passenger') expect(range.thing, 'glass in the hand').toBeLessThan(40);
    }
    lead = null;
    yard.vehicles.despawn(v);
    handle.dispose();
    yard.run(0.1);
  }, 60000);
});

it('lamps shine from where the car is', async () => {
  const v = await board('egeli-sedan');
  v.lights = 'low';
  for (const mode of ['dynamic', 'kinematic'] as const) {
    yard.vehicles.setMode(v, mode);
    if (mode === 'kinematic') lead = follow(v, 30);
    else v.body.setLinvel({ x: 0, y: 0, z: -30 }, true);
    await ride(v, player.character, 0.5);
    let low = Infinity, high = -Infinity;
    await ride(v, player.character, 1, () => {
      // What `lights` saw for the picture before this step.
      const z = lamp.clone().applyMatrix4(intoVehicle(v)).z;
      [low, high] = [Math.min(low, z), Math.max(high, z)];
    });
    expect(high - low, mode).toBeLessThan(0.003);
  }
  done(v);
}, 60000);
