import type { BuildingPlan } from '@kit/facade/index.ts';
import { shade } from '@kit/facade/dice.ts';
import type { Soup } from './soup.ts';
import { buildRoof } from './roof.ts';


/** Open roof on posts: petrol station, market, bus shelter. */
export function buildCanopy(s: Soup, plan: BuildingPlan): void {
  const ring = plan.rings[0];
  if (!ring) return;
  const n = ring.x.length, y = plan.eaves;
  buildRoof(s, { ...plan, plates: [], spec: { ...plan.spec, parapet: 0, floors: 1, roof: { ...plan.spec.roof, pitch: 0, mat: 'metal-painted', color: 0xd9d9d4 } } }, false);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, dx = ring.x[j] - ring.x[i], dz = ring.z[j] - ring.z[i], l = Math.hypot(dx, dz);
    if (l < 0.4) continue;
    const f = { x: ring.x[i], y: 0, z: ring.z[i], tx: dx / l, tz: dz / l, nx: -dz / l, nz: dx / l };
    s.frame(f).paint('metal-painted', shade(plan.spec.trim, 0.95)).box(0, l, y - 0.45, y, -0.05, 0, 1 | 2 | 32);
    s.paint('steel', 0x9aa0a4).box(0.35, 0.55, plan.base - 0.6, y - 0.4, -0.55, -0.35, 15);
  }
}
