import { SeededRng } from '@core';
import { expect, it } from 'vitest';
import { BURNT, Pan, READY } from './pan.ts';

it('needs both sides golden', () => {
  const rng = new SeededRng(1), pan = new Pan(() => rng.next());
  for (let i = 0; i < 60 * 60; i++) {
    pan.update(1 / 60);
    pan.nuts.forEach((n, k) => n && n.heat > READY + 0.05 && pan.touch(k, i / 60));
  }
  expect(pan.burnt).toBe(0);
  expect(pan.good).toBeGreaterThan(50);
});
it('burns what is forgotten and does not count it', () => {
  const pan = new Pan(() => 0.5);
  for (let i = 0; i < 60 * 30; i++) pan.update(1 / 60);
  expect(pan.nuts[0]!.heat).toBeGreaterThan(BURNT);
  expect(pan.touch(0, 30)).toBe('burnt');
  expect(pan.good).toBe(0);
});
