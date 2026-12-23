/** Every wheeled vehicle of the game on the test track. A failure here is named after the vehicle: look at its definition first. */
import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import type { CarPhysics, VehicleDef, VehicleManifest } from '@contracts';
import { box, drive, track } from './rig.ts';

const manifests = import.meta.glob<VehicleManifest>('/src/content/vehicles/*/vehicle.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: VehicleDef }>('/src/content/vehicles/*/index.ts');
const fleet = Object.entries(manifests).filter(([, m]) => ['car', 'bike', 'bicycle', 'tracked'].includes(m.kind)).map(([path, m]) => ({ id: m.id, load: code[path.replace('vehicle.json', 'index.ts')] }));

const KMH = 3.6, rows: Array<Record<string, string | number>> = [];
beforeAll(async () => {
  await RAPIER.init();
  return () => console.table(rows);
});

describe('fleet', () => {
  it.each(fleet)('$id', async ({ id, load }) => {
    const def = (await load!()).default, p = def.physics as CarPhysics, top = p.topSpeedKmh, lean = def.wheels.length < 3;
    const row: Record<string, string | number> = { id, kg: p.mass, kW: p.power };
    rows.push(row);

    const still = drive(def, track()).step(2);
    row.sag = still.y.toFixed(3);
    expect(Math.abs(still.y), 'stands on its wheels').toBeLessThan(0.05);

    const go = drive(def, track());
    go.vehicle.controls.throttle = 1;
    go.step(25, (r) => {
      for (const v of [50, 100]) if (!row[v] && r.v * KMH >= v) row[v] = r.time.toFixed(1);
    });
    const fast = drive(def, track(), { speed: (top * 0.94) / KMH });
    fast.vehicle.controls.throttle = 1;
    fast.step(20);
    row.top = `${(fast.v * KMH).toFixed(0)}/${top}`;
    expect((fast.v * KMH) / top, 'top speed').toBeGreaterThan(0.95);
    expect((fast.v * KMH) / top, 'top speed').toBeLessThan(1.05);

    const from = Math.min(100, top * 0.9), stop = drive(def, track(), { speed: from / KMH });
    (stop.vehicle as { driver: unknown }).driver = { kind: 'npc' };
    stop.vehicle.controls.brake = 1;
    stop.step(10, (r) => r.v > 0.1);
    row.brake = `${(-stop.z).toFixed(0)} m from ${from.toFixed(0)}`;
    expect(-stop.z / (from / KMH) ** 2, 'braking distance').toBeLessThan(0.085);

    const lock = drive(def, track(), { speed: Math.min(60, top * 0.9) / KMH });
    lock.vehicle.controls.steer = 1;
    lock.vehicle.controls.throttle = 0.4;
    let low = 1, right = 0;
    lock.step(5, (r) => {
      low = Math.min(low, r.upright);
      right = Math.max(right, r.x);
    });
    row.lean = `${((Math.acos(low) * 180) / Math.PI).toFixed(1)}`;
    expect(low, 'stays on its wheels at full lock').toBeGreaterThan(lean ? 0.55 : 0.97);

    const hill = drive(def, track({ slopePercent: 25 }), { slopePercent: 25 });
    hill.vehicle.controls.handbrake = 1;
    hill.step(1);
    const z = hill.z;
    hill.step(3);
    expect(Math.abs(hill.z - z), 'holds on 25 %').toBeLessThan(0.05);
    hill.vehicle.controls.handbrake = 0;
    hill.vehicle.controls.throttle = 1;
    hill.step(6);
    row.climb = `${(hill.v * KMH).toFixed(0)} km/h`;
    expect(z - hill.z, 'climbs 25 %').toBeGreaterThan(def.kind === 'bicycle' ? 0.3 : 6);

    const kerb = drive(def, track({ walls: (w) => box(w, [20, 0.13, 50], [0, 0, -65]) }), { speed: Math.min(50, top * 0.9) / KMH });
    let high = 0;
    kerb.step(2, (r) => void (high = Math.max(high, r.y)));
    row.kerb = high.toFixed(2);
    expect(high, 'takes a kerb at 50 km/h').toBeLessThan(0.35);
    expect(kerb.v * KMH, 'is not stopped by a kerb').toBeGreaterThan(15);
  });
});
