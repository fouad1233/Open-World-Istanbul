import type { ModelBuilderApi, Vec2 } from '@contracts';

export interface Side {
  /** Length of the wall in metres; x runs from -length/2 to +length/2, left to right seen from outside. */
  length: number;
  index: number;
  /** Direction the wall looks to in the frame of the model. */
  normal: Vec2;
}

/** Runs `draw` at the foot of every wall of a footprint: x along the wall, -Z outwards. Any winding. */
export function alongOutline(b: ModelBuilderApi, outline: readonly Vec2[], draw: (b: ModelBuilderApi, side: Side) => void): void {
  const area = outline.reduce((sum, [x, z], i) => { const [u, w] = outline[(i + 1) % outline.length]!; return sum + x * w - u * z; }, 0);
  outline.forEach(([x, z], index) => {
    const [u, w] = outline[(index + 1) % outline.length]!, dx = u - x, dz = w - z, length = Math.hypot(dx, dz), s = Math.sign(area) / length;
    const normal: Vec2 = [dz * s, -dx * s];
    b.at({ x: (x + u) / 2, z: (z + w) / 2, ry: Math.atan2(-normal[0], -normal[1]) }, (c) => draw(c, { length, index, normal }));
  });
}

/** Middles of `count` equal bays over a length. */
export const bayCentres = (length: number, count: number): number[] => Array.from({ length: count }, (_, i) => ((i + 0.5) / count - 0.5) * length);

export const rect = (x0: number, z0: number, x1: number, z1: number): Vec2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
