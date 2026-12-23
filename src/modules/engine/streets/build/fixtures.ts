/** What years of use leave on a street: dirty gutters, drains, manhole covers, trenches that were closed again, stains. */
import { hash2 } from '@core/math/index.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import type { MeshWriter } from './buffers.ts';
import type { KerbLine } from './kerbs.ts';
import { MARK } from './mark-kinds.ts';
import type { MarkWriter } from './marks.ts';
import { isAsphalt, isTraffic, LIFT, PAINT_LIFT, type Plan } from './plan.ts';

const GUTTER = 0.5;
/** Kerbs follow the ground a little less closely than paint does. */
const GUTTER_LIFT = LIFT + PAINT_LIFT + 0.004;
/** Metres of kerb per drain. */
const DRAIN = 26;

/** Dirt along the kerb. Follows the pieces of the kerb, which are already cut to the terrain. */
export function buildGutters(plan: Plan, kerbs: readonly KerbLine[], out: MeshWriter): void {
  const { relief } = plan, n = [0, 1, 0];
  let lastX = NaN, lastZ = NaN, last = -1;
  for (const k of kerbs) {
    const l = Math.hypot(k.bx - k.ax, k.bz - k.az);
    if (l < 0.02) continue;
    const rx = -(k.bz - k.az) / l, rz = (k.bx - k.ax) / l;
    const put = (x: number, z: number, s: number): number => {
      relief.normal(x, z, n);
      const a = out.vertex(x, relief.height(x, z) + GUTTER_LIFT, z, n[0], n[1], n[2], s, 0, MARK.gutter, GUTTER * 50, 0, 255);
      const ox = x + rx * GUTTER, oz = z + rz * GUTTER;
      out.vertex(ox, relief.height(ox, oz) + GUTTER_LIFT, oz, n[0], n[1], n[2], s, GUTTER, MARK.gutter, GUTTER * 50, 0, 255);
      return a;
    };
    const a = lastX === k.ax && lastZ === k.az ? last : put(k.ax, k.az, k.s), b = put(k.bx, k.bz, k.s + l);
    // Right of a-b, seen from above.
    out.triangle(a, a + 1, b + 1);
    out.triangle(a, b + 1, b);
    lastX = k.bx, lastZ = k.bz, last = b;
  }
}

export function buildFixtures(plan: Plan, kerbs: readonly KerbLine[], marks: MarkWriter): void {
  const { x: wx, z: wz } = plan.tile, long = kerbs.filter((k) => Math.hypot(k.bx - k.ax, k.bz - k.az) > 1.2);
  for (const k of long) {
    const l = Math.hypot(k.bx - k.ax, k.bz - k.az), dx = (k.bx - k.ax) / l, dz = (k.bz - k.az) / l, t = l / 2, x = k.ax + dx * t, z = k.az + dz * t;
    if (Math.floor((k.s + t) / DRAIN) !== Math.floor((k.s + t + Math.min(l, 6)) / DRAIN) && !plan.nearRamp(x, z, x, z)) marks.rect(x - dz * 0.27, z + dx * 0.27, dx, dz, 0.4, { kind: MARK.drain, half: 0.21, seed: hash2(x | 0, z | 0, 81), amount: 0.4 / 25 });
  }

  const free = (x: number, z: number, dx: number, dz: number, l: number, w: number, test: (g: number) => boolean): boolean => {
    for (const [u, v] of [[0, 0], [-l, -w], [l, -w], [l, w], [-l, w], [-l / 2, 0], [l / 2, 0]]) if (!test(plan.at(x + dx * u - dz * v, z + dz * u + dx * v))) return false;
    return true;
  };
  const CELL = 11, first = [Math.ceil(wx / CELL), Math.ceil(wz / CELL)], count = Math.floor(TILE_SIZE / CELL);
  for (let j = 0; j < count; j++) for (let i = 0; i < count; i++) {
    const gx = first[0] + i, gz = first[1] + j, h = (salt: number): number => hash2(gx, gz, salt);
    const x = (gx + h(82)) * CELL - wx, z = (gz + h(83)) * CELL - wz, g = plan.at(x, z);
    if (g < 0 || !isTraffic(g)) continue;
    const pick = h(84), [dx, dz] = along(long, x, z), seed = h(85);
    if (pick < 0.16) {
      if (free(x, z, dx, dz, 0.7, 0.7, isTraffic)) marks.rect(x, z, dx, dz, 0.46, { kind: MARK.manhole, half: 0.46, seed, amount: 0.46 / 25 });
    } else if (pick < 0.44 && isAsphalt(g)) {
      // Trenches of water and gas pipes: along the street, or narrow ones across it.
      const across = h(86) < 0.3, l = across ? 1.6 + 2.5 * h(87) : 1.2 + 5.5 * h(87), w = across ? 0.3 + 0.25 * h(88) : 0.4 + 0.9 * h(88), [ax, az] = across ? [-dz, dx] : [dx, dz];
      if (free(x, z, ax, az, l, w, isAsphalt)) marks.rect(x, z, ax, az, l, { kind: MARK.patch, half: w, seed, amount: l / 25 });
    } else if (pick < 0.6 && isAsphalt(g)) {
      const l = 3 + 8 * h(87);
      if (free(x, z, dx, dz, l, 0.3, isAsphalt)) marks.rect(x, z, dx, dz, l, { kind: MARK.seal, half: 0.3, seed, amount: l / 25 });
    } else if (pick < 0.78) {
      const r = 0.25 + 0.55 * h(87);
      if (free(x, z, dx, dz, r, r, isTraffic)) marks.rect(x, z, dx, dz, r * 1.3, { kind: MARK.stain, half: r, seed, amount: (r * 1.3) / 25 });
    }
  }
}

/** Direction of the nearest kerb: what is laid in a street follows it. */
function along(kerbs: readonly KerbLine[], x: number, z: number): [number, number] {
  let best = 900, dx = 1, dz = 0;
  for (const k of kerbs) {
    const px = (k.ax + k.bx) / 2 - x, pz = (k.az + k.bz) / 2 - z, d = px * px + pz * pz;
    if (d < best) best = d, dx = k.bx - k.ax, dz = k.bz - k.az;
  }
  const l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}
