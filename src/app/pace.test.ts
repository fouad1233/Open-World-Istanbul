import { expect, it } from 'vitest';
import { shortestFrame, type Moment } from './pace.ts';

/** Pictures per second on a screen that refreshes so many times. */
function shown(hertz: number, moment: Partial<Moment>): number {
  const shortest = shortestFrame({ limit: undefined, menu: false, focused: true, ...moment }), each = 1000 / hertz;
  let wait = each;
  while (wait < shortest) wait += each;
  return Math.round(1000 / wait);
}

it('never draws more than about 60 pictures a second unless somebody asks for it', () => {
  expect([60, 75, 120, 144, 240].map((hz) => shown(hz, {}))).toEqual([60, 75, 60, 72, 80]);
  expect(shown(144, { limit: 'screen' })).toBe(144);
});

it('keeps an even pace at the lower limits', () => {
  expect([60, 120, 144].map((hz) => shown(hz, { limit: '30' }))).toEqual([30, 30, 29]);
  expect([60, 120, 144].map((hz) => shown(hz, { limit: '40' }))).toEqual([30, 40, 36]);
});

it('rests behind the start menu and beside another window', () => {
  expect(shown(120, { menu: true })).toBe(30);
  expect(shown(120, { focused: false, limit: 'screen' })).toBeLessThan(12);
});
