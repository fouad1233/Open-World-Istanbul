import type { RoadArrays } from '@contracts/ext/roads.ts';
import type { RoadClass } from '@contracts';
import { NODE_FLAGS, ROAD_CLASSES, ROAD_FLAGS } from '@kit/world/index.ts';
import { head } from '../graph/arcs.ts';

export type CostData = Pick<RoadArrays, 'nodes' | 'edges' | 'length' | 'ends' | 'touch' | 'touchStart'>;

/** Share of the speed limit that traffic really reaches; narrow streets with parked cars are slow. */
const PACE: Partial<Record<RoadClass, number>> = { motorway: 0.95, trunk: 0.9, primary: 0.8, secondary: 0.75, tertiary: 0.65, residential: 0.6, living: 0.6, service: 0.55, track: 0.4 };
/** On foot: more than 1 = people avoid it. */
const EFFORT: Partial<Record<RoadClass, number>> = { trunk: 1.8, primary: 1.25, secondary: 1.12, steps: 1.7, track: 1.1, service: 1.05 };
const CAR = Float32Array.from(ROAD_CLASSES, (c) => 3.6 / (PACE[c] ?? 0.5)), FOOT = Float32Array.from(ROAD_CLASSES, (c) => (EFFORT[c] ?? 1) / 1.35);

/** Average wait at a traffic light. */
const LIGHT = 7;

/** Seconds to drive or walk an arc from end to end; the light at its far end belongs to it. */
export function arcCost(g: CostData, arc: number, foot: boolean): number {
  const e = arc >> 1, c = g.edges.class[e];
  if (foot) return g.length[e] * FOOT[c];
  return (g.length[e] * CAR[c]) / Math.max(g.edges.speed[e], 5) + (g.nodes.flags[head(g, arc)] & NODE_FLAGS.signals ? LIGHT : 0);
}

/** Turning back costs this many seconds; it is possible everywhere, so a route never fails because of the way the car stands. */
const TURN_BACK = 40;

/** Seconds a car loses between two arcs that meet at a node. */
export function turnCost(g: CostData, from: number, to: number): number {
  if (from >> 1 === to >> 1) return TURN_BACK;
  const node = head(g, from);
  if (g.touchStart[node + 1] - g.touchStart[node] < 3) return 0;
  const a = (from >> 1) * 4, b = (to >> 1) * 4, E = g.ends;
  // Direction of travel at the end of `from` and at the start of `to`.
  const ax = from & 1 ? -E[a] : E[a + 2], az = from & 1 ? -E[a + 1] : E[a + 3], bx = to & 1 ? -E[b + 2] : E[b], bz = to & 1 ? -E[b + 3] : E[b + 1];
  const dot = (ax * bx + az * bz) / 16129, right = (ax * bz - az * bx) / 16129;
  if (dot > 0.75) return 0;
  if (dot < -0.8) return 15;
  if (g.edges.flags[to >> 1] & ROAD_FLAGS.roundabout || g.edges.flags[from >> 1] & ROAD_FLAGS.roundabout) return 1;
  return right > 0 ? 2.5 : 6;
}
