/** The way of the camera. Self-contained: shoot.mjs sends its source into the page. */

/**
 * `keys` = [{ t, from: [e, u, n], look: [e, u, n], fov }], sorted by t. Catmull-Rom in time: every key is passed at its own second, and
 * the speed does not jump there. Before the first and after the last key the camera rests.
 */
export function pose(keys, t) {
  const last = keys.length - 1, at = Math.min(keys[last].t, Math.max(keys[0].t, t));
  let i = 0;
  while (i < last - 1 && keys[i + 1].t <= at) i++;
  const a = keys[i], b = keys[Math.min(i + 1, last)], span = b.t - a.t || 1, s = (at - a.t) / span, s2 = s * s, s3 = s2 * s;
  const value = (read) => {
    const slope = (k) => {
      const before = keys[Math.max(0, k - 1)], after = keys[Math.min(last, k + 1)];
      return (read(after) - read(before)) / (after.t - before.t || 1);
    };
    return (2 * s3 - 3 * s2 + 1) * read(a) + (s3 - 2 * s2 + s) * span * slope(i) + (-2 * s3 + 3 * s2) * read(b) + (s3 - s2) * span * slope(Math.min(i + 1, last));
  };
  const point = (name) => [0, 1, 2].map((n) => value((k) => k[name][n]));
  return { from: point('from'), look: point('look'), fov: value((k) => k.fov ?? 45) };
}

/** Keys of a circle around `centre` [e, n]. Bearings in degrees from north, clockwise, say where the camera stands. */
export function orbit({ centre = [0, 0], radius, up, lookUp, from, to, seconds, fov = 40, steps = 6 }) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const k = i / steps, a = ((from + (to - from) * k) * Math.PI) / 180, height = [up].flat();
    return {
      t: seconds * k, fov,
      from: [centre[0] + Math.sin(a) * radius, height[0] + (height.at(-1) - height[0]) * k, centre[1] + Math.cos(a) * radius],
      look: [centre[0], lookUp, centre[1]],
    };
  });
}
