import type { BuildingPlan } from '@kit/facade/index.ts';

/** Metres between the street and whatever hangs over it: nobody walks through a balcony or a bay window. */
export const HEADROOM = 2.4;

/**
 * Bay windows start on the first floor, which lies at the height of a chest at the upper end of a steep street. Such a bay begins one storey higher;
 * where that leaves less than a storey it goes. A bay is three pieces of wall (front, cheek, cheek) with two plates.
 */
export function liftBays(plan: BuildingPlan): BuildingPlan {
  const fronts = plan.runs.flatMap((r, i) => (r.role === 'front' ? [i] : []));
  const gone = new Set<unknown>();
  fronts.forEach((i, k) => {
    const front = plan.runs[i], whole = front.bays * front.bayW || front.length, earth = (u: number): number => front.ga + (front.gb - front.ga) * Math.min(1, Math.max(0, u / whole));
    const high = Math.max(earth(front.u0), earth(front.u0 + front.length)), { floorH } = plan.spec;
    let y = front.y0;
    while (y - high < HEADROOM && y < front.y1) y += floorH;
    if (y === front.y0) return;
    const parts = [front, plan.runs[i + 1], plan.runs[i + 2]], plates = [plan.plates[k * 2], plan.plates[k * 2 + 1]];
    if (front.y1 - y < floorH * 0.8) for (const part of [...parts, ...plates]) gone.add(part);
    else {
      for (const r of parts) r.y0 = y;
      plates[0].y = y;
    }
  });
  if (!gone.size) return plan;
  return { ...plan, runs: plan.runs.filter((r) => !gone.has(r)), plates: plan.plates.filter((p) => !gone.has(p)) };
}
