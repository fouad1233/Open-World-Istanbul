import type { LaneSample, LocalText, RailKind, RailLine, RailService, Vec3 } from '@contracts';
import type { RailWay } from '@contracts/ext/rails.ts';
import { RAIL_FLAGS, type RailLineData, type RailTrack } from '@kit/world/index.ts';
import { HEAD, ROPE_SIDE } from '../tracks/sizes.ts';

/** Points of one way with everything that sampling needs. */
class Way implements RailWay {
  readonly id: string;
  readonly line: string;
  readonly opposite: string | null;
  readonly length: number;
  readonly stations: ReadonlyArray<{ name: string; s: number }>;
  readonly leavesAtStart: boolean;
  readonly leavesAtEnd: boolean;
  readonly track: RailTrack;
  #points: Vec3[] | null = null;
  /** Answer of the last search: trains and searches ask for one metre after the other. */
  #last = 0;

  constructor(id: string, line: string, opposite: string | null, track: RailTrack) {
    this.id = id;
    this.line = line;
    this.opposite = opposite;
    this.track = track;
    this.length = track.length;
    this.stations = track.stations;
    this.leavesAtStart = track.leavesAtStart;
    this.leavesAtEnd = track.leavesAtEnd;
  }

  get points(): readonly Vec3[] {
    if (this.#points) return this.#points;
    const p = this.track.points, out: Vec3[] = [];
    for (let i = 0; i < p.length; i += 3) out.push([p[i], p[i + 1], p[i + 2]]);
    return (this.#points = out);
  }

  /** Number of the point before `s`. */
  at(s: number): number {
    const { s: along } = this.track, end = along.length - 2;
    for (let i = Math.max(0, this.#last - 1); i <= Math.min(end, this.#last + 1); i++) if ((along[i] <= s || i === 0) && (i === end || s < along[i + 1])) return (this.#last = i);
    let lo = 0, hi = end;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (along[mid] <= s) lo = mid; else hi = mid - 1;
    }
    return (this.#last = lo);
  }
}

class Line implements RailLine {
  readonly id: string;
  readonly name: LocalText;
  readonly kind: RailKind;
  readonly color: string;
  readonly loop: boolean;
  readonly way: Way;
  constructor(d: RailLineData, way: Way) {
    this.id = d.id;
    this.name = d.name;
    this.kind = d.kind;
    this.color = d.color;
    this.loop = d.loop;
    this.way = way;
  }
  get points(): readonly Vec3[] { return this.way.points; }
  get length(): number { return this.way.length; }
  get stations(): ReadonlyArray<{ name: string; s: number }> { return this.way.stations; }
}

/** From the bed up to where the wheels run, and for ropes to the side: the cabins pass each other. */
function lift(t: RailTrack, kind: RailKind): RailTrack {
  const n = t.points.length / 3, points = new Float32Array(t.points), rope = kind === 'cable-car';
  for (let i = 0; i < n; i++) {
    if (!rope) { points[i * 3 + 1] += HEAD[kind]; continue; }
    const a = Math.max(i - 1, 0) * 3, b = Math.min(i + 1, n - 1) * 3, dx = t.points[b] - t.points[a], dz = t.points[b + 2] - t.points[a + 2], l = Math.hypot(dx, dz) || 1;
    points[i * 3] -= (dz / l) * ROPE_SIDE;
    points[i * 3 + 2] += (dx / l) * ROPE_SIDE;
  }
  return { ...t, points };
}

function reversed(t: RailTrack): RailTrack {
  const n = t.s.length, points = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) points.set(t.points.subarray((n - 1 - i) * 3, (n - i) * 3), i * 3), s[i] = t.length - t.s[n - 1 - i];
  return { points, s, length: t.length, flags: t.flags.slice().reverse(), stations: t.stations.map((o) => ({ name: o.name, s: t.length - o.s })).reverse(), leavesAtStart: t.leavesAtEnd, leavesAtEnd: t.leavesAtStart };
}

export class RailNetwork implements RailService {
  readonly lines = new Map<string, RailLine>();
  readonly ways = new Map<string, Way>();

  constructor(data: readonly RailLineData[]) {
    for (const d of data) {
      const back = d.loop ? null : d.back ?? reversed(d.out), out = new Way(d.id, d.id, back && `${d.id}:back`, lift(d.out, d.kind));
      this.ways.set(out.id, out);
      if (back) this.ways.set(`${d.id}:back`, new Way(`${d.id}:back`, d.id, d.id, lift(back, d.kind)));
      this.lines.set(d.id, new Line(d, out));
    }
  }

  sample(id: string, s: number, out: LaneSample & { pitch?: number } = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }): LaneSample & { pitch?: number } {
    const way = this.ways.get(id);
    if (!way) throw new Error(`There is no rail line "${id}". Known: ${[...this.lines.keys()].join(', ')}`);
    const { points: p, s: along } = way.track, d = this.lines.get(way.line)!.loop ? ((s % way.length) + way.length) % way.length : Math.min(Math.max(s, 0), way.length);
    const i = way.at(d), a = i * 3, b = a + 3, span = along[i + 1] - along[i], t = span > 0 ? (d - along[i]) / span : 0, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
    out.x = p[a] + dx * t;
    out.y = p[a + 1] + dy * t;
    out.z = p[a + 2] + dz * t;
    out.yaw = Math.atan2(-dx, -dz);
    // Not Math.hypot: it is many times slower, and the timetable asks a million times.
    out.pitch = Math.atan2(dy, Math.sqrt(dx * dx + dz * dz));
    return out;
  }

  inTunnel(id: string, s: number): boolean {
    const way = this.ways.get(id);
    return way !== undefined && (way.track.flags[way.at(s)] & RAIL_FLAGS.tunnel) !== 0;
  }

  nearestStation(x: number, z: number): { line: string; station: string; distance: number } | null {
    let best: { line: string; station: string; distance: number } | null = null;
    for (const line of this.lines.values()) {
      for (const stop of line.stations) {
        const p = this.sample(line.id, stop.s, SPOT), distance = Math.hypot(p.x - x, p.z - z);
        if (!best || distance < best.distance) best = { line: line.id, station: stop.name, distance };
      }
    }
    return best;
  }
}
const SPOT = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
