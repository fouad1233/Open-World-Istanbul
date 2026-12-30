import { AIRFIELDS, clipToTile } from './build/airfield.ts';
import { describe, expect, it } from 'vitest';
import type { TileData } from '@contracts';
import { groundIndex, HEIGHT_ROW, MARK_KINDS, sampleHeight } from '@kit/world/index.ts';
import { buildStreets } from './build/build.ts';
import { MeshWriter } from './build/buffers.ts';
import { drape } from './build/drape.ts';
import { simplify, stations } from './build/line.ts';
import { buildKerbs, type Kerbs } from './build/kerbs.ts';
import { LIFT, Plan, RAISED } from './build/plan.ts';
import { area2, contains, fill, type Region, regionArea, split } from './build/region.ts';
import { Relief } from './build/relief.ts';
import { LOOKS, lookIndex } from './looks.ts';

/** Outline seen from above with north up: counter-clockwise, so z falls on the way north. */
const rect = (x0: number, z0: number, x1: number, z1: number): number[] => [x0, z1, x1, z1, x1, z0, x0, z0];
const hole = (x0: number, z0: number, x1: number, z1: number): number[] => [x0, z0, x1, z0, x1, z1, x0, z1];

/** Hills with bends everywhere. */
const hilly = Float32Array.from({ length: HEIGHT_ROW ** 2 }, (_, k) => {
  const i = k % HEIGHT_ROW, j = Math.floor(k / HEIGHT_ROW);
  return 20 + 4 * Math.sin(i / 5) + 3 * Math.cos(j / 4) + 0.3 * Math.sin(i * 1.7 + j);
});

/** Triangles of a draped region as corner coordinates. */
function draped(region: Region, heights: Float32Array): number[][] {
  const relief = new Relief(heights), points: number[][] = [], out: number[][] = [];
  drape(region, relief, { vertex: (x, z) => points.push([x, relief.height(x, z), z]) - 1, triangle: (a, b, c) => void out.push([...points[a], ...points[b], ...points[c]]) });
  return out;
}
/** Area in plan; positive when the triangle faces up. */
const planArea = (t: number[]): number => -((t[3] - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (t[5] - t[2])) / 2;

describe('cutting polygons', () => {
  it('keeps the area and puts every part on its side', () => {
    const region = [rect(0, 0, 10, 10), hole(3, 3, 7, 7)];
    for (const [a, b, c] of [[1, 0, 5], [0, 1, 3], [1, 1, 10], [1, 0, 3], [0.6, 0.8, 7]]) {
      const [low, high] = split(region, a, b, c);
      expect(regionArea(low) + regionArea(high)).toBeCloseTo(84, 6);
      for (const r of low) for (let i = 0; i < r.length; i += 2) expect(a * r[i] + b * r[i + 1]).toBeLessThanOrEqual(c + 1e-9);
      for (const r of high) for (let i = 0; i < r.length; i += 2) expect(a * r[i] + b * r[i + 1]).toBeGreaterThanOrEqual(c - 1e-9);
    }
  });

  it('separates the teeth of a comb', () => {
    const comb = [0, 10, 9, 10, 9, 0, 8, 0, 8, 8, 5, 8, 5, 0, 4, 0, 4, 8, 1, 8, 1, 0, 0, 0];
    expect(area2(comb)).toBeLessThan(0);
    const [north, south] = split([comb], 0, 1, 4);
    expect(north).toHaveLength(3);
    expect(south).toHaveLength(1);
    expect(regionArea(north)).toBeCloseTo(12, 9);
  });

  it('survives corners and edges that lie exactly on the line', () => {
    const [low, high] = split([[0, 4, 4, 8, 8, 4, 4, 0]], 1, 0, 4);
    expect(regionArea(low)).toBeCloseTo(16, 9);
    expect(regionArea(high)).toBeCloseTo(16, 9);
    expect(split([rect(4, 0, 8, 4)], 1, 0, 4)[0]).toHaveLength(0);
    expect(regionArea(split([rect(0, 0, 4, 4)], 1, 0, 4)[1])).toBeCloseTo(0, 9);
  });

  it('fills polygons with holes with triangles that face up', () => {
    const region = [rect(0, 0, 10, 10), hole(3, 3, 7, 7)], p: number[][] = [];
    let area = 0;
    fill(region, (x, z) => p.push([x, 0, z]) - 1, (a, b, c) => {
      const t = planArea([...p[a], ...p[b], ...p[c]]);
      expect(t).toBeGreaterThan(0);
      area += t;
    });
    expect(area).toBeCloseTo(84, 6);
  });
});

describe('draping', () => {
  it('covers a polygon exactly once and lies on the terrain', () => {
    const region = [[40.3, 90.2, 97.1, 77.7, 88.8, 21.4, 60.2, 44.4, 33.3, 12.6], hole(60, 55, 71.5, 66.6)];
    const triangles = draped(region, hilly);
    let area = 0;
    for (const t of triangles) {
      expect(planArea(t)).toBeGreaterThan(0);
      area += planArea(t);
      for (const [u, v] of [[1 / 3, 1 / 3], [0.6, 0.2], [0.1, 0.1]]) {
        const w = 1 - u - v, at = (k: number): number => t[k] * w + t[k + 3] * u + t[k + 6] * v;
        expect(contains(region, at(0), at(2))).toBe(true);
        expect(Math.abs(at(1) - sampleHeight(hilly, at(0), at(2)))).toBeLessThan(0.013);
      }
    }
    expect(area).toBeCloseTo(regionArea(region), 3);
  });

  it('uses big triangles on even ground and single cells on bent ground', () => {
    const flat = new Float32Array(HEIGHT_ROW ** 2).fill(7);
    expect(draped([rect(0, 0, 64, 64)], flat)).toHaveLength(8);
    expect(draped([rect(0, 0, 64, 64)], hilly)).toHaveLength(512);
  });
});

describe('lines', () => {
  it('bends with the terrain', () => {
    const relief = new Relief(hilly), t = stations(3, 5, 90, 41, relief, 0.01);
    expect(t[0]).toBe(0);
    expect(t.at(-1)).toBe(1);
    for (let i = 1; i < t.length; i++) for (const f of [0.25, 0.5, 0.75]) {
      const at = (s: number): number => relief.height(3 + 87 * s, 5 + 36 * s), s = t[i - 1] + (t[i] - t[i - 1]) * f;
      expect(Math.abs(at(s) - at(t[i - 1]) - (at(t[i]) - at(t[i - 1])) * f)).toBeLessThan(0.011);
    }
  });

  it('drops needless corners only', () => {
    const circle = Array.from({ length: 120 }, (_, i) => [10 * Math.sin((i / 60) * Math.PI), 10 * Math.cos((i / 60) * Math.PI)]).flat();
    const s = simplify(circle, 0.03, true);
    expect(s.length / 2).toBeLessThan(50);
    expect(Math.abs(area2(s))).toBeGreaterThan(Math.abs(area2(circle)) * 0.99);
    expect(simplify(rect(0, 0, 5, 5), 0.03, true)).toHaveLength(8);
  });
});

/** A street from west to east between two sidewalks, 9 m wide at z = 100..109, with one crossing at x = 60. */
function street(heights: Float32Array): TileData {
  const none = { count: 0, polyStart: new Uint32Array(1), ringStart: new Uint32Array(1), xz: new Float32Array() }, lines = { count: 0, start: new Uint32Array(1), xz: new Float32Array(), kind: new Uint8Array(), width: new Float32Array(), height: new Float32Array() };
  const rings = [rect(0, 97, 120, 100), rect(0, 100, 120, 109), rect(0, 109, 120, 112)];
  return {
    key: '0_0', tx: 0, tz: 0, x: 0, z: 0, heights, ground: new Uint8Array(512 * 512).fill(groundIndex('yard')), names: [], pois: [], decks: [],
    surfaces: { count: 3, polyStart: Uint32Array.from([0, 1, 2, 3]), ringStart: Uint32Array.from([0, 4, 8, 12]), xz: Float32Array.from(rings.flat()), ground: Uint8Array.from([groundIndex('sidewalk'), groundIndex('road'), groundIndex('sidewalk')]) },
    marks: { count: 1, start: Uint32Array.from([0, 2]), xz: Float32Array.from([60, 100, 60, 109]), kind: Uint8Array.from([MARK_KINDS.indexOf('zebra')]), width: Float32Array.from([4]) },
    barriers: lines, ponds: { ...none, level: new Float32Array() },
  } as unknown as TileData;
}

describe('kerbs', () => {
  const out = buildStreets(street(hilly)), { positions: P, data: D, indices: I } = out.ground!, kerbs = new Set([lookIndex('kerb'), lookIndex('kerb-stone')]);
  /** Height of the kerb edge above the terrain by place; the lip is the middle row of three. */
  const lips: Array<[x: number, z: number, up: number]> = [];
  for (let v = 0; v < P.length / 3; v++) if (kerbs.has(D[v * 4])) lips.push([P[v * 3], P[v * 3 + 2], P[v * 3 + 1] - sampleHeight(hilly, P[v * 3], P[v * 3 + 2])]);

  it('stand 13 cm high along the street and sink at the crossing', () => {
    const top = (x0: number, x1: number): number => Math.max(...lips.filter(([x, z]) => x > x0 && x < x1 && Math.abs(z - 100) < 0.01).map(([, , up]) => up));
    expect(top(10, 50)).toBeCloseTo(0.13 + LIFT + 0.01, 2);
    expect(top(58.5, 61.5)).toBeLessThan(0.06);
  });

  it('are left out at the tile border and have a face towards the yard', () => {
    expect(lips.some(([x, z]) => x < 0.001 && z > 97.5 && z < 99)).toBe(false);
    expect(lips.some(([, z]) => Math.abs(z - 97) < 0.001)).toBe(true);
  });

  it('look away from the sidewalk', () => {
    for (let i = 0; i < I.length; i += 3) {
      if (!kerbs.has(D[I[i] * 4])) continue;
      const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
      if (Math.abs(z - 100) < 0.01 && Math.abs(ny) < Math.abs(nz)) expect(nz).toBeGreaterThan(0);
      else expect(ny).toBeGreaterThan(-1e-6);
    }
  });

  it('give the physics world the sidewalks and the upright faces only', () => {
    const cells = out.raised.reduce((n, c) => n + c.indices.length / 3, 0), of = (test: (look: number, k: number) => boolean): number => [...I].filter((v, i) => i % 3 === 0 && test(D[v * 4], i)).length;
    // A top has a corner that looks straight up, the third row of the kerb.
    const N = out.ground!.normals, flat = (k: number): boolean => [I[k], I[k + 1], I[k + 2]].some((v) => N[v * 4 + 1] === 127);
    expect(cells).toBe(I.length / 3 - of((look) => look === lookIndex('asphalt')) - of((look, k) => kerbs.has(look) && flat(k)));
  });
});

describe('a campus', () => {
  /** The street of above without sidewalks: a lawn on its north side, a yard on its south side. */
  const tile = street(hilly), ground = tile.ground.slice(), all = [[-10, -10], [-10, 600], [600, 600], [600, -10]] as const;
  ground.fill(groundIndex('grass'), 0, 105 * 512);
  const lawn = { ...tile, ground, surfaces: { ...tile.surfaces, count: 1, xz: Float32Array.from(rect(0, 100, 120, 109)), ground: Uint8Array.of(groundIndex('road-cobble')) } };
  const kerbOf = (t: TileData): Array<[number, number, number]> => {
    const { positions: P, data: D } = buildStreets(t).ground!, out: Array<[number, number, number]> = [];
    for (let v = 0; v < P.length / 3; v++) if (D[v * 4] === lookIndex('kerb')) out.push([P[v * 3]!, P[v * 3 + 2]!, P[v * 3 + 1]! - sampleHeight(hilly, P[v * 3]!, P[v * 3 + 2]!)]);
    return out;
  };

  it('gets a painted kerb where a street meets a lawn, beside the street and not in it', () => {
    const paving = [{ polygon: all, change: [], pavers: true, kerbs: true }], campus = { ...lawn, paving }, kerb = kerbOf(campus);
    expect(kerb.length).toBeGreaterThan(8);
    for (const [x, z, up] of kerb) {
      // Along the lawn in the north, and round the end of the street as far as the lawn goes; none at the yard and none at the border of the tile.
      expect(z).toBeGreaterThan(99.8);
      expect(z).toBeLessThan(x < 119.9 ? 100.001 : 106);
      // The stone is level across, the ground below it is not.
      expect(up).toBeLessThan(0.2);
      expect(x).toBeGreaterThan(-0.001);
    }
    expect(Math.max(...kerb.map((k) => k[2]))).toBeCloseTo(0.13 + LIFT, 1);
    const { data: D } = buildStreets(campus).ground!;
    expect([...Array(D.length / 4).keys()].filter((v) => D[v * 4] === lookIndex('pavers')).length).toBeGreaterThan(3);
  });

  it('leaves other streets as they are', () => {
    expect(kerbOf(lawn)).toEqual([]);
  });
});

it('a slanted traffic island keeps its kerb all around', () => {
  // A raster of 0.5 m cells describes the plan: beside a slanted edge it must not find the island itself and leave a gap.
  const island = groundIndex('island'), tile = street(new Float32Array(HEIGHT_ROW ** 2));
  for (let degrees = 0; degrees < 180; degrees += 7) for (const [width, off] of [[0.4, 0], [3, 0.13], [3, 0.29]]) {
    const a = (degrees * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const strip = rect(-20, 0, 20, width).map((v, i, all) => (i % 2 ? 200 + off + all[i - 1] * s + v * c : 200 + off + v * c - all[i + 1] * s));
    const plan = new Plan(tile, new Relief(tile.heights)), kerbs: Kerbs = { lines: [], tops: [] };
    plan.paint([rect(150, 150, 250, 250), strip.flatMap((_, i) => (i % 2 ? [] : [strip[strip.length - 2 - i], strip[strip.length - 1 - i]]))], groundIndex('road'));
    plan.paint([strip], island);
    buildKerbs(plan, [strip], RAISED[island], 1, new MeshWriter(), kerbs);
    const length = kerbs.lines.reduce((n, l) => n + Math.hypot(l.bx - l.ax, l.bz - l.az), 0);
    expect(length, `${width} m wide at ${degrees} degrees`).toBeCloseTo(2 * (40 + width), 6);
  }
});

it('every look has its own number', () => {
  expect(new Set(LOOKS.map((l) => l.id)).size).toBe(LOOKS.length);
});

describe('airfield', () => {
  it('clips a ring to the tile', () => {
    expect(clipToTile([-10, 10, 10, 10, 10, 20, -10, 20])).toHaveLength(8);
    expect(Math.min(...clipToTile([-10, 10, 10, 10, 10, 20, -10, 20]))).toBe(0);
    expect(clipToTile([-30, 0, -20, 0, -20, 5])).toEqual([]);
  });
  it('comes with the runway 05/23 of Atatürk Airport', () => {
    const [runway] = AIRFIELDS.flatMap((f) => f.runways);
    expect(runway.ends.map((e) => e.name)).toEqual(['05', '23']);
  });
});
