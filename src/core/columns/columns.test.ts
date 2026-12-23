import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { openColumns } from './columns.ts';

/** `fixture.owc` was written by the Python side (tools/geo/owi_geo/columns.py). */
const file = readFileSync(new URL('./fixture.owc', import.meta.url));
const buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;

describe('OWC columns written by Python', () => {
  it('keeps metadata, including Turkish letters', async () => {
    const c = await openColumns<{ tx: number; names: string[] }>(buffer);
    expect(c.meta).toEqual({ tx: -3, tz: 7, names: ['Süleymaniye', 'Çamlıca'] });
  });

  it('undoes the grid and delta predictors with byte planes and scale', async () => {
    const c = await openColumns(buffer);
    const h = c.floats('h');
    expect(h.length).toBe(45);
    for (let i = 0; i < 45; i++) expect(Math.abs(h[i] - (Math.sin(i * 0.3) * 40 + i * 2.5 - 60))).toBeLessThan(0.0102);
    const xz = c.floats('xz');
    expect(xz.length).toBe(24);
    expect([...xz.slice(-2)]).toEqual([expect.closeTo(-12.51562, 4), expect.closeTo(8.39062, 4)]);
  });

  it('wraps integers around exactly', async () => {
    const c = await openColumns(buffer);
    expect([...c.get('id')]).toEqual([4294967295, 1, 1300000000, 7]);
    expect([...c.get('big')]).toEqual([-2000000000, 2000000000, -5]);
    expect([...c.get('kind')]).toEqual([0, 255, 3, 9, 1]);
    expect([...c.floats('f')]).toEqual([1.5, -2.25, Math.fround(1e-3)]);
    expect(c.get('empty').length).toBe(0);
  });

  it('names the missing column', async () => {
    const c = await openColumns(buffer);
    expect(() => c.get('hh')).toThrow(/"hh" is missing; available: h, xz/);
  });
});
