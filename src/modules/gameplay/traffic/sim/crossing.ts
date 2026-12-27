import { clamp } from '@core';
import type { Arc, Net } from '../net/net.ts';
import type { Turn } from '../net/turn.ts';
import { nose, rear, type Agent } from './agent.ts';

/** Seconds a wanderer from the side needs as a gap, minus what a rude one shaves off. */
const GAP = 1.6;
/** After so many seconds somebody noses in, whoever comes. */
const PATIENCE = 9;

const RED = { calm: true };

export interface Crowd {
  readonly time: number;
  on(arc: number): readonly Agent[];
  inside(node: number): ReadonlySet<Agent>;
  turnOf(a: Agent): Turn | null;
  /** Somebody who has waited at this junction for so long that nobody else may enter before them. */
  starved(node: number): Agent | null;
}

/** May this driver enter the junction now? Three questions: is it clear, is there room behind it, does somebody with priority come? */
export function mayGo(net: Net, crowd: Crowd, me: Agent, turn: Turn, line: number, depth = 0): boolean {
  const panic = me.panic > 0;
  if (!depth) me.behind = null;
  const first = crowd.starved(turn.node);
  if (first && first !== me && !panic && first.waited > me.waited) {
    const theirs = crowd.turnOf(first);
    if (theirs && theirs.from !== turn.from && net.clash(turn, theirs)) return false;
  }
  for (const other of crowd.inside(turn.node)) {
    if (other === me) continue;
    const claim = other.claims.find((c) => c.turn.node === turn.node);
    if (!claim || (claim.turn.from === turn.from && claim.turn.fromLane === turn.fromLane)) continue;
    const clash = net.clash(turn, claim.turn);
    if (!clash) continue;
    const at = progress(net, other, claim.turn);
    if (at - rear(other) > clash.b1) continue;
    // It has the right of way but stands, perhaps behind me.
    if (other.v < 0.3 && other.still > 3 && at + nose(other) < clash.b0) continue;
    // Tired of waiting: enough to be through before the other one arrives.
    if (me.waited > 4 && (clash.b0 - at - nose(other)) / Math.max(other.v, 2) > (Math.max(0, line) + clash.a1 + rear(me)) / Math.max(me.v, 3.5)) continue;
    // Joining the same road: fall in behind.
    if (claim.turn.to === turn.to && at > clash.b0 && at > clash.b1 - 3) continue;
    return false;
  }
  const to = net.arc(turn.to);
  if (!room(net, crowd, me, turn, to, depth)) return false;
  if (panic || me.waited > PATIENCE * (1.6 - me.temper.rude)) return true;
  return !somebodyComes(net, crowd, me, turn, line);
}

/** Metres into a curve; negative before it. */
export function progress(net: Net, a: Agent, turn: Turn): number {
  if (a.turn === turn) return a.p;
  if (a.turn) {
    const between = net.arc(turn.from);
    return a.turn.to === turn.from ? a.p - a.turn.length - (between.length - between.cutIn - between.cutOut) : -20;
  }
  return a.arc.id === turn.from ? a.s - (a.arc.length - a.arc.cutOut) : a.arc.id === turn.to ? turn.length + a.s - a.arc.cutIn : -20;
}

/** Room behind the junction for the whole car. The impolite ones take it more lightly when things move. */
function room(net: Net, crowd: Crowd, me: Agent, turn: Turn, to: Arc, depth: number): boolean {
  const u = net.laneAt(to, turn.toLane), need = me.body.length + 1.2;
  let free = to.length - to.cutIn, last: Agent | null = null;
  for (const o of crowd.on(to.id)) {
    if (o === me || Math.abs(o.u - u) > (o.body.width + me.body.width) / 2) continue;
    free = o.v > 3.5 ? free : o.s - rear(o) - to.cutIn + o.v * 1.5;
    last = o;
    break;
  }
  for (const o of crowd.inside(turn.node)) {
    if (o === me) continue;
    // Others on their way into the same lane need their place as well.
    const theirs = o.claims.find((c) => c.turn.node === turn.node)?.turn;
    if (theirs && theirs.to === turn.to && theirs.toLane === turn.toLane && o.v < 4) free -= o.body.length + 1.5;
  }
  if (free >= need) return true;
  me.behind = last;
  // A short piece between two halves of one junction, or one that a long bus never fits into: only with a way out of it.
  if (depth > 2 || (to.length > 26 && to.length - to.cutIn >= need) || free < to.length - to.cutIn - 0.1) return false;
  // Nobody stands in it: after a while one drives in and waits there.
  if (me.waited > 5) return true;
  const after = me.plan[depth + 1];
  if (after === undefined) return true;
  const next = net.arc(after), light = net.signals?.approach(to.edge.id, to.sign);
  if (light && light.light !== 'green') {
    me.behind = RED;
    return false;
  }
  return mayGo(net, crowd, me, net.turn(to, turn.toLane, next, net.laneInto(to, turn.toLane, next)), 0, depth + 1);
}

function somebodyComes(net: Net, crowd: Crowd, me: Agent, turn: Turn, line: number): boolean {
  const mine = net.arc(turn.from), pace = Math.max(me.v, 3.2), margin = GAP - me.temper.rude * 1.1 - clamp(me.waited / PATIENCE, 0, 1) * 0.7;
  for (const id of net.into(turn.node)) {
    if (id === turn.from || id === (turn.to ^ 1)) continue;
    const arc = net.arc(id), list = crowd.on(id);
    if (!list.length) continue;
    const light = net.signals?.approach(arc.edge.id, arc.sign);
    if (light && light.light === 'red') continue;
    for (let i = list.length - 1, seen = 0; i >= 0 && seen < 3; i--, seen++) {
      const other = list[i], away = arc.length - arc.cutOut - other.s - nose(other);
      if (away > 70) break;
      if (other.claims.length || other.halt || other.v < 0.8) continue;
      const theirs = crowd.turnOf(other);
      if (!theirs) continue;
      const clash = net.clash(turn, theirs);
      if (!clash || !yields(mine, turn, arc, theirs)) continue;
      const comes = (Math.max(0, away) + clash.b0) / Math.max(other.v, 2), gone = (Math.max(0, line) + clash.a1 + rear(me)) / pace, there = (Math.max(0, line) + clash.a0) / pace;
      if (comes < gone + margin && comes > there - 4) return true;
    }
  }
  return false;
}

/** Turkish rules: the bigger road, the roundabout, straight before left, right before left. */
function yields(mine: Arc, turn: Turn, theirs: Arc, other: Turn): boolean {
  if (mine.round !== theirs.round) return theirs.round;
  if (mine.rank !== theirs.rank) return theirs.rank > mine.rank;
  const left = turn.angle < -0.6, otherLeft = other.angle < -0.6, facing = mine.tail.x * theirs.tail.x + mine.tail.z * theirs.tail.z;
  if (facing < -0.7 && left !== otherLeft) return left;
  // Right of me = its direction points to my left.
  return mine.tail.x * theirs.tail.z - mine.tail.z * theirs.tail.x < -0.3;
}
