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

/** How many frames a cascade may keep its picture: far shadows move slowly on the screen. */
export const CASCADE_INTERVALS = [1, 2, 3, 5] as const;
