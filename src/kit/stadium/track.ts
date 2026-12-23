/** The track of a roller coaster as a function of the distance run: a closed smooth curve through control points. Pure. */
import type { Vec3 } from '@contracts';

export interface TrackFrame {
  position: Vec3;
  /** Unit vectors: direction of travel, to the right of it, and out of the top of the car. */
  tangent: Vec3;
  right: Vec3;
  up: Vec3;
  /** Rotation.y and rotation.x of a model whose front is -Z (apply in the order Y, X). */
  yaw: number;
  pitch: number;
}

export interface CoasterTrack {
  /** Length of one round, metres. */
  length: number;
  /** Highest point of the rails. */
  top: number;
  at(s: number): TrackFrame;
  /** Speed at distance `s` of a train that leaves the highest point at walking pace, m/s. */
  speed(s: number): number;
}

/** A lift hill, a first drop, a hill and two turns: fits in about 56 x 30 m. */
export const COASTER_POINTS: readonly Vec3[] = [
  [-24, 2, -12], [-10, 2, -13], [4, 7, -13], [18, 15, -12], [26, 16, -5], [27, 13, 5], [20, 5, 12],
  [10, 2.5, 13], [1, 9, 11], [-8, 3, 8], [-17, 6, 13], [-26, 8, 8], [-28, 4, -4],
];

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (v: Vec3): Vec3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function catmull(p: readonly Vec3[], i: number, t: number): Vec3 {
  const n = p.length;
  const [a, b, c, d] = [p[(i - 1 + n) % n]!, p[i % n]!, p[(i + 1) % n]!, p[(i + 2) % n]!];
  const f = (k: 0 | 1 | 2): number =>
    0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
  return [f(0), f(1), f(2)];
}

export function coasterTrack(points: readonly Vec3[] = COASTER_POINTS): CoasterTrack {
  const samples: Vec3[] = [], lengths: number[] = [];
  let length = 0;
  for (let i = 0; i < points.length; i++) {
    for (let j = 0; j < 24; j++) {
      const p = catmull(points, i, j / 24);
      if (samples.length) length += Math.hypot(...sub(p, samples[samples.length - 1]!));
      samples.push(p);
      lengths.push(length);
    }
  }
  length += Math.hypot(...sub(samples[0]!, samples[samples.length - 1]!));
  const top = Math.max(...samples.map((p) => p[1]));
  const position = (s: number): Vec3 => {
    const u = ((s % length) + length) % length;
    let lo = 0, hi = samples.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (lengths[m]! <= u) lo = m; else hi = m - 1; }
    const a = samples[lo]!, b = samples[(lo + 1) % samples.length]!;
    const end = lo + 1 < samples.length ? lengths[lo + 1]! : length;
    const t = (u - lengths[lo]!) / (end - lengths[lo]! || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
  const at = (s: number): TrackFrame => {
    const tangent = unit(sub(position(s + 0.6), position(s - 0.6)));
    // Bank into the turn: the sharper the turn and the faster the train, the more.
    const before = unit(sub(position(s - 1), position(s - 4))), after = unit(sub(position(s + 4), position(s + 1)));
    const turn = Math.atan2(before[0] * after[2] - before[2] * after[0], before[0] * after[0] + before[2] * after[2]);
    const flatRight = unit(cross(tangent, [0, 1, 0]));
    const flatUp = cross(flatRight, tangent);
    const bank = Math.max(-0.7, Math.min(0.7, turn * 2.2));
    const c = Math.cos(bank), n = Math.sin(bank);
    const right: Vec3 = [flatRight[0] * c - flatUp[0] * n, flatRight[1] * c - flatUp[1] * n, flatRight[2] * c - flatUp[2] * n];
    const up = cross(right, tangent);
    return { position: position(s), tangent, right, up, yaw: Math.atan2(-tangent[0], -tangent[2]), pitch: Math.asin(tangent[1]) };
  };
  return { length, top, at, speed: (s) => Math.sqrt(4 + 2 * 9.81 * 0.82 * Math.max(0, top - position(s)[1])) };
}
