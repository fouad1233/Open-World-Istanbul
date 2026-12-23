import { expect, it } from 'vitest';
import { callOf, points } from './dice.ts';

it('calls the dice like a regular', () => {
  expect(callOf([6, 5])).toBe('şeş beş');
  expect(callOf([5, 6])).toBe('şeş beş');
  expect(callOf([6, 6])).toBe('dü şeş');
  expect(callOf([1, 1])).toBe('hep yek');
  expect(callOf([1, 4])).toBe('cihar-ı yek');
});

it('has a name for every throw', () => {
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) expect(callOf([a, b])).toMatch(/^[a-zçöşüı -]+$/);
});

it('makes courage worth the risk, but not free', () => {
  const mean = (m: 'safe' | 'bold'): number => {
    let sum = 0;
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) sum += points([a, b], m);
    return sum / 36;
  };
  expect(points([6, 6], 'safe')).toBe(24);
  expect(points([6, 1], 'bold')).toBe(0);
  expect(mean('bold')).toBeGreaterThan(mean('safe') * 0.9);
  expect(mean('bold')).toBeLessThan(mean('safe') * 1.3);
});
