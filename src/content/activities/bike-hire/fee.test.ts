import { expect, it } from 'vitest';
import { DEPOSIT, fee, OPEN } from './fee.ts';

it('counts begun minutes and never eats more than the deposit', () => {
  expect(fee(0, 5)).toBe(OPEN);
  expect(fee(61, 5)).toBe(OPEN + 10);
  expect(fee(1e6, 5)).toBe(DEPOSIT);
});
