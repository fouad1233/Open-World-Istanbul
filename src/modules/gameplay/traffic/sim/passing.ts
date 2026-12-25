import type { Arc, Net } from '../net/net.ts';
import { nose, rear, type Agent } from './agent.ts';
import type { Crowd } from './crossing.ts';

/** Metres of air beside a parked car. */
const AIR = 0.3;

/** Something that will not move by itself, on the road ahead: its middle, half its width, where it ends. */
interface Block { u: number; half: number; until: number; gap: number; alive: boolean }

/** Sideways shift to get past a double-parked car or a wreck, or past the other one in a street that is too narrow for two. */
export function passing(net: Net, crowd: Crowd, a: Agent, list: readonly Agent[]): Agent['dodge'] {
  if (a.halt || a.aside > 0) return null;
  const { arc } = a, middle = net.laneAt(arc, a.lane), half = a.body.width / 2;
  // A lane too narrow for the car: everybody drives in the middle and makes room when somebody comes.
  if (arc.oncoming && arc.laneWidth < a.body.width + 0.5) {
    const meets = nearestOncoming(crowd, a, 26 + a.v * 3), side = Math.max(0.15, Math.min(arc.half - 0.25, half + 0.2));
    return { u: (meets ? side : Math.min(middle, 0.35)) - middle, arc: arc.id, until: arc.length };
  }
  const block = blockAhead(a, list);
  if (!block) return a.dodge && a.s < a.dodge.until ? a.dodge : null;
  const need = block.half + half + AIR + (block.alive ? 0.5 : 0), low = -arc.half + half + (arc.oncoming ? 0.1 : -0.1), high = arc.half - half + 0.25;
  let best: number | null = null;
  for (const u of [block.u - need, block.u + need]) {
    if (u < low || u > high) continue;
    // Over the middle only when nobody comes.
    if (arc.oncoming && u - half < -0.1 && comes(crowd, a, block)) continue;
    if (arc.lanes > 1 && busy(list, a, u)) continue;
    if (best === null || Math.abs(u - a.u) < Math.abs(best - a.u)) best = u;
  }
  return best === null ? null : { u: best - middle, arc: arc.id, until: block.until + rear(a) + 1 };
}

function blockAhead(a: Agent, list: readonly Agent[]): Block | null {
  const reach = 9 + a.v * 3, o = a.obstacle;
  let block: Block | null = null;
  if (o && !o.polite && Math.abs(o.speed) < 0.6 && o.gap < reach) block = { u: o.u, half: o.half, gap: o.gap, until: a.s + nose(a) + o.gap + o.length, alive: o.alive };
  for (const other of list) {
    if (other === a || !other.halt || other.s < a.s || other.v > 1) continue;
    const gap = other.s - rear(other) - a.s - nose(a);
    if (gap < reach && (!block || gap < block.gap)) block = { u: other.u, half: other.body.width / 2, gap, until: other.s + nose(other), alive: false };
  }
  // Already clear of it.
  return block && Math.abs(block.u - a.u) > block.half + a.body.width / 2 + AIR * 2 && !a.dodge ? null : block;
}

/** Would somebody from the other side be here before I am past it? */
function comes(crowd: Crowd, a: Agent, block: Block): boolean {
  const mine = Math.max(a.v, 4), seconds = (block.until - a.s + 8) / mine, { arc } = a;
  for (const o of crowd.on(arc.id ^ 1)) {
    const away = arc.length - o.s - nose(o) - a.s;
    if (away > 0 && away < block.until - a.s + 6 + o.v * seconds) return true;
  }
  return false;
}

function nearestOncoming(crowd: Crowd, a: Agent, reach: number): Agent | null {
  const { arc } = a as { arc: Arc };
  for (const o of crowd.on(arc.id ^ 1)) {
    const away = arc.length - o.s - a.s;
    if (away > -o.body.length && away < reach) return o;
  }
  return null;
}

function busy(list: readonly Agent[], a: Agent, u: number): boolean {
  for (const o of list) {
    if (o === a || o.halt || Math.abs(o.u - u) > (o.body.width + a.body.width) / 2 + 0.2) continue;
    const gap = o.s > a.s ? o.s - rear(o) - a.s - nose(a) : a.s - rear(a) - o.s - nose(o) - Math.max(0, o.v - a.v) * 1.5;
    if (gap < 0.8) return true;
  }
  return false;
}
