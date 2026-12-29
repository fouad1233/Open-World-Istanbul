import type { Node, TextureNode } from 'three/webgpu';
import { abs, Break, exp2, float, Fn, If, Loop, max, min, select, smoothstep, textureSize, uniformArray, uv, vec2, vec3, vec4 } from 'three/tsl';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V4 = Node<'vec4'>;

/** Steps of brightness (0..1 in the picture) that count as an edge: at least this much, and this share of the brightest neighbour. */
const LEAST = 0.0173, SHARE = 0.063;
/** How strongly single bright or dark pixels are blended into their neighbours, 0..1. */
const SINGLE = 0.8;
/** Lengths of the steps along an edge in pixels, and the guess when its end is farther away. */
const STEPS = [1, 1.5, 2, 2, 2, 4], GUESS = 8;
/** Halvings of the sharpening, 0 = as sharp as it gets. */
const SOFTER = 0.22;

/** Neighbours in a cross against ringing: the largest sharpening that leaves every colour between 0 and 1 (AMD RCAS), halved `softer` times. */
export const sharpening = (m: V4, ring: readonly V4[], softer = SOFTER): Node<'vec3'> => {
  const [a, b, c, d] = ring.map((x) => x.rgb) as [Node<'vec3'>, Node<'vec3'>, Node<'vec3'>, Node<'vec3'>];
  const low = min(min(a, b), min(c, d)).toConst(), high = max(max(a, b), max(c, d)).toConst();
  const down = min(low, m.rgb).div(max(high.mul(4), 1e-4)).negate(), up = max(high, m.rgb).oneMinus().div(min(low.mul(4).sub(4), -1e-4));
  const most = max(down, up).toConst();
  const lobe = max(max(most.r, most.g), most.b).clamp(-0.1875, 0).mul(exp2(float(-softer))).toConst();
  return a.add(b).add(c).add(d).mul(lobe).add(m.rgb).div(lobe.mul(4).add(1)).sub(m.rgb) as unknown as Node<'vec3'>;
};

/**
 * Smooth outlines and sharp surfaces in one pass: FXAA 3.11 looks for the ends of an edge and blends across it; what is no edge gets
 * the sharpening that otherwise needs a pass of its own after the enlarging. Five reads on calm pixels, 10 to 20 on edges.
 * `picture` holds the finished colour (0..1) and its brightness in alpha. `where` = a place in it; then only the outlines are smoothed there.
 */
export const edges = (picture: TextureNode, where?: V2): V4 => Fn(() => {
  const at = (where ?? uv()).toConst() as unknown as V2, texel = vec2(1).div(vec2(textureSize(picture as unknown as Node<'vec4'>, 0))).toConst() as unknown as V2;
  const read = (p: Node): V4 => (picture.sample(p as V2) as TextureNode).level(float(0)) as unknown as V4;
  const near = (x: number, y: number): V4 => read(at.add(texel.mul(vec2(x, y)))).toConst() as unknown as V4;
  const m = near(0, 0), n = near(0, -1), e = near(1, 0), s = near(0, 1), w = near(-1, 0);
  const highest = max(max(m.a, max(n.a, s.a)), max(e.a, w.a)).toConst(), lowest = min(min(m.a, min(n.a, s.a)), min(e.a, w.a));
  const contrast = highest.sub(lowest).toConst();
  const color = m.rgb.toVar(), keep = float(1).toVar();
  If(contrast.greaterThan(max(LEAST, highest.mul(SHARE))), () => {
    const ne = near(1, -1).a, nw = near(-1, -1).a, se = near(1, 1).a, sw = near(-1, 1).a;
    const mean = n.a.add(e.a).add(s.a).add(w.a).mul(2).add(ne).add(nw).add(se).add(sw).div(12);
    const odd = smoothstep(0, 1, abs(mean.sub(m.a)).div(contrast).clamp(0, 1)).toConst(), single = odd.mul(odd).mul(SINGLE);
    const bend = (a: F, b: F, c: F): F => abs(a.add(c).sub(b.mul(2))) as F;
    const level = bend(n.a, m.a, s.a).mul(2).add(bend(ne, e.a, se)).add(bend(nw, w.a, sw))
      .greaterThanEqual(bend(e.a, m.a, w.a).mul(2).add(bend(se, s.a, sw)).add(bend(ne, n.a, nw))).toConst();
    const after = select(level, s.a, e.a).toConst(), before = select(level, n.a, w.a).toConst();
    const back = abs(before.sub(m.a)).greaterThan(abs(after.sub(m.a))).toConst();
    const other = select(back, before, after).toConst(), gradient = abs(other.sub(m.a)).mul(0.25).toConst();
    const across = select(level, vec2(0, texel.y), vec2(texel.x, 0)).mul(select(back, -1, 1)).toConst();
    const along = select(level, vec2(texel.x, 0), vec2(0, texel.y)).toConst();
    const start = at.add(across.mul(0.5)).toConst(), middle = m.a.add(other).mul(0.5).toConst();

    /** Pixels to the end of the edge, and the brightness there. */
    const walk = (sign: 1 | -1): { way: F; delta: F } => {
      const way = float(0).toVar(), delta = float(0).toVar(), steps = uniformArray(STEPS, 'float') as unknown as { element(i: unknown): F };
      Loop(STEPS.length, ({ i }) => {
        way.addAssign(steps.element(i));
        delta.assign(read(start.add(along.mul(way.mul(sign)))).a.sub(middle));
        If(abs(delta).greaterThanEqual(gradient), () => void Break());
      });
      way.addAssign(select(abs(delta).lessThan(gradient), GUESS, 0));
      return { way: way as unknown as F, delta: delta as unknown as F };
    };
    const right = walk(1), left = walk(-1);
    const shortest = min(right.way, left.way), delta = select(right.way.lessThanEqual(left.way), right.delta, left.delta);
    const same = delta.mul(m.a.sub(middle)).greaterThanEqual(0);
    const blend = max(single, select(same, 0, float(0.5).sub(shortest.div(right.way.add(left.way))))).toConst();
    color.assign(read(at.add(across.mul(blend))).rgb);
    keep.assign(blend.mul(-2.5).add(1).max(0));
  });
  const sharp = (where ? color : color.add(sharpening(m, [n, e, s, w]).mul(keep)).clamp(0, 1)).toConst();
  return vec4(sharp, sharp.dot(vec3(0.3, 0.59, 0.11)));
})() as unknown as V4;
