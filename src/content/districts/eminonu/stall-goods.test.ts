import { describe, expect, it } from 'vitest';
import { buildModel, checkModel } from '@kit/model/index.ts';
import { STALL_GOODS } from './landmarks/parts/stall-goods.ts';

describe('goods of the Spice Bazaar', () => {
  it.each(Object.keys(STALL_GOODS))('%s is sound and stays on its stall', (kind) => {
    const model = buildModel(STALL_GOODS[kind]!, { lod: 0, seed: kind });
    expect(checkModel(model, { kind: 'landmark', lod: 0, triangles: 5600, against: 0.02 }).problems.filter((p) => !p.includes('loose'))).toEqual([]);
    const { min, max } = model.bounds;
    expect(min[0]).toBeGreaterThan(-0.72);
    expect(max[0]).toBeLessThan(0.72);
    expect(min[1]).toBeGreaterThan(0.3);
    expect(max[1]).toBeLessThan(3.4);
  });
});
