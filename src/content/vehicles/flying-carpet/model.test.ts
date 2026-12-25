import { describe, expect, it } from 'vitest';
import { knot, ripple, SEATS } from './model.ts';

describe('flying carpet', () => {
  it('keeps the cloth above the ground it stands on', () => {
    for (let x = -1.15; x <= 1.15; x += 0.05) for (let z = -1.7; z <= 1.7; z += 0.05) expect(ripple(x, z)).toBeGreaterThan(0.02);
  });
  it('weaves a pattern that is the same left and right', () => {
    const p = { field: 'f', dark: 'd', cream: 'c', gold: 'g', cool: 'b' };
    for (let j = 8; j < 59; j++) for (let i = 8; i < 22; i++) expect(knot(i, j, p)).toBe(knot(44 - i, j, p));
  });
  it('seats both people above the cloth', () => {
    for (const s of SEATS) expect(s.position[1]).toBeGreaterThan(ripple(0, s.position[2]));
  });
});
