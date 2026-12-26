/** Geometry of cascaded shadows: how the view is cut into slices and how big a circle around each slice must be. */

/** Far ends of the slices in metres; near slices are short because the eye sees more detail there. */
export function cascadeSplits(count: number, reach: number, near = 2.5, lambda = 0.82): number[] {
  return Array.from({ length: count }, (_, i) => {
    const f = (i + 1) / count;
    return lambda * near * (reach / near) ** f + (1 - lambda) * (near + (reach - near) * f);
  });
}

/**
 * Smallest sphere around a slice of the view pyramid: distance of its centre from the eye and its radius.
 * A sphere keeps its size when the camera turns, so shadow edges do not crawl.
 */
export function sliceSphere(near: number, far: number, fovY: number, aspect: number): { centre: number; radius: number } {
  const t = Math.tan(fovY / 2), k2 = t * t * (1 + aspect * aspect);
  const centre = Math.min(far, ((far + near) * (1 + k2)) / 2);
  const radius = Math.max(Math.hypot(far - centre, far * Math.sqrt(k2)), Math.hypot(centre - near, near * Math.sqrt(k2)));
  return { centre, radius };
}

/** Seconds a cascade may keep its picture: what moves far away moves slowly on the screen, and nobody sees a shadow lag by one picture. */
export const CASCADE_INTERVALS = [1 / 30, 1 / 15, 1 / 10, 1 / 6] as const;
/** Pictures do not come evenly; a map that is due in this many seconds is due now. */
const EARLY = 0.004;

/** Of all maps that are merely old, the one that waits longest gets its turn; -1 = none. So two maps rarely fall into one picture. */
export function longestDue(ages: readonly number[], intervals: readonly number[]): number {
  let best = -1, most = 1;
  ages.forEach((age, i) => {
    const share = (age + EARLY) / intervals[i]!;
    if (share >= most) [best, most] = [i, share];
  });
  return best;
}
