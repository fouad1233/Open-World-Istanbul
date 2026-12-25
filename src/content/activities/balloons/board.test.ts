import { expect, it } from 'vitest';
import { hitBy, seats } from './board.ts';

it('hits a balloon only where it hangs', () => {
  const t = seats().map((at) => ({ at, up: true }));
  expect(hitBy(t, t[7]!.at)).toBe(7);
  t[7]!.up = false;
  expect(hitBy(t, t[7]!.at)).toBe(-1);
  expect(hitBy(t, { x: 0, y: 3 })).toBe(-1);
});
