import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ColliderShape, ModelBuilderApi, Vec3 } from '@contracts';
import { buildModel, checkModel } from '../model/index.ts';
import * as kit from './index.ts';

const SETS: Record<string, kit.RailSet> = {
  cityTram: kit.cityTram(), nostalgicTram: kit.nostalgicTram({ trailer: true }), metroTrain: kit.metroTrain({ cars: 3 }), commuterTrain: kit.commuterTrain({ cars: 4 }), highSpeedTrain: kit.highSpeedTrain({ cars: 3 }),
  tunelCar: kit.tunelCar(), kabatasCar: kit.kabatasCar(), dieselShunter: kit.dieselShunter(), steamTrain: kit.steamTrain({ carriages: 1 }),
  freight: kit.couple('freight', (['box', 'open', 'flat', 'tank', 'hopper', 'container'] as const).map((k) => kit.freightCar(k))), trolley: kit.couple('trolley', [kit.maintenanceTrolley()]), handCar: kit.couple('hand', [kit.maintenanceTrolley({ drive: 'hand' })]),
};

describe('cross-section', () => {
  const s = kit.profile([[1, 0], [1.2, 1, 0.5], [1.2, 2, 0.3], [0, 2.5]]);
  it('rises, ends in the middle and has unit normals that look outwards', () => {
    s.forEach((p, i) => {
      if (i) expect(p.y).toBeGreaterThanOrEqual(s[i - 1]!.y - 1e-9);
      expect(Math.hypot(p.nx, p.ny)).toBeCloseTo(1, 6);
    });
    expect(s[s.length - 1]!.x).toBe(0);
    expect(kit.stationAt(s, 1.5).x).toBeCloseTo(1.2, 3);
  });
  it('gives a smooth curve that keeps between its points', () => {
    const f = kit.smoothCurve([[0, 0], [1, 0.1], [2, 3]]);
    for (let x = 0; x <= 2; x += 0.05) {
      expect(f(x)[0]).toBeGreaterThanOrEqual(0);
      expect(f(x)[0]).toBeLessThanOrEqual(3);
    }
  });
});

describe('skin', () => {
  const shell = new kit.RailShell({ length: 10, profile: [[1.3, 0.5], [1.3, 2.5, 0.3], [0, 3]], front: { depth: 1, power: 3, rake: [[0.5, 0], [3, 0.6]] } });
  it('runs from the middle of the face to the flat end', () => {
    const face = shell.point(shell.range[0], 0.5), side = shell.point(0, 1);
    expect(face.p[0]).toBeCloseTo(0, 3);
    expect(face.p[2]).toBeCloseTo(-5, 3);
    expect(face.n[2]).toBeLessThan(-0.9);
    expect(side.n[0]).toBeCloseTo(1, 3);
    expect(shell.point(shell.atX(0.8), 0.5).p[0]).toBeCloseTo(0.8, 1);
    expect(shell.point(0, 1, -1).p[0]).toBeCloseTo(-1.3, 3);
  });
});

describe.each(Object.entries(SETS))('%s', (name, set) => {
  const models = ([0, 1, 2] as const).map((lod) => buildModel((b: ModelBuilderApi) => kit.drawSet(b, set), { lod, budget: 400_000 }));
  it('stays inside the budget of a car at every level', () => {
    const [near, mid, far] = models as [typeof models[0] & object, typeof models[0] & object, typeof models[0] & object], n = set.cars.length;
    expect(near.triangles / n).toBeLessThan(33_000);
    expect(mid.triangles / n).toBeLessThan(name === 'nostalgicTram' ? 4500 : 4000);
    expect(far.triangles / n).toBeLessThan(set.id.startsWith('funicular') ? 600 : 420);
    expect(near.warnings ?? []).toEqual([]);
  });
  it('has sound geometry and stands on the rails', () => {
    const { problems } = checkModel(models[0]!, { kind: 'vehicle', triangles: Infinity, loose: Infinity });
    expect(problems).toEqual([]);
    expect(models[0]!.bounds.min[1]).toBeGreaterThan(-0.05);
  });
  it('walks the same at every level', () => {
    expect(models[2]!.colliders.length).toBe(models[0]!.colliders.length);
    expect(models[2]!.anchors.filter((a) => a.name.startsWith('sit.')).length).toBe(models[0]!.anchors.filter((a) => a.name.startsWith('sit.')).length);
    if (name !== 'freight') expect(models[2]!.anchors.some((a) => a.name === 'seat.driver')).toBe(true);
  });
  it('knows the nodes of its doors', () => {
    const nodes = new Set(models[0]!.nodes.map((q) => q.name));
    for (const d of kit.setDoors(set)) for (const l of d.leaves) expect(nodes.has(l.node), l.node).toBe(true);
  });
});

describe('on a curve', () => {
  it('keeps both pivots of a car on the track', () => {
    const set = SETS.metroTrain!, R = 300, at = (s: number): Vec3 => [R - R * Math.cos(s / R), 0, R * Math.sin(s / R)];
    for (const c of set.cars) {
      const pose = kit.carOnTrack(c, at), f = c.turned ? -c.pivots[1] : c.pivots[0], p = at(c.z + f);
      const x = pose.position[0] + f * Math.sin(pose.yaw), z = pose.position[2] + f * Math.cos(pose.yaw);
      expect(Math.hypot(x - p[0], z - p[2])).toBeLessThan(0.02);
    }
  });
});

describe('walking through', () => {
  beforeAll(() => RAPIER.init());
  const world = (set: kit.RailSet): RAPIER.World => {
    const w = new RAPIER.World({ x: 0, y: 0, z: 0 });
    for (const c of kit.railColliders(set)) w.createCollider(describeShape(c));
    w.step();
    return w;
  };
  /** Chest-high way without a wall, floor under every step; returns the largest step. */
  const walk = (w: RAPIER.World, points: Vec3[]): number => {
    let y = points[0]![1], step = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const [a, c] = [points[i]!, points[i + 1]!], n = Math.ceil(Math.hypot(c[0] - a[0], c[2] - a[2]) / 0.2), [dx, dz] = [(c[0] - a[0]) / n, (c[2] - a[2]) / n];
      for (let k = 0; k < n; k++) {
        const x = a[0] + dx * k, z = a[2] + dz * k, down = w.castRay(new RAPIER.Ray({ x, y: y + 0.9, z }, { x: 0, y: -1, z: 0 }), 1.7, true);
        expect(down !== null, `floor at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
        const floor = y + 0.9 - down!.timeOfImpact;
        step = Math.max(step, Math.abs(floor - y));
        y = floor;
        expect(w.castRay(new RAPIER.Ray({ x, y: y + 1.1, z }, { x: dx, y: 0, z: dz }), 1, true), `way at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(null);
      }
    }
    return step;
  };
  it.each([['cityTram', 0.35, 1.3], ['metroTrain', 1.1, 1.5], ['commuterTrain', 1.12, 1.5]] as const)('%s: in at the first door, out at the last', (name, floor, half) => {
    const set = SETS[name]!, doors = kit.setDoors(set).filter((d) => d.side > 0).sort((a, b) => a.at[2] - b.at[2]), [first, last] = [doors[0]!, doors[doors.length - 1]!];
    expect(walk(world(set), [[half - 0.1, floor, first.at[2]], [0, floor, first.at[2]], [0, floor, last.at[2]], [half - 0.1, floor, last.at[2]]])).toBeLessThan(0.05);
  });
  it('climbs the landings of the funicular', () => {
    const doors = kit.setDoors(SETS.tunelCar!).filter((d) => d.side > 0);
    // In the frame of the rails a landing falls towards the front and every riser makes up for it.
    expect(walk(world(SETS.tunelCar!), [[0, 0.86, doors[3]!.at[2]], [0, 0.86, doors[0]!.at[2]]])).toBeLessThan(0.45);
  });
  it('keeps people inside', () => {
    const w = world(SETS.metroTrain!);
    for (const [x, y, z, dx] of [[1, 2, 5.2, 1], [-1, 2, -5.2, -1]] as const) expect(w.castRay(new RAPIER.Ray({ x, y, z }, { x: dx, y: 0, z: 0 }), 1, true)).not.toBe(null);
  });
});

function describeShape(c: ColliderShape): RAPIER.ColliderDesc {
  if (c.shape !== 'box') throw new Error(`Unexpected ${c.shape}`);
  const [x, y, z] = c.rotation ?? [0, 0, 0];
  const [c1, c2, c3, s1, s2, s3] = [Math.cos(x / 2), Math.cos(y / 2), Math.cos(z / 2), Math.sin(x / 2), Math.sin(y / 2), Math.sin(z / 2)];
  const q = { x: s1 * c2 * c3 + c1 * s2 * s3, y: c1 * s2 * c3 - s1 * c2 * s3, z: c1 * c2 * s3 + s1 * s2 * c3, w: c1 * c2 * c3 - s1 * s2 * s3 };
  return RAPIER.ColliderDesc.cuboid(...c.halfExtents).setTranslation(...c.center).setRotation(q);
}
