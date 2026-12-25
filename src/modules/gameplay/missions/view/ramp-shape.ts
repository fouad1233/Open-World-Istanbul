import type { ColliderShape, Vec3 } from '@contracts';

export interface RampSize {
  length: number;
  height: number;
  width: number;
}

/** Collider of the ramp: a wedge, foot at the origin, rising towards -Z. */
export function rampHull({ length, height, width }: RampSize): ColliderShape {
  const points: Vec3[] = [];
  for (const x of [-width / 2, width / 2]) points.push([x, 0, 0], [x, 0, -length], [x, height, -length]);
  return { shape: 'hull', points: new Float32Array(points.flat()) };
}
