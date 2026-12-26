import { expect, it } from 'vitest';
import { double, half, unpack } from './surface-pixels.ts';

it('averages light, not numbers', () => {
  const checks = Uint8Array.from({ length: 64 }, (_, i) => (((i >> 2) + (i >> 4)) & 1 ? 255 : 0));
  expect([...half(checks, 4, true).subarray(0, 4)]).toEqual([188, 188, 188, 128]);
  expect(half(checks, 4, false)[0]).toBe(128);
});
it('doubling and halving gives the same smooth picture', () => {
  const n = 16, px = Uint8Array.from({ length: n * n * 4 }, (_, i) => 128 + 60 * Math.sin((((i >> 2) % n) * Math.PI) / 8));
  half(double(px, n), n * 2, false).forEach((v, i) => expect(Math.abs(v - px[i]!)).toBeLessThan(6));
});
it('finds every plane of a sheet, bottom row first', () => {
  const n = 4, w = n * 2, sheet = new Uint8ClampedArray(w * w * 4);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) sheet.fill(y < n ? (x < n ? 10 + y : 50) : x < n ? 90 : y < n + 2 ? (x < n + 2 ? 130 : 170) : 210, (y * w + x) * 4, (y * w + x) * 4 + 4);
  const { color, detail } = unpack(sheet, n, false);
  expect([...color.subarray(0, 4)]).toEqual([13, 13, 13, 130]);
  expect([...detail.subarray(0, 4)]).toEqual([50, 90, 170, 210]);
  expect([...unpack(sheet, n, true).detail.subarray(0, 4)]).toEqual([50, 210, 170, 90]);
});
