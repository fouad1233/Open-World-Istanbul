import { expect, it } from 'vitest';
import { COMPUTER, PHONE } from './hearing.ts';
import { Relief } from './relief.ts';

it('gives up voices while the sound is torn, and takes them back when it has been whole for a while', () => {
  const r = new Relief(COMPUTER);
  let lost = 0;
  for (let s = 0; s < 3; s++) r.step((lost += 0.2));
  expect(r.limits).toEqual({ voices: 16, heavy: 6, loops: 12 });
  for (let s = 0; s < 30; s++) r.step((lost += 0.2));
  expect(r.limits.voices).toBe(10);
  for (let s = 0; s < 200; s++) r.step(lost);
  expect(r.limits).toEqual(COMPUTER);
});

it('does not mind a single break', () => {
  const r = new Relief(PHONE);
  for (let s = 0; s < 60; s++) r.step(s * 0.01);
  expect(r.limits).toEqual(PHONE);
});
