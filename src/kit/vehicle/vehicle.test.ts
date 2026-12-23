import type { ModelBuilderApi, VehicleClass, VehicleDef } from '@contracts';
import { describe, expect, it } from 'vitest';
import { buildModel } from '../model/model-builder.ts';
import * as kit from './index.ts';
import { clipHalf, clipRect, cutRegion } from './region.ts';

const area = (loop: readonly (readonly [number, number])[]): number => Math.abs(loop.reduce((s, p, i) => {
  const q = loop[(i + 1) % loop.length]!;
  return s + p[0] * q[1] - q[0] * p[1];
}, 0)) / 2;
const LAMP: kit.LampShape = { shape: [[0.72, 0.68], [0.7, 0.84], [1.08, 0.88], [1.2, 0.7]], round: 0.03, look: 'reflector', indicator: 0.2 };
const base = { id: 'test', make: 'Deneme', model: 'Bir', description: { tr: 'Deneme', en: 'Test' }, price: 1, traffic: 0, colors: ['#888888'], tags: [] };

/** A vehicle that is not a car, put together from the helpers of the kit. */
const vehicle = (kind: VehicleDef['kind'], cls: VehicleClass, [width, height, length]: readonly [number, number, number], parts: Pick<VehicleDef, 'wheels' | 'seats' | 'colliders'>, build: (b: ModelBuilderApi) => void): VehicleDef => ({
  ...base, kind, class: cls, dimensions: { length, width, height }, physics: kit.carPhysics(cls, { length, width, height }), sound: { engine: 'diesel', horn: 'truck' }, ...parts, build,
});

describe('drawing tools', () => {
  it('a curve goes through its points and stays between them', () => {
    const f = kit.curve([[0, 1], [1, 2], [2, 2], [3, 0]]);
    for (const [x, y] of [[0, 1], [1, 2], [2, 2], [3, 0]] as const) expect(f(x)).toBeCloseTo(y, 2);
    for (let x = 0; x <= 3; x += 0.05) {
      expect(f(x)).toBeLessThanOrEqual(2 + 1e-6);
      expect(f(x)).toBeGreaterThanOrEqual(-1e-6);
    }
  });

  it('a hole takes exactly its own area out of a panel', () => {
    const sheet: [number, number][] = [[0, 0], [2, 0], [2, 1], [0, 1]], hole: [number, number][] = [[0.5, 0.25], [1.5, 0.25], [1.5, 0.75], [0.5, 0.75]];
    expect(area(cutRegion(sheet, [hole]))).toBeCloseTo(1.5, 3);
    expect(area(clipHalf(sheet, 0, 0.5, true))).toBeCloseTo(1.5, 6);
    expect(area(clipRect(sheet, 0.5, 1, 0.2, 0.6))).toBeCloseTo(0.2, 6);
  });
});

describe('number plates', () => {
  it('follow the Turkish pattern and depend on the seed', () => {
    const plates = new Set<string>();
    for (let i = 0; i < 40; i++) buildModel((b) => {
      const text = kit.plateNumber(b);
      expect(text).toMatch(/^34 [A-Z]{1,3} \d{2,4}$/);
      // Q, W and X are not used on Turkish plates.
      expect(text).not.toMatch(/[QWX]/);
      plates.add(text);
      b.mat('black').box(1, 1, 1);
    }, { lod: 0, seed: `p${i}` });
    expect(plates.size).toBeGreaterThan(30);
  });

  it('every letter of the Turkish alphabet has a shape', () => {
    for (const letter of 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZQWX0123456789') {
      const m = buildModel((b) => kit.lettering(b.mat('black'), letter, 1), { lod: 0, seed: 'x' });
      expect(m.triangles, letter).toBeGreaterThan(0);
    }
  });
});

describe('physics from class and size', () => {
  it('puts cars, lorries and supercars where real ones are', () => {
    const taxi = kit.carPhysics('taxi', { length: 4.5, width: 1.8, height: 1.5 }), bus = kit.carPhysics('bus', { length: 12, width: 2.55, height: 3 }), fast = kit.carPhysics('super', { length: 4.5, width: 1.98, height: 1.17 });
    expect(taxi.mass).toBeGreaterThan(1100);
    expect(taxi.mass).toBeLessThan(1600);
    expect(bus.mass).toBeGreaterThan(9000);
    expect(bus.mass).toBeLessThan(13000);
    expect(fast.power / fast.mass).toBeGreaterThan(4 * (taxi.power / taxi.mass));
    expect(kit.carPhysics('taxi', { length: 4.5, width: 1.8, height: 1.5 }, { mass: 2000 }).mass).toBe(2000);
  });
});

describe('bodies', () => {
  const size = { length: 4.4, width: 1.8, height: 1.45, wheelbase: 2.6, frontOverhang: 0.85, wheel: { radius: 0.33, width: 0.21 } };
  const shapes = {
    saloon: kit.saloonShape(size), hatch: kit.hatchShape({ ...size, length: 4.1 }), wagon: kit.wagonShape(size), suv: kit.suvShape({ ...size, height: 1.7 }), coupe: kit.coupeShape({ ...size, height: 1.32 }),
    van: kit.vanShape({ ...size, length: 5.4, width: 2, height: 2.4, wheelbase: 3.3 }), pickup: kit.pickupShape({ ...size, length: 5.2, wheelbase: 3.1, height: 1.8 }), classic: kit.classicShape(size),
  };
  it.each(Object.entries(shapes))('%s keeps its dimensions and leaves the wheels free', (_, shape) => {
    const body = kit.carBody(shape), { wall, roof } = body;
    let wide = 0, long = 0;
    for (let i = 0; i <= 80; i++) {
      const [x, , z] = wall.at((wall.plan.length * i) / 80, wall.vEdge * 0.6);
      wide = Math.max(wide, x * 2);
      long = Math.max(long, Math.abs(z) * 2);
    }
    expect(Math.abs(wide - shape.width)).toBeLessThan(0.12);
    expect(Math.abs(long - shape.length)).toBeLessThan(0.15);
    expect(roof.height(0, (shape.cabin.header + shape.cabin.roofEnd) / 2)).toBeLessThan(shape.height + 0.05);
    for (const w of kit.carWheels(shape)) expect(Math.abs(w.position[0]) + w.width / 2).toBeLessThanOrEqual(shape.width / 2 + 0.03);
  });
});

describe('decoration', () => {
  it('is divided between the body and the doors without overlap', () => {
    const shape = kit.saloonShape({ length: 4.5, width: 1.8, height: 1.48, wheelbase: 2.62, frontOverhang: 0.86, wheel: { radius: 0.325, width: 0.205 } }), body = kit.carBody(shape);
    buildModel((b) => {
      const p = new kit.Panels(b, body, kit.panelPlan(body)), pieces = (['body', 0, 1, 'bonnet', 'boot'] as const).map((zone) => {
        p.zone = zone;
        return p.flank(-2, 2);
      });
      const sum = pieces.flat().reduce((s, [z0, z1]) => s + z1 - z0, 0);
      expect(pieces.map((list) => list.length)).toEqual([2, 1, 1, 0, 0]);
      // Only the gaps beside the doors are missing.
      expect(4 - sum).toBeCloseTo(0.024, 6);
      const owners = (['body', 0, 1, 'boot'] as const).filter((zone) => {
        p.zone = zone;
        return p.carries(...body.wall.side(p.plan.doors[0]! + 0.4, 0.6));
      });
      expect(owners).toEqual([0]);
      b.mat('black').box(1, 1, 1);
    }, { lod: 0, seed: 'x' });
  });
});

describe('checkVehicle', () => {
  const taxi = (): VehicleDef => kit.carDef({ ...base, kind: 'car', class: 'taxi', dimensions: { length: 4.5, width: 1.8, height: 1.48 } }, {
    shape: kit.saloonShape({ length: 4.5, width: 1.8, height: 1.48, wheelbase: 2.62, frontOverhang: 0.86, wheel: { radius: 0.325, width: 0.205 } }),
    wheels: { rim: 'five' }, head: [{ shape: [[0.5, 0.6], [0.5, 0.7], [0.95, 0.75], [1, 0.68]], look: 'led' }], tail: [{ shape: [[0.5, 0.8], [0.5, 0.92], [0.9, 0.93], [0.9, 0.8]], look: 'led' }], grilles: [{ shape: [[0, 0.3], [0.5, 0.3], [0.5, 0.42], [0, 0.42]], look: 'mesh' }],
  }, { sound: { engine: 'diesel', horn: 'car' } });

  it('accepts a car made with defaults only', () => {
    const report = kit.checkVehicle(taxi());
    expect(report.problems).toEqual([]);
    expect(report.triangles[0]).toBeGreaterThan(12_000);
  });

  it('finds wrong wheels, seats, doors and sizes', () => {
    const good = taxi();
    const bad: VehicleDef = {
      ...good, dimensions: { length: 5.4, width: 1.8, height: 1.48 }, wheels: good.wheels.map((w, i) => ({ ...w, radius: i ? w.radius : 0.5, node: i === 3 ? 'wheel.lost' : w.node, steer: false })),
      seats: [...good.seats.map((s, i) => (i ? s : { ...s, position: [0, 3, 0] as const, entry: [0, 0, 0] as const, door: 'door.none' })), good.seats[1]!],
    };
    const text = kit.checkVehicle(bad).problems.join('\n');
    for (const part of ['length is', '"wheel.lost" is no node', 'has a radius of', 'no wheel steers', 'lies outside', 'lies inside the body', 'door "door.none"', 'exists twice']) expect(text).toContain(part);
  });

  it('accepts a lorry', () => {
    const t = new kit.Lorry({ length: 7.6, width: 2.4, axles: [-2.55, 1.75], twin: [1, 2], wheel: { radius: 0.48, width: 0.25 }, cab: { length: 1.95, height: 2.75 }, frame: 1.05 });
    const def = vehicle('car', 'truck', [2.4, 3.4, 7.6], { wheels: kit.boxWheels(t), seats: kit.lorrySeats(t), colliders: kit.lorryColliders(t, 3.4) }, (b) => {
      kit.chassis(b, t, { wheels: { rim: 'truck' }, plate: '34 KMY 507' });
      kit.lorryCab(b, t, { head: LAMP, grilles: [{ shape: [[0, 0.95], [0.8, 0.95], [0.74, 1.3], [0, 1.3]], look: 'slats' }], plate: '34 KMY 507' });
      b.at({ y: t.shape.frame, z: t.load.z }, (c) => kit.cargoBox(c, [t.load.length, 2.4, 2.35]));
    });
    expect(kit.checkVehicle(def, { triangles: kit.VEHICLE_TRIANGLES }).problems).toEqual([]);
  });

  it('accepts a tractor, a bicycle and a kick scooter', () => {
    const t = kit.tractorShape();
    const tractor = vehicle('car', 'service', [1.86, 2.24, 3.2], { wheels: kit.tractorWheels(t), seats: kit.machineSeat(kit.tractorSeat(t), 1.5) }, (b) => kit.tractor(b, t));
    expect(kit.checkVehicle(tractor, { triangles: kit.VEHICLE_TRIANGLES }).problems).toEqual([]);

    const sound = { engine: 'none', horn: 'none' } as const, frame = kit.bicycleFrame('city'), kick = kit.kickFrame();
    const cycle = kit.bikeDef({ ...base, kind: 'bicycle', class: 'bicycle', dimensions: { length: 1.76, width: 0.6, height: 1.05 } }, frame, { mass: 90, power: 0.25, speed: 32, sound, seat: [0.95, 0.18], build: (b) => kit.bicycle(b, { frame, style: 'city' }) });
    expect(kit.checkVehicle(cycle).problems).toEqual([]);
    const push = kit.bikeDef({ ...base, kind: 'bicycle', class: 'bicycle', dimensions: { length: 1.16, width: 0.5, height: 1.15 } }, kick, { mass: 90, power: 0.35, speed: 25, sound, seat: [0.2, 0.1], pose: 'stand', build: (b) => kit.kickScooter(b, kick) });
    expect(kit.checkVehicle(push).problems).toEqual([]);
  });
});
