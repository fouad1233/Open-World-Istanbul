import type { Node, TextureNode } from 'three/webgpu';
import { abs, float, Fn, If, ivec2, max, min, mix, select, sqrt, textureLoad, textureSize, uv, vec2, vec3, vec4 } from 'three/tsl';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V4 = Node<'vec4'>;

/** Brightness steps smaller than this between the four nearest pixels look the same however they are enlarged: sky, plaster, asphalt far away. */
const CALM = 0.03;

/**
 * A small picture enlarged along its edges (the EASU half of AMD FSR 1, MIT licence), written for the last pass onto the canvas.
 * Calm places, most of any picture, cost four reads and a blend instead of twelve reads and the search for a direction.
 * The sharpening half of FSR is done before, in `edges.ts`, where there are fewer pixels. `picture` has its brightness in alpha.
 */
export const enlarge = (picture: TextureNode): Node<'vec3'> => Fn(() => {
  const size = ivec2(textureSize(picture as unknown as Node<'vec4'>, 0)).toConst(), last = size.sub(1).toConst();
  const p = (uv() as unknown as V2).mul(vec2(size)).sub(0.5).toConst(), whole = p.floor().toConst(), f = p.sub(whole).toConst(), base = ivec2(whole).toConst();
  const inside = (at: Node<'ivec2'>): Node<'ivec2'> => min(max(at as never, ivec2(0) as never), last as never) as unknown as Node<'ivec2'>;
  const tap = (x: number, y: number): V4 => (textureLoad(picture as never, inside(base.add(ivec2(x, y)))) as unknown as V4).toConst() as unknown as V4;
  const F0 = tap(0, 0), G = tap(1, 0), J = tap(0, 1), K = tap(1, 1);
  const low = min(min(F0, G), min(J, K)).toConst(), high = max(max(F0, G), max(J, K)).toConst();
  const result = vec3(0).toVar();
  If(high.a.sub(low.a).lessThan(CALM), () => {
    result.assign(mix(mix(F0.rgb, G.rgb, f.x), mix(J.rgb, K.rgb, f.x), f.y));
  }).Else(() => {
    const B = tap(0, -1), C = tap(1, -1), E = tap(-1, 0), H = tap(2, 0), I = tap(-1, 1), L = tap(2, 1), N = tap(0, 2), O = tap(1, 2);
    // Direction and strength of the edge, from a cross around each of the four nearest pixels.
    const turn = vec2(0).toVar(), length = float(0).toVar();
    const cross = (w: F, up: V4, left: V4, mid: V4, right: V4, down: V4): void => {
      const d = vec2(right.a.sub(left.a), down.a.sub(up.a)).toConst();
      const steep = max(abs(vec2(right.a.sub(mid.a), down.a.sub(mid.a))), abs(vec2(mid.a.sub(left.a), mid.a.sub(up.a))));
      const share = abs(d).div(max(steep, 1.5e-5)).clamp(0, 1).toConst();
      turn.addAssign(d.mul(w));
      length.addAssign(share.dot(share).mul(w));
    };
    const g = f.oneMinus().toConst();
    cross(g.x.mul(g.y) as F, B, E, F0, G, J);
    cross(f.x.mul(g.y) as F, C, F0, G, H, K);
    cross(g.x.mul(f.y) as F, F0, I, J, K, N);
    cross(f.x.mul(f.y) as F, G, J, K, L, O);
    const strength = turn.dot(turn).toConst();
    const dir = select(strength.lessThan(3e-5), vec2(1, 0), turn.div(sqrt(max(strength, 3e-5)))).toConst();
    const half = length.mul(0.5).toConst(), edge = half.mul(half).toConst();
    const stretch = float(1).div(max(abs(dir.x), abs(dir.y)));
    // The kernel is long along the edge and narrow across it.
    const scale = vec2(stretch.sub(1).mul(edge).add(1), edge.mul(-0.5).add(1)).toConst();
    const axisX = dir.mul(scale.x).toConst(), axisY = vec2(dir.y.negate(), dir.x).mul(scale.y).toConst();
    const lobe = edge.mul(-0.29).add(0.5).toConst(), end = float(1).div(lobe).toConst();
    const sum = vec4(0).toVar();
    const add = (x: number, y: number, c: V4): void => {
      const o = vec2(x, y).sub(f).toConst(), v = vec2(o.dot(axisX), o.dot(axisY)).toConst(), d = min(v.dot(v), end).toConst();
      const a = d.mul(0.4).sub(1).toConst(), b = d.mul(lobe).sub(1).toConst();
      const w = a.mul(a).mul(1.5625).sub(0.5625).mul(b).mul(b).toConst();
      sum.addAssign(vec4(c.rgb.mul(w), w));
    };
    add(0, -1, B); add(1, -1, C); add(-1, 0, E); add(0, 0, F0); add(1, 0, G); add(2, 0, H);
    add(-1, 1, I); add(0, 1, J); add(1, 1, K); add(2, 1, L); add(0, 2, N); add(1, 2, O);
    result.assign(sum.rgb.div(sum.a).clamp(low.rgb, high.rgb));
  });
  return result;
})() as unknown as Node<'vec3'>;
