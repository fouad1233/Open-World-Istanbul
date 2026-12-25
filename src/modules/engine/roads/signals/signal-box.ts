import type { CarLight, SignalJunction, SignalPost, SignalService, WalkLight } from '@contracts/ext/roads.ts';
import { directionOf } from '../graph/arcs.ts';
import type { RoadGraph } from '../graph/road-graph.ts';
import { findApproaches, type Approach } from './approaches.ts';
import { findClusters } from './clusters.ts';
import { carLight, makePlan, untilChange, walkLight, type Phase, type Plan } from './plan.ts';

interface Head { plan: Plan; phase: Phase; approach: Approach; post: SignalPost }
const CELL = 128;
/** A zebra further away from the light than this has none. */
const CROSSING_REACH = 45;

/** Every traffic light of the city. The colours are computed from the time when somebody asks, nothing runs in between. */
export class SignalBox implements SignalService {
  readonly junctions: SignalJunction[] = [];
  readonly posts: SignalPost[] = [];
  readonly #graph: RoadGraph;
  readonly #now: () => number;
  readonly #heads: Head[] = [];
  readonly #byArc = new Map<number, Head>();
  readonly #cells = new Map<number, SignalPost[]>();

  constructor(graph: RoadGraph, now: () => number) {
    this.#graph = graph;
    this.#now = now;
    for (const cluster of findClusters(graph.data)) {
      const approaches = findApproaches(graph.data, cluster);
      if (approaches.length) this.#add(cluster.lit, approaches);
    }
  }

  #add(lit: readonly number[], approaches: readonly Approach[]): void {
    const at = lit.map((n) => this.#graph.nodePosition(n)), mean = (k: 0 | 1 | 2): number => at.reduce((s, p) => s + p[k], 0) / at.length;
    const x = mean(0), z = mean(2), plan = makePlan(approaches, x, z), junction = this.junctions.length, posts: SignalPost[] = [];
    for (const phase of plan.phases) for (const approach of phase.approaches) {
      const edge = approach.arc >> 1, direction = directionOf(approach.arc), p = this.#graph.sample({ edge, direction, lane: 0, s: approach.stop });
      // From the middle of lane 0 to the right kerb and half a metre on.
      const middle = this.#graph.sample({ edge, direction, lane: approach.lanes - 1, s: approach.stop }), kerb = this.#graph.laneWidth(edge) / 2 + 0.75;
      const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
      const post: SignalPost = {
        id: this.posts.length, junction, edge, direction, lanes: approach.lanes, walk: this.#graph.allows(edge, 'foot'),
        position: [middle.x + rx * kerb, middle.y, middle.z + rz * kerb], yaw: p.yaw > 0 ? p.yaw - Math.PI : p.yaw + Math.PI,
      };
      const head = { plan, phase, approach, post };
      this.posts.push(post);
      posts.push(post);
      this.#heads.push(head);
      this.#byArc.set(approach.arc, head);
      const cell = this.#cell(post.position[0], post.position[2]), list = this.#cells.get(cell);
      if (list) list.push(post); else this.#cells.set(cell, [post]);
    }
    this.junctions.push({ id: junction, position: [x, mean(1), z], cycle: plan.cycle, posts });
  }

  #cell(x: number, z: number): number {
    return (Math.floor(x / CELL) + 4096) * 8192 + Math.floor(z / CELL) + 4096;
  }

  postsNear(x: number, z: number, radius: number): SignalPost[] {
    const out: SignalPost[] = [];
    for (let i = Math.floor((x - radius) / CELL); i <= Math.floor((x + radius) / CELL); i++) {
      for (let j = Math.floor((z - radius) / CELL); j <= Math.floor((z + radius) / CELL); j++) {
        for (const p of this.#cells.get((i + 4096) * 8192 + j + 4096) ?? []) if (Math.hypot(p.position[0] - x, p.position[2] - z) <= radius) out.push(p);
      }
    }
    return out;
  }

  car(post: SignalPost): CarLight {
    const { plan, phase } = this.#heads[post.id];
    return carLight(plan, phase, this.#now());
  }

  walk(post: SignalPost): WalkLight {
    const { plan, phase } = this.#heads[post.id];
    return walkLight(plan, phase, this.#now(), this.#graph.data.edges.width[post.edge]);
  }

  signal(edge: number, direction: 1 | -1): CarLight | 'none' {
    const head = this.#byArc.get(edge * 2 + (direction === 1 ? 0 : 1));
    return head ? carLight(head.plan, head.phase, this.#now()) : 'none';
  }

  approach(edge: number, direction: 1 | -1): { light: CarLight; stop: number; next: number; post: SignalPost } | null {
    const head = this.#byArc.get(edge * 2 + (direction === 1 ? 0 : 1));
    if (!head) return null;
    const time = this.#now();
    return { light: carLight(head.plan, head.phase, time), stop: head.approach.stop, next: untilChange(head.plan, head.phase, time), post: head.post };
  }

  crossing(x: number, z: number): WalkLight | 'none' {
    const road = this.#graph.near(x, z, { mode: 'car', maxDistance: 14 });
    if (!road) return 'none';
    const k = road.edge * 4, E = this.#graph.data.ends, dx = E[k] + E[k + 2], dz = E[k + 1] + E[k + 3], l = Math.hypot(dx, dz) || 1;
    let best = CROSSING_REACH, head: Head | null = null;
    for (const post of this.postsNear(x, z, CROSSING_REACH)) {
      const h = this.#heads[post.id], own = post.edge === road.edge;
      // The road leaving on the other side stands and goes with the one that faces it.
      if (!own && Math.abs(h.approach.dx * dx + h.approach.dz * dz) / l < 0.8) continue;
      const d = own ? 0 : Math.hypot(post.position[0] - x, post.position[2] - z);
      if (d < best) best = d, head = h;
    }
    return head ? walkLight(head.plan, head.phase, this.#now(), this.#graph.data.edges.width[road.edge]) : 'none';
  }
}
