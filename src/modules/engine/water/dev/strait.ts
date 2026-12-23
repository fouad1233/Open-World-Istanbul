/** An invented strait for the water playground: quay in the west, beach in the east, a creek, hills, houses, a bridge. */
import type { FarData, TileData, TileDeck, TileKey } from '@contracts';
import { hash2, smoothstep } from '@core/math/index.ts';
import { groundIndex, HEIGHT_ROW } from '@kit/world/index.ts';

const noise = (x: number, z: number, s: number): number => {
  const i = Math.floor(x), j = Math.floor(z), u = smoothstep(0, 1, x - i), v = smoothstep(0, 1, z - j);
  const a = hash2(i, j, s), b = hash2(i + 1, j, s), c = hash2(i, j + 1, s), d = hash2(i + 1, j + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

/** Metres inland, negative in the water. The strait runs from north to south around x = 0. */
export function inland(x: number, z: number): number {
  const middle = 260 * Math.sin(z / 1400), half = 480 + 120 * Math.sin(z / 830 + 1) + smoothstep(2600, 6000, z) * 9000;
  const strait = Math.abs(x - middle) - half;
  const creek = Math.max(Math.abs(z - 900 - 120 * Math.sin(x / 500)) - 130, -2600 - x);
  return Math.min(strait, x < 0 ? creek : Infinity);
}

/** Where the wall of the western quay stands. */
export function quayX(z: number): number {
  let x = -900;
  while (inland(x, z) > 0.4) x += 0.5;
  return x;
}

/** The east side has a beach between z = -350 and 350. */
export const isBeach = (x: number, z: number): boolean => x > 0 && Math.abs(z) < 350;

export function groundHeight(x: number, z: number): number {
  const d = inland(x, z);
  if (isBeach(x, z) && d < 60) return Math.max(-45, d < 0 ? d * 0.09 : d * 0.06);
  if (d < 0) return -Math.min(60, 1.8 + 6 * (1 - Math.exp(d / 14)) - d * 0.1);
  return 1.25 + 95 * smoothstep(30, 900, d) * (0.35 + noise(x / 420, z / 420, 1)) + 3 * smoothstep(10, 60, d) * noise(x / 40, z / 40, 2);
}

/** Bridge across the strait at z = -900, deck at 64 m. */
export const BRIDGE_Z = -900;
export const BRIDGE_PIERS = [[-300, BRIDGE_Z - 14], [-300, BRIDGE_Z + 14], [230, BRIDGE_Z - 14], [230, BRIDGE_Z + 14]] as const;

export function buildings(): FarData['buildings'] {
  const xz: number[] = [], y: number[] = [], height: number[] = [], width: number[] = [], depth: number[] = [];
  for (let j = -220; j < 220; j++) for (let i = -130; i < 130; i++) {
    const x = i * 23 + hash2(i, j, 3) * 8, z = j * 23 + hash2(i, j, 4) * 8, d = inland(x, z);
    if (d < 22 || d > 1100 || isBeach(x, z) && d < 90 || hash2(Math.floor(i / 9), Math.floor(j / 7), 9) < 0.3) continue;
    xz.push(x, z);
    y.push(groundHeight(x, z) - 1);
    height.push(9 + 14 * hash2(i, j, 5) ** 2 + (hash2(i, j, 6) > 0.985 ? 40 : 0));
    width.push(12 + 8 * hash2(i, j, 7));
    depth.push(11 + 8 * hash2(i, j, 8));
  }
  const n = y.length, f = (a: number[]): Float32Array => Float32Array.from(a);
  return {
    count: n, tiles: [], start: new Uint32Array(1), xz: f(xz), yaw: new Float32Array(n), width: f(width), depth: f(depth), y: f(y), height: f(height),
    kind: new Uint8Array(n), neighbourhood: new Uint16Array(n), osm: new Float64Array(n),
  };
}

export function farHeights(): FarData['heights'] {
  const width = 380, height = 460, cell = 32, x = -5600, z = -6000, data = new Float32Array(width * height);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) data[j * width + i] = groundHeight(x + i * cell, z + j * cell);
  return { cell, width, height, x, z, data };
}

const EMPTY = { count: 0, polyStart: new Uint32Array(1), ringStart: new Uint32Array(1), xz: new Float32Array(0) };

export function tileData(tx: number, tz: number): TileData {
  const x0 = tx * 512, z0 = tz * 512, heights = new Float32Array(HEIGHT_ROW * HEIGHT_ROW), ground = new Uint8Array(512 * 512);
  for (let j = 0; j < HEIGHT_ROW; j++) for (let i = 0; i < HEIGHT_ROW; i++) heights[j * HEIGHT_ROW + i] = groundHeight(x0 + (i - 1) * 4, z0 + (j - 1) * 4);
  const sea = groundIndex('sea'), sand = groundIndex('sand'), grass = groundIndex('grass'), quay = groundIndex('quay');
  for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) {
    const x = x0 + i + 0.5, z = z0 + j + 0.5, d = inland(x, z);
    ground[j * 512 + i] = d < 0 ? sea : isBeach(x, z) && d < 60 ? sand : d < 12 ? quay : grass;
  }
  const piers = BRIDGE_PIERS.filter(([x, z]) => Math.floor(x / 512) === tx && Math.floor(z / 512) === tz).flatMap(([x, z]) => [x - x0, z - z0, 0, 0, 12]);
  // A lake in the park on the western hill.
  const pond: number[] = [];
  if (tx === -2 && tz === -1) for (let k = 0; k < 40; k++) pond.push(256 + Math.sin(k / 40 * 6.283) * (60 + 12 * Math.sin(k)), 256 + Math.cos(k / 40 * 6.283) * 38);
  const lake = pond.length ? { count: 1, polyStart: Uint32Array.of(0, 1), ringStart: Uint32Array.of(0, 40), xz: Float32Array.from(pond), level: Float32Array.of(groundHeight(x0 + 256, z0 + 256) + 6) } : { ...EMPTY, level: new Float32Array(0) };
  return { key: `${tx}_${tz}`, tx, tz, x: x0, z: z0, heights, ground, decks: piers.length ? [{ piers: Float32Array.from(piers) } as TileDeck] : [], ponds: lake } as unknown as TileData;
}

export const tileKey = (tx: number, tz: number): TileKey => `${tx}_${tz}`;
