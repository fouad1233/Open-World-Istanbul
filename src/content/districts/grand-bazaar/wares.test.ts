import { describe, expect, it } from 'vitest';
import { buildModel, checkModel } from '@kit/model/index.ts';
import { baseOf, baysOf, segmentsOf, setsOf } from './landmarks/parts/bays.ts';
import { distanceTo, placements } from './landmarks/parts/near.ts';
import { SET_BUDGET, WARES } from './landmarks/parts/wares.ts';

describe('goods in the windows', () => {
  it.each(Object.keys(WARES))('%s is sound and fits its window', (kind) => {
    const t = performance.now(), model = buildModel(WARES[kind]!, { lod: 0, seed: kind }), ms = performance.now() - t;
    console.log(kind, model.triangles, `${ms.toFixed(1)} ms`);
    expect(model.warnings ?? []).toEqual([]);
    expect(checkModel(model, { kind: 'landmark', lod: 0, triangles: SET_BUDGET, against: 0.02 }).problems.filter((p) => !p.includes('loose'))).toEqual([]);
    const { min, max } = model.bounds;
    expect(min[0]).toBeGreaterThan(-0.64);
    expect(max[0]).toBeLessThan(0.64);
    expect(max[1]).toBeLessThan(2.82);
    expect(max[2]).toBeLessThan(0.6);
  });

  it('every set has a kind, and near one stands few of them', () => {
    const all = segmentsOf('sw').flatMap((s) => setsOf(s, 'sw', baysOf(s, baseOf('sw'))));
    expect(all.length).toBeGreaterThan(200);
    for (const s of all) expect(WARES[s.kind]).toBeDefined();
    const middle = all[100]!;
    expect(all.filter((s) => Math.hypot(s.x - middle.x, s.z - middle.z) < 21).length).toBeLessThan(160);
  });

  it('measures the way to a street and turns the copies', () => {
    const piece = { x0: 0, z0: 0, x1: 10, z1: 0, y: 0, spots: () => [] };
    expect(distanceTo(piece, 5, 1.7, 3)).toBeCloseTo(3);
    expect(distanceTo(piece, 14, 1.7, 3)).toBeCloseTo(5);
    const m = placements([{ kind: 'a', x: 1, y: 2, z: 3, ry: Math.PI / 2 }]);
    // The front (−Z) of a copy turned by +90 degrees looks to −X.
    expect([-m[8]!, -m[10]!].map(Math.round)).toEqual([-1, -0]);
    expect([m[12], m[13], m[14]]).toEqual([1, 2, 3]);
    // On a slope the axes stay unit vectors at right angles.
    const t = placements([{ kind: 'a', x: 0, y: 0, z: 0, ry: 1.1, up: [0.6, 0.8, 0] }]), dot = (i: number, j: number): number => t[i]! * t[j]! + t[i + 1]! * t[j + 1]! + t[i + 2]! * t[j + 2]!;
    for (const [i, j, d] of [[0, 0, 1], [4, 4, 1], [8, 8, 1], [0, 4, 0], [0, 8, 0], [4, 8, 0]] as const) expect(dot(i, j)).toBeCloseTo(d, 5);
  });
});
