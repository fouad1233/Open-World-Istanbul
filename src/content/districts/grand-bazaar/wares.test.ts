import { describe, expect, it } from 'vitest';
import { buildModel, checkModel } from '@kit/model/index.ts';
import { baseOf, baysOf, segmentsOf, setsOf } from './landmarks/parts/bays.ts';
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
});
