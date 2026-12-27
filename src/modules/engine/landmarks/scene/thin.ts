/** When is a bar thinner than a pixel, and how does it shrink out of the way of the line that takes its place? */
import type { Node } from 'three/webgpu';
import { cameraProjectionMatrix, cameraViewMatrix, screenSize, select, smoothstep, vec4 } from 'three/tsl';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/** Half width in pixels below which a bar is drawn as a line, and above which the line is gone. */
export const LINE = 0.85, SOLID = 1.15;

/** Metres that one pixel covers at this place of the world. */
export const pixelAt = (world: V3): F => cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(world, 1))).w.max(0.1).mul(2).div(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y)) as F;

/** Part of its thickness that a bar of this half width keeps: 1 from near, 0 when the line stands in. Shadows always see the whole bar. */
export const thickness = (half: F, world: V3): F => {
  const sun = cameraProjectionMatrix.mul(vec4(0, 0, 0, 1)).w.greaterThan(0.5);
  return select(half.lessThanEqual(0).or(sun), 1, smoothstep(LINE - 0.2, LINE, half.div(pixelAt(world)))) as F;
};
