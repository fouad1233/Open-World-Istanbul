import type { Node, TextureNode, UniformNode, Vector2 } from 'three/webgpu';
import { abs, float, Fn, If, ivec2, max, min, mix, select, sqrt, uv, vec2, vec3, vec4 } from 'three/tsl';
import { edges } from './edges.ts';
import { BODY, BRIEF } from './steady-way.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
type I2 = Node<'ivec2'>;
type Out<T> = T & { assign(v: unknown): void; addAssign(v: unknown): void };

/** Pictures that share a pixel at most: standing, and at `FAST` pixels of the scene per picture. */
const STANDING = 20, MOVING = 7, FAST = 8;
/** How far the past may lie outside of what the nine pixels around show now, in their spread: standing, moving; and for thin lines in brightness. */
const LOOSE = 1.6, TIGHT = 1.4, LINES = 0.3, LINES_MOVING = 0.08;
/**
 * The same for people and animals that move, and for drops, sparks and birds. Nobody knows the ways of arms and legs, and what is here only now has no past at all:
 * their outlines are smoothed inside the picture, and what was there before has little to say.
 */
const LIMBS = 2, DROPS = 0.5;
/** A past that had to be corrected by this much counts for nothing. */
const WRONG = 0.35;
/**
 * Reach of the soft reading in pixels of the scene, squared. It has a say while a pixel has seen fewer than `FEW` pictures: `SOFT` = how much, `FIRST` = what the
 * sharp one counts then. A sharp first picture would speckle, because it hits some pixels of the canvas and misses others.
 */
const WIDE = 3, FEW = 2, SOFT = 1.2, FIRST = 0.1;
/** Reach of the sharp reading in pixels of the canvas, and at least in pixels of the scene: some pixel always lies within 0.71. */
const REACH = 1.35, REACH_LEAST = 0.74;

/** For `MixInputs.kernel`: one through the square of the reach, and what makes the weights of a picture 1 on average. `ratio` = pixels of the canvas per pixel of the scene. */
export function kernelFor(ratio: number): [number, number] {
  const reach = Math.max(REACH / ratio, REACH_LEAST);
  return [1 / reach ** 2, 3 / (Math.PI * reach ** 2)];
}

const NINE = [[0, 0], [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const;

export interface MixInputs {
  /** The finished small picture; way and past of its pixels, see `steady-way.ts`. */
  picture: TextureNode;
  way: TextureNode;
  /** What all pictures so far have come to, in the size of the canvas; alpha = how many. */
  past: TextureNode;
  size: UniformNode<'vec2', Vector2>;
  canvas: UniformNode<'vec2', Vector2>;
  shift: UniformNode<'vec2', Vector2>;
  /** See `kernelFor`. */
  kernel: UniformNode<'vec2', Vector2>;
  /** 0 = there is no past. */
  known: UniformNode<'float', number>;
}

/** Between pixels, without the blur of the plain reading, which would grow with every picture: Catmull-Rom in five reads. */
function sharpRead(from: TextureNode, at: V2, size: V2): V3 {
  const p = at.mul(size).toConst(), middle = p.sub(0.5).floor().add(0.5).toConst(), f = p.sub(middle).toConst();
  const w0 = f.mul(f.mul(f.mul(-0.5).add(1)).sub(0.5)).toConst(), w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1).toConst(), w3 = f.mul(f).mul(f.mul(0.5).sub(0.5)).toConst();
  const w2 = float(1).sub(w0).sub(w1).sub(w3).toConst(), w12 = w1.add(w2).toConst();
  const low = middle.sub(1).div(size).toConst(), mid = middle.add(w2.div(w12)).div(size).toConst(), high = middle.add(2).div(size).toConst();
  const read = (x: Node, y: Node): V3 => (from.sample(vec2(x as F, y as F)) as unknown as { level(l: number): V4 }).level(0).rgb as V3;
  const a = w12.x.mul(w0.y).toConst(), b = w0.x.mul(w12.y).toConst(), c = w12.x.mul(w12.y).toConst(), d = w3.x.mul(w12.y).toConst(), e = w12.x.mul(w3.y).toConst();
  return read(mid.x, low.y).mul(a).add(read(low.x, mid.y).mul(b)).add(read(mid.x, mid.y).mul(c)).add(read(high.x, mid.y).mul(d)).add(read(mid.x, high.y).mul(e)).div(a.add(b).add(c).add(d).add(e)) as unknown as V3;
}

/**
 * One pixel of the canvas: what it was, moved along with its surface, and a little of what the small picture shows there now. The camera looks at another
 * part of its pixels in every picture, so standing still the canvas fills with more than one picture can hold, and whatever a single one hits or
 * misses comes to rest. A past that does not fit what stands around now is pulled towards it.
 */
export const mixed = ({ picture, way, past, size, canvas, shift, kernel, known }: MixInputs): V4 => Fn(() => {
  const here = uv() as unknown as V2, p = here.mul(size).sub(0.5).sub(shift).toConst(), tap = p.round().clamp(vec2(1), size.sub(2)).toConst(), off = p.sub(tap).toConst(), base = ivec2(tap).toConst();
  // Never nearer than one pixel to the border, so none of the nine has to be held inside.
  const load = (from: TextureNode, x: number, y: number): V4 => (from as unknown as { load(p: I2): V4 }).load(base.add(ivec2(x, y)) as unknown as I2).toConst() as unknown as V4;
  const info = (way as unknown as { load(p: I2): V4 }).load(ivec2(p.round().clamp(vec2(0), size.sub(1))) as unknown as I2).toConst(), from = here.sub(info.xy).toConst() as unknown as V2;
  // The sharp reading takes what lies in this pixel of the canvas, the soft one is smooth from pixel to pixel and also says how much the colours differ here.
  const sharp = vec4(0).toVar() as unknown as Out<V4>, soft = vec4(0).toVar() as unknown as Out<V4>, squares = vec3(0).toVar() as unknown as Out<V3>;
  const aside = [-1, 0, 1].map((k) => {
    const d = off.sub(k).toConst();
    return d.mul(d).toConst() as unknown as V2;
  });
  for (const [x, y] of NINE) {
    const c = load(picture, x, y).rgb as V3, far = aside[x + 1]!.x.add(aside[y + 1]!.y).toConst();
    const a = far.mul(kernel.x).oneMinus().max(0).toConst(), b = far.div(WIDE).oneMinus().max(0).toConst(), near = a.mul(a).toConst(), wide = b.mul(b).toConst();
    const part = c.mul(wide).toConst();
    sharp.addAssign(vec4(c, 1).mul(near));
    soft.addAssign(vec4(part, wide));
    squares.addAssign(part.mul(c));
  }
  const body = abs(info.w).greaterThan(BODY - 0.5).toConst();
  const mean = soft.rgb.div(soft.a).toConst(), now = sharp.mul(kernel.y).toVar() as unknown as Out<V4>, fits = vec3(0).toVar() as unknown as Out<V3>, count = float(0).toVar() as unknown as Out<F>;
  If(known.greaterThan(0).and(info.w.greaterThanEqual(0)).and(from.x.greaterThan(0)).and(from.y.greaterThan(0)).and(from.x.lessThan(1)).and(from.y.lessThan(1)), () => {
    const pace = info.xy.mul(size).length().div(FAST).clamp(0, 1).toConst(), old = vec4(0).toVar() as unknown as Out<V4>;
    // Standing still every pixel lies exactly on itself.
    If(pace.lessThan(0.001), () => {
      old.assign((past as unknown as { load(p: I2): V4 }).load(ivec2(here.mul(canvas)) as unknown as I2));
    }).Else(() => {
      old.assign(vec4(sharpRead(past, from, canvas as unknown as V2), (past.sample(from) as unknown as { level(l: number): V4 }).level(0).a));
    });
    const spread = sqrt(squares.div(soft.a).sub(mean.mul(mean)).max(0)).mul(mix(LOOSE, TIGHT, pace)).add(select(body, 0, info.w).mul(mix(LINES, LINES_MOVING, pace))).add(1e-3).toConst();
    const beyond = abs(old.rgb.sub(mean)).div(spread).toConst(), most = max(max(beyond.x, beyond.y), beyond.z).max(1).toConst();
    fits.assign(mean.add(old.rgb.sub(mean).div(most)));
    const error = abs(old.rgb.sub(fits)).toConst();
    count.assign(min(old.a, mix(STANDING, MOVING, pace)).mul(max(max(error.x, error.y), error.z).div(WRONG).oneMinus().clamp(0, 1)));
  });
  If(body, () => {
    now.assign(vec4(edges(picture, here.sub(shift.div(size)) as unknown as V2).rgb, 1));
    count.assign(count.min(select(info.w.greaterThan(BRIEF - 1), DROPS, LIMBS)));
  });
  const few = select(body, 0, count.div(FEW).oneMinus().max(0)).toConst(), help = few.mul(SOFT).toConst(), say = mix(1, FIRST, few).toConst(), sum = count.add(now.a.mul(say)).add(help).toConst();
  // The soft reading counts for half a picture later on: a sharper one is to take over soon.
  return vec4(fits.mul(count).add(now.rgb.mul(say)).add(mean.mul(help)).div(sum).clamp(0, 1), sum.sub(help.mul(0.5)));
})() as unknown as V4;
