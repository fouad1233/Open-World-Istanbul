import { smallestBox, type BuildingPlan } from '@kit/facade/index.ts';
import { roll } from '@kit/facade/dice.ts';
import type { Frame } from './soup.ts';

export interface RoofSpots {
  homes: boolean;
  /** Along the longer side of the house, at the height of the eaves. */
  frame: Frame;
  /** Smallest rectangle round the house; `null` = too narrow for anything. */
  box: { cx: number; cz: number; width: number; depth: number } | null;
  /** Metres from the nearest edge, negative outside. */
  inside(x: number, z: number): number;
  /** Places on a flat roof, clear of the edge, of the stair hut and of each other. `kind` 0..1 decides what stands there. */
  spots: Array<{ x: number; z: number; k: number; kind: number }>;
  hut: ReturnType<typeof hutOf>;
}

/** Where things stand on a roof; the same from near and from far. */
export function roofSpots(plan: BuildingPlan): RoofSpots {
  const { spec, rings, eaves } = plan, ring = rings[0], seed = spec.seed, homes = !['industrial', 'mall', 'office', 'ottoman'].includes(spec.style);
  const xz = ring.x.flatMap((x, i) => [x, ring.z[i]]), box = smallestBox(xz, 0, ring.x.length), hut = hutOf(plan);
  const f: Frame = { x: box.cx, y: eaves, z: box.cz, tx: box.ux, tz: box.uz, nx: -box.uz, nz: box.ux }, at = (u: number, d: number): [number, number] => [f.x + f.tx * u + f.nx * d, f.z + f.tz * u + f.nz * d];
  const inside = (x: number, z: number): number => {
    let near = Infinity, odd = false;
    for (let i = 0, n = ring.x.length; i < n; i++) {
      const j = (i + 1) % n, ax = ring.x[i], az = ring.z[i], dx = ring.x[j] - ax, dz = ring.z[j] - az, k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      near = Math.min(near, Math.hypot(x - ax - dx * k, z - az - dz * k));
      if (az > z !== az + dz > z && x < ax + (dx * (z - az)) / dz) odd = !odd;
    }
    return odd && !rings.slice(1).some((r) => Math.abs(r.x[0] - x) + Math.abs(r.z[0] - z) < 6) ? near : -near;
  };
  const out: RoofSpots = { homes, frame: f, box: box.depth < 4 ? null : box, inside, spots: [], hut };
  if (!out.box || spec.roof.pitch > 0) return out;

  const taken: Array<[number, number, number]> = hut ? [[hut.x, hut.z, Math.hypot(hut.w, hut.d) / 2 + 0.2]] : [];
  const place = (k: number, r: number): [number, number] | null => {
    for (let t = 0; t < 4; t++) {
      const [x, z] = at((roll(seed, 400 + k * 8 + t) - 0.5) * box.width, (roll(seed, 700 + k * 8 + t) - 0.5) * box.depth);
      if (inside(x, z) < r + 0.35 || taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r)) continue;
      taken.push([x, z, r]);
      return [x, z];
    }
    return null;
  };
  const area = box.width * box.depth, count = Math.min(9, Math.floor(area / 34) + 1);
  for (let k = 0; k < count; k++) {
    const kind = roll(seed, 500 + k), spot = place(k, kind < 0.62 ? 1.1 : 0.6);
    if (spot) out.spots.push({ x: spot[0], z: spot[1], k, kind });
  }
  return out;
}

/** Where the stairs come out onto a flat roof; null when the roof is too small. */
export function hutOf(plan: BuildingPlan): { x: number; z: number; ux: number; uz: number; w: number; d: number; h: number } | null {
  const { spec, rings } = plan, r = rings[0];
  if (spec.roof.pitch > 0 || spec.floors < 3 || rings.length > 1 || r.x.length > 8 || roll(spec.seed, 90) < 0.15) return null;
  let cx = 0, cz = 0;
  for (let i = 0; i < r.x.length; i++) {
    cx += r.x[i] / r.x.length;
    cz += r.z[i] / r.x.length;
  }
  let e = 0, long = 0;
  for (let i = 0; i < r.x.length; i++) {
    const j = (i + 1) % r.x.length, l = Math.hypot(r.x[j] - r.x[i], r.z[j] - r.z[i]);
    if (l > long) {
      long = l;
      e = i;
    }
  }
  const j = (e + 1) % r.x.length, ux = (r.x[j] - r.x[e]) / long, uz = (r.z[j] - r.z[e]) / long;
  // Distance from the middle to the nearest wall limits the size.
  let near = Infinity;
  for (let i = 0; i < r.x.length; i++) {
    const k = (i + 1) % r.x.length, dx = r.x[k] - r.x[i], dz = r.z[k] - r.z[i];
    near = Math.min(near, Math.abs(((cx - r.x[i]) * dz - (cz - r.z[i]) * dx) / (Math.hypot(dx, dz) || 1)));
  }
  if (near < 3) return null;
  const tall = spec.floors > 9 ? 3.4 : 2.5, w = Math.min(near * 1.1, spec.floors > 9 ? 8 : 4.2), side = (roll(spec.seed, 91) - 0.5) * near * 0.5;
  return { x: cx + ux * side, z: cz + uz * side, ux, uz, w, d: Math.min(near, 3.2), h: tall };
}
