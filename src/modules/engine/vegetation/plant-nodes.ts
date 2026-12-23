/** TSL that all plant shaders share: reading shapes and instances, levels, wind. */
import { DataTexture, NearestFilter, RGBAIntegerFormat, UnsignedIntType, Vector3, Vector4, type Node } from 'three/webgpu';
import { Fn, cos, float, fract, int, ivec2, mix, sRGBTransferEOTF, screenCoordinate, sin, smoothstep, textureLoad, uint, uniform, uniformArray, vec2, vec3, vertexIndex } from 'three/tsl';
import { PLANTS, SHAPES } from '@kit/plants/index.ts';
import { globals, textureLayer } from '@kit/render/index.ts';
import { RANKS, SCALE_MIN, SCALE_STEP, YAW_STEPS } from './instance.ts';
import { sizeFactor, THIN } from './reach.ts';
import { ROW } from './shapes.ts';

export type F = Node<'float'>;
export type I = Node<'int'>;
export type V2 = Node<'vec2'>;
export type V3 = Node<'vec3'>;
export type V4 = Node<'vec4'>;
type U4 = Node<'uvec4'>;

/** Everything the plant shaders need from outside. One object for all of them. */
export class PlantScene {
  readonly vertices: DataTexture;
  /** Height, radius, sway, size factor per shape, at natural size. */
  readonly shapes: Vector4[];
  readonly shapeTable;
  /** The camera, relative to the anchor; in shadow passes `cameraPosition` would be the sun. */
  readonly eye = uniform(new Vector3());
  /** Origin of all plant meshes, whole tiles: positions near it are exact. */
  readonly anchor = uniform(new Vector3());
  /** Up to here every tree of a wood stands. */
  readonly full = uniform(300);
  readonly shadowReach = uniform(200);
  /** The same for the woods on the horizon, and where they end. */
  readonly fullFar = uniform(2600);
  readonly farEnd = uniform(10000);

  constructor(vertices: Uint32Array, sizes: Float32Array) {
    const t = new DataTexture(vertices as Uint32Array<ArrayBuffer>, ROW, vertices.length / 4 / ROW, RGBAIntegerFormat, UnsignedIntType);
    t.name = 'plant-vertices';
    t.internalFormat = 'RGBA32UI';
    t.magFilter = t.minFilter = NearestFilter;
    t.needsUpdate = true;
    this.vertices = t;
    this.shapes = SHAPES.map((s, i) => new Vector4(sizes[i * 2]!, sizes[i * 2 + 1]!, PLANTS[s.plant]!.sway, sizeFactor(s.height)));
    this.shapeTable = uniformArray(this.shapes, 'vec4');
  }

  shape(i: I): V4 {
    return this.shapeTable.element(i) as unknown as V4;
  }
}

export interface PlantVertex { p: V3; normal: V3; uv: V2; layer: F; leaf: F; ao: F; tint: V3 }

const low = (v: Node<'uint'>): F => float(v.bitAnd(uint(0xffff))) as F;
const high = (v: Node<'uint'>): F => float(v.shiftRight(uint(16))) as F;

/** Unpacks what `writeVertex` of `shapes.ts` packed. */
export function readVertex(texture: DataTexture, index: I): PlantVertex {
  const t = (textureLoad(texture, ivec2(index.mod(int(ROW)), index.div(int(ROW)))) as unknown as U4).toVar();
  const look = t.y.shiftRight(uint(16)).bitAnd(uint(255)).toVar(), color = t.w.shiftRight(uint(16)).toVar();
  const nx = float(t.w.bitAnd(uint(255))).div(127.5).sub(1).toVar(), nz = float(t.w.shiftRight(uint(8)).bitAnd(uint(255))).div(127.5).sub(1).toVar(), ny = nx.abs().add(nz.abs()).oneMinus().toVar();
  const back = ny.negate().clamp();
  const normal = vec3(nx.sub(nx.sign().mul(back)), ny, nz.sub(nz.sign().mul(back))).normalize();
  const srgb = vec3(float(color.bitAnd(uint(31))).div(31), float(color.shiftRight(uint(5)).bitAnd(uint(63))).div(63), float(color.shiftRight(uint(11))).div(31));
  return {
    p: vec3(low(t.x), high(t.x), low(t.y)).div(512).sub(64) as V3, normal: normal as V3, uv: vec2(low(t.z), high(t.z)).div(1024).sub(8) as V2,
    layer: float(look.bitAnd(uint(127))) as F, leaf: float(look.shiftRight(uint(7))) as F, ao: float(t.y.shiftRight(uint(24))).div(255) as F, tint: sRGBTransferEOTF(srgb) as unknown as V3,
  };
}

export interface PlantCode { shape: I; yaw: F; scale: F; rank: F }

export function readCode(code: F): PlantCode {
  const c = code.toInt().toVar();
  return {
    shape: c.div(int(YAW_STEPS * 128 * RANKS)) as I, yaw: float(c.div(int(128 * RANKS)).mod(int(YAW_STEPS))).mul((Math.PI * 2) / YAW_STEPS) as F,
    scale: float(c.div(int(RANKS)).mod(int(128))).mul(SCALE_STEP).add(SCALE_MIN) as F, rank: float(c.mod(int(RANKS))).add(0.5).div(RANKS) as F,
  };
}

/** Turns about +Y like `rotation.y`. */
export const turn = (p: V3, c: F, s: F): V3 => vec3(p.x.mul(c).add(p.z.mul(s)), p.y, p.z.mul(c).sub(p.x.mul(s))) as V3;

/** Lean and tremble in the wind; the same rhythm as `foliageMaterial` in kit/render, but steady per plant. */
export function sway(p: V3, seed: F, leaf: F, give: F): V3 {
  const { time, wind } = globals, phase = seed.mul(17);
  const gust = sin(time.mul(0.9).add(phase)).mul(0.5).add(sin(time.mul(2.3).add(phase.mul(3.1))).mul(0.25)).mul(wind.w.mul(0.8).add(0.3)).add(0.6);
  const lean = wind.xz.mul(0.016).mul(smoothstep(0, 9, p.y)).mul(gust).mul(give);
  const flutter = sin(time.mul(7.1).add(p.x.mul(5.3)).add(p.y.mul(4.1)).add(p.z.mul(6.7)).add(phase)).mul(wind.xz.length().mul(0.0035).min(0.04)).mul(leaf).mul(smoothstep(0, 0.5, p.y));
  return vec3(p.x.add(lean.x).add(flutter), p.y.add(flutter.mul(0.5)), p.z.add(lean.y).sub(flutter)) as V3;
}

/** Colour of a single plant, around 1: no two trees of a wood are the same green. */
export function ownColor(seed: F, rank: F): V3 {
  const a = fract(seed.mul(7.31).add(rank.mul(3.7))), b = fract(seed.mul(3.17).add(rank.mul(11.3)));
  return mix(vec3(0.8, 0.84, 0.82), vec3(1.16, 1.12, 0.98), a).mul(mix(vec3(1.05, 1, 0.94), vec3(0.94, 1, 1.02), b)) as unknown as V3;
}

/** Even noise per pixel for blending without transparency. Two levels that use the same number fit together without holes. */
export const grain = Fn(() => fract(fract(screenCoordinate.x.mul(0.06711056).add(screenCoordinate.y.mul(0.00583715))).mul(52.9829189)));
export const grain2 = Fn(() => fract(fract(screenCoordinate.x.mul(0.00583715).add(screenCoordinate.y.mul(0.06711056)).add(0.37)).mul(52.9829189)));

/** 1 while a plant of this rank stands, shrinking to 0 at the end of its reach. */
export function standing(distance: F, rank: F, full: F, factor: F): F {
  const end = full.mul(rank.pow(-1 / THIN)).mul(factor);
  return smoothstep(0.86, 1, distance.div(end)).oneMinus() as F;
}

/**
 * A spray is a kite with straight sides (corners foot, side, tip, side). `rimOf` runs from its foot and its tip to the other corners, so
 * the smaller of the two numbers is 0 on the outline; there `inRim` drops whole leaves, the dark ones first. Palm fronds are no kites.
 */
export const rimOf = (layer: F): V2 => {
  const k = int(vertexIndex).mod(int(4));
  return layer.equal(float(textureLayer('leaf-palm'))).select(vec2(1, 1), vec2(k.equal(int(0)).select(float(1), float(0)), k.equal(int(2)).select(float(1), float(0)))) as unknown as V2;
};
export const inRim = (rim: V2, color: V3): Node<'bool'> => rim.x.min(rim.y).mul(3.2).add(color.g.clamp(0, 1.4).mul(0.72)).greaterThan(0.72) as Node<'bool'>;

/** Mask value from which a leaf is solid: lower when the picture shrinks, so crowns stay dense far away. */
export const leafCut = (texels: F): F => mix(0.5, 0.22, texels.max(1).log2().sub(1).div(4.5).clamp()) as F;

export const cosSin = (a: F): [F, F] => [cos(a).toVar() as F, sin(a).toVar() as F];
