/**
 * An invented Istanbul for development and tests: the real coastline in a few strokes, hills, a street grid,
 * houses, parks, one bridge. Everything is a pure function of the position, so tiles fit together.
 */
import { hash2, smoothstep } from '@core/math/index.ts';
import { groundIndex, TILE_SIZE } from '@kit/world/index.ts';

type Line = ReadonlyArray<readonly [number, number, number]>;

/** x, z, half width in world metres, traced from latitude and longitude. */
const BOSPHORUS: Line = [[1500, 2600, 900], [1934, 222, 750], [2691, -1777, 650], [4962, -2832, 520], [6476, -5997, 420], [7275, -7907, 380], [7570, -10217, 600], [7149, -15548, 900]];
const GOLDEN_HORN: Line = [[1300, 0, 420], [-168, 0, 230], [-925, -666, 210], [-2103, -1777, 220], [-2607, -3110, 180], [-2523, -3998, 120]];
/** z of the Marmara coast by x. */
const MARMARA = [[-20000, 6600], [-12616, 7219], [-8831, 5330], [-5888, 4442], [-3785, 2776], [-1682, 2000], [841, 1555], [1500, 500], [2900, 500], [3364, 2443], [4205, 4664], [5047, 5775], [7149, 6663], [10093, 7774], [13037, 11105], [20000, 15900]] as const;
const ISLANDS = [[12196, 17768, 1700], [10514, 15880, 900], [7570, 15548, 650], [6308, 12216, 550]] as const;

/** The coast sampled every `step` metres and interpolated: far cheaper where a whole area is needed. */
export function shoreGrid(x: number, z: number, step: number, columns: number, rows: number): (x: number, z: number) => number {
  const row = columns + 1, d = new Float32Array(row * (rows + 1)).map((_, k) => shore(x + (k % row) * step, z + Math.floor(k / row) * step));
  return (px, pz) => {
    const gx = Math.min(Math.max((px - x) / step, 0), columns - 0.001), gz = Math.min(Math.max((pz - z) / step, 0), rows - 0.001);
    const i = Math.floor(gx), j = Math.floor(gz), k = j * row + i, u = gx - i, v = gz - j;
    return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + row] * (1 - u) + d[k + row + 1] * u) * v;
  };
}

function noise(x: number, z: number, salt: number): number {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(i, j, salt), b = hash2(i + 1, j, salt), c = hash2(i, j + 1, salt), d = hash2(i + 1, j + 1, salt);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Distance to the bank of a channel, negative in the water. */
function bank(line: Line, x: number, z: number): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, az, aw] = line[i - 1], [bx, bz, bw] = line[i];
    const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - aw - (bw - aw) * t);
  }
  return best;
}

/** Metres inland, negative at sea. */
export function shore(x: number, z: number): number {
  let k = 1;
  while (k < MARMARA.length - 1 && x > MARMARA[k][0]) k++;
  const [ax, az] = MARMARA[k - 1], [bx, bz] = MARMARA[k];
  const slope = (bz - az) / (bx - ax);
  const south = (az + slope * (x - ax) - z) / Math.hypot(1, slope);
  let d = Math.min(south, bank(BOSPHORUS, x, z), bank(GOLDEN_HORN, x, z));
  for (const [ix, iz, r] of ISLANDS) d = Math.max(d, r - Math.hypot(x - ix, z - iz));
  return d + (noise(x / 180, z / 180, 1) - 0.5) * 60 * smoothstep(20, 400, Math.abs(d));
}

/** `d` = metres inland when the caller knows them already. */
export function height(x: number, z: number, d = shore(x, z)): number {
  if (d < 0) return Math.max(-38, d * 0.07 - 1.6);
  const hill = 0.45 * noise(x / 1900, z / 1900, 2) + 0.4 * noise(x / 760, z / 760, 3) + 0.15 * noise(x / 240, z / 240, 4);
  return 1.5 + 170 * hill * hill * smoothstep(20, 900, d) + 14 * smoothstep(5, 260, d) * noise(x / 420, z / 420, 5);
}

/* The street grid: lines every BLOCK metres; one avenue per tile and direction. */
export const BLOCK_X = 128, BLOCK_Z = 64, WALK = 2.5;
export const streetHalf = (line: number, perTile: number): number => (((line % perTile) + perTile) % perTile === 0 ? 7 : 3.5);

export type BlockKind = 'sea' | 'houses' | 'towers' | 'park' | 'plaza' | 'forest' | 'scrub';

const kinds = new Map<number, BlockKind>();

/** What stands between four streets; i and j count blocks from the origin. */
export function blockKind(i: number, j: number): BlockKind {
  const key = (i + 4096) * 8192 + j + 4096;
  let kind = kinds.get(key);
  if (!kind) kinds.set(key, (kind = decideKind(i, j)));
  return kind;
}

function decideKind(i: number, j: number): BlockKind {
  const x = (i + 0.5) * BLOCK_X, z = (j + 0.5) * BLOCK_Z, d = shore(x, z);
  if (d < 75) return d < -60 ? 'sea' : 'scrub';
  const urban = 0.6 * noise(x / 2600, z / 2600, 6) + 0.4 * noise(x / 700, z / 700, 7) + 0.25 * smoothstep(9000, 1500, Math.hypot(x, z)) - 0.1 * smoothstep(6000, 14000, Math.hypot(x, z + 2000));
  if (urban < 0.42) return noise(x / 900, z / 900, 8) > 0.42 ? 'forest' : 'scrub';
  const r = hash2(i, j, 9);
  return r < 0.07 ? 'park' : r < 0.1 ? 'plaza' : r < 0.17 && urban > 0.62 ? 'towers' : 'houses';
}

/** Streets exist beside every block that is built. */
export const builtBlock = (kind: BlockKind): boolean => kind !== 'sea' && kind !== 'forest' && kind !== 'scrub';

const G = {
  sea: groundIndex('sea'), quay: groundIndex('quay'), sand: groundIndex('sand'), yard: groundIndex('yard'), building: groundIndex('building'), road: groundIndex('road'), sidewalk: groundIndex('sidewalk'),
  park: groundIndex('park'), plaza: groundIndex('plaza'), forest: groundIndex('forest'), scrub: groundIndex('scrub'), grass: groundIndex('grass'), farmland: groundIndex('farmland'), path: groundIndex('path'),
};
export { G as GROUND_OF };

export interface Strip { from: number; to: number; kind: 'road' | 'sidewalk' | 'block'; line: number }

/** Cuts one tile side into road, sidewalk and block strips; positions are tile-local. */
export function strips(tileStart: number, block: number): Strip[] {
  const perTile = TILE_SIZE / block, first = tileStart / block, out: Strip[] = [];
  for (let k = 0; k <= perTile; k++) {
    const line = first + k, at = k * block, h = streetHalf(line, perTile), next = streetHalf(line + 1, perTile);
    out.push({ from: Math.max(0, at - h - WALK), to: at - h, kind: 'sidewalk', line }, { from: Math.max(0, at - h), to: Math.min(TILE_SIZE, at + h), kind: 'road', line });
    if (k < perTile) out.push({ from: at + h, to: at + h + WALK, kind: 'sidewalk', line }, { from: at + h + WALK, to: at + block - next - WALK, kind: 'block', line });
  }
  return out.filter((s) => s.to > s.from);
}

export interface House { x: number; z: number; w: number; d: number; north: boolean; first: boolean; last: boolean; levels: number; osm: number }

/** Two rows of houses back to back along the east-west streets, or a few towers. Tile-local corner and size. */
export function houses(tx: number, tz: number): House[] {
  const out: House[] = [], nx = TILE_SIZE / BLOCK_X, nz = TILE_SIZE / BLOCK_Z;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const bi = tx * nx + i, bj = tz * nz + j, kind = blockKind(bi, bj);
    if (kind !== 'houses' && kind !== 'towers') continue;
    const x0 = i * BLOCK_X + streetHalf(bi, nx) + WALK, x1 = (i + 1) * BLOCK_X - streetHalf(bi + 1, nx) - WALK;
    const z0 = j * BLOCK_Z + streetHalf(bj, nz) + WALK, z1 = (j + 1) * BLOCK_Z - streetHalf(bj + 1, nz) - WALK;
    const osm = 1e6 + ((tx + 64) * 128 + tz + 64) * 2048 + (j * nx + i) * 32;
    let n = 0;
    if (kind === 'towers') {
      for (let k = 0; k < 3; k++) out.push({ x: x0 + 8 + k * 36, z: (z0 + z1) / 2 - 13, w: 26, d: 26, north: false, first: true, last: true, levels: 14 + Math.floor(hash2(bi, bj, 20 + k) * 24), osm: osm + n++ });
      continue;
    }
    for (const north of [true, false]) {
      let x = x0;
      while (x < x1 - 8) {
        let w = 9 + Math.floor(hash2(bi * 40 + n, bj, 10) * 7);
        if (x + w > x1 - 8) w = x1 - x;
        const d = 12 + Math.floor(hash2(bi * 40 + n, bj, 11) * 4);
        out.push({ x, z: north ? z0 : z1 - d, w, d, north, first: x === x0, last: x + w >= x1 - 8, levels: 2 + Math.floor(hash2(bi * 40 + n, bj, 12) * 5), osm: osm + n++ });
        x += w;
      }
    }
  }
  return out;
}

/** The bridge at Ortaköy: straight, west to east. */
export const BRIDGE = { z: -2832, x0: 4100, x1: 5830, half: 16.5, y: 64, thickness: 3, osm: 777 } as const;

export const NEIGHBOURHOODS = [
  { municipality: '', name: '' }, { municipality: 'Beyoğlu', name: 'Cihangir Mahallesi' }, { municipality: 'Fatih', name: 'Sultan Ahmet Mahallesi' }, { municipality: 'Beşiktaş', name: 'Ortaköy Mahallesi' },
  { municipality: 'Üsküdar', name: 'Kuzguncuk Mahallesi' }, { municipality: 'Kadıköy', name: 'Caferağa Mahallesi' }, { municipality: 'Şişli', name: 'Harbiye Mahallesi' }, { municipality: 'Fatih', name: 'Balat Mahallesi' },
];
const CENTRES = [[0, 0], [700, -900], [250, 1600], [4300, -3100], [4500, -1200], [4000, 4000], [1000, -3200], [-2300, -1300]];

export function neighbourhood(x: number, z: number, d = shore(x, z)): number {
  if (d < 0) return 0;
  let best = 1;
  for (let i = 2; i < CENTRES.length; i++) if (Math.hypot(CENTRES[i][0] - x, CENTRES[i][1] - z) < Math.hypot(CENTRES[best][0] - x, CENTRES[best][1] - z)) best = i;
  return best;
}
