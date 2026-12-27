import type { RoadClass, RoadEdge, RoadGraphService, Vec3 } from '@contracts';
import type { SignalService } from '@contracts/ext/roads.ts';
import { clamp } from '@core';
import { EdgeLine, type LinePoint } from './edge-line.ts';
import { findClash, makeTurn, type Clash, type Turn } from './turn.ts';

/** Who has the right of way, and how much a wanderer likes the road. */
const RANK: Partial<Record<RoadClass, number>> = { motorway: 9, trunk: 8, primary: 7, secondary: 6, tertiary: 5, residential: 3, living: 2, busway: 6, service: 1, pedestrian: 0, track: 0 };

/** Everything about one direction of one edge that the drivers ask every frame. */
export interface Arc {
  readonly id: number;
  readonly edge: RoadEdge;
  readonly sign: 1 | -1;
  readonly from: number;
  readonly to: number;
  readonly length: number;
  readonly lanes: number;
  readonly laneWidth: number;
  /** Lanes that come the other way; 0 = one-way. */
  readonly oncoming: number;
  readonly half: number;
  readonly rank: number;
  readonly round: boolean;
  /** Metres per second. */
  readonly limit: number;
  readonly line: EdgeLine;
  /** The junction ends and begins here: metres from the start and from the end. */
  readonly cutIn: number;
  readonly cutOut: number;
  /** Direction at both ends. */
  readonly head: { x: number; z: number };
  readonly tail: { x: number; z: number };
}

/** arc = edge * 2, + 1 against the points. */
export const arcId = (edge: number, direction: 1 | -1): number => edge * 2 + (direction === 1 ? 0 : 1);

const FAST = new Set<RoadClass>(['motorway', 'trunk']);
const FOOT_ONLY = new Set<RoadClass>(['footway', 'steps', 'cycleway', 'pedestrian', 'track']);

/** The road graph as drivers see it: lanes with a sideways coordinate, curves through junctions, who crosses whom. */
export class Net {
  readonly roads: RoadGraphService;
  readonly signals: SignalService | undefined;
  readonly #arcs = new Map<number, Arc>();
  readonly #lines = new Map<number, EdgeLine>();
  readonly #turns = new Map<string, Turn>();
  readonly #clashes = new Map<number, Clash | null>();
  readonly #next = new Map<number, readonly number[]>();
  readonly #at = new Map<number, readonly number[]>();
  readonly #joints = new Map<number, boolean>();
  readonly #forks = new Map<number, readonly number[]>();
  readonly #into = new Map<number, readonly number[]>();
  #serial = 0;

  constructor(roads: RoadGraphService, signals?: SignalService) {
    this.roads = roads;
    this.signals = signals;
  }

  arc(id: number): Arc {
    let arc = this.#arcs.get(id);
    if (!arc) this.#arcs.set(id, (arc = this.#makeArc(id)));
    return arc;
  }

  /** Metres to the right of the centreline of the middle of a lane, seen in the direction of travel. */
  laneAt(arc: Arc, lane: number): number {
    // Two cars meet in a narrow street: both keep to its edge, not to the middle of a lane that is slimmer than they are.
    if (arc.oncoming && arc.lanes === 1 && arc.laneWidth < 2.3 && arc.half > 1.6) return Math.max(arc.laneWidth / 2, 1.12);
    return ((arc.oncoming - arc.lanes) / 2 + clamp(lane, 0, arc.lanes - 1) + 0.5) * arc.laneWidth;
  }

  at(arc: Arc, s: number, u: number, out: LinePoint): LinePoint {
    return arc.line.at(arc.sign === 1 ? s : arc.length - s, u, arc.sign, out);
  }

  pace(arc: Arc, s: number): number {
    return arc.line.pace(arc.sign === 1 ? s : arc.length - s, arc.sign);
  }

  turn(from: Arc, fromLane: number, to: Arc, toLane: number): Turn {
    const key = `${from.id}.${fromLane}.${to.id}.${toLane}`;
    let turn = this.#turns.get(key);
    if (!turn) {
      const a = this.at(from, from.length - from.cutOut, this.laneAt(from, fromLane), point()), b = this.at(to, to.cutIn, this.laneAt(to, toLane), point());
      turn = makeTurn(this.#serial++, { node: from.to, from: from.id, fromLane, to: to.id, toLane }, a, b, this.roads.nodePosition(from.to)[1]);
      this.#turns.set(key, turn);
    }
    return turn;
  }

  clash(a: Turn, b: Turn): Clash | null {
    if (a.node !== b.node) return null;
    const key = a.id * 0x4000000 + b.id;
    let clash = this.#clashes.get(key);
    if (clash === undefined) this.#clashes.set(key, (clash = findClash(a, b)));
    return clash;
  }

  /** Arcs a car may take at the end of this one; turning back only where nothing else is left. */
  next(arc: Arc): readonly number[] {
    let next = this.#next.get(arc.id);
    if (!next) {
      const all = this.roads.exits(arc.to, 'car').map((e) => arcId(e.edge, e.direction)), on = all.filter((id) => id >> 1 !== arc.id >> 1);
      this.#next.set(arc.id, (next = on.length ? on : all));
    }
    return next;
  }

  /** Arcs that end at a node. */
  into(node: number): readonly number[] {
    let into = this.#into.get(node);
    if (!into) this.#into.set(node, (into = this.#touching(node).map((id) => id ^ 1).filter((id) => lanesOf(this.roads.edge(id >> 1), id) > 0)));
    return into;
  }

  /** No junction, only a joint between two edges: nobody to give way to. */
  isJoint(node: number): boolean {
    let joint = this.#joints.get(node);
    if (joint === undefined) this.#joints.set(node, (joint = this.into(node).length < 2 || this.#touching(node).length < 3));
    return joint;
  }

  /** Radians between the end of one arc and the start of another, right positive. */
  bend(from: Arc, to: Arc): number {
    return Math.atan2(from.tail.x * to.head.z - from.tail.z * to.head.x, from.tail.x * to.head.x + from.tail.z * to.head.z);
  }

  /** Lanes from which one turns there: first and last allowed one. */
  lanesFor(from: Arc, to: Arc): [first: number, last: number] {
    const angle = this.bend(from, to), n = from.lanes, wide = n > 2 ? 1 : 0;
    if (n === 1) return [0, 0];
    if (angle > 0.6) return [n - 1 - wide, n - 1];
    if (angle < -0.6) return [0, wide];
    const fork = this.#fork(from);
    if (fork.length < 2) return [0, n - 1];
    const k = fork.indexOf(to.id), m = fork.length;
    return [Math.min(n - 1, Math.floor((k * n) / m)), Math.max(0, Math.ceil(((k + 1) * n) / m) - 1)];
  }

  /** Lane one arrives in. */
  laneInto(from: Arc, lane: number, to: Arc): number {
    const angle = this.bend(from, to), last = to.lanes - 1;
    if (angle > 0.6) return clamp(to.lanes - from.lanes + lane, 0, last);
    if (angle < -0.6) return Math.min(lane, last);
    const fork = this.#fork(from);
    if (fork.length > 1 && from.lanes > 1) return clamp(lane - this.lanesFor(from, to)[0], 0, last);
    // A slip road joins on the right.
    if (from.rank <= to.rank && from.lanes < to.lanes && this.into(from.to).length > 1) return to.lanes - from.lanes + lane;
    return Math.min(lane, last);
  }

  /** Roads that all go on more or less straight ahead, from left to right. */
  #fork(from: Arc): readonly number[] {
    let fork = this.#forks.get(from.id);
    if (!fork) {
      const angle = (id: number): number => this.bend(from, this.arc(id));
      this.#forks.set(from.id, (fork = this.next(from).filter((id) => Math.abs(angle(id)) <= 0.6).sort((a, b) => angle(a) - angle(b))));
    }
    return fork;
  }

  /** Forgets everything; the numbers of a graph never change, so this is only about memory. */
  trim(): void {
    if (this.#turns.size < 20000) return;
    for (const map of [this.#turns, this.#clashes]) map.clear();
  }

  /** Arcs that leave a node, also against one-way streets: `exits` does not tell who arrives. */
  #touching(node: number): readonly number[] {
    const known = this.#at.get(node);
    if (known) return known;
    const [x, , z] = this.roads.nodePosition(node);
    const out: number[] = [];
    for (const id of this.roads.edgesNear(x, z, 2)) {
      if (!this.roads.allows(id, 'car')) continue;
      const edge = this.roads.edge(id);
      if (edge.from === node) out.push(id * 2);
      if (edge.to === node) out.push(id * 2 + 1);
    }
    this.#at.set(node, out);
    return out;
  }

  #line(edge: RoadEdge): EdgeLine {
    let line = this.#lines.get(edge.id);
    if (!line) this.#lines.set(edge.id, (line = new EdgeLine(edge.points, edge.length)));
    return line;
  }

  #makeArc(id: number): Arc {
    const edge = this.roads.edge(id >> 1), sign = id & 1 ? -1 : 1, line = this.#line(edge), lanes = Math.max(1, lanesOf(edge, id));
    const start = line.at(sign === 1 ? 0 : edge.length, 0, sign, point()), end = line.at(sign === 1 ? edge.length : 0, 0, sign, point());
    const from = sign === 1 ? edge.from : edge.to, to = sign === 1 ? edge.to : edge.from;
    return {
      id, edge, sign, from, to, length: edge.length, lanes, laneWidth: this.roads.laneWidth(edge.id), oncoming: lanesOf(edge, id ^ 1), half: edge.width / 2,
      rank: FOOT_ONLY.has(edge.class) ? 0 : (RANK[edge.class] ?? 1), round: this.roads.isRoundabout(edge.id), limit: Math.max(edge.speedLimit, 15) / 3.6, line,
      cutIn: this.#cut(edge, from), cutOut: this.#cut(edge, to), head: { x: start.tx, z: start.tz }, tail: { x: end.tx, z: end.tz },
    };
  }

  /** How far the junction at `node` reaches into the edge. */
  #cut(edge: RoadEdge, node: number): number {
    const most = edge.length * 0.42, mine = away(edge, node), others = this.#touching(node).filter((id) => id >> 1 !== edge.id);
    // Fast roads bend gently from one lane into the next.
    let cut = Math.min(FAST.has(edge.class) ? 10 : 3, most);
    for (const id of others) {
      const other = this.roads.edge(id >> 1), way = away(other, node), dot = mine[0] * way[0] + mine[1] * way[1], sin = Math.abs(mine[0] * way[1] - mine[1] * way[0]);
      if (dot < -0.88) continue;
      // Two roads that join at a sharp angle touch long before their middles meet.
      const beside = dot > 0.8;
      cut = Math.max(cut, Math.min(beside ? 32 : 17, (other.width / 2 + (edge.width / 2) * Math.max(0, dot)) / Math.max(sin, beside ? 0.16 : 0.45) + 2));
    }
    return Math.min(cut, most);
  }
}

function lanesOf(edge: RoadEdge, arc: number): number {
  return arc & 1 ? edge.lanesBackward : edge.lanesForward;
}

/** Unit vector from a node into the edge, over its first ten metres. */
function away(edge: RoadEdge, node: number): [number, number] {
  const list: readonly Vec3[] = edge.points, n = list.length, order = edge.from === node ? (i: number): Vec3 => list[i] : (i: number): Vec3 => list[n - 1 - i], a = order(0);
  let b = order(1);
  for (let i = 1; i < n; i++) if (Math.hypot((b = order(i))[0] - a[0], b[2] - a[2]) > 10) break;
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
  return [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
}

export function point(): LinePoint {
  return { x: 0, y: 0, z: 0, tx: 0, tz: -1, slope: 0 };
}
