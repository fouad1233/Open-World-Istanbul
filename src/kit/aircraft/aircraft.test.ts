import { describe, expect, it } from 'vitest';
import type { Lod, ModelBuilderApi, SeatDef, Vec2, Vec3 } from '@contracts';
import { signedArea } from '../model/geometry2d.ts';
import { buildModel } from '../model/model-builder.ts';
import * as kit from './index.ts';

type Draw = (b: ModelBuilderApi) => void;
/** Every type with its size [width, height, length], its wheels and the most triangles near by. */
const TYPES: Readonly<Record<string, { draw: Draw; size: Vec3; most: number; wheels?: readonly kit.AircraftWheel[]; seats?: readonly SeatDef[] }>> = {
  trainer: { draw: (b) => kit.highWingTrainer(b), size: [11, 2.8, 8.4], most: 25e3, wheels: kit.TRAINER_WHEELS, seats: kit.TRAINER_SEATS },
  seaplane: { draw: (b) => kit.seaplane(b), size: [11, 3.8, 8.4], most: 26e3 },
  biplane: { draw: (b) => kit.aerobaticBiplane(b), size: [6.2, 2.5, 6], most: 25e3, wheels: kit.BIPLANE_WHEELS },
  stunt: { draw: (b) => kit.stuntPlane(b), size: [8, 2.3, 7], most: 25e3, wheels: kit.STUNT_WHEELS },
  duster: { draw: (b) => kit.cropDuster(b), size: [15.5, 3.6, 9.5], most: 25e3, wheels: kit.CROP_DUSTER_WHEELS },
  businessJet: { draw: (b) => kit.businessJet(b), size: [16, 5, 15.7], most: 27e3, wheels: kit.BUSINESS_JET_WHEELS, seats: kit.BUSINESS_JET_SEATS },
  fighter: { draw: (b) => kit.fighterJet(b), size: [9.9, 5.1, 16.2], most: 25e3, wheels: kit.FIGHTER_WHEELS, seats: kit.FIGHTER_SEATS },
  narrowBody: { draw: (b) => kit.airliner(b), size: [35.8, 11.8, 37.6], most: 27e3, wheels: kit.airlinerLayout().wheels, seats: kit.airlinerLayout().seats },
  wideBody: { draw: (b) => kit.wideBodyAirliner(b), size: [60.3, 16.4, 63.7], most: 28e3, wheels: kit.airlinerLayout(kit.WIDE_BODY).wheels },
  news: { draw: (b) => kit.newsHelicopter(b), size: [9.4, 3.3, 10.9], most: 26e3, seats: kit.UTILITY_HELICOPTER_SEATS },
  police: { draw: (b) => kit.policeHelicopter(b), size: [9.4, 3.3, 10.9], most: 26e3 },
  rescue: { draw: (b) => kit.rescueHelicopter(b), size: [8.4, 3.7, 11.9], most: 26e3, seats: kit.RESCUE_HELICOPTER_SEATS },
  tandem: { draw: (b) => kit.tandemHelicopter(b), size: [17.7, 5.9, 25.1], most: 27e3, wheels: kit.TANDEM_HELICOPTER_WHEELS, seats: kit.TANDEM_HELICOPTER_SEATS },
  gyrocopter: { draw: (b) => kit.gyrocopter(b), size: [6.4, 2.7, 5.8], most: 15e3, wheels: kit.GYROCOPTER_WHEELS, seats: kit.GYROCOPTER_SEATS },
  balloon: { draw: (b) => kit.hotAirBalloon(b), size: [16.9, 24, 16.9], most: 8e3 },
  paraglider: { draw: (b) => kit.paraglider(b), size: [8.5, 7.1, 2.75], most: 8e3 },
  drone: { draw: (b) => kit.cameraDrone(b), size: [0.4, 0.13, 0.32], most: 3e3 },
};

describe('aircraft types', () => {
  for (const [name, t] of Object.entries(TYPES)) {
    it(`${name}: right size, right place, inside the budget at every level`, () => {
      const near = buildModel(t.draw, { lod: 0 }), far = [1, 2].map((lod) => buildModel(t.draw, { lod: lod as Lod }));
      const size = near.bounds.max.map((v, i) => v - near.bounds.min[i]!);
      t.size.forEach((v, i) => expect(Math.abs(size[i]! - v), `${name} axis ${i}`).toBeLessThan(0.06 * v + 0.12));
      expect(near.triangles).toBeLessThan(t.most);
      expect(far[0]!.triangles).toBeLessThan(7000);
      expect(far[1]!.triangles).toBeLessThan(1700);
      // The silhouette stays the same.
      for (const m of far) for (const i of [0, 1]) expect(Math.abs(m.bounds.max[i]! - near.bounds.max[i]!), `${name} far`).toBeLessThan(0.05 * size[i]! + 0.15);
      const names = new Set(near.nodes.map((n) => n.name));
      for (const w of t.wheels ?? []) {
        expect(names, w.node).toContain(w.node);
        // Wheels touch the ground.
        expect(Math.abs(w.at[1] - w.r)).toBeLessThan(0.03);
      }
      for (const s of t.seats ?? []) if (s.door) expect(names).toContain(s.door);
      if (t.wheels) expect(Math.abs(near.bounds.min[1])).toBeLessThan(0.03);
    });
  }

  it('gives the game the nodes it moves', () => {
    const names = (draw: Draw): string[] => buildModel(draw, { lod: 0 }).nodes.map((n) => n.name);
    expect(names((b) => kit.highWingTrainer(b))).toEqual(expect.arrayContaining(['prop', 'prop.blur', 'aileron.l', 'aileron.r', 'flap.l', 'flap.r', 'elevator.left', 'elevator.right', 'rudder', 'door.l', 'yoke.l']));
    expect(names((b) => kit.airliner(b))).toEqual(expect.arrayContaining(['prop.1', 'prop.2', 'gear.nose', 'gear.left', 'gear.right', 'flap.l', 'flap.l.1', 'aileron.r', 'elevator.left', 'rudder']));
    expect(names((b) => kit.fighterJet(b))).toEqual(expect.arrayContaining(['nozzle.flame', 'canopy', 'elevator.left', 'gear.nose']));
    expect(names((b) => kit.tandemHelicopter(b))).toEqual(expect.arrayContaining(['rotor.main.1', 'rotor.main.2', 'rotor.main.1.blur']));
  });
});

describe('body', () => {
  const area = (list: ReadonlyArray<readonly Vec2[]>): number => list.reduce((s, p) => s + Math.abs(signedArea(p)), 0);
  it('cuts polygons without losing or doubling any of the area', () => {
    const a: Vec2[] = [[0, 0], [4, 0], [4, 3], [0, 3]], hole: Vec2[] = [[1, 1], [2, 0.5], [3, 1.5], [2, 2.5]], over: Vec2[] = [[3, 2], [5, 2], [5, 5], [3, 5]];
    expect(area(kit.clipPolygons(a, hole, false))).toBeCloseTo(12 - Math.abs(signedArea(hole)), 6);
    expect(area(kit.clipPolygons(a, hole, true))).toBeCloseTo(Math.abs(signedArea(hole)), 6);
    expect(area(kit.clipPolygons(a, over, true))).toBeCloseTo(1, 6);
  });

  it('finds the place on the skin for a point of the side view', () => {
    const body = kit.jetBody({ from: -10, length: 30, radius: 2, axis: 4 });
    for (const y of [2.5, 4, 5.2]) expect(body.side(0, y)[1]).toBeCloseTo(y, 3);
    expect(body.top(0) - body.bottom(0)).toBeCloseTo(4, 2);
    expect(body.side(0, 4)[0]).toBeCloseTo(2, 2);
  });
});

describe('stance and wings', () => {
  it('sets a tail-wheel aeroplane on all its wheels', () => {
    const main: kit.AircraftWheel = { node: 'm', at: [1, 0.3, -1], r: 0.3, w: 0.1 }, tail: kit.AircraftWheel = { node: 't', at: [0, 1, 4], r: 0.1, w: 0.1 }, stance = new kit.TailStance(main, tail);
    expect(stance.wheel(main).at[1]).toBeCloseTo(0.3, 6);
    expect(stance.wheel(tail).at[1]).toBeCloseTo(0.1, 4);
  });

  it('makes a wing as wide and as deep as its ribs say', () => {
    const w = new kit.Wing(kit.planform({ root: [0, 1, 0], span: 5, chord: [2, 1], dihedral: 0.1 }));
    expect(w.chord(0)).toBeCloseTo(2, 6);
    expect(w.middle(w.span, 0)[0]).toBeCloseTo(5, 2);
    expect(w.middle(w.span, 0)[1]).toBeGreaterThan(1.4);
  });

  it('puts wheels in pairs and axles', () => {
    const list = kit.wheelGroup('wheel.left', [-3, 0, 1], { r: 0.5, w: 0.3, gap: 1, axles: 2, pitch: 1.2 });
    expect(list).toHaveLength(4);
    expect(list.map((w) => w.at)).toEqual([[-3.5, 0.5, 0.4], [-2.5, 0.5, 0.4], [-3.5, 0.5, 1.6], [-2.5, 0.5, 1.6]]);
  });
});
