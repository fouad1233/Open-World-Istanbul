import { LOOKS, lookOf } from '../looks.ts';
import { GROUND } from '@kit/world/index.ts';
import type { MeshWriter } from './buffers.ts';
import { mitres, stations } from './line.ts';
import { MARK } from './mark-kinds.ts';
import { BEYOND, isAsphalt, isBuilding, LIFT, PAINT_LIFT, type Plan } from './plan.ts';
import type { Region } from './region.ts';

/** Metres that the dust reaches over the asphalt and away from it. */
const IN = 0.25, OUT = 1.15;
const NATURAL = GROUND.map((g) => LOOKS[lookOf(g.id, 1, 0, 0)] === undefined);

/**
 * Dust, gravel and trodden earth where asphalt ends without a kerb. Hides that the terrain beside the crisp edge
 * knows the road only in squares of one metre.
 */
export function buildVerges(plan: Plan, region: Region, out: MeshWriter): void {
  const { relief } = plan, normal = [0, 1, 0];
  for (const ring of region) {
    const n = ring.length / 2, side = mitres(ring, true, 1.5);
    let s = 0, last = -1;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, ax = ring[i * 2], az = ring[i * 2 + 1], dx = ring[k * 2] - ax, dz = ring[k * 2 + 1] - az, length = Math.hypot(dx, dz);
      if (length < 1e-3) continue;
      const nx = -dz / length, nz = dx / length, cuts = stations(ax, az, ax + dx, az + dz, relief, 0.02);
      const row = (t: number): number => {
        const c = t === 0 ? i : t === 1 ? k : -1, ox = c < 0 ? nx : side[c * 2], oz = c < 0 ? nz : side[c * 2 + 1], x = ax + dx * t, z = az + dz * t;
        let first = -1;
        for (const v of [-IN, OUT]) {
          const px = x + ox * v, pz = z + oz * v;
          relief.normal(px, pz, normal);
          const id = out.vertex(px, relief.height(px, pz) + LIFT + PAINT_LIFT + 0.008, pz, normal[0], normal[1], normal[2], s + t * length, v, MARK.verge, OUT * 50, 0, 255);
          if (first < 0) first = id;
        }
        return first;
      };
      for (let c = 0; c + 1 < cuts.length; c++) {
        const m = (cuts[c] + cuts[c + 1]) / 2, x = ax + dx * m, z = az + dz * m, g = plan.at(x + nx * BEYOND, z + nz * BEYOND);
        // The dust of two lanes would meet in a strip between them and look like sand; the terrain paves such strips.
        const strip = [1.2, 2, 2.8].some((d) => isAsphalt(plan.at(x + nx * d, z + nz * d)));
        const bare = !strip && x > 0.05 && z > 0.05 && x < 511.95 && z < 511.95 && (g >= 0 ? NATURAL[g] : !isBuilding(plan.ground(x + nx * 0.8, z + nz * 0.8)));
        if (!bare) {
          last = -1;
          continue;
        }
        const a = last >= 0 ? last : row(cuts[c]), b = row(cuts[c + 1]);
        // The outer side is on the right of a-b.
        out.triangle(a, a + 1, b + 1);
        out.triangle(a, b + 1, b);
        last = b;
      }
      s += length;
    }
  }
}
