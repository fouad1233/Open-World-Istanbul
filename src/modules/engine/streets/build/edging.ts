import { GROUND, groundIndex, isLaid, TILE_SIZE } from '@kit/world/index.ts';
import { lookIndex } from '../looks.ts';
import type { MeshWriter } from './buffers.ts';
import { PAINT } from './kerbs.ts';
import { mitres, stations } from './line.ts';
import { BEYOND, isBuilding, isTraffic, LIFT, type Plan } from './plan.ts';
import type { Region } from './region.ts';

/** Kerb of a street and edging stone of a path: height and width in metres. */
const KERB = [0.13, 0.16] as const, STONE = [0.035, 0.09] as const;
/** Metres between two looks along the edge. */
const LOOK = 0.8;
/** Paved yards need no edge, and a trodden track runs out onto the street. */
const OPEN = new Set(['yard', 'track', 'building', 'water', 'sea', 'rail'].map((id) => groundIndex(id as 'yard')));
const atBorder = (x: number, z: number): boolean => x < 0.02 || z < 0.02 || x > TILE_SIZE - 0.02 || z > TILE_SIZE - 0.02;
const GROWS = GROUND.map((_, g) => !isLaid[g] && !OPEN.has(g));

/**
 * Kerbs where a street or a path meets growing ground. The map knows no such kerbs, so only places get them whose district asks for it.
 * They stand outside the polygon, on its right.
 */
export function buildEdging(plan: Plan, region: Region, ground: number, seed: number, out: MeshWriter): void {
  const { relief } = plan, street = isTraffic(ground), [height, width] = street ? KERB : STONE, paint = street ? PAINT.campus : PAINT.none, look = lookIndex('kerb');
  const grows = (x: number, z: number): boolean => x > 0.4 && z > 0.4 && x < TILE_SIZE - 0.4 && z < TILE_SIZE - 0.4 && plan.at(x, z) < 0 && GROWS[plan.ground(x, z)]! && !isBuilding(plan.ground(x, z));
  for (const ring of region) {
    const n = ring.length / 2, side = mitres(ring, true, 1.6);
    let s = 0, last = -1;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, ax = ring[i * 2], az = ring[i * 2 + 1], dx = ring[k * 2] - ax, dz = ring[k * 2 + 1] - az, length = Math.hypot(dx, dz);
      if (length < 1e-4) continue;
      const nx = -dz / length, nz = dx / length, looks = Math.max(1, Math.round(length / LOOK));
      const open = Array.from({ length: looks }, (_, c) => grows(ax + (dx * (c + 0.5)) / looks + nx * BEYOND, az + (dz * (c + 0.5)) / looks + nz * BEYOND));
      const row = (t: number): number => {
        // At the border of the tile the stone runs straight on into the next one.
        const end = t < 1e-6 ? i : t > 1 - 1e-6 ? k : -1, c = end >= 0 && atBorder(ring[end * 2], ring[end * 2 + 1]) ? -1 : end, ox = c < 0 ? nx : side[c * 2], oz = c < 0 ? nz : side[c * 2 + 1], x = ax + dx * t, z = az + dz * t, u = s + t * length;
        const bx = x + ox * width, bz = z + oz * width, foot = relief.height(x, z), top = foot + LIFT + height, back = relief.height(bx, bz);
        const base = out.vertex(x, foot - 0.02, z, -nx, 0.05, -nz, u, -height, look, seed, paint, 205);
        out.vertex(x, top, z, -nx * 0.6, 0.8, -nz * 0.6, u, 0, look, seed, paint, 255);
        out.vertex(bx, top, bz, nx * 0.6, 0.8, nz * 0.6, u, width, look, seed, paint, 255);
        out.vertex(bx, back - 0.05, bz, nx, 0.05, nz, u, width + height, look, seed, paint, 205);
        return base;
      };
      const cap = (a: number, first: boolean): void => {
        out.triangle(a, first ? a + 3 : a + 2, first ? a + 2 : a + 3);
        out.triangle(a, first ? a + 2 : a + 1, first ? a + 1 : a + 2);
      };
      // Every run of open looks becomes one kerb that bends with the ground.
      for (let c = 0; c < looks; c++) {
        if (!open[c]) {
          if (c === 0 && last >= 0) cap(last, false);
          last = -1;
          continue;
        }
        let e = c;
        while (e + 1 < looks && open[e + 1]) e++;
        const from = c / looks, to = (e + 1) / looks, cuts = stations(ax + dx * from, az + dz * from, ax + dx * to, az + dz * to, relief, 0.015).map((t) => from + (to - from) * t);
        let a = c === 0 && last >= 0 ? last : -1;
        if (a < 0) cap((a = row(cuts[0]!)), true);
        for (let q = 1; q < cuts.length; q++) {
          const b = row(cuts[q]!);
          for (const v of [0, 1, 2]) {
            out.triangle(a + v, b + v + 1, b + v);
            out.triangle(a + v, a + v + 1, b + v + 1);
          }
          a = b;
        }
        last = e + 1 === looks ? a : -1;
        if (last < 0) cap(a, false);
        c = e;
      }
      s += length;
    }
    if (last >= 0) out.triangle(last, last + 2, last + 3), out.triangle(last, last + 1, last + 2);
  }
}
