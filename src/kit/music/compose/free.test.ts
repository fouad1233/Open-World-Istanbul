import { describe, expect, it } from 'vitest';
import { SeededRng } from '@core/math/rng.ts';
import { MAKAMS } from '../theory/makam.ts';
import { composeFree } from './free.ts';

describe('composeFree', () => {
  it('travels to every resting tone, holds it and stays inside its time', () => {
    for (let seed = 0; seed < 30; seed++) {
      const goals = [7, 4, 0];
      const line = composeFree(new SeededRng(seed), { makam: MAKAMS.hicaz, steps: 600, goals });
      const held = line.filter((t, i) => i === line.length - 1 || line[i + 1]!.s - t.s - t.len > 2);
      expect(held.map((t) => t.deg)).toEqual(goals);
      expect(line.every((t, i) => !i || t.s >= line[i - 1]!.s + line[i - 1]!.len - 1e-6)).toBe(true);
      expect(line.at(-1)!.s + line.at(-1)!.len).toBeLessThan(600);
      const steps = line.slice(1).map((t, i) => Math.abs(t.deg - line[i]!.deg));
      expect(steps.filter((d) => d <= 2).length / steps.length).toBeGreaterThan(0.85);
    }
  });
});
