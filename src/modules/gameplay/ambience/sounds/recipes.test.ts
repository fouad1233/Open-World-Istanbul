import { describe, expect, it } from 'vitest';
import { rms } from './dsp.ts';
import { RECIPES, render } from './recipes.ts';

describe('ambience sounds', () => {
  it.each(Object.keys(RECIPES))('%s has a sane level and no clipping', (name) => {
    const { samples } = render(name, 0), recipe = RECIPES[name]!;
    let peak = 0;
    for (const s of samples) peak = Math.max(peak, Math.abs(s));
    const db = 20 * Math.log10(rms(samples));
    expect(peak).toBeLessThanOrEqual(0.9);
    expect(db).toBeGreaterThan(recipe.db - 8);
    expect(db).toBeLessThan(recipe.db + 0.5);
  });
});
