import { describe, expect, it } from 'vitest';
import type { SoundId } from '@contracts/ext/audio.ts';
import { bake } from '../dsp/bake.ts';
import { loudness, peak } from '../dsp/level.ts';
import { recipes } from './index.ts';

const mean = (x: Float32Array): number => x.reduce((a, b) => a + b, 0) / x.length;

describe.each(Object.entries(recipes).filter(([, r]) => r.draw))('%s', (id, recipe) => {
  it('is clean, loud as planned and closes without a click', () => {
    const { channels, sampleRate } = bake(id as SoundId, 0);
    expect(channels.every((c) => c.every(Number.isFinite))).toBe(true);
    expect(peak(channels)).toBeLessThan(0.96);
    expect(Math.abs(loudness(channels, sampleRate) - recipe.level)).toBeLessThan(1.5);
    for (const c of channels) {
      expect(Math.abs(mean(c))).toBeLessThan(0.002);
      if (recipe.loop) {
        // The step over the seam is no larger than the steps next to it.
        let largest = 0;
        for (let i = c.length - 400; i < c.length - 1; i++) largest = Math.max(largest, Math.abs(c[i + 1]! - c[i]!));
        for (let i = 0; i < 400; i++) largest = Math.max(largest, Math.abs(c[i + 1]! - c[i]!));
        expect(Math.abs(c[0]! - c[c.length - 1]!)).toBeLessThanOrEqual(largest * 1.05 + 1e-5);
      } else {
        const tail = c.subarray(c.length - Math.round(sampleRate * 0.004));
        expect(peak([tail]), 'cut off before it has died away').toBeLessThan(Math.max(0.02, peak([c]) * 0.03));
      }
    }
  });
});

it('gives the same take twice and different takes for different variants', () => {
  const a = bake('step.asphalt', 0).channels[0]!, b = bake('step.asphalt', 0).channels[0]!, c = bake('step.asphalt', 1).channels[0]!;
  expect(b).toEqual(a);
  expect(c).not.toEqual(a);
});
