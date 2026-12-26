import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import type { BoatPhysics, Vehicle } from '@contracts';
import { Berths } from './berths.ts';
import { Bench, DRIVER, FERRY, FISHING_BOAT, JET_SKI, SPEEDBOAT, type Wave } from './test-bench.ts';

const DEG = 180 / Math.PI;
const ALL: ReadonlyArray<[string, BoatPhysics]> = [['speedboat', SPEEDBOAT], ['fishing boat', FISHING_BOAT], ['ferry', FERRY], ['jet ski', JET_SKI]];
/** Seconds until a boat of this size runs at its top speed. */
const RUN_UP = (p: BoatPhysics) => (p.mass > 1e5 ? 240 : 45);
const LODOS: Wave[] = [{ length: 47, height: 1.5, heading: 0.3 }, { length: 21, height: 0.6, heading: 0.6 }, { length: 19, height: 0.5, heading: 0 }, { length: 8.6, height: 0.4, heading: 0.2 }];
const BREEZE: Wave[] = [{ length: 21, height: 0.1, heading: 0.3 }, { length: 8, height: 0.16, heading: 0.5 }, { length: 3.5, height: 0.07, heading: 0.1 }];

beforeAll(() => RAPIER.init());

describe.each(ALL)('%s', (_name, p) => {
  it('floats level at its draught, whatever height it is dropped from', () => {
    const b = new Bench(), boat = b.boat(p, { y: 0.4 });
    b.run(40);
    expect(Math.abs(boat.frame.origin.y)).toBeLessThan(0.05 * p.draft);
    expect(Math.abs(boat.frame.pitch) * DEG).toBeLessThan(0.3);
    expect(Math.abs(boat.frame.roll) * DEG).toBeLessThan(0.3);
  });

  it('reaches its top speed within 7 %', () => {
    const b = new Bench(), boat = b.boat(p);
    boat.vehicle.controls.throttle = 1;
    b.run(RUN_UP(p));
    expect(Math.abs((boat.speed * 3.6) / p.topSpeedKmh - 1)).toBeLessThan(0.07);
  });

  it('turns in a circle of believable size and comes back to its wake', () => {
    const b = new Bench(), boat = b.boat(p);
    boat.vehicle.controls.throttle = 1;
    b.run(RUN_UP(p));
    boat.vehicle.controls.steer = 1;
    let turned = 0, west = Infinity, east = -Infinity;
    b.run(p.mass > 1e5 ? 200 : 30, 60, (c) => {
      const before = turned;
      turned -= c.frame.spin.y / 60;
      if (before < Math.PI * 2) {
        west = Math.min(west, c.frame.origin.x);
        east = Math.max(east, c.frame.origin.x);
      }
    });
    expect(turned).toBeGreaterThan(Math.PI * 2);
    const lengths = (east - west) / p.length;
    expect(lengths).toBeGreaterThan(2);
    expect(lengths).toBeLessThan(p.planing ? 50 : 6);
  });

  it('takes no energy out of the waves', () => {
    const b = new Bench(), boat = b.boat(p, { yaw: 0.7 });
    b.sea.waves = LODOS;
    boat.vehicle.engineOn = false;
    const speeds: number[] = [];
    b.run(120, 60, (c) => speeds.push(Math.hypot(c.frame.velocity.x, c.frame.velocity.y, c.frame.velocity.z)));
    const mean = (from: number, to: number) => speeds.slice(from * 60, to * 60).reduce((a, v) => a + v, 0) / ((to - from) * 60);
    // Water in the crest of these waves moves at about 1.3 m/s; surfing is a little faster.
    expect(mean(60, 120)).toBeLessThan(3);
    expect(mean(90, 120)).toBeLessThan(mean(30, 60) * 1.6 + 0.5);
    b.sea.waves = [];
    b.run(60);
    expect(Math.hypot(boat.frame.velocity.x, boat.frame.velocity.y, boat.frame.velocity.z)).toBeLessThan(0.25);
  });

  it('runs into a quay without being thrown back', () => {
    const b = new Bench(), boat = b.boat(p, { z: 0 });
    const speed = p.mass > 1e5 ? 4 : 9;
    b.wall(0, -p.length / 2 - 25, 60, 5);
    boat.vehicle.body.setLinvel({ x: 0, y: 0, z: -speed }, true);
    boat.vehicle.controls.throttle = 0.4;
    let back = 0, up = 0;
    b.run(20, 60, (c) => {
      back = Math.max(back, c.frame.velocity.z);
      up = Math.max(up, c.frame.origin.y);
    });
    expect(boat.frame.origin.z).toBeGreaterThan(-21.5);
    expect(back).toBeLessThan(0.35 * speed);
    expect(up).toBeLessThan(1.2);
    expect(boat.dynamics.capsized).toBe(false);
  });

  it('gives the same path at 30 and at 60 frames per second, within 1 %', () => {
    const [a, c] = [30, 60].map((fps) => {
      const b = new Bench(), boat = b.boat(p);
      b.sea.waves = BREEZE;
      boat.vehicle.controls.throttle = 0.8;
      b.run(10, fps);
      boat.vehicle.controls.steer = 0.5;
      b.run(10, fps);
      return boat.frame.origin;
    });
    expect(Math.hypot(a!.x - c!.x, a!.z - c!.z)).toBeLessThan(0.01 * Math.hypot(a!.x, a!.z));
  });

  it('does not depend on the length of the physics step', () => {
    const [a, c] = [1 / 60, 1 / 120].map((dt) => {
      const b = new Bench(), boat = b.boat(p);
      b.fixedDt = dt;
      boat.vehicle.controls.throttle = 1;
      b.run(10);
      boat.vehicle.controls.steer = 1;
      b.run(5);
      return boat.frame.origin;
    });
    expect(Math.hypot(a!.x - c!.x, a!.z - c!.z)).toBeLessThan(0.03 * Math.hypot(a!.x, a!.z) + 0.3);
  });
});

describe('small boats', () => {
  it('lift the bow, then skim flat and lean into the bend', () => {
    const b = new Bench(), boat = b.boat(SPEEDBOAT);
    boat.vehicle.controls.throttle = 1;
    let highest = 0;
    b.run(30, 60, (c) => (highest = Math.max(highest, c.frame.pitch * DEG)));
    expect(highest).toBeGreaterThan(5);
    expect(highest).toBeLessThan(18);
    expect(boat.frame.pitch * DEG).toBeLessThan(4);
    expect(boat.frame.origin.y).toBeGreaterThan(0.1);
    boat.vehicle.controls.steer = 1;
    b.run(4);
    expect(boat.frame.roll * DEG).toBeGreaterThan(8);
    expect(boat.frame.roll * DEG).toBeLessThan(35);
  });

  it('turn the nose left when they go astern with the wheel to the right', () => {
    const b = new Bench(), boat = b.boat(SPEEDBOAT);
    Object.assign(boat.vehicle.controls, { brake: 1, steer: 1 });
    b.run(8);
    expect(boat.speed).toBeLessThan(-1);
    expect(boat.gear).toBe(-1);
    expect(boat.frame.spin.y).toBeGreaterThan(0.05);
  });

  it('stay upright in a breeze at full speed', () => {
    const b = new Bench(), boat = b.boat(SPEEDBOAT, { yaw: 2 });
    b.sea.waves = BREEZE;
    boat.vehicle.controls.throttle = 1;
    let worst = 0;
    b.run(60, 60, (c) => (worst = Math.max(worst, Math.abs(c.frame.roll))));
    expect(worst * DEG).toBeLessThan(20);
  });

  it('have no thrust with the propeller out of the water', () => {
    const b = new Bench(), boat = b.boat(SPEEDBOAT, { y: 8 });
    boat.vehicle.controls.throttle = 1;
    b.run(1);
    expect(boat.dynamics.propeller).toBe(0);
    expect(Math.abs(boat.speed)).toBeLessThan(0.3);
    expect(boat.rpm).toBeGreaterThan(5000);
  });

  it('fill up and stop their engine when the hull is broken', () => {
    const b = new Bench(), boat = b.boat(FISHING_BOAT);
    boat.vehicle.health = 100;
    b.run(60);
    expect(boat.dynamics.flood).toBe(1);
    expect(boat.vehicle.engineOn).toBe(false);
    expect(boat.frame.origin.y).toBeLessThan(-0.4);
  });

  it('run aground and stay there', () => {
    const b = new Bench(), boat = b.boat(FISHING_BOAT);
    boat.vehicle.controls.throttle = 1;
    b.run(12);
    b.sea.depth = 0.5;
    b.run(8);
    expect(boat.dynamics.aground).toBe(true);
    expect(Math.abs(boat.speed)).toBeLessThan(0.4);
  });
});

describe('mooring', () => {
  it('keeps a boat at the quay in current, wind and waves', () => {
    const b = new Bench(), boat = b.boat(SPEEDBOAT, { x: 6.5, driver: false });
    b.sea.quayX = 8;
    b.wall(13, 0, 5, 40);
    b.sea.waves = BREEZE;
    b.sea.stream.z = 2;
    Object.assign(b.sea.wind, { x: -8, z: -6 });
    b.run(120);
    expect(boat.mooring.kind).toBe('quay');
    expect(Math.hypot(boat.frame.origin.x - 6.5, boat.frame.origin.z)).toBeLessThan(1.5);
  });

  it('drops an anchor in shallow water and lets go in the middle of the strait', () => {
    const b = new Bench();
    b.sea.depth = 10;
    b.sea.stream.z = 1.5;
    const boat = b.boat(SPEEDBOAT, { driver: false });
    b.run(120);
    expect(boat.mooring.kind).toBe('anchor');
    expect(Math.hypot(boat.frame.origin.x, boat.frame.origin.z)).toBeLessThan(12);

    const deep = new Bench();
    deep.sea.depth = 60;
    deep.sea.stream.z = 1.5;
    const lost = deep.boat(SPEEDBOAT, { driver: false });
    deep.run(60);
    expect(lost.mooring.kind).toBeNull();
    expect(lost.frame.origin.z).toBeGreaterThan(50);
  });

  it('casts off as soon as somebody takes the wheel', () => {
    const b = new Bench(), boat = b.boat(SPEEDBOAT, { x: 6.5 });
    b.sea.quayX = 8;
    boat.mooring.tie(boat.frame);
    boat.vehicle.controls.throttle = 1;
    b.run(5);
    expect(boat.mooring.kind).toBeNull();
    expect(boat.speed).toBeGreaterThan(5);
  });
});

describe('berths', () => {
  const boat = (x: number, mode: Vehicle['mode'], driver = false) => ({ position: { x, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, mode, driver: driver ? DRIVER : null, def: { dimensions: { length: 6, width: 2, height: 1 } } }) as unknown as Vehicle;

  it('wakes the nearest moored boats, sends the far ones to sleep and leaves the others alone', () => {
    const near = Array.from({ length: 14 }, (_, i) => boat(130 - i * 5, 'parked')), far = boat(400, 'dynamic'), traffic = boat(20, 'kinematic'), sailing = boat(600, 'dynamic', true);
    new Berths().update(1, [...near, far, traffic, sailing], { x: 0, y: 0, z: 0 });
    expect(near.filter((b) => b.mode === 'dynamic')).toHaveLength(10);
    expect(near[0]!.mode).toBe('parked');
    expect(far.mode).toBe('parked');
    expect(traffic.mode).toBe('kinematic');
    expect(sailing.mode).toBe('dynamic');
  });
});
