import { expect, it } from 'vitest';
import { measureSound, Programme, renderExcerpt } from '@kit/music/index.ts';
import { PROGRAMS } from './programs.ts';

it.each(Object.values(PROGRAMS))('$id plays without holes and does not clip', (program) => {
  const programme = new Programme(program, 7), song = [0, 1, 2, 3].map((i) => programme.item(i)).find((i) => i.kind === 'song')!;
  const { left, right } = renderExcerpt(program, 7, song.start + 30, 5), m = measureSound(left, right, 48000);
  expect(m.finite).toBe(true);
  expect(m.peak).toBeLessThanOrEqual(-0.9);
  expect(m.loudness).toBeGreaterThan(-24);
  expect(m.loudness).toBeLessThan(-11);
}, 60000);
