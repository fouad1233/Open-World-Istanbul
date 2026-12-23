import type { Node } from 'three/webgpu';
import { positionGeometry, sin, vec3 } from 'three/tsl';

/**
 * Soft blotches, 0..1, about `metres` wide, from a few sines. They live in the space of the geometry, so they stay
 * put on a moving ferry and never repeat in step with a texture.
 */
export function blotches(metres: number, phase = 0): Node<'float'> {
  const p = positionGeometry.mul(Math.PI / metres).add(phase);
  const q = p.add(vec3(sin(p.y.mul(1.31).add(p.z.mul(0.7))), sin(p.z.mul(1.17).add(p.x.mul(0.83))), sin(p.x.mul(1.23).add(p.y.mul(0.61)))).mul(1.1));
  return sin(q.x).mul(sin(q.z.mul(1.07).add(1.3))).add(sin(q.y.mul(0.93).add(q.x.mul(0.37)))).mul(0.25).add(0.5).clamp() as Node<'float'>;
}

/** White noise, 0..1, from any two numbers. */
export function hash2(p: Node<'vec2'>): Node<'float'> {
  const q = p.mul(0.1031).fract();
  const d = q.x.mul(q.y.add(33.33)).add(q.y.mul(q.x.add(17.17)));
  return q.x.add(q.y).add(d).mul(d.add(1.37)).fract() as Node<'float'>;
}
