import type { LaneSample, RailKind } from '@contracts';
import type { RailWay } from '@contracts/ext/rails.ts';
import { angleDelta, clamp, smoothstep } from '@core';
import { Beside, SINGLE } from './beside.ts';

/** What the circuit needs from the `rails` service. */
export interface Tracks {
  readonly ways: ReadonlyMap<string, RailWay>;
  sample(way: string, s: number, out?: LaneSample & { pitch?: number }): LaneSample & { pitch?: number };
  inTunnel(way: string, s: number): boolean;
}

export interface Stop {
  name: string;
  /** Metres along the circuit where the middle of the train stands. */
  u: number;
  leg: number;
  /** The train turns round here. */
  terminal: boolean;
}

/** One direction of travel: circuit metres `u0..u1` lie on `way` from metre `s0` on. */
export interface Leg {
  way: string;
  u0: number;
  u1: number;
  s0: number;
  /** Sideways offset (m, + = right) of the track the train comes from at the start of the leg; it crosses over within `cross` metres. */
  aside: number;
  cross: number;
  /** Until so many metres after its start a train on this leg is in the way of those that arrive. */
  clear: number;
  /** The other direction; null on a loop. */
  beside: Beside | null;
  /** Nobody sees the train between this leg and the next one: the real line goes on beyond the map. */
  leaves: boolean;
}

export interface TrackPoint extends LaneSample { pitch: number }

/** Tracks farther apart than this at a terminal have no crossover: the train changes unseen. */
const CROSS_MAX = 24;

/**
 * The endless way of a train: out, over the crossover, back, over the crossover. Distances `u` count on for ever modulo `length`.
 * `half` = half the length of the train: at the ends of the track the whole train must stand on it.
 */
export class Circuit {
  readonly legs: readonly Leg[];
  readonly stops: readonly Stop[];
  readonly length: number;
  readonly loop: boolean;
  readonly half: number;
  readonly kind: RailKind;
  readonly #tracks: Tracks;
  readonly #width: number;
  /** Per leg: middle and offset of the siding where two trains on one track pass each other. */
  #siding: ReadonlyArray<{ u: number; push: number }> | null = null;

  constructor(tracks: Tracks, line: { id: string; kind: RailKind; loop: boolean }, half: number, width = 2.65) {
    this.#tracks = tracks;
    this.#width = width;
    this.half = half;
    this.kind = line.kind;
    const out = tracks.ways.get(line.id)!, back = out.opposite === null ? null : tracks.ways.get(out.opposite)!;
    this.loop = line.loop || !back;
    if (!back || this.loop) {
      this.legs = [{ way: out.id, u0: 0, u1: out.length, s0: 0, aside: 0, cross: 1, clear: 0, beside: null, leaves: false }];
      this.length = out.length;
      this.stops = out.stations.map((o) => ({ name: o.name, u: o.s, leg: 0, terminal: false }));
      return;
    }
    // Underground and on ropes the ends are where the map says; above ground the last car must not stand beyond the rails.
    const inset = line.kind === 'cable-car' ? 0 : half + 1;
    const stopAt = (w: RailWay, s: number): number => (w.length > 2 * inset + 20 ? clamp(s, inset, w.length - inset) : s);
    const places = (w: RailWay): Array<{ name: string; s: number }> => w.stations.map((o) => ({ name: o.name, s: stopAt(w, o.s) }));
    const a = places(out), b = places(back);
    const end = (w: RailWay, list: typeof a): number => (w.leavesAtEnd ? w.length + half : list.at(-1)!.s);
    const start = (w: RailWay, list: typeof a, from: { way: RailWay; s: number }): { s: number; aside: number } => {
      if (w.leavesAtStart) return { s: -half, aside: 0 };
      const p = tracks.sample(from.way.id, from.s, P), near = project(tracks, w, p.x, p.z);
      return Math.abs(near.aside) < CROSS_MAX && near.off < 3 ? { s: near.s, aside: near.aside } : { s: list[0]!.s, aside: 0 };
    };
    const endA = end(out, a), endB = end(back, b), startA = start(out, a, { way: back, s: endB }), startB = start(back, b, { way: out, s: endA });
    const legs: Leg[] = [], stops: Stop[] = [];
    let u = 0;
    for (const [i, [w, list, from, to]] of ([[out, a, startA, endA], [back, b, startB, endB]] as const).entries()) {
      const u1 = u + to - from.s;
      const beside = new Beside(tracks, w, w === out ? back : out, width), cross = clamp(Math.abs(from.aside) * 14, 40, 110);
      legs.push({ way: w.id, u0: u, u1, s0: from.s, aside: from.aside, cross, clear: Math.max(cross, beside.singleFromStart() - from.s), beside, leaves: w.leavesAtEnd });
      // The first station of a leg is where the train has just turned; it belongs to the end of the leg before.
      if (w.leavesAtStart) stops.push({ name: list[0]!.name, u: u + list[0]!.s - from.s, leg: i, terminal: false });
      for (const o of list.slice(1)) stops.push({ name: o.name, u: u + o.s - from.s, leg: i, terminal: o === list.at(-1) && !w.leavesAtEnd });
      u = u1;
    }
    this.legs = legs;
    this.stops = stops.filter((s, i) => i === 0 || s.u - stops[i - 1]!.u > 1);
    this.length = u;
  }

  wrap(u: number): number {
    return ((u % this.length) + this.length) % this.length;
  }

  legAt(u: number): number {
    return this.legs.length > 1 && u >= this.legs[1]!.u0 ? 1 : 0;
  }

  /** Point of the track, for a wheel of a train that is on leg `leg`: axles may hang over the end of their leg. */
  at(u: number, leg: number, out: TrackPoint): TrackPoint {
    const l = this.legs[leg]!, s = l.s0 + u - l.u0;
    if (this.loop) return this.#tracks.sample(l.way, s, out) as TrackPoint;
    const way = this.#tracks.ways.get(l.way)!, d = clamp(s, 0, way.length);
    this.#tracks.sample(l.way, d, out);
    if (s !== d) {
      // Straight on beyond the last rail.
      out.x -= Math.sin(out.yaw) * (s - d);
      out.z -= Math.cos(out.yaw) * (s - d);
      out.y += Math.tan(out.pitch) * (s - d);
    }
    const by = this.#siding?.[leg], reach = by ? Math.abs(u - by.u) : Infinity;
    const lean = by && reach < this.half + 40 ? larger(l.beside?.shift(d) ?? 0, by.push * (1 - smoothstep(this.half + 6, this.half + 40, reach))) : (l.beside?.shift(d) ?? 0);
    const k = lean + (l.aside && u - l.u0 < l.cross ? l.aside * (1 - smoothstep(0, l.cross, u - l.u0)) : 0);
    if (k) {
      out.x += Math.cos(out.yaw) * k;
      out.z -= Math.sin(out.yaw) * k;
    }
    return out;
  }

  /** Two trains meet when one is at `a` on the way out and the other at `b` on the way back: gives them room there. */
  passAt(a: number, b: number): void {
    this.#siding = [a, b].map((u, leg) => {
      const l = this.legs[leg]!;
      let least = Infinity, widest = 0;
      for (let d = -this.half - 10; d <= this.half + 10; d += 5) {
        const aside = l.beside!.at(l.s0 + u + d - l.u0);
        least = Math.min(least, Math.abs(aside));
        if (Math.abs(aside) > Math.abs(widest)) widest = aside;
      }
      // Away from the other track, to the right when there is only one.
      return { u, push: (widest > SINGLE ? -1 : 1) * Math.max(0, (this.#width + 0.5 - least) / 2) };
    });
  }

  inTunnel(u: number): boolean {
    const l = this.legs[this.legAt(u)]!;
    return this.#tracks.inTunnel(l.way, clamp(l.s0 + u - l.u0, 0, this.#tracks.ways.get(l.way)!.length));
  }

  /** Curve radius in metres around `u`, at most 5000. */
  radius(u: number): number {
    const leg = this.legAt(u), a = this.at(u - 7, leg, P).yaw, b = this.at(u + 7, leg, P).yaw;
    return Math.min(5000, 14 / Math.max(1e-6, Math.abs(angleDelta(a, b))));
  }
}

const larger = (a: number, b: number): number => (Math.abs(a) > Math.abs(b) ? a : b);
const P: TrackPoint = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };

/** Nearest point of a way: metre, sideways distance (+ = right of the way) and what is missing along it. */
export function project(tracks: Tracks, way: RailWay, x: number, z: number): { s: number; aside: number; off: number; distance: number } {
  let best = 0, least = Infinity;
  const step = 12, q = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  const look = (from: number, to: number, by: number): void => {
    for (let s = Math.max(0, from); s <= Math.min(way.length, to); s += by) {
      tracks.sample(way.id, s, q);
      const d = (q.x - x) ** 2 + (q.z - z) ** 2;
      if (d < least) [best, least] = [s, d];
    }
  };
  look(0, way.length, step);
  look(best - step, best + step, 0.5);
  look(best - 0.5, best + 0.5, 0.05);
  tracks.sample(way.id, best, q);
  const dx = x - q.x, dz = z - q.z;
  return { s: best, aside: dx * Math.cos(q.yaw) - dz * Math.sin(q.yaw), off: Math.abs(dx * Math.sin(q.yaw) + dz * Math.cos(q.yaw)), distance: Math.sqrt(least) };
}
