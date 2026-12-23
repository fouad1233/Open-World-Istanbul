import type { TransitStop } from '@contracts/ext/transit.ts';
import { expect, it } from 'vitest';
import { AWAY, CYCLE, destinations, trainAt } from './timetable.ts';

it('opens the doors only while the train stands still', () => {
  let open = 0, last = trainAt(0).x;
  expect(last).toBeCloseTo(-AWAY);
  for (let t = 0; t < CYCLE; t += 0.05) {
    const s = trainAt(t);
    if (s.doors > 0) expect(s.x).toBe(0);
    if (s.doors === 1) open += 0.05;
    if (s.visible) expect(Math.abs(s.x - last)).toBeLessThan(0.4);
    last = s.x;
  }
  expect(open).toBeGreaterThan(12);
  expect(trainAt(CYCLE + 3)).toEqual(trainAt(3));
});

const stop = (name: string, x: number, kind = 'metro'): TransitStop => ({ id: `${name}.${x}`, name: { tr: name, en: name }, kind, line: 'M', position: [x, 0, 0] });

it('offers every station once, from near to far, never the one we stand in', () => {
  const stops = [stop('Here', 50), stop('Far', 9000), stop('Near', 700), stop('Near', 760), stop('Ferry', 500, 'ferry'), ...Array.from({ length: 9 }, (_, i) => stop(`S${i}`, 1500 + i * 700))];
  const names = destinations(stops, 0, 0, 4).map((s) => s.name.tr);
  expect(names[0]).toBe('Near');
  expect(names[3]).toBe('Far');
  expect(new Set(names).size).toBe(4);
  expect(destinations([stop('Ferry', 900, 'ferry')], 0, 0, 4)).toEqual([]);
  expect(destinations([stop('Tram', 900, 'tram')], 0, 0, 4)).toHaveLength(1);
});
