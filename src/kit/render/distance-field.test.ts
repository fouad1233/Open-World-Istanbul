import { describe, expect, it } from 'vitest';
import { distanceField } from './distance-field.ts';

describe('distanceField', () => {
  it('grows by one step per pixel away from a straight edge', () => {
    const w = 32, h = 8, spread = 8;
    const picture = Array.from({ length: w * h }, (_, i) => (i % w < 16 ? 255 : 0));
    const f = distanceField(picture, w, h, spread);
    const row = f.subarray(w * 4, w * 5);
    expect(row[8]! - row[9]!).toBeCloseTo(16, 0);
    expect(row[15]!).toBeGreaterThan(127);
    expect(row[16]!).toBeLessThan(128);
    expect(row[31]).toBe(0);
    expect(row[0]).toBe(255);
  });

  it('keeps an empty picture outside', () => {
    expect(Math.max(...distanceField(new Uint8Array(64), 8, 8, 4))).toBe(0);
  });
});
