import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import type { VehicleDef } from '@contracts';
import { box, drive, SAMPLES, track } from './rig.ts';

beforeAll(() => RAPIER.init());

const KMH = 3.6;
interface Row { car: string; [k: string]: string | number }

function measure(def: VehicleDef): Row {
  const p = def.physics as { mass: number; power: number; topSpeedKmh: number };
  const row: Row = { car: def.id };
  const world = track();
  const settle = drive(def, world).step(3);
  row.sag = settle.y.toFixed(3);
  row.creep = Math.hypot(settle.x, settle.z).toFixed(3);
  let to50 = 0, to100 = 0, shifts = '', gear = 0;
  const run = drive(def, track());
  run.vehicle.controls.throttle = 1;
  run.step(75, (r) => {
    if (r.car.gear !== gear) { gear = r.car.gear; shifts += `${gear}@${(r.v * KMH).toFixed(0)} `; }
    if (!to50 && r.v * KMH >= 50) to50 = r.time;
    if (!to100 && r.v * KMH >= 100) to100 = r.time;
  });
  row['0-50'] = to50.toFixed(1);
  row['0-100'] = to100.toFixed(1);
  row.ideal = ((p.mass * (Math.min(100, p.topSpeedKmh) / KMH) ** 2) / (2000 * p.power)).toFixed(1);
  row.top = (run.v * KMH).toFixed(0);
  row.want = p.topSpeedKmh;
  row.shifts = shifts;
  const v0 = Math.min(100, p.topSpeedKmh * 0.9) / KMH;
  const stop = drive(def, track(), { speed: v0 });
  stop.vehicle.controls.brake = 1;
  (stop.vehicle as { driver: unknown }).driver = { kind: 'npc' };
  const z0 = stop.z;
  stop.step(12, (r) => r.v > 0.1);
  row[`brake`] = `${(z0 - stop.z).toFixed(1)} m/${stop.time.toFixed(1)}s from ${(v0 * KMH).toFixed(0)}`;
  const circle = drive(def, track(), { speed: 4 });
  circle.vehicle.controls.steer = 1;
  let minX = 0, maxX = 0;
  circle.step(25, (r) => {
    r.vehicle.controls.throttle = r.v < 4 ? 0.4 : 0;
    minX = Math.min(minX, r.x);
    maxX = Math.max(maxX, r.x);
  });
  row.circle = (maxX - minX).toFixed(1);
  const lock = drive(def, track(), { speed: 60 / KMH });
  lock.vehicle.controls.steer = 1;
  lock.vehicle.controls.throttle = 0.4;
  let low = 1, spin = 0;
  lock.step(6, (r) => { low = Math.min(low, r.upright); spin = Math.max(spin, Math.abs(Math.atan2(r.body.linvel().x, -r.body.linvel().z) + r.yaw) % (2 * Math.PI)); });
  row.lean = `${((Math.acos(low) * 180) / Math.PI).toFixed(1)}°`;
  row.after6s = (lock.v * KMH).toFixed(0);
  return row;
}

describe('table', () => {
  it('prints', () => {
    console.table(Object.values(SAMPLES).map(measure));
    for (const def of Object.values(SAMPLES)) {
      const hill = drive(def, track({ slopePercent: 25 }), { slopePercent: 25 });
      hill.vehicle.controls.handbrake = 1;
      hill.step(1);
      const z = hill.z;
      hill.step(10);
      const held = Math.abs(hill.z - z);
      hill.vehicle.controls.handbrake = 0;
      hill.vehicle.controls.throttle = 1;
      hill.step(8);
      const world = track({ walls: (w) => box(w, [20, 0.13, 50], [0, 0, -65]) });
      const kerb = drive(def, world, { speed: 50 / KMH });
      let high = 0, air = 0, tilt = 1;
      kerb.step(2.5, (r) => { high = Math.max(high, r.y); air = Math.max(air, r.car.airborne); tilt = Math.min(tilt, r.upright); });
      console.log(def.id, 'hill held', held.toFixed(3), 'climb v', (hill.v * KMH).toFixed(1), 'kerb: high', high.toFixed(2), 'air', air.toFixed(2), 'tilt', ((Math.acos(tilt) * 180) / Math.PI).toFixed(1), 'v', (kerb.v * KMH).toFixed(1), 'z', kerb.z.toFixed(1), 'yaw', kerb.yaw.toFixed(3));
    }
    expect(1).toBe(1);
  });
});
