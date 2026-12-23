import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';

/** Position and turn of one copy of a part. */
export interface Place { x: number; y: number; z: number; ry: number }

/** Height of the ground or the sea in the frame of the model. */
export type Ground = number | ((x: number, z: number) => number);

export const groundAt = (ground: Ground, x: number, z: number): number => (typeof ground === 'number' ? ground : ground(x, z));

export interface Stretch {
  /** Metres from the start of the deck; default the whole deck. */
  from?: number;
  to?: number;
}

/**
 * The line every bridge is built around: the top of the road surface as it comes from the map, and its width.
 * `s` is the way along the line in metres, `x` is measured to the right of the way, `y` upwards from the road surface.
 */
export class Deck {
  readonly points: readonly Vec3[];
  readonly width: number;
  readonly length: number;
  readonly #marks: number[] = [0];

  constructor(points: readonly Vec3[], width: number) {
    this.points = points.filter((p, i) => i === 0 || Math.hypot(p[0] - points[i - 1]![0], p[2] - points[i - 1]![2]) > 1e-3);
    if (this.points.length < 2) throw new Error('A deck needs at least 2 different points');
    this.width = width;
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1]!, b = this.points[i]!;
      this.#marks.push(this.#marks[i - 1]! + Math.hypot(b[0] - a[0], b[2] - a[2]));
    }
    this.length = this.#marks[this.#marks.length - 1]!;
  }

  /** A point of the deck. Before the start and behind the end the line goes straight on. */
  at(s: number, x = 0, y = 0): Vec3 {
    const { a, d, t, rise } = this.#find(s);
    return [a[0] + d[0] * t - d[1] * x, a[1] + rise * t + y, a[2] + d[1] * t + d[0] * x];
  }

  /** Turn about +Y that makes the front (-Z) look along the way. */
  yaw(s: number): number {
    const { d } = this.#find(s);
    return Math.atan2(-d[0], -d[1]);
  }

  /** Runs `fn` with -Z along the way, +X to the right and the road surface at y = 0. */
  inside(b: ModelBuilderApi, s: number, fn: (b: ModelBuilderApi) => void, x = 0, y = 0): void {
    const p = this.at(s, x, y);
    b.at({ x: p[0], y: p[1], z: p[2], ry: this.yaw(s) }, fn);
  }

  /** The line between two stations, thinned to `tolerance` metres; pieces no longer than `step`. */
  path(opts: Stretch & { x?: number; y?: number; step?: number; tolerance?: number } = {}): Vec3[] {
    const { from = 0, to = this.length, x = 0, y = 0, step = Infinity, tolerance = 0.02 } = opts;
    const stations = [from, ...this.#marks.filter((m) => m > from + 0.01 && m < to - 0.01), to];
    const kept = thin(stations, stations.map((s) => this.at(s)), tolerance);
    return kept.flatMap((s, i) => {
      if (i === 0) return [this.at(s, x, y)];
      const before = kept[i - 1]!, n = Math.max(1, Math.ceil((s - before) / step));
      return Array.from({ length: n }, (_, k) => this.at(before + ((s - before) * (k + 1)) / n, x, y));
    });
  }

  /**
   * Sweeps a profile of [right, up] points along the deck. Written counter-clockwise (floor from left to right first) the faces
   * look outwards. Far away the line gets fewer points.
   */
  sweep(b: ModelBuilderApi, profile: readonly Vec2[], opts: Stretch & { open?: boolean; smooth?: boolean; step?: number } = {}): void {
    const path = this.path({ from: opts.from, to: opts.to, step: opts.step ?? [60, 160, Infinity][b.lod], tolerance: [0.03, 0.25, 1.2][b.lod] });
    b.sweep(opts.open ? profile : [...profile, profile[0]!], path, { capEnds: !opts.open, smooth: opts.smooth });
  }

  /** Even places along the deck, front (-Z) along the way; `turn` is added to the yaw. */
  places(step: number, opts: Stretch & { x?: number; y?: number; turn?: number; ends?: boolean } = {}): Place[] {
    const { from = 0, to = this.length, x = 0, y = 0, turn = 0, ends = true } = opts;
    const n = Math.max(1, Math.round((to - from) / step));
    return Array.from({ length: ends ? n + 1 : n }, (_, i) => {
      const s = from + ((to - from) * (i + (ends ? 0 : 0.5))) / n, p = this.at(s, x, y);
      return { x: p[0], y: p[1], z: p[2], ry: this.yaw(s) + turn };
    });
  }

  #find(s: number): { a: Vec3; d: Vec2; t: number; rise: number } {
    const m = this.#marks;
    let i = 0;
    while (i < m.length - 2 && s > m[i + 1]!) i++;
    const a = this.points[i]!, b = this.points[i + 1]!, l = m[i + 1]! - m[i]!;
    return { a, d: [(b[0] - a[0]) / l, (b[2] - a[2]) / l], t: s - m[i]!, rise: (b[1] - a[1]) / l };
  }
}

/** Leaves out stations whose point lies closer than `tolerance` to the line between its neighbours (Douglas and Peucker). */
function thin(stations: readonly number[], points: readonly Vec3[], tolerance: number): number[] {
  const keep = new Set([0, points.length - 1]);
  const split = (i: number, j: number): void => {
    let worst = tolerance, k = -1;
    const a = points[i]!, b = points[j]!, span = stations[j]! - stations[i]!;
    for (let q = i + 1; q < j; q++) {
      const t = (stations[q]! - stations[i]!) / span, p = points[q]!;
      const off = Math.hypot(p[0] - a[0] - (b[0] - a[0]) * t, p[1] - a[1] - (b[1] - a[1]) * t, p[2] - a[2] - (b[2] - a[2]) * t);
      if (off > worst) [worst, k] = [off, q];
    }
    if (k < 0) return;
    keep.add(k);
    split(i, k);
    split(k, j);
  };
  split(0, points.length - 1);
  return stations.filter((_, i) => keep.has(i));
}

/** Deck over a line of map points; the start of every bridge. */
export const deckLine = (points: readonly Vec3[], width: number): Deck => new Deck(points, width);

/** Straight deck along +X, centred, `y` high at the ends and `camber` metres higher in the middle: for samples, footbridges, parks. */
export function straightDeck(length: number, width: number, opts: { y?: number; camber?: number; pieces?: number } = {}): Deck {
  const { y = 0, camber = 0, pieces = camber ? 24 : 1 } = opts;
  return new Deck(Array.from({ length: pieces + 1 }, (_, i): Vec3 => {
    const t = i / pieces;
    return [(t - 0.5) * length, y + 4 * camber * t * (1 - t), 0];
  }), width);
}
