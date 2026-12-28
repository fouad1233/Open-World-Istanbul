import type { LanePosition, LaneSample, RoadClass, RoadEdge, RoadHit, Vec3 } from '@contracts';
import type { RoadArrays } from '@contracts/ext/roads.ts';
import { ROAD_CLASSES, ROAD_FLAGS } from '@kit/world/index.ts';
import { directionOf, drivable, walkable } from './arcs.ts';
import { isOpen } from './build.ts';
import { laneAt, laneOffset, laneWidth } from './lanes.ts';

export type Mode = 'car' | 'foot';
type Exit = { edge: number; direction: 1 | -1 };

/** Curves are smoothed over this many metres on both sides of a corner, so that nobody turns on the spot. */
const SOFT = 4;
/** Without a height the road on the surface wins against the tunnel below it. */
const TUNNEL_MALUS = 4;

/** Reads the arrays; its points become objects only for those who ask. */
class EdgeView implements RoadEdge {
  readonly id: number;
  readonly #g: RoadArrays;
  #points: Vec3[] | null = null;
  constructor(g: RoadArrays, id: number) {
    this.#g = g;
    this.id = id;
  }
  get from(): number { return this.#g.edges.from[this.id]; }
  get to(): number { return this.#g.edges.to[this.id]; }
  get class(): RoadClass { return ROAD_CLASSES[this.#g.edges.class[this.id]]; }
  get name(): string { return this.#g.names[this.#g.edges.name[this.id]]; }
  get length(): number { return this.#g.length[this.id]; }
  get width(): number { return this.#g.edges.width[this.id]; }
  get lanesForward(): number { return this.#g.edges.lanesForward[this.id]; }
  get lanesBackward(): number { return this.#g.edges.lanesBackward[this.id]; }
  get speedLimit(): number { return this.#g.edges.speed[this.id]; }
  get bridge(): boolean { return (this.#g.edges.flags[this.id] & ROAD_FLAGS.bridge) !== 0; }
  get tunnel(): boolean { return (this.#g.edges.flags[this.id] & ROAD_FLAGS.tunnel) !== 0; }
  get points(): readonly Vec3[] {
    if (this.#points) return this.#points;
    const { edges: { start }, points: { xz, y } } = this.#g, out: Vec3[] = [];
    for (let i = start[this.id]; i < start[this.id + 1]; i++) out.push([xz[i * 2], y[i], xz[i * 2 + 1]]);
    return (this.#points = out);
  }
}

/** Closest place on the network, before it becomes a `RoadHit`. */
export interface Near { edge: number; x: number; y: number; z: number; distance: number; /** Metres from the start of the edge. */ s: number; /** Metres to the right of the centreline. */ right: number }

/** Lookups on the road network: edges, junctions, lanes, nearest road. */
export class RoadGraph {
  readonly data: RoadArrays;
  readonly edgeCount: number;
  readonly #views: Array<EdgeView | undefined> = [];
  readonly #exits = { any: new Map<number, readonly Exit[]>(), car: new Map<number, readonly Exit[]>(), foot: new Map<number, readonly Exit[]>() };
  readonly #seen: Uint32Array;
  #visit = 0;

  constructor(data: RoadArrays) {
    this.data = data;
    this.edgeCount = data.edges.count;
    this.#seen = new Uint32Array(data.edges.count);
  }

  edge(id: number): RoadEdge {
    if (!(id >= 0 && id < this.edgeCount)) throw new RangeError(`Road edge ${id} does not exist, there are ${this.edgeCount}`);
    return (this.#views[id] ??= new EdgeView(this.data, id));
  }

  exits(node: number, mode?: Mode): readonly Exit[] {
    const cache = this.#exits[mode ?? 'any'], known = cache.get(node);
    if (known) return known;
    const { touch, touchStart, edges } = this.data, out: Exit[] = [];
    for (let k = touchStart[node]; k < touchStart[node + 1]; k++) {
      const arc = touch[k];
      if (mode === 'foot' ? walkable(this.data, arc) : drivable(this.data, arc) || (!mode && !(edges.flags[arc >> 1] & ROAD_FLAGS.cars))) out.push({ edge: arc >> 1, direction: directionOf(arc) });
    }
    cache.set(node, out);
    return out;
  }

  nodePosition(node: number): Vec3 {
    const { nodes, touch, touchStart, edges, points } = this.data, arc = touch[touchStart[node]];
    return [nodes.xz[node * 2], points.y[arc & 1 ? edges.start[(arc >> 1) + 1] - 1 : edges.start[arc >> 1]], nodes.xz[node * 2 + 1]];
  }

  sample({ edge, direction, lane, s }: LanePosition, out: LaneSample = { x: 0, y: 0, z: 0, yaw: 0 }): LaneSample {
    const { edges: { start }, points: { xz, y }, along, length } = this.data, first = start[edge], last = start[edge + 1] - 1;
    const d = Math.min(Math.max(direction === 1 ? s : length[edge] - s, 0), length[edge]);
    let lo = first, hi = last - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (along[mid] <= d) lo = mid; else hi = mid - 1;
    }
    const i = lo, k = i + 1, span = along[k] - along[i], t = span > 0 ? (d - along[i]) / span : 0;
    let dx = xz[k * 2] - xz[i * 2], dz = xz[k * 2 + 1] - xz[i * 2 + 1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l, dz /= l;
    // Near a corner lean towards the direction in the middle of the bend.
    const soft = Math.min(SOFT, span / 2), before = d - along[i], after = along[k] - d;
    const corner = before < soft && i > first ? i - 1 : after < soft && k < last ? k : -1;
    let tx = dx, tz = dz;
    if (corner >= 0) {
      let nx = xz[corner * 2 + 2] - xz[corner * 2], nz = xz[corner * 2 + 3] - xz[corner * 2 + 1];
      const n = Math.hypot(nx, nz) || 1, w = (1 - Math.min(before, after) / soft) / 2;
      nx /= n, nz /= n;
      tx = dx * (1 - w) + nx * w, tz = dz * (1 - w) + nz * w;
      const q = Math.hypot(tx, tz);
      if (q > 0.2) tx /= q, tz /= q; else tx = dx, tz = dz;
    }
    const right = laneOffset(this.data, edge, direction, lane);
    // Right of the direction (dx, dz) with z to the south is (-dz, dx).
    out.x = xz[i * 2] + (xz[k * 2] - xz[i * 2]) * t - tz * right;
    out.y = y[i] + (y[k] - y[i]) * t;
    out.z = xz[i * 2 + 1] + (xz[k * 2 + 1] - xz[i * 2 + 1]) * t + tx * right;
    out.yaw = direction === 1 ? Math.atan2(-tx, -tz) : Math.atan2(tx, tz);
    return out;
  }

  /**
   * `y` is the height of the feet or wheels: of two roads above each other the one on that level is returned.
   * `accept` leaves edges out.
   */
  near(x: number, z: number, opts: { mode?: Mode; maxDistance?: number; y?: number; accept?: (edge: number) => boolean } = {}): Near | null {
    // The place of a thing whose physics broke is NaN: the search below would go round for ever and the page with it.
    if (!Number.isFinite(x + z)) return null;
    const { grid: g, edges, points: { xz, y }, along } = this.data, { mode, maxDistance = 400, y: level, accept } = opts;
    const cx = Math.floor((x - g.x) / g.cell), cz = Math.floor((z - g.z) / g.cell), seen = this.#seen, visit = ++this.#visit;
    const inset = Math.min(x - g.x - cx * g.cell, z - g.z - cz * g.cell, (cx + 1) * g.cell - (x - g.x), (cz + 1) * g.cell - (z - g.z));
    let best = Infinity, edge = -1, point = 0, at = 0;
    const cell = (i: number, j: number): void => {
      if (i < 0 || j < 0 || i >= g.columns || j >= g.rows) return;
      const c = j * g.columns + i;
      for (let k = g.start[c]; k < g.start[c + 1]; k++) {
        const e = g.edges[k];
        if (seen[e] === visit) continue;
        seen[e] = visit;
        if ((mode && !isOpen(edges.flags[e], mode)) || (accept && !accept(e))) continue;
        const malus = level === undefined && edges.flags[e] & ROAD_FLAGS.tunnel ? TUNNEL_MALUS : 0;
        for (let p = edges.start[e] + 1; p < edges.start[e + 1]; p++) {
          const ax = xz[p * 2 - 2], az = xz[p * 2 - 1], dx = xz[p * 2] - ax, dz = xz[p * 2 + 1] - az, l2 = dx * dx + dz * dz;
          const t = l2 > 0 ? Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / l2, 0), 1) : 0;
          const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
          if (d > maxDistance || d >= best) continue;
          const cost = level === undefined ? d + malus : Math.hypot(d, 2 * Math.max(Math.abs(y[p - 1] + (y[p] - y[p - 1]) * t - level) - 1, 0));
          if (cost < best) best = cost, edge = e, point = p, at = t;
        }
      }
    };
    for (let r = 0; ; r++) {
      const sure = (r - 1) * g.cell + inset;
      if (r && (sure > best || sure > maxDistance)) break;
      if (!r) { cell(cx, cz); continue; }
      for (let i = -r; i <= r; i++) cell(cx + i, cz - r), cell(cx + i, cz + r);
      for (let j = 1 - r; j < r; j++) cell(cx - r, cz + j), cell(cx + r, cz + j);
    }
    if (edge < 0) return null;
    const p = point, ax = xz[p * 2 - 2], az = xz[p * 2 - 1], dx = xz[p * 2] - ax, dz = xz[p * 2 + 1] - az, px = ax + dx * at, pz = az + dz * at;
    const right = (dx * (z - pz) - dz * (x - px)) / (Math.hypot(dx, dz) || 1);
    return { edge, x: px, y: y[p - 1] + (y[p] - y[p - 1]) * at, z: pz, distance: Math.hypot(x - px, z - pz), s: along[p - 1] + (along[p] - along[p - 1]) * at, right };
  }

  nearest(x: number, z: number, opts?: { mode?: Mode; maxDistance?: number; y?: number }): RoadHit | null {
    const n = this.near(x, z, opts);
    if (!n) return null;
    const { direction, lane } = laneAt(this.data, n.edge, n.right);
    return { edge: this.edge(n.edge), point: [n.x, n.y, n.z], distance: n.distance, lane: { edge: n.edge, direction, lane, s: direction === 1 ? n.s : this.data.length[n.edge] - n.s } };
  }

  edgesNear(x: number, z: number, radius: number): number[] {
    const { grid: g, edges, points: { xz } } = this.data, out: number[] = [], seen = this.#seen, visit = ++this.#visit, r2 = radius * radius;
    const i1 = Math.min(Math.floor((x + radius - g.x) / g.cell), g.columns - 1), j1 = Math.min(Math.floor((z + radius - g.z) / g.cell), g.rows - 1);
    for (let j = Math.max(Math.floor((z - radius - g.z) / g.cell), 0); j <= j1; j++) {
      for (let i = Math.max(Math.floor((x - radius - g.x) / g.cell), 0); i <= i1; i++) {
        for (let k = g.start[j * g.columns + i]; k < g.start[j * g.columns + i + 1]; k++) {
          const e = g.edges[k];
          if (seen[e] === visit) continue;
          seen[e] = visit;
          for (let p = edges.start[e] + 1; p < edges.start[e + 1]; p++) {
            const ax = xz[p * 2 - 2], az = xz[p * 2 - 1], dx = xz[p * 2] - ax, dz = xz[p * 2 + 1] - az, l2 = dx * dx + dz * dz;
            const t = l2 > 0 ? Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / l2, 0), 1) : 0;
            if ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2 <= r2) { out.push(e); break; }
          }
        }
      }
    }
    return out;
  }

  laneWidth(edge: number): number {
    return laneWidth(this.data, edge);
  }

  isRoundabout(edge: number): boolean {
    return (this.data.edges.flags[edge] & ROAD_FLAGS.roundabout) !== 0;
  }

  allows(edge: number, mode: Mode): boolean {
    return isOpen(this.data.edges.flags[edge], mode);
  }
}
