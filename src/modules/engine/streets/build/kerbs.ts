import { hash2 } from '@core/math/index.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import { lookIndex } from '../looks.ts';
import type { MeshWriter } from './buffers.ts';
import { mitres, stations } from './line.ts';
import { BEYOND, isBuilding, isTraffic, LIFT, type Plan, RAISED } from './plan.ts';
import type { Region, Ring } from './region.ts';

/** Width of a kerbstone and how far it stands above its sidewalk. */
const STONE = 0.16, PROUD = 0.012;
/** Painted stripes: none, yellow and black (junction corners), red and white (keep free for the fire brigade), yellow and white (every kerb of a campus). */
export const PAINT = { none: 0, yellow: 1, red: 2, campus: 3 } as const;
const HIDDEN = 0, WALL = 1, KERB = 2;

/** Piece of kerb along a street, for gutters, drains and stains. The street is on the right of a-b. */
export interface KerbLine { ax: number; az: number; bx: number; bz: number; s: number; ground: number }

const onBorder = (a: number, b: number): boolean => (a < 0.02 && b < 0.02) || (a > TILE_SIZE - 0.02 && b > TILE_SIZE - 0.02);

/** What the kerbs of all polygons have in common. */
export interface Kerbs {
  /** Pieces that border a street. */
  lines: KerbLine[];
  /** First vertices of both ends of every kerbstone, two numbers each: `kerbTops` draws them after everything else. */
  tops: number[];
}

/** Upright edges around one raised polygon. */
export function buildKerbs(plan: Plan, region: Region, full: number, seed: number, out: MeshWriter, { lines, tops }: Kerbs): void {
  const { relief } = plan;
  const look = lookIndex(hash2(Math.floor((plan.tile.x + region[0][0]) / 300), Math.floor((plan.tile.z + region[0][1]) / 300), 73) < 0.6 ? 'kerb' : 'kerb-stone');
  for (const ring of region) {
    const n = ring.length / 2, side = mitres(ring, true), paint = stripes(plan, ring);
    // Places along the ring: corner, or a bend of the terrain or a dropped kerb between two corners.
    const px: number[] = [], pz: number[] = [], ox: number[] = [], oz: number[] = [], ps: number[] = [], pp: number[] = [], kind: number[] = [];
    let s = 0;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, ax = ring[i * 2], az = ring[i * 2 + 1], bx = ring[k * 2], bz = ring[k * 2 + 1], length = Math.hypot(bx - ax, bz - az);
      if (length < 1e-4) continue;
      const border = onBorder(ax, bx) || onBorder(az, bz), nx = -(bz - az) / length, nz = (bx - ax) / length;
      const dense = !border && plan.ramps.length > 0 && plan.nearRamp(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
      const cuts = border ? [0, 1] : stations(ax, az, bx, bz, relief, 0.018);
      if (dense) dropStations(plan, cuts, ax, az, bx, bz, length);
      if (!border) for (let c = 1; c < cuts.length; c++) if ((cuts[c] - cuts[c - 1]) * length > 7) cuts.splice(c, 0, (cuts[c] + cuts[c - 1]) / 2);
      for (let c = 0; c + 1 < cuts.length; c++) {
        const t = cuts[c], u = cuts[c + 1], x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        px.push(x), pz.push(z), ps.push(s + t * length), pp.push(paint ? paint[i] : PAINT.none);
        ox.push(t === 0 ? side[i * 2] : nx), oz.push(t === 0 ? side[i * 2 + 1] : nz);
        let type: number = HIDDEN;
        if (!border) {
          const m = (t + u) / 2, mx = ax + (bx - ax) * m, mz = az + (bz - az) * m, g = plan.at(mx + nx * BEYOND, mz + nz * BEYOND);
          if (g >= 0) {
            type = isTraffic(g) ? KERB : RAISED[g] === 0 ? WALL : HIDDEN;
            if (type === KERB) lines.push({ ax: x, az: z, bx: ax + (bx - ax) * u, bz: az + (bz - az) * u, s: s + t * length, ground: g });
          } else if (!isBuilding(plan.ground(mx + nx * 0.8, mz + nz * 0.8))) type = WALL;
        }
        kind.push(type);
      }
      s += length;
    }
    const m = px.length, first = new Int32Array(m + 1).fill(-1), wide = new Uint8Array(m + 1);
    // A corner is written once and shared by both of its pieces; the seam of the ring is written twice for the texture.
    const put = (at: number, stone: boolean): number => {
      if (first[at] >= 0 && (wide[at] || !stone)) return first[at];
      const i = at % m, x = px[i], z = pz[i], l = Math.hypot(ox[i], oz[i]) || 1, nx = ox[i] / l, nz = oz[i] / l, u = at === m ? s : ps[i];
      const ground = relief.height(x, z), top = ground + LIFT + plan.raise(x, z, full), ix = x - ox[i] * STONE, iz = z - oz[i] * STONE;
      const base = out.vertex(x, ground - 0.05, z, nx, 0.05, nz, u, -(top - ground) - 0.05, look, seed, pp[i], 205);
      out.vertex(x, top + PROUD, z, nx * 0.6, 0.8, nz * 0.6, u, 0, look, seed, pp[i], 255);
      if (stone) out.vertex(ix, relief.height(ix, iz) + LIFT + plan.raise(ix, iz, full) + PROUD, iz, 0, 1, 0, u, STONE, look, seed, pp[i], 255);
      first[at] = base;
      wide[at] = stone ? 1 : 0;
      return base;
    };
    for (let i = 0; i < m; i++) {
      if (kind[i] === HIDDEN) continue;
      const stone = kind[i] === KERB, a = put(i, stone), b = put(i + 1, stone);
      out.triangle(a, b, b + 1);
      out.triangle(a, b + 1, a + 1);
      if (stone) tops.push(a, b);
    }
  }
}

/** The stones seen from above: they only repeat the edge of the sidewalk, so they need no collision and nobody misses them far away. */
export function kerbTops({ tops }: Kerbs, out: MeshWriter): void {
  for (let i = 0; i < tops.length; i += 2) {
    const a = tops[i] + 1, b = tops[i + 1] + 1;
    out.triangle(a, b, b + 1);
    out.triangle(a, b + 1, a + 1);
  }
}

/** Adds places every 60 cm where the kerb comes down to a crossing. */
function dropStations(plan: Plan, cuts: number[], ax: number, az: number, bx: number, bz: number, length: number): void {
  const n = Math.ceil(length / 0.6), extra: number[] = [];
  for (let k = 1; k < n; k++) {
    const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, d = 0.6 / length;
    if (plan.raise(x - (bx - ax) * d, z - (bz - az) * d, 1) < 1 || plan.raise(x + (bx - ax) * d, z + (bz - az) * d, 1) < 1) extra.push(t);
  }
  for (const t of extra) if (cuts.every((c) => Math.abs(c - t) * length > 0.15)) cuts.push(t);
  cuts.sort((p, q) => p - q);
}

/** Painted kerbs, one value per corner of the ring; null when the ring stays grey. With restraint: a few corners per quarter. */
function stripes(plan: Plan, ring: Ring): Uint8Array | null {
  const n = ring.length / 2;
  if (plan.paving(ring[0], ring[1])?.kerbs) return new Uint8Array(n).fill(PAINT.campus);
  if (n < 6) return null;
  const at = new Float64Array(n + 1), turn = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n, q = (i + 1) % n;
    const ax = ring[i * 2] - ring[p * 2], az = ring[i * 2 + 1] - ring[p * 2 + 1], bx = ring[q * 2] - ring[i * 2], bz = ring[q * 2 + 1] - ring[i * 2 + 1];
    // Positive where the sidewalk bulges into the junction.
    turn[i] = Math.atan2(az * bx - ax * bz, ax * bx + az * bz);
    at[i + 1] = at[i] + Math.hypot(bx, bz);
  }
  let out: Uint8Array | null = null;
  for (let i = 0; i < n; i++) {
    if (turn[i] < 0.12) continue;
    let sum = 0, last = i;
    for (let k = i; k < Math.min(n, i + 14) && at[k] - at[i] < 9; k++) if (turn[k] > 0) sum += turn[k], last = k;
    if (sum < 0.9 || at[last] - at[i] < 1.2) continue;
    const x = plan.tile.x + ring[i * 2], z = plan.tile.z + ring[i * 2 + 1], r = hash2(Math.round(x / 6), Math.round(z / 6), 74);
    if (r < 0.32) {
      out ??= new Uint8Array(n);
      for (let k = i; k < last; k++) out[k] = r < 0.27 ? PAINT.yellow : PAINT.red;
    }
    i = last;
  }
  return out;
}
