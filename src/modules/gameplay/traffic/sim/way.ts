import type { Vec3 } from '@contracts';
import { arcId, type Net } from '../net/net.ts';
import type { Agent } from './agent.ts';

export interface Way { plan: number[]; goal: { arc: number; s: number } }

/** Arcs from the road an agent is on to a point, or null when there is no way by car. */
export function wayTo(net: Net, a: Agent, to: Vec3): Way | null {
  const { roads } = net, target = roads.nearest(to[0], to[2], { mode: 'car', y: to[1], maxDistance: 400 });
  if (!target) return null;
  // What is claimed already will be driven in any case.
  const fixed = a.claims.map((c) => c.turn.to), here = fixed.length ? net.arc(fixed[fixed.length - 1]) : a.arc, s = fixed.length ? here.cutIn : a.s;
  const goalS = (arc: number): number => (target.lane.direction === (arc & 1 ? -1 : 1) ? target.lane.s : target.edge.length - target.lane.s);
  if (here.edge.id === target.edge.id && goalS(here.id) > s + 8) return { plan: fixed, goal: { arc: here.id, s: goalS(here.id) } };
  // From the far end of this road: nobody turns round in the middle of the street.
  const end = roads.nodePosition(here.to), route = roads.route([end[0], end[2]], [target.point[0], target.point[2]]);
  if (!route?.edges.length) return null;
  const arcs = route.edges.map((e) => arcId(e.edge, e.direction));
  while (arcs.length > 1 && net.arc(arcs[0]).from !== here.to && net.arc(arcs[0]).to === here.to) arcs.shift();
  if (net.arc(arcs[0]).from !== here.to) return null;
  const last = arcs[arcs.length - 1];
  return { plan: [...fixed, ...arcs], goal: { arc: last, s: goalS(last) } };
}

/** Metres left to the goal. */
export function remaining(net: Net, a: Agent): number {
  if (!a.goal) return Infinity;
  if (a.goal.arc === a.arc.id && !a.plan.length) return Math.max(0, a.goal.s - a.s);
  let left = a.arc.length - a.s + a.goal.s;
  for (let i = 0; i < a.plan.length - 1; i++) left += net.arc(a.plan[i]).length;
  return left;
}
