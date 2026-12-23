import { describe, expect, it } from 'vitest';
import { buildModel } from '@kit/model/index.ts';
import { alongOutline, bayCentres, rect } from './outline.ts';

describe('alongOutline', () => {
  it.each([['one way round', rect(-3, -2, 3, 2)], ['the other way round', rect(-3, -2, 3, 2).reverse()]])('looks outwards, %s', (_, outline) => {
    const model = buildModel((b) => alongOutline(b, outline, (c, side) => c.mat('marble').box(side.length, 1, 0.5, { z: -0.25 })), { lod: 0, seed: 't' });
    const { min, max } = model.bounds;
    for (const [value, expected] of [[max[0], 3.5], [min[0], -3.5], [max[2], 2.5], [min[2], -2.5]] as const) expect(value).toBeCloseTo(expected, 3);
  });
  it('spreads bays evenly', () => expect(bayCentres(12, 3)).toEqual([-4, 0, 4]));
});
