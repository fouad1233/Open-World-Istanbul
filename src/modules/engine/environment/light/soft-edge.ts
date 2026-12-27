import type { LightShadow, Matrix3, Node, UniformNode } from 'three/webgpu';
import { float, Fn, If, ivec2, normalFlat, cameraViewMatrix, reference, renderGroup, texture, textureLoad, vec2, vec4 } from 'three/tsl';

type FilterInput = { depthTexture: Parameters<typeof texture>[0]; shadowCoord: Node<'vec3'>; shadow: LightShadow };
type Compared = { compare(z: Node<'float'>): Node<'float'> };
export type ShadowFilter = () => Node<'float'>;

/** Even square of compared samples; the hardware blends inside each one, so edges are smooth without noise. */
export function boxFilter(side: number, spread: number): ShadowFilter {
  return Fn(({ depthTexture, shadowCoord, shadow: s }: FilterInput) => {
    const size = (reference('mapSize', 'vec2', s) as unknown as Node<'vec2'> & { setGroup(g: unknown): Node<'vec2'> }).setGroup(renderGroup);
    const texel = vec2(spread).div(size);
    let sum: Node<'float'> = float(0), total = 0;
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const dx = x - (side - 1) / 2, dy = y - (side - 1) / 2, w = Math.exp(-(dx * dx + dy * dy) / side);
      total += w;
      const read = texture(depthTexture, shadowCoord.xy.add(texel.mul(vec2(dx, dy)))) as unknown as Compared;
      sum = sum.add(read.compare(shadowCoord.z).mul(w));
    }
    return sum.div(total);
  }) as unknown as ShadowFilter;
}

/** Half the width of an edge per metre between the thing and its shadow: a sun of 1.2 degrees. The real one has 0.53, too little to notice. */
export const SUN_SPREAD = Math.tan((0.6 * Math.PI) / 180);
/** Metres around a point in which things are looked for that stand in the light, and the widest half edge. */
export const SEARCH = 0.36, WIDEST = 0.3;
/** Metres a thing must stand nearer to the sun than the surface to count. More than the bias of the map. */
const CLEAR_OF = 0.16;

/** Points of a sunflower: evenly spread over the disc and, seen from any side, at different places. So no edge has steps, without noise. */
export function sunflower(count: number): Array<[number, number]> {
  return Array.from({ length: count }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / count), a = i * 2.39996323 + 0.4;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
}

export interface SunFrame {
  /** Rows: right, up and forward of the map in the world, as they were when it was drawn. */
  axes: UniformNode<'mat3', Matrix3>;
  /** Metres across the map, metres of its depth, texels along a side. */
  metres: UniformNode<'float', number>;
  depth: number;
  size: number;
  /** 1 = nearer to the light has the larger value. */
  reversed: boolean;
  /** 0 = edges of fixed width. */
  on: UniformNode<'float', number>;
}

/**
 * Edges that are sharp at the foot of a thing and soft far from it. A few looks into the map tell what stands in the light and how far away;
 * where nothing or everything does, one comparison finishes the pixel. Only the rest pays for `reads` comparisons over the width of the edge.
 * Every sample follows the plane of the surface, or a street in low sun would shade itself.
 */
export function softEdge(frame: SunFrame, looks: number, reads: number, fixed: ShadowFilter): ShadowFilter {
  const toLight = frame.reversed ? 1 : -1;
  return Fn((input: FilterInput) => {
    const { depthTexture, shadowCoord: at, shadow } = input;
    const result = float(1).toVar();
    If(frame.on.greaterThan(0.5), () => {
      const n = frame.axes.mul(vec4(normalFlat, 0).mul(cameraViewMatrix).xyz).toConst();
      // Depth of the plane through this point per metre to the right and up; steeper than this the surface lies in the light and is dark anyway.
      const steep = n.z.abs().max(0.05).mul(n.z.lessThan(0).select(-1, 1)).toConst();
      const plane = n.xy.div(steep).negate().mul(toLight / frame.depth).toConst();
      const perMetre = vec2(1, -1).div(frame.metres).toConst();
      const sum = float(0).toVar(), found = float(0).toVar();
      for (const [x, y] of sunflower(looks)) {
        const offset = vec2(x * SEARCH, y * SEARCH);
        const texel = at.xy.add(offset.mul(perMetre)).mul(frame.size);
        const there = textureLoad(depthTexture, ivec2(texel.clamp(0, frame.size - 1))).r as Node<'float'>;
        const gap = there.sub(at.z).sub(plane.dot(offset)).mul(toLight * frame.depth).toConst();
        const hit = gap.greaterThan(CLEAR_OF).select(float(1), float(0)).toConst();
        sum.addAssign(gap.mul(hit));
        found.addAssign(hit);
      }
      If(found.greaterThan(0.5).and(found.lessThan(looks - 0.5)), () => {
        const half = sum.div(found).mul(SUN_SPREAD).clamp(frame.metres.mul(1.15 / frame.size), WIDEST).toConst();
        const lit = float(0).toVar();
        for (const [x, y] of sunflower(reads)) {
          const offset = vec2(x, y).mul(half);
          const read = texture(depthTexture, at.xy.add(offset.mul(perMetre))) as unknown as Compared;
          lit.addAssign(read.compare(at.z.add(plane.dot(offset)) as Node<'float'>));
        }
        result.assign(lit.div(reads));
      }).Else(() => {
        result.assign((texture(depthTexture, at.xy) as unknown as Compared).compare(at.z));
      });
    }).Else(() => {
      result.assign((fixed as unknown as (i: FilterInput) => Node<'float'>)({ depthTexture, shadowCoord: at, shadow }));
    });
    return result;
  }) as unknown as ShadowFilter;
}
