import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ColliderShape, ModelBuilderApi, Vec3 } from '@contracts';
import { buildModel } from '../model/index.ts';
import * as kit from './index.ts';

const TYPES: Record<string, (b: ModelBuilderApi) => void> = {
  classicFerry: kit.classicFerry, catamaranFerry: kit.catamaranFerry, carFerry: kit.carFerry, passengerBoat: kit.passengerBoat, sandal: kit.sandal, fishingBoat: kit.fishingBoat,
  trawler: kit.trawler, waterTaxi: kit.waterTaxi, speedboat: kit.speedboat, jetSki: kit.jetSki, rib: kit.rib, sailingYacht: kit.sailingYacht, motorYacht: kit.motorYacht,
  gulet: kit.gulet, royalCaique: kit.royalCaique, tug: kit.tug, containerShip: kit.containerShip, tanker: kit.tanker,
};

describe('hull lines', () => {
  const form = kit.hullForm({ length: 10, beam: 3, draft: 0.8, freeboard: 1, bowRise: 0.5 });
  it('is widest amidships, pointed at the bow and as deep as asked', () => {
    expect(form.half(form.bow, 1)).toBeCloseTo(0, 5);
    expect(form.half(0, 1)).toBeCloseTo(1.5, 1);
    expect(form.keel(0)).toBeCloseTo(-0.8, 5);
    expect(form.sheer(form.bow)).toBeCloseTo(1.5, 5);
    expect(form.half(form.stern, 1)).toBeGreaterThan(1);
  });
  it('gives edge paths from bow to stern', () => {
    const z = form.edge().map((p) => p[2]);
    expect(z).toEqual([...z].sort((a, b) => a - b));
  });
});

describe.each(Object.entries(TYPES))('%s', (name, draw) => {
  it('builds at every level of detail inside its budget', () => {
    const [near, mid, far] = ([0, 1, 2] as const).map((lod) => buildModel((b) => draw(b), { lod }));
    expect(near!.triangles).toBeLessThan(name === 'classicFerry' ? 80000 : 32000);
    expect(mid!.triangles).toBeLessThan(15000);
    expect(far!.triangles).toBeLessThan(name === 'containerShip' ? 2500 : 1500);
    expect(near!.bounds.min[1]).toBeLessThan(0);
    // Physics uses the cheap level, so both must agree.
    expect(far!.colliders.length).toBe(near!.colliders.length);
    expect(near!.anchors.some((a) => a.name === 'seat.driver' || name === 'sandal')).toBe(true);
  });
});

describe('walking on the classic ferry', () => {
  let world: RAPIER.World;
  beforeAll(async () => {
    await RAPIER.init();
    world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    for (const c of kit.boatColliders('test', (b) => kit.classicFerry(b))) world.createCollider(describeShape(c));
    world.step();
  });
  const { main, upper, top } = kit.CLASSIC_FERRY;
  /** Walks along the points at chest height and returns the floor heights under them. */
  const walk = (points: Vec3[]): number[] => {
    const floors: number[] = [];
    let y = points[0]![1];
    for (let i = 0; i < points.length - 1; i++) {
      const [a, c] = [points[i]!, points[i + 1]!], n = Math.ceil(Math.hypot(c[0] - a[0], c[2] - a[2]) / 0.2);
      for (let k = 0; k < n; k++) {
        const x = a[0] + ((c[0] - a[0]) * k) / n, z = a[2] + ((c[2] - a[2]) * k) / n;
        const down = world.castRay(new RAPIER.Ray({ x, y: y + 0.9, z }, { x: 0, y: -1, z: 0 }), 1.6, true);
        expect(down !== null, `floor at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
        const floor = y + 0.9 - down!.timeOfImpact;
        expect(Math.abs(floor - y), `step at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.4);
        y = floor;
        floors.push(floor);
        const [dx, dz] = [(c[0] - a[0]) / n, (c[2] - a[2]) / n];
        const wall = world.castRay(new RAPIER.Ray({ x, y: y + 1.1, z }, { x: dx, y: 0, z: dz }), 1, true);
        expect(wall === null, `way blocked at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
      }
    }
    return floors;
  };
  it('leads from the gate through the saloon to the after deck, up two stairs and to the wheel', () => {
    const f = walk([[5.7, main, -14.3], [0.6, main, -14.3], [1.65, main, -12.8], [1.65, main, 14.3], [0, main, 14.6], [0, main, 23.4], [3.1, main, 23.4], [3.1, main, 18.2], [0, upper, 18.6], [0, upper, 18], [0, upper, 13.4], [1.4, top, 12.6], [2.4, top, 6], [3.6, top, -4], [3.6, top, -10.3], [0.6, top, -10.3]]);
    expect(f[f.length - 1]).toBeCloseTo(top, 1);
  });
  it('has rails around every floor', () => {
    for (const [x, y, z] of [[4, main, 0], [4, upper, -18], [4, upper, 18], [3, top, 0]] as Vec3[]) {
      const hit = world.castRay(new RAPIER.Ray({ x: x + 1.2, y: y + 0.7, z }, { x: 1, y: 0, z: 0 }), 3, true);
      expect(hit !== null, `rail at height ${y}`).toBe(true);
    }
  });
});

function describeShape(c: ColliderShape): RAPIER.ColliderDesc {
  if (c.shape === 'hull') return RAPIER.ColliderDesc.convexHull(c.points)!;
  if (c.shape === 'cylinder') return RAPIER.ColliderDesc.cylinder(c.halfHeight, c.radius).setTranslation(...c.center);
  if (c.shape !== 'box') throw new Error(`Unexpected ${c.shape}`);
  const [x, y, z] = c.rotation ?? [0, 0, 0];
  const [c1, c2, c3, s1, s2, s3] = [Math.cos(x / 2), Math.cos(y / 2), Math.cos(z / 2), Math.sin(x / 2), Math.sin(y / 2), Math.sin(z / 2)];
  const q = { x: s1 * c2 * c3 + c1 * s2 * s3, y: c1 * s2 * c3 - s1 * c2 * s3, z: c1 * c2 * s3 + s1 * s2 * c3, w: c1 * c2 * c3 - s1 * s2 * s3 };
  return RAPIER.ColliderDesc.cuboid(...c.halfExtents).setTranslation(...c.center).setRotation(q);
}
