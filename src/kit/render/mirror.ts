import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, NearestFilter, RenderTarget, Vector2, Vector3, Vector4, type Node } from 'three/webgpu';
import { float, floor, Fn, ivec2, log2, max, min, mix, select, smoothstep, texture, uniform, vec2, vec4 } from 'three/tsl';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** Rows of the picture in one row of the smeared copy. */
export const SMEAR = 8;
/** Metres: farther away than this the way to a thing no longer matters. */
const FAR = 6000;
/** Places of the reads along the smear, in units of the spread of the ray, and their shares. Facets that lean towards the eye show higher things. */
const READS: ReadonlyArray<readonly [number, number]> = [[-0.6, 0.24], [0.3, 0.32], [1.2, 0.27], [2.2, 0.17]];

const target = (name: string, more: object): RenderTarget => {
  const t = new RenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, ...more });
  t.texture.name = `mirror / ${name}`;
  return t;
};

/**
 * What stands above one level plane, seen from below it: the sea, or a wet street. `render/mirror.ts` paints it, water and ground read it.
 * The strengths are 0 while there is no picture; every reader skips its reads then.
 */
export const mirror = {
  /**
   * Four pictures in one texture, because a shader may read 16 and has 16 samplers, and paving and terrain use nearly all of them; this one is read
   * without a sampler. Width W, height H of the image itself: at (0, 0) radiance times cover, and cover (0 = open sky); at (0, H), half as large,
   * one over the metres from the eye below the plane (0 = nothing there); at (W/2, H) and (W/2, H + H/8) the image smeared upwards by 8 and by 32 rows.
   */
  sheet: target('sheet', { minFilter: NearestFilter, magFilter: NearestFilter }),
  /** The image smeared upwards by `SMEAR` rows, with coarser copies, for water. */
  smeared: target('smeared', { minFilter: LinearMipmapLinearFilter, generateMipmaps: true }),
  /** From metres relative to `eye` into the picture. */
  matrix: uniform(new Matrix4()),
  eye: uniform(new Vector3()),
  /** x, y, z = up, w = metres of the plane along it. */
  plane: uniform(new Vector4(0, 1, 0, 0)),
  /** Width and height of the image in pixels. */
  size: uniform(new Vector2(1, 1)),
  /** Pixels per radian. */
  pixels: uniform(300),
  sea: uniform(0),
  ground: uniform(0),
  /** The sea tells here whether any of it is to be seen. */
  seaInSight: false,
};

const sheet = texture(mirror.sheet.texture), smeared = texture(mirror.smeared.texture);

/** Four texels, blended by hand. `corner` and `share` in units of W and H: one picture on the sheet. */
function read(at: V2, corner: V2, share: V2): V4 {
  const size = mirror.size.mul(share).toConst(), p = at.clamp(0, 1).mul(size).sub(0.5).max(0).toConst(), low = floor(p).toConst(), f = p.sub(low).toConst(), first = mirror.size.mul(corner).toConst(), most = size.sub(1);
  const one = (x: number, y: number): V4 => sheet.load(ivec2(first.add(min(low.add(vec2(x, y)), most)))) as unknown as V4;
  return mix(mix(one(0, 0), one(1, 0), f.x), mix(one(0, 1), one(1, 1), f.x), f.y) as unknown as V4;
}

function place(from: V3): V2 {
  const c = mirror.matrix.mul(vec4(from, 1)).toConst();
  return vec2(c.x, c.y.negate()).div(max(c.w, 0.01)).mul(0.5).add(0.5) as unknown as V2;
}

/**
 * Mirror image at a point `at` of the plane (metres, world). `ray` = where its surface really mirrors to, `spread` = spread of that ray in slope units.
 * Colour is weighted with `a` = cover; the rest is sky. The way to the thing is read as well, so an older picture fits a camera that has moved.
 */
export const mirrored = (at: V3, ray: V3, spread: F, on: 'water' | 'ground'): V4 => Fn(() => {
  const from = at.sub(mirror.eye).toConst(), away = from.length().toConst(), first = place(from as unknown as V3).clamp(0, 0.999).mul(0.5);
  const way = float(1).div(max((sheet.load(ivec2(mirror.size.mul(first.add(vec2(0, 1))))) as unknown as V4).x, 1 / FAR)).sub(away).clamp(0.2, FAR).toConst();
  const towards = (up: number): V2 => {
    const d = up ? ray.add(vec4(0, spread.mul(up), 0, 0).xyz).normalize() : ray;
    return place(from.add(d.mul(way)) as unknown as V3);
  };
  const wide = spread.mul(mirror.pixels).toConst(), level = log2(max(wide.mul(0.9 / SMEAR), 1)).toConst();
  let soft = vec4(0) as unknown as V4;
  if (on === 'water') for (const [up, share] of READS) soft = soft.add(smeared.sample(towards(up)).level(level).mul(share)) as unknown as V4;
  else {
    const coarse = wide.greaterThan(18), corner = select(coarse, vec2(0.5, 1.125), vec2(0.5, 1)).toConst() as unknown as V2, size = select(coarse, vec2(0.25, 1 / 32), vec2(0.5, 1 / 8)).toConst() as unknown as V2;
    for (const [up, share] of READS) soft = soft.add(read(towards(up), corner, size).mul(share)) as unknown as V4;
  }
  return mix(read(towards(0), vec2(0) as unknown as V2, vec2(1) as unknown as V2), soft, smoothstep(1.5, 6, wide));
})() as unknown as V4;

/** 0..1 how surely the picture knows this point: it ends at the edges of the screen. */
export function inMirror(at: V3): F {
  const p = place(at.sub(mirror.eye) as unknown as V3).toConst();
  return smoothstep(0, 0.04, min(min(p.x, p.x.oneMinus()), min(p.y, p.y.oneMinus()))) as unknown as F;
}
