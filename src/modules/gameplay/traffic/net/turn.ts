import { clamp } from '@core';
import type { LinePoint } from './edge-line.ts';

/** Metres between the middles of two cars that touch, with a little air. */
const TOUCH = 2.35;

/** The curve through a junction from one lane into another. Lengths in metres. */
export interface Turn {
  readonly id: number;
  readonly node: number;
  readonly from: number;
  readonly fromLane: number;
  readonly to: number;
  readonly toLane: number;
  readonly length: number;
  /** Change of direction, radians, right positive. */
  readonly angle: number;
  /** Metres per second. */
  readonly pace: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  readonly tx: Float32Array;
  readonly tz: Float32Array;
}

/** Where two curves share the road: from, to on the first and from, to on the second. */
export interface Clash { a0: number; a1: number; b0: number; b1: number }

export function makeTurn(id: number, ends: Pick<Turn, 'node' | 'from' | 'fromLane' | 'to' | 'toLane'>, a: LinePoint, b: LinePoint, nodeY: number): Turn {
  const span = Math.hypot(b.x - a.x, b.z - a.z), angle = Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz);
  // Longer handles for tight turns, so that a turn of 90° is a quarter circle and turning back is a loop.
  const reach = Math.max(span * (0.33 + 0.1 * Math.abs(angle)), Math.abs(angle) > 2.4 ? 5 : 0), n = Math.max(3, Math.ceil((span + reach) / 1.2));
  const x = new Float32Array(n + 1), y = new Float32Array(n + 1), z = new Float32Array(n + 1), tx = new Float32Array(n + 1), tz = new Float32Array(n + 1);
  const [cx, cz, dx, dz] = [a.x + a.tx * reach, a.z + a.tz * reach, b.x - b.tx * reach, b.z - b.tz * reach];
  let length = 0, sharpest = 1e-3;
  for (let i = 0; i <= n; i++) {
    const t = i / n, q = 1 - t, [c0, c1, c2, c3] = [q * q * q, 3 * q * q * t, 3 * q * t * t, t * t * t];
    x[i] = c0 * a.x + c1 * cx + c2 * dx + c3 * b.x;
    z[i] = c0 * a.z + c1 * cz + c2 * dz + c3 * b.z;
    y[i] = q * q * a.y + 2 * q * t * nodeY + t * t * b.y;
    const [ex, ez] = [q * q * (cx - a.x) + 2 * q * t * (dx - cx) + t * t * (b.x - dx), q * q * (cz - a.z) + 2 * q * t * (dz - cz) + t * t * (b.z - dz)], l = Math.hypot(ex, ez) || 1;
    tx[i] = ex / l;
    tz[i] = ez / l;
    if (!i) continue;
    const piece = Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]);
    length += piece;
    sharpest = Math.max(sharpest, Math.abs(Math.atan2(tx[i - 1] * tz[i] - tz[i - 1] * tx[i], tx[i - 1] * tx[i] + tz[i - 1] * tz[i])) / Math.max(piece, 0.4));
  }
  return { id, ...ends, length: Math.max(length, 0.5), angle, pace: clamp(Math.sqrt(2.6 / sharpest), 2.6, 30), x, y, z, tx, tz };
}

/** `p` metres into the curve, `u` metres to the right of it. */
export function turnAt(turn: Turn, p: number, u: number, out: LinePoint): LinePoint {
  const n = turn.x.length - 1, f = clamp((p / turn.length) * n, 0, n), i = Math.min(n - 1, Math.floor(f)), t = f - i;
  const tx = turn.tx[i] + (turn.tx[i + 1] - turn.tx[i]) * t, tz = turn.tz[i] + (turn.tz[i + 1] - turn.tz[i]) * t, l = Math.hypot(tx, tz) || 1;
  out.tx = tx / l;
  out.tz = tz / l;
  out.x = turn.x[i] + (turn.x[i + 1] - turn.x[i]) * t - out.tz * u;
  out.z = turn.z[i] + (turn.z[i + 1] - turn.z[i]) * t + out.tx * u;
  out.y = turn.y[i] + (turn.y[i + 1] - turn.y[i]) * t;
  out.slope = ((turn.y[i + 1] - turn.y[i]) * n) / turn.length;
  return out;
}

export function findClash(a: Turn, b: Turn): Clash | null {
  const na = a.x.length, nb = b.x.length;
  let a0 = Infinity, a1 = -1, b0 = Infinity, b1 = -1;
  for (let i = 0; i < na; i++) {
    for (let j = 0; j < nb; j++) {
      if ((a.x[i] - b.x[j]) ** 2 + (a.z[i] - b.z[j]) ** 2 > TOUCH * TOUCH) continue;
      if (i < a0) a0 = i;
      if (i > a1) a1 = i;
      if (j < b0) b0 = j;
      if (j > b1) b1 = j;
    }
  }
  if (a1 < 0) return null;
  const pa = a.length / (na - 1), pb = b.length / (nb - 1);
  return { a0: a0 * pa, a1: a1 * pa, b0: b0 * pb, b1: b1 * pb };
}
