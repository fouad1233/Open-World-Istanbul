import { describe, expect, it } from 'vitest';
import { cascadeSplits, longestDue, RIDING_INTERVALS, roomyView, sliceSphere } from './cascade-math.ts';

describe('cascades', () => {
  it('cuts the view into growing slices that end at the shadow distance', () => {
    const s = cascadeSplits(4, 400);
    expect(s[3]).toBeCloseTo(400);
    for (let i = 1; i < 4; i++) expect(s[i]! - s[i - 1]!).toBeGreaterThan(i > 1 ? s[i - 1]! - s[i - 2]! : 0);
  });

  it('the sphere holds all eight corners of the slice', () => {
    for (const [near, far] of [[0.1, 20], [20, 80], [80, 300]] as const) {
      const fov = 1.1, aspect = 1.78, { centre, radius } = sliceSphere(near, far, fov, aspect);
      for (const d of [near, far]) {
        const y = d * Math.tan(fov / 2), x = y * aspect;
        expect(Math.hypot(x, y, d - centre)).toBeLessThanOrEqual(radius + 1e-6);
      }
    }
  });

  it('a view that widens and narrows with the speed keeps its maps nearly always, and they always cover it', () => {
    let made = roomyView(62, 0), changes = 0;
    // A driver in town: 62 to 75 degrees and back in four seconds, five times.
    for (let picture = 0; picture < 600; picture++) {
      const fov = 68.5 - 6.5 * Math.cos((picture / 120) * Math.PI * 2), next = roomyView(fov, made);
      expect(next).toBeGreaterThanOrEqual(fov);
      expect(next).toBeLessThan(fov + 10);
      if (next !== made) changes++;
      made = next;
    }
    expect(changes).toBeLessThanOrEqual(15);
    expect(roomyView(20, made)).toBe(20);
  });

  it('gives one old map at a time its turn, the most overdue first', () => {
    const intervals = [1 / 30, 1 / 15];
    expect(longestDue([1 / 60, 1 / 60], intervals)).toBe(-1);
    expect(longestDue([1 / 30, 1 / 30], intervals)).toBe(0);
    expect(longestDue([1 / 30, 1 / 10], intervals)).toBe(1);
  });

  it('a map that is new in every picture takes no turn away from the others', () => {
    expect(longestDue([1 / 60, 1 / 30], RIDING_INTERVALS)).toBe(1);
    expect(longestDue([1, 1 / 60], RIDING_INTERVALS)).toBe(-1);
  });
});
