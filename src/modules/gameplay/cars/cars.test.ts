import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import type { CarPhysics, SurfaceType, VehicleDef } from '@contracts';
import { box, drive, SAMPLES, track, type Run } from './rig.ts';
import { surfaceGrip, SURFACES } from './surfaces.ts';
import { gripCurve, rollTyre } from './tyre.ts';

beforeAll(() => RAPIER.init());

const KMH = 3.6, DEG = 180 / Math.PI;
const all = Object.values(SAMPLES), road = all.filter((d) => d.kind !== 'tracked'), four = [SAMPLES.taxi, SAMPLES.super, SAMPLES.bus];
const phys = (def: VehicleDef): CarPhysics => def.physics as CarPhysics;
const tilt = (r: Run): number => Math.acos(Math.min(1, r.upright)) * DEG;
/** The rig has the player at the wheel; for a computer driver the brake pedal never becomes reverse. */
const computer = (r: Run): Run => {
  (r.vehicle as { driver: unknown }).driver = { kind: 'npc' };
  return r;
};

function reach(def: VehicleDef, kmh: number, opts: Parameters<typeof drive>[2] = {}): number {
  const run = drive(def, track(), opts);
  run.vehicle.controls.throttle = 1;
  let time = Infinity;
  run.step(40, (r) => {
    if (r.v * KMH < kmh) return true;
    time = r.time;
    return false;
  });
  return time;
}

function stop(def: VehicleDef, kmh: number, opts: Parameters<typeof drive>[2] = {}): number {
  const run = computer(drive(def, track(), { ...opts, speed: kmh / KMH }));
  run.vehicle.controls.brake = 1;
  run.step(15, (r) => r.v > 0.1);
  return -run.z;
}

describe('tyre', () => {
  const base = { load: 4000, radius: 0.3, inertia: 1.2, grip: 1, slide: 0.8, along: 20, across: 0, drive: 0, brake: 0, massAlong: 350, massAcross: 350 };
  const out = { along: 0, across: 0, omega: 0, slip: 0 };

  it('holds best at slip 1 and keeps something when it slides', () => {
    expect(gripCurve(1, 0.8)).toBeCloseTo(1);
    expect(gripCurve(0.5, 0.8)).toBeLessThan(0.8);
    expect(gripCurve(20, 0.8)).toBeCloseTo(0.8);
  });

  it('shares its grip between braking and steering', () => {
    const free = Math.abs(rollTyre({ ...base, across: 2 }, 20 / 0.3, 1 / 60, { ...out }).across);
    const braked = rollTyre({ ...base, across: 2, brake: 3000 }, 20 / 0.3, 1 / 60, { ...out });
    expect(Math.abs(braked.across)).toBeLessThan(free * 0.8);
    expect(Math.hypot(braked.along, braked.across)).toBeLessThan(4000 * 1.03);
  });

  it('never pushes back at a standstill', () => {
    const r = rollTyre({ ...base, along: 0.02, across: 0.01, brake: 5000 }, 0, 1 / 60, { ...out });
    expect(Math.abs(r.along)).toBeLessThanOrEqual((0.02 * 350) / (1 / 60) + 1);
    expect(r.along).toBeLessThan(0);
  });
});

describe('on the road', () => {
  it.each(all)('$id stands still and level', (def) => {
    const r = drive(def, track()).step(4);
    expect(Math.abs(r.y)).toBeLessThan(0.02);
    expect(Math.hypot(r.x, r.z)).toBeLessThan(0.02);
    expect(tilt(r)).toBeLessThan(def.wheels.length < 3 ? 6 : 1);
  });

  // Seconds to 100 km/h (or 50) against the time the engine would need without wheelspin, gears and air.
  it.each([[SAMPLES.taxi, 100], [SAMPLES.super, 100], [SAMPLES.moto, 100], [SAMPLES.bus, 50], [SAMPLES.scooter, 50]] as const)('%o accelerates as its power and mass allow', (def, kmh) => {
    const ideal = (phys(def).mass * (kmh / KMH) ** 2) / (2000 * phys(def).power), limit = kmh / KMH / (phys(def).grip * 9.81 * (def.id === 'moto' ? 1 : 0.62));
    const t = reach(def, kmh);
    expect(t).toBeGreaterThan(Math.max(ideal, limit * 0.7));
    expect(t).toBeLessThan(Math.max(ideal, limit) * 1.75 + 1);
  });

  it.each(all)('$id reaches its top speed within 5 %', (def) => {
    const top = phys(def).topSpeedKmh, r = drive(def, track(), { speed: (top * 0.93) / KMH });
    r.vehicle.controls.throttle = 1;
    r.step(30);
    expect((r.v * KMH) / top).toBeGreaterThan(0.95);
    expect((r.v * KMH) / top).toBeLessThan(1.05);
  });

  it('brakes in the distance of a real car', () => {
    expect(stop(SAMPLES.taxi, 100)).toBeGreaterThan(36);
    expect(stop(SAMPLES.taxi, 100)).toBeLessThan(47);
    expect(stop(SAMPLES.super, 100)).toBeLessThan(32);
    expect(stop(SAMPLES.bus, 80)).toBeLessThan(45);
    expect(stop(SAMPLES.scooter, 50)).toBeLessThan(18);
    // Rain makes it a third longer.
    const wet = stop(SAMPLES.taxi, 100, { wetness: 1 }) / stop(SAMPLES.taxi, 100);
    expect(wet).toBeGreaterThan(1.2);
    expect(wet).toBeLessThan(1.6);
  });

  it.each([[SAMPLES.taxi, 7, 11.5], [SAMPLES.super, 7, 12], [SAMPLES.bus, 12, 24], [SAMPLES.scooter, 2, 7]] as const)('%o turns within %d to %d m', (def, low, high) => {
    const r = drive(def, track(), { speed: 3 });
    r.vehicle.controls.steer = 1;
    let min = 0, max = 0;
    r.step(18, () => {
      r.vehicle.controls.throttle = r.v < 3 ? 0.35 : 0;
      min = Math.min(min, r.x);
      max = Math.max(max, r.x);
    });
    expect(max - min).toBeGreaterThan(low);
    expect(max - min).toBeLessThan(high);
  });

  it.each(four)('$id does not roll over at full lock and 60 km/h', (def) => {
    const r = drive(def, track(), { speed: 60 / KMH });
    r.vehicle.controls.steer = 1;
    r.vehicle.controls.throttle = 0.5;
    let most = 0;
    r.step(5, () => void (most = Math.max(most, tilt(r))));
    expect(most).toBeLessThan(10);
  });

  it('throws the steering from side to side at 90 km/h and stays on its wheels', () => {
    const r = drive(SAMPLES.taxi, track(), { speed: 90 / KMH });
    let most = 0;
    r.step(6, () => {
      r.vehicle.controls.steer = Math.sin(r.time * 4) > 0 ? 1 : -1;
      most = Math.max(most, tilt(r));
    });
    expect(most).toBeLessThan(14);
  });

  it('a slide with the handbrake can be caught', () => {
    const r = drive(SAMPLES.taxi, track(), { speed: 70 / KMH }), c = r.vehicle.controls;
    let most = 0;
    r.step(4.5, () => {
      const angle = Math.atan2(r.body.linvel().x, -r.body.linvel().z) + r.yaw;
      most = Math.max(most, Math.abs(angle));
      c.handbrake = r.time < 0.7 ? 1 : 0;
      c.steer = r.time < 0.5 ? 1 : Math.max(-1, Math.min(1, angle * 2.5));
      c.throttle = r.time > 1 ? 0.3 : 0;
    });
    expect(most * DEG).toBeGreaterThan(20);
    const end = Math.atan2(r.body.linvel().x, -r.body.linvel().z) + r.yaw;
    expect(Math.abs(Math.atan2(Math.sin(end), Math.cos(end))) * DEG).toBeLessThan(12);
    expect(r.v).toBeGreaterThan(3);
  });
});

describe('Istanbul', () => {
  it.each(all)('$id holds on a slope of 25 % and climbs it', (def) => {
    const r = drive(def, track({ slopePercent: 25 }), { slopePercent: 25 });
    r.vehicle.controls.handbrake = 1;
    r.step(1);
    const { x, z } = r;
    r.step(6);
    expect(Math.hypot(r.x - x, r.z - z)).toBeLessThan(0.06);
    r.vehicle.controls.handbrake = 0;
    r.vehicle.controls.throttle = 1;
    r.step(6);
    expect(z - r.z).toBeGreaterThan(def.kind === 'bicycle' ? 0.3 : 8);
  });

  it.each(road)('$id takes a kerb of 13 cm at 50 km/h without flying', (def) => {
    const r = drive(def, track({ walls: (w) => box(w, [20, 0.13, 50], [0, 0, -65]) }), { speed: Math.min(50, phys(def).topSpeedKmh * 0.9) / KMH });
    let high = 0, air = 0, most = 0;
    r.step(2.2, () => {
      high = Math.max(high, r.y);
      air = Math.max(air, r.car.airborne);
      most = Math.max(most, tilt(r));
    });
    expect(r.z).toBeLessThan(-17);
    expect(high).toBeLessThan(0.3);
    expect(air).toBeLessThan(0.25);
    expect(most).toBeLessThan(12);
  });

  it.each([SAMPLES.taxi, SAMPLES.moto])('$id gets down and up a flight of stairs', (def) => {
    // 20 steps of 15 by 32 cm.
    const r = drive(def, track({ walls: (w) => {
      for (let i = 0; i < 20; i++) box(w, [6, 0.075 * (i + 1), 30 - i * 0.16], [0, 0.075 * (i + 1), -40 - i * 0.16]);
    } }), { speed: 6 });
    let most = 0;
    r.step(9, () => {
      r.vehicle.controls.throttle = r.v < 6 ? 0.8 : 0.1;
      most = Math.max(most, tilt(r));
    });
    expect(r.y).toBeGreaterThan(2.5);
    expect(most).toBeLessThan(45);
  });

  it('rolls on without a driver and then stays', () => {
    const r = drive(SAMPLES.taxi, track(), { speed: 50 / KMH });
    Object.assign(r.vehicle, { driver: null, engineOn: false });
    r.step(14);
    expect(-r.z).toBeGreaterThan(30);
    expect(-r.z).toBeLessThan(90);
    expect(r.v).toBeLessThan(0.05);
  });

  it('knows its surfaces', () => {
    const g = (s: SurfaceType, wet = 0, snow = 0, off = 0) => surfaceGrip(SURFACES[s], wet, snow, off);
    expect(g('cobble')).toBeLessThan(g('asphalt'));
    expect(g('cobble', 1)).toBeLessThan(g('asphalt', 1));
    expect(g('grass')).toBeLessThan(g('cobble'));
    expect(g('grass', 0, 0, 1)).toBeGreaterThan(g('grass'));
    expect(g('asphalt', 0, 1)).toBeLessThan(0.5);
    // Sand swallows speed.
    const sand = drive(SAMPLES.taxi, track(), { speed: 15, surface: 'sand' }).step(3), tar = drive(SAMPLES.taxi, track(), { speed: 15 }).step(3);
    expect(sand.v).toBeLessThan(tar.v * 0.8);
  });

  it('a tracked vehicle turns on the spot', () => {
    const r = drive(SAMPLES.dozer, track());
    r.vehicle.controls.steer = 1;
    r.step(3);
    expect(r.yaw).toBeLessThan(-1);
    expect(Math.hypot(r.x, r.z)).toBeLessThan(1.5);
  });
});

describe('gearbox', () => {
  it('shifts through all gears once on the way up', () => {
    const r = drive(SAMPLES.super, track());
    r.vehicle.controls.throttle = 1;
    const gears: number[] = [];
    r.step(26, () => void (gears.at(-1) !== r.car.gear && gears.push(r.car.gear)));
    expect(gears).toEqual([...gears].sort((a, b) => a - b));
    expect(gears.length).toBeGreaterThanOrEqual(6);
  });

  it('a gear change takes long enough to be heard', () => {
    for (const [def, least, most] of [[SAMPLES.taxi, 0.12, 0.35], [SAMPLES.super, 0.12, 0.25], [SAMPLES.bus, 0.2, 0.35]] as const) {
      const run = drive(def, track()), { engine } = run.car as unknown as { engine: { shifting: boolean; gear: number } };
      run.vehicle.controls.throttle = 1;
      let open = 0, changes = 0, gear = 1;
      run.step(12, () => {
        if (engine.gear !== gear) changes++;
        gear = engine.gear;
        if (engine.shifting) open += 1 / 60;
        return true;
      });
      expect(changes, def.id).toBeGreaterThan(1);
      expect(open / changes, def.id).toBeGreaterThan(least);
      expect(open / changes, def.id).toBeLessThan(most);
    }
  });

  it('the brake of the player becomes reverse, that of a computer driver does not', () => {
    const me = drive(SAMPLES.taxi, track(), { speed: 5 }), other = computer(drive(SAMPLES.taxi, track(), { speed: 5 }));
    me.vehicle.controls.brake = other.vehicle.controls.brake = 1;
    me.step(4);
    other.step(4);
    expect(me.car.gear).toBe(-1);
    expect(me.car.speed).toBeLessThan(-2);
    expect(Math.abs(other.car.speed)).toBeLessThan(0.05);
    // And the throttle brings it forwards again.
    me.vehicle.controls.brake = 0;
    me.vehicle.controls.throttle = 1;
    me.step(4);
    expect(me.car.speed).toBeGreaterThan(5);
  });
});

describe('time step', () => {
  // The game always steps with 60 Hz; the controller must not depend on it all the same.
  it.each([SAMPLES.taxi, SAMPLES.moto])('$id drives the same way with 60 and 120 steps per second', (def) => {
    const lap = (dt: number): Run => {
      const r = drive(def, track(), { dt });
      return r.step(8, () => {
        r.vehicle.controls.throttle = r.time < 5 ? 0.8 : 0;
        r.vehicle.controls.brake = r.time > 6.5 ? 0.5 : 0;
        r.vehicle.controls.steer = r.time > 3 && r.time < 4.5 ? 0.3 : 0;
      });
    };
    const a = lap(1 / 60), b = lap(1 / 120), way = Math.hypot(a.x, a.z);
    expect(Math.hypot(a.x - b.x, a.z - b.z) / way).toBeLessThan(0.08);
    expect(Math.abs(a.v - b.v)).toBeLessThan(1.2);
  });
});
