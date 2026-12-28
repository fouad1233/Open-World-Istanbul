import type { BuildingPlan } from '@kit/facade/index.ts';
import { shade } from '@kit/facade/dice.ts';
import type { Soup } from './soup.ts';
import { lid } from './roof.ts';

/** Petrol stations and shelters are low: a small roof mapped with storeys would hover far over its users. */
const SMALL = 600, TALLEST = 5.5, THICK = 0.45;

/** Open roof on posts: petrol station, market, bus shelter. */
export function buildCanopy(s: Soup, plan: BuildingPlan): void {
  const ring = plan.rings[0];
  if (!ring) return;
  const n = ring.x.length, y = canopyHeight(plan);
  // Only a slab: no stair hut and no roof equipment, but a ceiling for who stands under it.
  s.paint('metal-painted', 0xd9d9d4);
  lid(s, plan.rings, y - 0.12);
  s.paint('metal-painted', 0xbfc2bf, 0.7);
  lid(s, plan.rings, y - THICK, -1);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, dx = ring.x[j] - ring.x[i], dz = ring.z[j] - ring.z[i], l = Math.hypot(dx, dz);
    if (l < 0.4) continue;
    const f = { x: ring.x[i], y: 0, z: ring.z[i], tx: dx / l, tz: dz / l, nx: -dz / l, nz: dx / l };
    s.frame(f).paint('metal-painted', shade(plan.spec.trim, 0.95)).box(0, l, y - THICK, y, -0.05, 0, 1 | 2 | 32);
    s.paint('steel', 0x9aa0a4).box(0.35, 0.55, plan.base - 0.6, y - 0.4, -0.55, -0.35, 15);
  }
}

/** Top of a canopy: as mapped, except that small ones on the ground stay near head height. */
export function canopyHeight(plan: BuildingPlan): number {
  const ring = plan.rings[0]!, n = ring.x.length;
  if (plan.foot > plan.base) return plan.eaves;
  let twice = 0;
  for (let i = 0; i < n; i++) twice += ring.x[i]! * ring.z[(i + 1) % n]! - ring.x[(i + 1) % n]! * ring.z[i]!;
  return Math.abs(twice) / 2 < SMALL ? Math.min(plan.eaves, plan.base + TALLEST) : plan.eaves;
}
