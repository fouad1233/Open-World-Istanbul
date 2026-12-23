import { describe, expect, it } from 'vitest';
import { COAST_STRIDE } from './coast.ts';
import { solveCurrent } from './current.ts';
import { distanceField } from './distance-field.ts';
import { half16 } from './half-float.ts';
import { buildSeaMap } from './sea-grid.ts';
import { SeaMap } from './sea-map.ts';
import { buildShoreField, SHORE_FAR, SHORE_NEAR } from './shore-field.ts';

/** A strait from north to south with a narrow middle and a dead creek to the west. */
function strait(w: number, h: number): Uint8Array {
  const sea = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const half = j > h * 0.4 && j < h * 0.6 ? 6 : 14;
    const creek = j >= h * 0.75 && j < h * 0.75 + 5 && i > 8 && i < w / 2;
    if (Math.abs(i - w / 2) < half || creek) sea[j * w + i] = 1;
  }
  return sea;
}

describe('distance field', () => {
  it('equals the brute force distance', () => {
    const w = 23, h = 17, inside = new Uint8Array(w * h);
    for (const k of [30, 77, 200, 311]) inside[k] = 1;
    const d = distanceField(inside, w, h);
    for (let k = 0; k < d.length; k++) {
      const best = Math.min(...[30, 77, 200, 311].map((s) => Math.hypot((k % w) - (s % w), Math.floor(k / w) - Math.floor(s / w))));
      expect(d[k]).toBeCloseTo(best, 4);
    }
  });
});

describe('current', () => {
  const w = 80, h = 120, sea = strait(w, h), c = solveCurrent(sea, w, h, 64);
  const through = (j: number): number => {
    let sum = 0;
    for (let i = 0; i < w; i++) sum += c.v[j * w + i]!;
    return sum * 64;
  };

  it('carries the same water through every section, from north to south', () => {
    for (const j of [5, 40, 60, 80, 110]) expect(through(j)).toBeCloseTo(1500, -2);
  });

  it('runs faster in the narrows and sleeps in the creek', () => {
    const speed = (i: number, j: number): number => Math.hypot(c.u[j * w + i]!, c.v[j * w + i]!);
    expect(speed(40, 60)).toBeGreaterThan(speed(40, 20) * 1.6);
    expect(speed(12, 92)).toBeLessThan(0.05);
  });

  it('has a stream function that grows from one bank to the other', () => {
    for (let i = 28; i < 52; i++) expect(c.stream[20 * w + i + 1]!).toBeGreaterThan(c.stream[20 * w + i]!);
  });
});

describe('sea map', () => {
  const w = 160, h = 240, coarse = strait(w / 2, h / 2), data = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) data[j * w + i] = coarse[(j >> 1) * (w / 2) + (i >> 1)] ? -30 : 12;
  const map = buildSeaMap({ cell: 32, width: w, height: h, x: -2560, z: -3840, data }, { xz: Float32Array.of(700, 0), y: Float32Array.of(12), height: Float32Array.of(18) });

  it('lists the coast with normals that point to the sea', () => {
    expect(map.coast.length % COAST_STRIDE).toBe(0);
    for (let o = 0; o < map.coast.length; o += COAST_STRIDE) {
      const i = Math.round((map.coast[o]! + map.coast[o + 2]! * 40 + 2560) / 32), j = Math.round((map.coast[o + 1]! + map.coast[o + 3]! * 40 + 3840) / 32);
      if (i > 2 && j > 2 && i < w - 3 && j < h - 3) expect(data[j * w + i], `${i} ${j}`).toBeLessThan(0);
    }
  });

  it('calls the middle of the strait more exposed than its banks, and reads back what it wrote', () => {
    const sea = new SeaMap();
    sea.set(map);
    expect(sea.exposureAt(0, -2500)).toBeGreaterThan(sea.exposureAt(-800, -2500));
    expect(sea.exposureAt(-2560 + 80 * 32, -3840 + 40 * 32)).toBe(map.sea[(40 * w + 80) * 4]! / 255);
  });
});

describe('shore field', () => {
  it('finds the waterline within half a cell, also across tiles and around piers', () => {
    const cells = 32, tile = (x: number): { x: number; z: number; cells: number; sea: Uint8Array; depth: Uint8Array } => {
      // Sea begins at x = 30.5.
      const sea = Uint8Array.from({ length: cells * cells }, (_, k) => Math.round(Math.min(1, Math.max(0, (x + (k % cells) * 2 + 2 - 30.5) / 2)) * 255));
      return { x, z: 0, cells, sea, depth: new Uint8Array(cells * cells).fill(60) };
    };
    const out = buildShoreField({ x: 0, z: 0, cell: 2, size: 64, tiles: [tile(0), tile(64)], piers: Float32Array.of(90, 30, 3) });
    const at = (x: number, z: number): number => (out[(Math.floor(z / 2) * 64 + Math.floor(x / 2)) * 4]! / 255) * (SHORE_FAR - SHORE_NEAR) + SHORE_NEAR;
    // Half a cell and the 8 bit step.
    expect(Math.abs(at(41, 9) - 10.5)).toBeLessThan(1.1);
    expect(Math.abs(at(27, 9) + 3.5)).toBeLessThan(1.1);
    expect(Math.abs(at(90, 30) + 1.6)).toBeLessThan(1.1);
    expect(at(97, 31)).toBeGreaterThan(2.5);
    expect(at(97, 31)).toBeLessThan(5.5);
  });
});

it('half floats survive a round trip', () => {
  const decode = (h: number): number => (h & 0x8000 ? -1 : 1) * (h & 0x7fff ? 2 ** (((h >> 10) & 31) - 15) * (1 + (h & 1023) / 1024) : 0);
  for (const v of [0, 1, -1, 0.333, -2.71, 1500, 0.0004]) expect(decode(half16(v))).toBeCloseTo(v, v > 100 ? 0 : 2);
});
