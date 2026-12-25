import { describe, expect, it } from 'vitest';
import { ShadowView } from './caster-math.ts';

/** At the origin, looking north (-z). */
const HERE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const view = (sx: number, sy: number, sz: number): ShadowView => {
  const v = new ShadowView(), l = Math.hypot(sx, sy, sz);
  v.set(HERE, 1, 0.6, sx / l, sy / l, sz / l);
  return v;
};

describe('ShadowView', () => {
  it('keeps what stands in the view and drops what stands behind it', () => {
    const noon = view(0, 1, 0);
    expect(noon.catches(0, 0, -50, 3, 0)).toBe(true);
    expect(noon.catches(0, 0, 50, 3, 0)).toBe(false);
    expect(noon.catches(-200, 0, -50, 3, 0)).toBe(false);
  });
  it('keeps a tower behind the camera when its shadow falls forwards', () => {
    // The sun stands low in the south.
    expect(view(0, 0.4, 1).catches(0, 40, 50, 10, 0)).toBe(true);
    expect(view(0, 0.4, -1).catches(0, 40, 50, 10, 0)).toBe(false);
  });
  it('leaves near things to the sharper map', () => {
    const noon = view(0, 1, 0);
    expect(noon.catches(0, 0, -20, 2, 76)).toBe(false);
    expect(noon.catches(0, 0, -75, 2, 76)).toBe(true);
  });
});
