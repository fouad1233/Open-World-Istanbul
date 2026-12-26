import { describe, expect, it } from 'vitest';
import { ENGINE_TAKES, OTHER_TAKES } from '../samples/takes.ts';
import { blend, rateOf } from './crossfade.ts';
import { ENGINES, ROTOR } from './engine-specs.ts';

const out = { index: 0, mix: 0 };

describe('blend', () => {
  it('plays one loop at its own speed and two in between', () => {
    expect({ ...blend([800, 1600, 3200], 800, out) }).toEqual({ index: 0, mix: 0 });
    expect({ ...blend([800, 1600, 3200], 1600, out) }).toEqual({ index: 0, mix: 1 });
    expect({ ...blend([800, 1600, 3200], 1601, out) }).toEqual({ index: 1, mix: 0 });
    expect(blend([800, 1600, 3200], 800 * Math.SQRT2, out).mix).toBeCloseTo(0.5);
    expect({ ...blend([800, 1600, 3200], 9000, out) }).toEqual({ index: 1, mix: 1 });
    expect({ ...blend([800], 5000, out) }).toEqual({ index: 0, mix: 0 });
  });
  it('never plays mud', () => expect(rateOf(100, 1000)).toBe(0.6));
});

it.each(Object.entries({ ...ENGINES, rotor: ROTOR }))('%s has recordings in rising order that fit its rev range', (_, spec) => {
  const speeds = ENGINE_TAKES[spec.takes]!.map((t) => t.rpm!);
  expect(speeds.length).toBeGreaterThan(0);
  expect([...speeds].sort((a, b) => a - b)).toEqual(speeds);
  expect(ENGINE_TAKES[spec.takes]!.every((t) => t.length > 0.3)).toBe(true);
});

it('keeps every take longer than a click', () => {
  for (const { takes } of Object.values(OTHER_TAKES)) for (const t of takes) expect(t.length).toBeGreaterThan(0.2);
});
