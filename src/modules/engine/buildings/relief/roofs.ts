import type { BuildingPlan } from '@kit/facade/index.ts';
import { roll, shade } from '@kit/facade/dice.ts';
import { roofSpots } from '../shell/roof-spots.ts';
import { SIDE, type Frame } from '../shell/soup.ts';
import type { ReliefOut } from './walls.ts';
import { airConditioner, chimney, dish, laundry, solarHeater, waterTank } from './things.ts';

/** Equipment of one roof. */
export function roofRelief(o: ReliefOut, plan: BuildingPlan): void {
  const { spec, rings, eaves } = plan, ring = rings[0];
  if (!ring || spec.style === 'glass-tower') return;
  const { homes, frame: f, box, inside, spots, hut } = roofSpots(plan), seed = spec.seed;
  if (!box) return;
  const at = (u: number, d: number): [number, number] => [f.x + f.tx * u + f.nx * d, f.z + f.tz * u + f.nz * d];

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

  for (const { x, z, k, kind: r } of spots) {
    const g: Frame = { ...f, x, z };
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
