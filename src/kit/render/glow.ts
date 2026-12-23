import type { Node, Object3D } from 'three/webgpu';
import { float, instanceIndex, mix, positionGeometry, select, smoothstep, step, uniform, varying, vec2, vec3 } from 'three/tsl';
import { globals } from './globals.ts';
import type { VertexSurface } from './material-table.ts';
import { hash2 } from './noise.ts';

/** Differs between two copies of one model, stays the same for the life of a copy. */
const objectSeed = uniform(0).onObjectUpdate(({ object }: { object?: Object3D | null }) => ((object?.id ?? 0) * 0.618034) % 1);

/**
 * Light that a surface gives off by itself. Lamps and signs glow in their own tint. Windows (`lit` < 1) draw lots:
 * some rooms are warm, some cool, some dark, and each switches at its own moment of the evening. `mask` keeps
 * mullions and spandrels of a curtain wall dark.
 */
export function glow(s: VertexSurface, mask: Node<'float'>): Node<'vec3'> {
  // Without seeds the first corner of the triangle must do; quads share it.
  const corner = varying(hash2(positionGeometry.xz.add(positionGeometry.y.mul(7.3)).mul(13.7)), 'vGlowCorner').setInterpolation('flat', 'first');
  const own = select(s.seed.greaterThan(0.001), s.seed, corner);
  const grid = s.panes.x.greaterThan(0.5);
  const cell = select(grid, s.repeat.mul(s.panes).floor(), vec2(0));
  const seed = hash2(cell.add(vec2(own.mul(97).floor(), float(instanceIndex).mul(3.7).add(objectSeed.mul(251).floor()))));
  const kind = hash2(vec2(seed.mul(311).floor(), cell.x.add(cell.y.mul(17)).add(5)));

  const dusk = smoothstep(seed.mul(0.45), seed.mul(0.45).add(0.12), globals.night);
  const room = mix(vec3(1, 0.62, 0.3), mix(vec3(1, 0.8, 0.56), vec3(0.75, 0.88, 1), step(0.86, kind)), step(0.45, kind)).mul(kind.mul(7.3).fract().mul(0.7).add(0.45));
  const window = step(kind.add(seed.mul(1.7)).fract(), s.lit).mul(room);
  const isRoom = step(s.lit, 0.999);
  const source = mix(s.tint, window, isRoom);
  return source.mul(s.emissive).mul(mix(float(1), dusk, s.nightOnly)).mul(mix(float(1), mask, isRoom)).mul(2.5) as Node<'vec3'>;
}
