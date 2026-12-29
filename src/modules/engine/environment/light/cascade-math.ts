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

/** Degrees. The view of a driver widens with the speed, a little in every picture. */
const VIEW_STEP = 5;
/**
 * The angle of view the maps are made for: `made`, as long as that holds `fov` and is not much too wide. Maps that follow every tenth of a degree get
 * another grid each time, and all edges of all shadows are drawn anew: the street flickers whenever the car gets faster or slower.
 */
export const roomyView = (fov: number, made: number): number => (made >= fov && made < fov + 2 * VIEW_STEP ? made : Math.ceil(fov / VIEW_STEP) * VIEW_STEP);

/** Seconds a cascade may keep its picture: what moves far away moves slowly on the screen, and nobody sees a shadow lag by one picture. */
export const CASCADE_INTERVALS = [1 / 30, 1 / 15, 1 / 10, 1 / 6] as const;
/**
 * The same while the camera rides along. There a map that is one picture old shows: the own car leaves its shadow behind by half a metre
 * and catches it again in the next picture, so the shadow trembles and the car seems to float. Hence the nearest map is new in every picture.
 */
export const RIDING_INTERVALS = [0, 1 / 30, 1 / 15, 1 / 8] as const;
/** Metres per second from which the camera rides: faster than a runner. */
export const RIDING = 6;

/** Moves `offset` metres from a corner of the grid to the nearest corner. */
export const wholeTexels = (offset: number, texel: number): number => Math.round(offset / texel) * texel;
/** Pictures do not come evenly; a map that is due in this many seconds is due now. */
const EARLY = 0.004;

/** Of all maps that are merely old, the one that waits longest gets its turn; -1 = none. So two maps rarely fall into one picture. */
export function longestDue(ages: readonly number[], intervals: readonly number[]): number {
  let best = -1, most = 1;
  ages.forEach((age, i) => {
    // A map that is new in every picture needs no turn.
    const share = intervals[i]! > 0 ? (age + EARLY) / intervals[i]! : 0;
    if (share >= most) [best, most] = [i, share];
  });
  return best;
}
