/** Curves for clips. `u` is always the phase of the clip, 0..1. */
export const TAU = Math.PI * 2;

/** Cosine wave with `n` periods per clip, +1 at phase `at`. */
export const wave = (u: number, n = 1, at = 0): number => Math.cos(TAU * n * (u - at));

/** Smooth 0 -> 1 -> 0 hump between a and b, wrapping around the end of the clip. */
export function bump(u: number, a: number, b: number): number {
  const w = b - a, t = (((u - a) % 1) + 1) % 1;
  return t >= w ? 0 : Math.sin((Math.PI * t) / w) ** 2;
}

/** 0 before a, 1 after b, smooth in between. */
export function ramp(u: number, a: number, b: number): number {
  const t = Math.max(0, Math.min(1, (u - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** 1 between b and c, smooth flanks a..b and c..d, wrapping. For glances and gestures inside a loop. */
export function plateau(u: number, a: number, b: number, c: number, d: number): number {
  const t = (((u - a) % 1) + 1) % 1;
  return t < d - a ? ramp(t, 0, b - a) * (1 - ramp(t, c - a, d - a)) : 0;
}

/** Slow aimless movement, -1..1, that closes with the clip: three waves of `n`, 2n+1 and 3n+2 periods. */
export const drift = (u: number, n = 1, at = 0): number => 0.55 * wave(u, n, at) + 0.3 * wave(u, 2 * n + 1, at * 1.7 + 0.13) + 0.15 * wave(u, 3 * n + 2, at * 2.3 + 0.41);

export function hermite(t: number, a: number, da: number, b: number, db: number): number {
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * da + (3 * t2 - 2 * t3) * b + (t3 - t2) * db;
}

/**
 * Slopes for a cubic through the points that never overshoots (Fritsch-Carlson): extremes ease in and out,
 * equal neighbours hold still. `period` > 0 closes the curve.
 */
export function monotoneSlopes(times: readonly number[], values: ArrayLike<number>, period: number, out: Float64Array): void {
  const n = times.length;
  const secant = (i: number): number => {
    const j = i + 1;
    return j < n ? (values[j]! - values[i]!) / (times[j]! - times[i]!) : (values[0]! - values[i]!) / (times[0]! + period - times[i]!);
  };
  const span = (i: number): number => (i + 1 < n ? times[i + 1]! - times[i]! : times[0]! + period - times[i]!);
  for (let i = 0; i < n; i++) {
    if (!period && (i === 0 || i === n - 1)) {
      out[i] = 0;
      continue;
    }
    const before = (i + n - 1) % n, d0 = secant(before), d1 = secant(i);
    if (d0 * d1 <= 0) out[i] = 0;
    else {
      const h0 = span(before), h1 = span(i), w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
      out[i] = (w0 + w1) / (w0 / d0 + w1 / d1);
    }
  }
}
