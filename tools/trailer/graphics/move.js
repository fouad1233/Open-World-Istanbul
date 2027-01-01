/** Movement: plain functions of time without a page, so that they can be tested. Shares of a way go from 0 to 1. */

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, k) => a + (b - a) * k;
/** How far `t` is between two moments. */
export const ramp = (t, from, to) => clamp((t - from) / (to - from || 1e-6));
export const smooth = (x) => x * x * x * (x * (x * 6 - 15) + 10);
export const out = (x, power = 5) => 1 - (1 - x) ** power;
export const into = (x, power = 3) => x ** power;
export const both = (x, power = 4) => (x < 0.5 ? (2 * x) ** power / 2 : 1 - (2 - 2 * x) ** power / 2);
/** A thing on a spring that is let go at 0 and rests at 1; `swing` turns a second, `calm` how fast it dies. */
export const spring = (t, swing = 2.4, calm = 9) => (t <= 0 ? 0 : 1 - Math.exp(-calm * t) * Math.cos(2 * Math.PI * swing * t));
/** The same number for the same place, every time. */
export const noise = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** A way whose fastest moment lies on the beat. */
export const travel = (t, beat, before = 0.34, behind = 0.5) => {
  const k = ramp(t, beat - before, beat + behind), m = before / (before + behind);
  return k < m ? 0.5 * (k / m) ** 3 : 1 - 0.5 * ((1 - k) / (1 - m)) ** 3;
};

/** Values between moments, soft and never beyond the two they lie between. `keys`: [second, value, value, ...], sorted. */
export function track(keys, t) {
  const n = keys.length, k = Math.max(0, Math.min(n - 2, keys.findLastIndex((a) => a[0] <= t))), a = keys[k], b = keys[k + 1], h = b[0] - a[0], s = clamp((t - a[0]) / h);
  return a.slice(1).map((_, j) => {
    const d = (i) => (keys[i + 1][j + 1] - keys[i][j + 1]) / (keys[i + 1][0] - keys[i][0]);
    const slope = (i) => { if (i === 0 || i === n - 1) return 0; const [u, v] = [d(i - 1), d(i)]; return u * v <= 0 ? 0 : (2 * u * v) / (u + v); };
    return (2 * s ** 3 - 3 * s ** 2 + 1) * a[j + 1] + (s ** 3 - 2 * s ** 2 + s) * h * slope(k) + (3 * s ** 2 - 2 * s ** 3) * b[j + 1] + (s ** 3 - s ** 2) * h * slope(k + 1);
  });
}
