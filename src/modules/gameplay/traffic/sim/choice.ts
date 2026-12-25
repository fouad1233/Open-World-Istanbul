import type { Rng } from '@contracts';
import type { Arc, Net } from '../net/net.ts';
import { nose, rear, type Agent } from './agent.ts';

/** How much a wanderer likes a road, by rank. */
const LIKES = [0.01, 0.08, 0.3, 1, 2, 3.2, 4.5, 6, 7, 8];

/** Next road of somebody without a goal: rather straight on, rather the bigger one, never into a dead end. */
export function wander(net: Net, from: Arc, lane: number, rng: Rng): number | null {
  const options = net.next(from);
  if (options.length < 2) return options[0] ?? null;
  let sum = 0;
  WEIGHT.length = 0;
  for (const id of options) {
    const to = net.arc(id), [first, last] = net.lanesFor(from, to), straight = 1.25 + Math.cos(net.bend(from, to));
    let w = LIKES[to.rank] * straight * straight;
    if (lane < first || lane > last) w *= 0.25;
    if (to.edge.name && to.edge.name === from.edge.name) w *= 1.6;
    const beyond = net.next(to);
    if (!beyond.length || (beyond.length === 1 && beyond[0] >> 1 === id >> 1)) w *= 0.004;
    WEIGHT.push(w);
    sum += w;
  }
  let at = rng.next() * sum;
  for (let i = 0; i < options.length; i++) if ((at -= WEIGHT[i]) <= 0) return options[i];
  return options[options.length - 1];
}

const WEIGHT: number[] = [];

/** Fills up the plan of an agent. */
export function planAhead(net: Net, a: Agent, rng: Rng): void {
  while (a.plan.length < 3 && !a.goal) {
    const last = a.plan.length ? net.arc(a.plan[a.plan.length - 1]) : a.arc, id = wander(net, last, a.plan.length ? 0 : a.lane, rng);
    if (id === null) return;
    a.plan.push(id);
  }
}

/** Metres of free road ahead and behind in a lane, and the speed there. */
export function gapsIn(list: readonly Agent[], me: Agent, u: number, net?: Net): { ahead: number; speed: number; behind: number; closing: number } {
  const out = { ahead: Infinity, speed: 99, behind: Infinity, closing: 0 };
  for (const o of list) {
    // Somebody who is on his way into this lane counts as well.
    if (o === me || Math.min(Math.abs(o.u - u), net ? Math.abs(net.laneAt(o.arc, o.lane) - u) : 99) > (o.body.width + me.body.width) / 2 + 0.1) continue;
    if (o.s > me.s) {
      const gap = o.s - rear(o) - me.s - nose(me);
      if (gap < out.ahead) [out.ahead, out.speed] = [gap, o.halt ? 0 : o.v];
    } else {
      const gap = me.s - rear(me) - o.s - nose(o);
      if (gap < out.behind) [out.behind, out.closing] = [gap, o.v - me.v];
    }
  }
  return out;
}

/** The lane this driver wants now. */
export function chooseLane(net: Net, list: readonly Agent[], a: Agent, wish: number): number {
  const { arc, lane } = a, next = a.plan[0], left = arc.length - arc.cutOut - a.s;
  if (arc.lanes < 2 || left < 6) return lane;
  let [first, last] = next === undefined ? [0, arc.lanes - 1] : net.lanesFor(arc, net.arc(next));
  const must = lane < first || lane > last, near = left < 60 + a.v * 7;
  if (!near) [first, last] = [0, arc.lanes - 1];
  let best = lane, value = -Infinity;
  for (let k = Math.max(0, lane - 1); k <= Math.min(arc.lanes - 1, lane + 1); k++) {
    const g = gapsIn(list, a, net.laneAt(arc, k), net), wrong = Math.max(0, first - k, k - last);
    const safe = k === lane || (g.ahead > 1.5 + Math.max(0, a.v - g.speed) * 1.5 && g.behind > 1.5 + Math.max(0, g.closing) * (1.6 - a.temper.rude * 0.7));
    if (!safe) continue;
    const flow = Math.min(wish, g.ahead > 60 ? wish : g.speed + g.ahead * 0.15);
    // Slow ones and buses keep to the right, and nobody changes for nothing.
    const v = flow - (near ? wrong * (must ? 30 : 12) : 0) + (k === lane ? 1.3 - a.temper.rude * 0.7 : 0) + (a.body.length > 7 ? k * 1.5 : 0);
    if (v > value) [best, value] = [k, v];
  }
  return best;
}
