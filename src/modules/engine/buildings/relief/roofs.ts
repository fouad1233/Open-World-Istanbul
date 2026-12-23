import { smallestBox, type BuildingPlan } from '@kit/facade/index.ts';
import { roll, shade } from '@kit/facade/dice.ts';
import { hutOf } from '../shell/roof.ts';
import { SIDE, type Frame } from '../shell/soup.ts';
import type { ReliefOut } from './walls.ts';
import { airConditioner, chimney, dish, laundry, solarHeater, waterTank } from './things.ts';

/** Equipment of one roof. */
export function roofRelief(o: ReliefOut, plan: BuildingPlan): void {
  const { spec, rings, eaves } = plan, ring = rings[0];
  if (!ring || spec.style === 'glass-tower') return;
  const xz = ring.x.flatMap((x, i) => [x, ring.z[i]]), box = smallestBox(xz, 0, ring.x.length), seed = spec.seed, homes = !['industrial', 'mall', 'office', 'ottoman'].includes(spec.style);
  if (box.depth < 4) return;
  const f: Frame = { x: box.cx, y: eaves, z: box.cz, tx: box.ux, tz: box.uz, nx: -box.uz, nz: box.ux }, at = (u: number, d: number): [number, number] => [f.x + f.tx * u + f.nx * d, f.z + f.tz * u + f.nz * d];
  /** Metres from the nearest edge, negative outside. */
  const inside = (x: number, z: number): number => {
    let near = Infinity, odd = false;
    for (let i = 0, n = ring.x.length; i < n; i++) {
      const j = (i + 1) % n, ax = ring.x[i], az = ring.z[i], dx = ring.x[j] - ax, dz = ring.z[j] - az, k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      near = Math.min(near, Math.hypot(x - ax - dx * k, z - az - dz * k));
      if (az > z !== az + dz > z && x < ax + (dx * (z - az)) / dz) odd = !odd;
    }
    return odd && !rings.slice(1).some((r) => Math.abs(r.x[0] - x) + Math.abs(r.z[0] - z) < 6) ? near : -near;
  };

  if (spec.roof.pitch > 0) {
    const n = homes ? 1 + Math.floor(roll(seed, 70) * 2.4) : 0;
    for (let k = 0; k < n; k++) {
      const u = (roll(seed, 71 + k) - 0.5) * box.width * 0.7, d = (roll(seed, 75 + k) - 0.5) * box.depth * 0.55, room = inside(...at(u, d));
      if (room < 0.8) continue;
      const roofY = Math.min(room, 4.4 / spec.roof.pitch) * spec.roof.pitch;
      chimney(o.main, f, u, d, Math.max(0, roofY - 0.7), roofY + 0.75 + roll(seed, 79 + k) * 0.6, seed + k, spec.wall);
      if (roll(seed, 83 + k) < 0.6) {
        const [x, z] = at(u + 0.5, d + 0.45);
        dish(o.fine, x, eaves + roofY + 0.9, z, 0.42, seed + k);
      }
    }
    return;
  }

  // A flat roof: tanks, collectors, dishes, washing. Everything keeps clear of the edge, of the stair hut and of each other.
  const hut = hutOf(plan), taken: Array<[number, number, number]> = hut ? [[hut.x, hut.z, Math.hypot(hut.w, hut.d) / 2 + 0.2]] : [];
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
    const r = roll(seed, 500 + k), spot = place(k, r < 0.62 ? 1.1 : 0.6);
    if (!spot) continue;
    const [x, z] = spot, g: Frame = { ...f, x, z };
    if (homes && r < 0.24) waterTank(o.main, g, 0, 0, seed + k);
    else if (homes && r < 0.44) solarHeater(o.main, x, eaves, z);
    else if (homes && r < 0.62) dish(o.main, x, eaves + 0.75, z, 0.45, seed + k);
    else if (homes && r < 0.72) laundry(o.fine, g, -1.4, 1.4, 1.7, 0, seed + k);
    else if (r < 0.86) chimney(o.main, g, 0, 0, 0, 1 + roll(seed, 520 + k), seed + k, spec.wall);
    else if (homes) airConditioner(o.main, { ...g, y: eaves + 0.1 }, 0, 0, seed + k);
    else o.main.paint('metal-painted', 0xb5b8b6).frame(g).box(-1, 1, 0, 1.3, -0.7, 0.7, 31);
  }
  if (hut && homes && roll(seed, 530) < 0.6) dish(o.main, hut.x, eaves + hut.h + 0.8, hut.z, 0.5, seed);
  // Columns waiting for the next storey.
  if (spec.style === 'informal' && spec.wear > 0.3) for (let i = 0; i < ring.x.length; i++) {
    const g: Frame = { ...f, x: ring.x[i] + (box.cx - ring.x[i]) * 0.04, z: ring.z[i] + (box.cz - ring.z[i]) * 0.04 };
    o.main.paint('concrete', 0x9b978d).frame(g).box(-0.15, 0.15, 0, spec.parapet + 0.45, -0.15, 0.15, 31);
    for (const [a, b] of [[-0.1, -0.1], [0.1, -0.1], [0.1, 0.1], [-0.1, 0.1]]) o.fine.paint('rust', 0x7a4a32).frame(g).box(a - 0.01, a + 0.01, spec.parapet + 0.4, spec.parapet + 1.15 + roll(seed, i) * 0.3, b - 0.01, b + 0.01, SIDE.front | SIDE.back | SIDE.left | SIDE.right);
  }
}
