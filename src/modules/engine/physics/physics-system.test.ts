import RAPIER from '@dimforge/rapier3d-compat';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ColliderShape, ContactEvent, EntityRef, Logger, PhysicsLayer, Vec3 } from '@contracts';
import { LAYERS, layerGroups, layerOfGroups } from './layers.ts';
import { PhysicsSystem } from './physics-system.ts';
import type { GroundInfo } from './safety-net.ts';

const DT = 1 / 60;
const log = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } satisfies Logger;
const DOWN = { x: 0, y: -1, z: 0 };
const here = (x = 0, y = 0, z = 0, yaw = 0): { position: Vec3; yaw: number } => ({ position: [x, y, z], yaw });
const box = (hx: number, hy: number, hz: number, center: Vec3 = [0, 0, 0], rotation?: Vec3): ColliderShape => ({ shape: 'box', center, halfExtents: [hx, hy, hz], rotation });
const FLOOR = box(200, 1, 200, [0, -1, 0]);
let next = 1;
const entity = (kind: EntityRef['kind'] = 'vehicle'): EntityRef =>
  ({ id: next++, kind, position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 1, alive: true, tags: new Set() });

let p: PhysicsSystem;
const run = (seconds: number, ground?: GroundInfo): void => {
  for (let i = 0; i < Math.round(seconds / DT); i++) p.step(DT, ground);
};
const crate = (x: number, y: number, z: number, layer: PhysicsLayer = 'prop', owner?: EntityRef, half = 0.5): RAPIER.RigidBody =>
  p.createBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z), [box(half, half, half)], { layer, owner });

beforeAll(() => RAPIER.init());
beforeEach(() => void (p = new PhysicsSystem(log)));
afterEach(() => p.dispose());

describe('layers', () => {
  it('are symmetric and can be read back', () => {
    const meets = (a: number, b: number): boolean => ((a >>> 16) & b & 0xffff) !== 0 && ((b >>> 16) & a & 0xffff) !== 0;
    for (const a of LAYERS) {
      expect(layerOfGroups(layerGroups(a))).toBe(a);
      expect(layerOfGroups(layerGroups(a, true))).toBe(a);
      for (const b of LAYERS) expect(((layerGroups(a) >>> 16) & layerGroups(b) & 0xffff) !== 0, `${a} ${b}`).toBe(meets(layerGroups(a), layerGroups(b)));
    }
    expect(meets(layerGroups('vehicle'), layerGroups('terrain'))).toBe(true);
    expect(meets(layerGroups('vehicle', true), layerGroups('terrain'))).toBe(false);
    expect(meets(layerGroups('vehicle', true), layerGroups('tunnel'))).toBe(true);
    expect(meets(layerGroups('static'), layerGroups('terrain'))).toBe(false);
  });

  it('a body that goes underground falls through the terrain onto the tunnel floor, and back', () => {
    p.addStatic([FLOOR], here(), 'terrain');
    p.addStatic([box(20, 1, 20, [0, -21, 0])], here(), 'tunnel');
    const car = crate(0, 0.6, 0, 'vehicle'), other = crate(5, 0.6, 0, 'vehicle');
    run(3);
    expect(car.isSleeping()).toBe(true);
    expect(car.translation().y).toBeCloseTo(0.5, 1);
    p.setUnderground(car, true);
    expect(p.isUnderground(car)).toBe(true);
    expect(p.groupsOf(car)).toBe(layerGroups('vehicle', true));
    run(3);
    expect(car.translation().y).toBeCloseTo(-19.5, 1);
    expect(other.translation().y).toBeCloseTo(0.5, 1);
    p.setUnderground(car, false);
    car.setTranslation({ x: 0, y: 1, z: 0 }, true);
    run(2);
    expect(car.translation().y).toBeCloseTo(0.5, 1);
    p.setLayer(car, 'prop');
    expect(p.layerOf(car.collider(0))).toBe('prop');
  });
});

describe('bodies', () => {
  it('a tower of ten boxes stands and falls asleep', () => {
    p.addStatic([FLOOR], here());
    const tower = Array.from({ length: 10 }, (_, i) => crate(0, 0.5 + i * 1.001, 0));
    run(8);
    tower.forEach((b, i) => {
      expect(b.translation().y).toBeCloseTo(0.5 + i, 1);
      expect(Math.hypot(b.translation().x, b.translation().z)).toBeLessThan(0.05);
    });
    expect(tower.every((b) => b.isSleeping())).toBe(true);
    // A shot at the base wakes it up.
    tower[0]!.applyImpulse({ x: 6000, y: 0, z: 0 }, true);
    run(0.1);
    expect(tower[1]!.isSleeping()).toBe(false);
  });

  it('weight comes from the density, from a fixed mass or from full mass properties', () => {
    const shapes = [box(0.5, 0.5, 0.5), box(0.5, 0.5, 0.5, [1, 0, 0])];
    const make = (desc: RAPIER.RigidBodyDesc, density?: number): RAPIER.RigidBody => p.createBody(desc, shapes, { layer: 'prop', density });
    expect(make(RAPIER.RigidBodyDesc.dynamic(), 1000).mass()).toBeCloseTo(2000, 1);
    expect(make(RAPIER.RigidBodyDesc.dynamic()).mass()).toBeCloseTo(500, 1);
    const fixedMass = make(RAPIER.RigidBodyDesc.dynamic().setAdditionalMass(1400));
    expect(fixedMass.mass()).toBeCloseTo(1400, 1);
    expect(fixedMass.localCom().x).toBeCloseTo(0.5, 3);
    // Two metres long, one wide: easier to roll than to turn.
    const inertia = fixedMass.principalInertia();
    expect(Math.min(inertia.x, inertia.y, inertia.z)).toBeCloseTo(1400 / 6, 0);
    expect(Math.max(inertia.x, inertia.y, inertia.z)).toBeCloseTo((1400 * 5) / 12, 0);
    const full = make(RAPIER.RigidBodyDesc.dynamic().setAdditionalMassProperties(900, { x: 0, y: -0.4, z: 0 }, { x: 1, y: 2, z: 3 }, { x: 0, y: 0, z: 0, w: 1 }));
    expect(full.mass()).toBeCloseTo(900, 1);
    expect(full.localCom().y).toBeCloseTo(-0.4, 3);
  });

  it('knows its owner until it is removed', () => {
    const e = entity(), body = crate(0, 5, 0, 'vehicle', e), collider = body.collider(0);
    expect(p.ownerOf(collider)).toBe(e);
    expect(p.bodyCount).toBe(1);
    p.removeBody(body);
    p.removeBody(body);
    expect(p.bodyCount).toBe(0);
    expect(p.world.bodies.len()).toBe(0);
    expect(p.world.colliders.len()).toBe(0);
  });

  it('a mesh on a moving body becomes a solid hull', () => {
    p.addStatic([FLOOR], here());
    const positions = new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1, 0, 2, 0]);
    const body = p.createBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 2, 0), [{ shape: 'mesh', positions, indices: new Uint32Array([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]) }], { layer: 'prop', density: 300 });
    expect(body.mass()).toBeCloseTo((300 * 4 * 2) / 3, 0);
    run(2);
    expect(body.translation().y).toBeCloseTo(0, 1);
  });
});

describe('rays', () => {
  const down = (x: number, z: number, from = 50): number | undefined => p.raycast({ x, y: from, z }, DOWN, 100)?.point[1];

  it('hit every shape, before the first step and turned by the yaw', () => {
    const heights = Float32Array.from({ length: 25 }, (_, i) => (i % 5) + 10 * Math.floor(i / 5));
    const cases: Array<[ColliderShape, number, number, number]> = [
      [box(1, 2, 3, [0, 2, 0]), 0, 2.9, 4],
      [box(3, 1, 0.2, [0, 1, 0], [0, 0, Math.PI / 2]), 0, 0, 4],
      [{ shape: 'cylinder', center: [0, 1, 0], radius: 1, halfHeight: 1 }, 0.9, 0, 2],
      [{ shape: 'cylinder', center: [0, 1, 0], radius: 1, halfHeight: 3, rotation: [Math.PI / 2, 0, 0] }, 0, 2.5, 2],
      [{ shape: 'sphere', center: [0, 1, 0], radius: 2 }, 0, 0, 3],
      [{ shape: 'hull', points: new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1, 0, 2, 0]) }, 0, 0, 2],
      [{ shape: 'mesh', positions: new Float32Array([-2, 1, -2, 2, 1, -2, 0, 1, 3]), indices: new Uint32Array([0, 2, 1]) }, 0, 0, 1],
      // Heights grow by 1 per cell to the east and by 10 per cell to the south; cells are 2 m wide.
      [{ shape: 'heightfield', cells: 4, size: 8, heights }, 3, 5, 1.5 + 25],
    ];
    cases.forEach(([shape, x, z, y], i) => {
      const at = here(100 * i, 0, 30);
      p.addStatic([shape], at);
      expect(down(at.position[0] + x, 30 + z), shape.shape).toBeCloseTo(y, 3);
      expect(down(at.position[0] + x, 30 + z + 40), `${shape.shape} beside`).toBeUndefined();
      // The same with a quarter turn to the left: (x, z) goes to (z, -x).
      p.addStatic([shape], here(100 * i, 0, -500, Math.PI / 2));
      expect(down(100 * i + z, -500 - x), `${shape.shape} turned`).toBeCloseTo(y, 3);
    });
  });

  it('report distance, normal and point for any length of direction', () => {
    p.addStatic([box(1, 1, 1, [10, 0, 0])], here());
    const hit = p.raycast({ x: 0, y: 0, z: 0 }, { x: 25, y: 0, z: 0 }, 9.5)!;
    expect(hit.distance).toBeCloseTo(9, 4);
    expect(hit.normal[0]).toBeCloseTo(-1, 5);
    expect(hit.point[0]).toBeCloseTo(9, 4);
    expect(hit.entity).toBeUndefined();
    expect(p.raycast({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, 8.5)).toBeNull();
    expect(p.raycast({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 8.5)).toBeNull();
  });

  it('skip an owner with one or many bodies, a body, layers and triggers', () => {
    const me = entity('player'), car = entity();
    const mine = [crate(2, 0, 0, 'character', me), crate(4, 0, 0, 'character', me)];
    const hisBody = crate(6, 0, 0, 'vehicle', car);
    p.addStatic([box(1, 1, 1, [9, 0, 0])], here());
    p.addStatic([box(0.5, 1, 1, [0.6, 0, 0])], here(), 'sensor');
    const ray = (opts?: Parameters<PhysicsSystem['raycast']>[3]) => p.raycast({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, 100, opts);
    expect(ray()?.entity).toBe(me);
    expect(ray({ ignore: me })?.entity).toBe(car);
    expect(ray({ ignore: car })?.entity).toBe(me);
    expect(ray({ ignore: mine[0] })?.distance).toBeCloseTo(3.5, 4);
    expect(ray({ ignore: me, layers: ['static'] })?.distance).toBeCloseTo(8, 4);
    expect(ray({ layers: ['sensor'] })?.distance).toBeCloseTo(0.1, 4);
    p.removeBody(hisBody);
    expect(ray({ ignore: me })?.distance).toBeCloseTo(8, 4);
  });

  it('overlapSphere finds what brute force finds', () => {
    const bodies = Array.from({ length: 60 }, (_, i) => crate((i * 7.3) % 40, (i * 3.1) % 10, (i * 11.7) % 40, i % 2 ? 'prop' : 'vehicle', undefined, 0.01));
    for (const radius of [2, 8, 20]) {
      const centre = { x: 20, y: 4, z: 15 };
      const expected = bodies.filter((b, i) => i % 2 && Math.hypot(b.translation().x - 20, b.translation().y - 4, b.translation().z - 15) < radius).map((b) => b.collider(0).handle);
      expect(p.overlapSphere(centre, radius, ['prop']).map((c) => c.handle).sort()).toEqual(expected.sort());
    }
  });
});

describe('contacts', () => {
  it('report one event per pair with the impulse of the crash', () => {
    p.addStatic([FLOOR], here());
    p.addStatic([box(1, 5, 5, [11, 0, 0]), box(1, 5, 5, [11, 0, 10])], here());
    p.addStatic([box(1, 5, 5, [11, 0, -10])], here());
    const car = entity(), events: ContactEvent[] = [];
    const off = p.onContact((c) => events.push(c));
    // 1200 kg at 10 m/s, hitting two walls at once.
    const body = p.createBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(7, 0.51, -5).setLinvel(10, 0, 0).setAdditionalMass(1200), [box(1, 0.5, 2)], { layer: 'vehicle', owner: car, friction: 0 });
    run(0.5);
    const crash = events.filter((e) => e.impulse > 3000);
    expect(crash).toHaveLength(1);
    expect(crash[0]!.a).toBe(car);
    expect(crash[0]!.b).toBeNull();
    expect(crash[0]!.impulse).toBeGreaterThan(11000);
    expect(crash[0]!.impulse).toBeLessThan(14500);
    expect(crash[0]!.point[0]).toBeCloseTo(10, 1);
    run(2);
    const before = events.length;
    run(2);
    expect(events.length, 'resting is not a hit').toBe(before);
    off();
    body.setLinvel({ x: 10, y: 0, z: 0 }, true);
    run(0.5);
    expect(events.length).toBe(before);
  });

  it('names both entities, and handlers may remove bodies', () => {
    const a = entity(), b = entity('npc'), seen: ContactEvent[] = [];
    const left = crate(-2, 0, 0, 'vehicle', a), right = crate(2, 0, 0, 'character', b);
    left.setLinvel({ x: 8, y: 0, z: 0 }, true);
    p.onContact(() => {
      throw new Error('bad handler');
    });
    p.onContact((c) => {
      seen.push(c);
      p.removeBody(right);
    });
    run(1);
    expect(seen).toHaveLength(1);
    expect(new Set([seen[0]!.a, seen[0]!.b])).toEqual(new Set([a, b]));
    expect(p.bodyCount).toBe(1);
    expect(log.error).toHaveBeenCalled();
  });
});

describe('vehicles and walking people', () => {
  /** A person at the origin, 0.3 m wide; the car comes from the west. */
  const setup = (speed: number, kinematicCar: boolean, walk = 0): { events: ContactEvent[]; car: EntityRef; person: EntityRef; carBody: RAPIER.RigidBody } => {
    p.dispose();
    p = new PhysicsSystem(log);
    const car = entity(), person = entity('npc'), events: ContactEvent[] = [];
    const personBody = p.createBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0, 0), [{ shape: 'cylinder', center: [0, 0.9, 0], radius: 0.3, halfHeight: 0.9 }], { layer: 'character', owner: person });
    const desc = (kinematicCar ? RAPIER.RigidBodyDesc.kinematicPositionBased() : RAPIER.RigidBodyDesc.dynamic().setGravityScale(0).setAdditionalMass(1300)).setTranslation(-6, 0.7, 0).setLinvel(speed, 0, 0);
    const carBody = p.createBody(desc, [box(2.2, 0.6, 0.9)], { layer: 'vehicle', owner: car });
    p.onContact((c) => events.push(c));
    for (let i = 1; i <= 90; i++) {
      if (kinematicCar) carBody.setNextKinematicTranslation({ x: -6 + (speed * i) / 60, y: 0.7, z: 0 });
      personBody.setNextKinematicTranslation({ x: (walk * i) / 60, y: 0, z: 0 });
      p.step(DT);
    }
    return { events, car, person, carBody };
  };

  for (const kinematic of [false, true]) {
    it(`a fast ${kinematic ? 'traffic' : 'player'} car hits once and keeps its speed`, () => {
      const { events, car, person, carBody } = setup(14, kinematic);
      expect(events).toHaveLength(1);
      expect(new Set([events[0]!.a, events[0]!.b])).toEqual(new Set([car, person]));
      expect(events[0]!.impulse).toBeCloseTo(14 * 80, 0);
      expect(carBody.linvel().x).toBeCloseTo(14, 1);
    });
  }

  it('a crawling car is stopped, and people who run into a parked car hurt nobody', () => {
    expect(setup(1.9, false, -1).carBody.linvel().x).toBeLessThan(0.1);
    const parked = setup(0, false, -6);
    expect(parked.events).toHaveLength(0);
    expect(parked.carBody.translation().x).toBeCloseTo(-6, 3);
    expect(setup(8, true, 4).events[0]!.impulse).toBeCloseTo(4 * 80, 0);
  });
});

describe('safety net', () => {
  const ground = (ready: () => boolean): GroundInfo => ({ surfaceHeight: () => 20, groundHeight: () => 20, isWater: () => false, waterDepth: () => 0, isReady: ready });

  it('puts a falling body back on the ground and lets it wait for its tile', () => {
    let ready = false;
    const body = crate(3, 21, 4);
    run(6, ground(() => ready));
    expect(p.rescued).toBe(1);
    expect(body.isSleeping()).toBe(true);
    expect(body.translation().y).toBeCloseTo(21, 3);
    ready = true;
    p.addStatic([box(50, 1, 50, [0, 19, 0])], here(), 'terrain');
    run(3, ground(() => ready));
    expect(body.translation().y).toBeCloseTo(20.5, 1);
    expect(p.rescued).toBe(1);
  });

  it('leaves basements and tunnels alone', () => {
    p.addStatic([box(5, 1, 5, [0, -31, 0])], here());
    p.addStatic([box(5, 1, 5, [50, -101, 0])], here(), 'tunnel');
    const cellar = crate(0, -5, 0), driver = crate(50, -90, 0);
    p.setUnderground(driver, true);
    run(5, ground(() => true));
    expect(cellar.translation().y).toBeCloseTo(-29.5, 1);
    expect(driver.translation().y).toBeCloseTo(-99.5, 1);
    expect(p.rescued).toBe(0);
  });

  it('works without a world service', () => {
    const body = crate(0, 5, 0);
    run(10);
    expect(p.rescued).toBeGreaterThan(0);
    expect(body.translation().y).toBeGreaterThan(-200);
  });
});

describe('broken shapes', () => {
  it('are left out without taking the others with them', () => {
    const hit = (x: number): boolean => p.raycast({ x, y: 5, z: 0 }, { x: 0, y: -1, z: 0 }, 10) !== null;
    p.addStatic([{ shape: 'cylinder', center: [0, 0, 0], radius: 0.16, halfHeight: -0.96 }, { shape: 'sphere', center: [3, 0, 0], radius: 0 }, { shape: 'cylinder', center: [6, 0, 0], radius: 0.5, halfHeight: 1 }], here());
    expect([hit(0), hit(3), hit(6)]).toEqual([false, false, true]);
  });
});

describe('scale', () => {
  it('2000 static shapes come and go quickly and leave nothing behind', () => {
    p.addStatic([FLOOR], here());
    p.step(DT);
    const base = p.world.colliders.len();
    const shapes = Array.from({ length: 2000 }, (_, i): ColliderShape =>
      i % 3 ? box(1, 2, 1, [(i % 50) * 8 - 200, 2, Math.floor(i / 50) * 8 - 160], [0, i, 0]) : { shape: 'cylinder', center: [(i % 50) * 8 - 200, 2, Math.floor(i / 50) * 8 - 160], radius: 1, halfHeight: 2 });
    const time = (f: () => void): number => {
      const t = performance.now();
      f();
      return performance.now() - t;
    };
    let off = (): void => {};
    const added = time(() => (off = p.addStatic(shapes, here())));
    const stepped = time(() => p.step(DT));
    expect(p.raycast({ x: -200, y: 50, z: -160 }, DOWN, 100)?.point[1]).toBeCloseTo(4, 3);
    const removed = time(off);
    // One by one, as street furniture arrives.
    const single: Array<() => void> = [];
    const addedSingly = time(() => shapes.forEach((s) => single.push(p.addStatic([s], here()))));
    const removedSingly = time(() => single.forEach((f) => f()));
    off();
    p.step(DT);
    console.info(`2000 shapes: add ${added.toFixed(1)} ms, step ${stepped.toFixed(1)} ms, remove ${removed.toFixed(1)} ms; one by one: add ${addedSingly.toFixed(1)} ms, remove ${removedSingly.toFixed(1)} ms`);
    // Generous: the machine that runs the tests may be busy.
    expect(added).toBeLessThan(500);
    expect(removed).toBeLessThan(100);
    expect(p.world.colliders.len()).toBe(base);
  });

  it('is empty after everything was removed, and safe to use after dispose', () => {
    const offs = [p.addStatic([FLOOR, { shape: 'hull', points: new Float32Array([0, 0, 0, 1, 1, 1, 2, 2, 2]) }], here())];
    for (let round = 0; round < 5; round++) {
      const bodies = Array.from({ length: 40 }, (_, i) => crate(i, 1, 0, 'prop', entity()));
      run(0.2);
      bodies.forEach((b) => p.removeBody(b));
    }
    expect(p.world.bodies.len()).toBe(0);
    expect(p.world.colliders.len()).toBe(1);
    const late = crate(0, 1, 0);
    p.dispose();
    expect(() => {
      offs[0]!();
      p.removeBody(late);
      p.dispose();
    }).not.toThrow();
  });
});
