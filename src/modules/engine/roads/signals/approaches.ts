import type { RoadArrays } from '@contracts/ext/roads.ts';
import { ROAD_CLASSES } from '@kit/world/index.ts';
import { drivable, head, tail } from '../graph/arcs.ts';
import type { Cluster } from './clusters.ts';

/** A road that arrives at a light. */
export interface Approach {
  arc: number;
  node: number;
  lanes: number;
  /** Unit vector of travel over the last metres. */
  dx: number;
  dz: number;
  /** Metres from the start of the arc to the stop line. */
  stop: number;
  /** Lanes and class: the weightiest road gets the long green. */
  weight: number;
}

const SERVICE = ROAD_CLASSES.indexOf('service');
const streets = (g: RoadArrays, node: number): number[] => {
  const out: number[] = [];
  for (let k = g.touchStart[node]; k < g.touchStart[node + 1]; k++) if (drivable(g, g.touch[k]) || drivable(g, g.touch[k] ^ 1)) out.push(g.touch[k]);
  return out;
};

/** Metres to the next real junction when one goes on along an arc that leaves `node`. */
function junctionAhead(g: RoadArrays, arc: number, limit = 60): number {
  let d = 0;
  for (let a = arc; ; ) {
    d += g.length[a >> 1];
    if (d > limit) return Infinity;
    const all = streets(g, head(g, a));
    if (all.length !== 2) return all.length > 2 ? d : Infinity;
    a = all[0] >> 1 === a >> 1 ? all[1] : all[0];
  }
}

export function findApproaches(g: RoadArrays, { lit, inside }: Cluster): Approach[] {
  const out: Approach[] = [];
  for (const node of lit) {
    const arms = streets(g, node);
    for (const leave of arms) {
      const arc = leave ^ 1, e = arc >> 1;
      if (!drivable(g, arc) || inside.has(tail(g, arc)) || g.edges.class[e] > SERVICE) continue;
      if (arms.length === 2 && g.edges.lanesForward[e] && g.edges.lanesBackward[e]) {
        // The light stands before one junction; who comes from there has passed it already.
        const other = arms[0] === leave ? arms[1] : arms[0];
        if (junctionAhead(g, leave) < junctionAhead(g, other)) continue;
      }
      out.push(approach(g, arc, node, arms));
    }
  }
  return out.sort((a, b) => b.weight - a.weight || a.arc - b.arc);
}

function approach(g: RoadArrays, arc: number, node: number, arms: readonly number[]): Approach {
  const e = arc >> 1, a = g.edges.start[e], b = g.edges.start[e + 1] - 1, { xz } = g.points, back = arc & 1, length = g.length[e], end = back ? a : b, step = back ? 1 : -1;
  let i = end;
  while (i !== (back ? b : a) && Math.abs(g.along[i] - g.along[end]) < 18) i += step;
  const dx = xz[end * 2] - xz[i * 2], dz = xz[end * 2 + 1] - xz[i * 2 + 1], l = Math.hypot(dx, dz) || 1;
  let cross = 0;
  if (arms.length > 2) for (const o of arms) if (o >> 1 !== e) {
    const [ox, oz] = o & 1 ? [-g.ends[(o >> 1) * 4 + 2], -g.ends[(o >> 1) * 4 + 3]] : [g.ends[(o >> 1) * 4], g.ends[(o >> 1) * 4 + 1]];
    // Only roads that cross; the own road on the other side takes no room.
    cross = Math.max(cross, (g.edges.width[o >> 1] / 2) * Math.abs((ox * dz - oz * dx) / l / 127));
  }
  const lanes = (back ? g.edges.lanesBackward : g.edges.lanesForward)[e], stop = Math.max(length - (arms.length > 2 ? cross + 6 : 1), length * 0.4);
  return { arc, node, lanes, dx: dx / l, dz: dz / l, stop, weight: lanes * 10 + (SERVICE - g.edges.class[e]) * 4 };
}
