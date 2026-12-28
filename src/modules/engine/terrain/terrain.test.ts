import { uniform } from 'three/tsl';
import { describe, expect, it } from 'vitest';
import type { FarData, JobService, TileLevel, TileView } from '@contracts';
import { GROUND, gridIndices, groundIndex, HEIGHT_ROW, TILE_SIZE } from '@kit/world/index.ts';
import { choosePatches } from './far-patches.ts';
import { farSurface } from './far-surface.ts';
import { gridGeometry } from './grid-geometry.ts';
import { gridNormals, paintTile, TINT_SIZE, toHalf } from './paint.ts';
import { noiseImage, NOISE_SIZE } from './noise-image.ts';
import { lookTable } from './ground-shading.ts';
import { Meadow } from './meadow.ts';
import { Slots } from './slots.ts';
import { flatTexture, NOISE } from './textures.ts';
import { TileGround } from './tile-ground.ts';

const fromHalf = (h: number): number => {
  const e = (h >> 10) & 31, v = e ? 2 ** (e - 15) * (1 + (h & 1023) / 1024) : 0;
  return h & 0x8000 ? -v : v;
};

describe('tile pictures', () => {
  it('stores half floats exactly enough', () => {
    for (const v of [0, 0.5, -0.25, 1, -1, 0.123, -0.9876]) expect(fromHalf(toHalf(v))).toBeCloseTo(v, 3);
  });

  it('finds the normal of a slope and leaves the border out', () => {
    // 1 m up per 4 m to the east: the normal leans west.
    const heights = Float32Array.from({ length: HEIGHT_ROW ** 2 }, (_, i) => i % HEIGHT_ROW);
    const n = gridNormals(heights, HEIGHT_ROW, HEIGHT_ROW, 4, 1);
    expect(n.length).toBe(129 * 129 * 2);
    for (const k of [0, 64 * 129 + 64, 129 * 129 - 1]) {
      expect(fromHalf(n[k * 2])).toBeCloseTo(-0.25 / Math.hypot(0.25, 1), 3);
      expect(fromHalf(n[k * 2 + 1])).toBe(0);
    }
  });

  it('paints two metres per texel', () => {
    const ground = new Uint8Array(TILE_SIZE ** 2).fill(groundIndex('grass'));
    for (let z = 0; z < 2; z++) for (let x = 0; x < 2; x++) ground[z * TILE_SIZE + x] = groundIndex('road');
    const tint = paintTile(ground);
    expect(tint.length).toBe(TINT_SIZE ** 2 * 4);
    expect(tint[3]).toBe(0);
    expect(tint[7]).toBeGreaterThan(200);
    expect(tint[5]).toBeGreaterThan(tint[6]);
  });

  it('makes a noise image without a seam and with full contrast', () => {
    const image = noiseImage();
    expect(image.length).toBe(NOISE_SIZE ** 2 * 4);
    for (let c = 0; c < 4; c++) {
      let seam = 0, inner = 0;
      for (let z = 0; z < NOISE_SIZE; z++) {
        const at = (x: number): number => image[(z * NOISE_SIZE + x) * 4 + c];
        seam += Math.abs(at(NOISE_SIZE - 1) - at(0));
        inner += Math.abs(at(99) - at(100));
      }
      expect(seam).toBeLessThan(inner * 2.5 + 256);
      const sorted = Array.from({ length: NOISE_SIZE ** 2 }, (_, i) => image[i * 4 + c]).sort((a, b) => a - b);
      const [low, middle, high] = [0.05, 0.5, 0.95].map((q) => sorted[Math.floor(q * (sorted.length - 1))]);
      // The shader thresholds assume a wide spread that is not clipped for most of the picture.
      expect(low).toBeGreaterThan(14);
      expect(low).toBeLessThan(76);
      expect(Math.abs(middle - 128)).toBeLessThan(20);
      expect(high).toBeGreaterThan(179);
      expect(high).toBeLessThan(241);
    }
  });
});

describe('grid', () => {
  it('has the triangles of the shared grid plus a closed skirt', () => {
    const cells = 8, g = gridGeometry(cells, 16, 4), index = Array.from(g.getIndex()!.array), top = gridIndices(cells);
    expect(index.slice(0, top.length)).toEqual(Array.from(top));
    expect(index.length).toBe(top.length + cells * 4 * 6);
    const p = g.getAttribute('position');
    // Every skirt triangle faces away from the middle of the tile.
    for (let i = top.length; i < index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => [p.getX(index[i + k]), -p.getY(index[i + k]) * 9, p.getZ(index[i + k])]);
      const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const out = [(a[0] + b[0] + c[0]) / 3 - 64, 0, (a[2] + b[2] + c[2]) / 3 - 64];
      expect(n[0] * out[0] + n[2] * out[2]).toBeGreaterThan(0);
    }
  });
});

describe('far squares', () => {
  const area = { x0: -48, z0: -32, x1: 48, z1: 48 }, out = new Float32Array(2700);
  const cover = (n: number): Map<string, number> => {
    const seen = new Map<string, number>();
    for (let i = 0; i < n; i++) for (let z = 0; z < out[i * 3 + 2]; z++) for (let x = 0; x < out[i * 3 + 2]; x++) {
      const key = `${out[i * 3] + x}_${out[i * 3 + 1] + z}`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    return seen;
  };

  it('covers every tile once, except the loaded ones', () => {
    const loaded = new Set(['0_0', '1_0', '0_1', '1_1', '2_1', '-1_0', '-5_7']);
    const count = (tx: number, tz: number, side: number): number => [...loaded].filter((k) => {
      const [x, z] = k.split('_').map(Number);
      return x >= tx && x < tx + side && z >= tz && z < tz + side;
    }).length;
    for (const altitude of [2, 300, 3000]) {
      const seen = cover(choosePatches({ x: 300, z: 200, altitude, radius: 1e6 }, area, count, out));
      for (let z = area.z0; z < area.z1; z++) for (let x = area.x0; x < area.x1; x++) expect(seen.get(`${x}_${z}`) ?? 0).toBe(loaded.has(`${x}_${z}`) ? 0 : 1);
    }
  });

  it('needs few squares and none beyond the view', () => {
    const none = (): number => 0;
    expect(choosePatches({ x: 0, z: 0, altitude: 2, radius: 1e6 }, area, none, out)).toBeLessThan(500);
    const n = choosePatches({ x: 0, z: 0, altitude: 2, radius: 3000 }, area, none, out);
    for (let i = 0; i < n; i++) {
      const s = out[i * 3 + 2] * TILE_SIZE, x = out[i * 3] * TILE_SIZE, z = out[i * 3 + 1] * TILE_SIZE;
      expect(Math.hypot(Math.max(x, 0, -x - s), Math.max(z, 0, -z - s))).toBeLessThanOrEqual(3000);
    }
  });
});

describe('far surface', () => {
  it('starts on a tile corner and keeps land above and sea below the water', () => {
    const cell = 32, width = 50, height = 40;
    const far: Pick<FarData, 'heights' | 'ground'> = {
      heights: { x: -700, z: -400, cell, width, height, data: Float32Array.from({ length: width * height }, (_, i) => (i % width) - 20) },
      ground: { x: -700, z: -400, cell: 16, width: 100, height: 80, data: Uint8Array.from({ length: 8000 }, (_, i) => groundIndex(i % 100 < 50 ? 'sea' : 'grass')) },
    };
    const s = farSurface(far);
    expect([s.x % TILE_SIZE, s.z % TILE_SIZE, ((s.width - 1) * cell) % TILE_SIZE, ((s.height - 1) * cell) % TILE_SIZE].map(Math.abs)).toEqual([0, 0, 0, 0]);
    for (let i = 0; i < s.width; i++) {
      const y = s.heights[5 * s.width + i], fromCoast = s.x + i * cell - 100;
      expect(Math.sign(y) === Math.sign(fromCoast) || Math.abs(fromCoast) < 8).toBe(true);
      if (Math.abs(fromCoast) > 72) expect(Math.abs(y)).toBeGreaterThan(1.79);
    }
  });

  it('draws a slanting coast as a line, not as a staircase', () => {
    const cell = 32, size = 80, coast = (z: number): number => 900 + z * 0.37;
    const s = farSurface({
      heights: { x: 0, z: 0, cell, width: size + 1, height: size + 1, data: new Float32Array((size + 1) ** 2).fill(4) },
      ground: { x: 0, z: 0, cell: 8, width: size * 4, height: size * 4, data: Uint8Array.from({ length: (size * 4) ** 2 }, (_, i) => groundIndex((i % (size * 4)) * 8 + 4 < coast(Math.floor(i / (size * 4)) * 8 + 4) ? 'sea' : 'grass')) },
    });
    for (let j = 2; j < size - 2; j++) for (let i = 1; i < size - 1; i++) {
      const a = s.heights[j * s.width + i - 1], b = s.heights[j * s.width + i];
      if (a < 0 && b >= 0) expect(Math.abs((i - 1 + a / (a - b)) * cell - coast(j * cell))).toBeLessThan(8);
    }
  });
});

describe('meadow', () => {
  it('tells what grows where the ground is brown, and leaves paving alone', () => {
    const m = new Meadow(noiseImage()), out = new Float32Array(3), at = (id: string, i: number): number[] => (m.meadow(GROUND.findIndex((g) => g.id === id), i * 7.3, i * -3.1, out), [...out]);
    const straw = Array.from({ length: 2000 }, (_, i) => at('scrub', i));
    expect(straw.every((v) => v.every((n) => n >= 0 && n <= 1))).toBe(true);
    expect(straw.filter((v) => v[1]! > 0.5).length).toBeGreaterThan(200);
    expect(straw.filter((v) => v[1]! < 0.05).length).toBeGreaterThan(200);
    expect(at('road', 5).slice(1)).toEqual([0, 0]);
  });
});

describe('slots', () => {
  it('shares, reuses and survives growing', () => {
    const a = new Slots<string>(2);
    const first = a.hold('x');
    expect(first.fresh).toBe(true);
    expect(a.hold('x')).toEqual({ slot: first.slot, fresh: false });
    a.hold('y');
    expect(a.hold('z').slot).toBe(-1);
    const b = new Slots<string>(4, a);
    expect(b.get('x')).toBe(first.slot);
    expect(new Set([b.get('x'), b.get('y'), b.hold('z').slot, b.hold('w').slot]).size).toBe(4);
    b.release('x');
    expect(b.get('x')).toBe(first.slot);
    b.release('x');
    expect(b.get('x')).toBe(-1);
    expect(b.hold('v').slot).toBe(first.slot);
  });
});

describe('tile ground', () => {
  it('draws a tile that comes back before its old data was given up', async () => {
    const heights = new Float32Array(HEIGHT_ROW ** 2).fill(7), ground = new Uint8Array(TILE_SIZE ** 2);
    let painted = 0;
    const jobs = {
      run: () => Promise.resolve({ heights: new Float32Array(HEIGHT_ROW ** 2 * 2).fill(7), normals: new Uint16Array(129 * 129 * 2), tint: paintTile(ground), low: 7, high: 7, slivers: Uint32Array.of(5), count: painted++ }),
      main: (fn: () => void) => Promise.resolve(fn()),
    } as unknown as JobService;
    const terrain = new TileGround({ tiles: 2, near: 1 }, flatTexture(noiseImage(), NOISE_SIZE, NOISE_SIZE, NOISE, 'noise'), lookTable(), { near: uniform(450), mid: uniform(2200), far: { tint: lookTable(), x: 0, z: 0, width: 1, depth: 1 } });
    const view = (level: TileLevel): { view: TileView; drop: () => void } => {
      const off: Array<() => void> = [];
      return { view: { key: '3_4', level, data: { heights, ground }, onDispose: (fn: () => void) => off.push(fn) } as unknown as TileView, drop: () => off.forEach((fn) => fn()) };
    };
    const mid = view('mid'), near = view('near'), again = view('mid');
    await terrain.add(mid.view, jobs);
    expect(terrain.setLevel('3_4', 'mid')).toBe(true);
    await terrain.add(near.view, jobs);
    expect(terrain.usage).toBe('1/2, 1/1');
    expect(terrain.setLevel('3_4', 'far')).toBe(false);
    await terrain.add(again.view, jobs);
    mid.drop();
    near.drop();
    expect(terrain.setLevel('3_4', 'mid')).toBe(true);
    expect(terrain.usage).toBe('1/2, 0/1');
    expect(painted).toBe(1);
    again.drop();
    expect(terrain.setLevel('3_4', 'mid')).toBe(false);
    terrain.dispose();
  });
});
