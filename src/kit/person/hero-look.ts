/** What only the player's shader does: pictures of their own, folds that come and go with elbows and knees. */
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType, type Node } from 'three/webgpu';
import { float, int, select, texture, varying, vec2 } from 'three/tsl';
import { uploadOnce } from '../render/upload-once.ts';
import { HERO_LAYER, HERO_LAYERS } from './hero.ts';
import type { HeroSkinTextures } from './hero-skin.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V4 = Node<'vec4'>;

export interface HeroLook {
  readonly pictures: DataArrayTexture;
  readonly skin: HeroSkinTextures;
  /** How dark the scalp is between the hairs, 0..1. */
  readonly scalp: F;
  /** Per vertex: place seen from the nearest elbow or knee in the bind pose (y along the limb, -z = the side that folds), and how far that joint is bent, 0..1. */
  readonly fold?: V4;
}

/** Two layers of `size` texels; see `readHeroPicture`. */
export function heroPictures(data: Uint8Array, size: number): DataArrayTexture {
  const t = new DataArrayTexture(data as Uint8Array<ArrayBuffer>, size, size, HERO_LAYERS);
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  uploadOnce(t).needsUpdate = true;
  return t;
}

export function heroPicture({ pictures }: HeroLook, at: V2, layer: F): { mine: Node<'bool'>; picture: V4 } {
  const n = layer.round(), bottom = n.equal(HERO_LAYER.bottom), small = n.equal(HERO_LAYER.small), mine = n.greaterThanEqual(HERO_LAYER.top).and(n.lessThan(HERO_LAYER.skin)) as Node<'bool'>;
  const place = at.mul(vec2(1, select(bottom, 0.5, 1))).add(vec2(0, select(small, 0.5, 0))) as V2;
  return { mine, picture: texture(pictures, place).depth(int(select(n.equal(HERO_LAYER.top), 0, 1))) as unknown as V4 };
}

/** Cloth that is pushed together at a joint: ridges across the limb, deep on the inner side. */
export function creases(fold: V4): { height: F; shade: F } {
  const f = varying(fold) as V4, p = f.xyz, turn = Math.PI * 2;
  const near = p.y.div(0.075).pow(2).negate().exp(), inner = p.z.div(-0.045).clamp(-1, 1).mul(0.5).add(0.5).pow(1.5).mul(0.85).add(0.15);
  const wander = p.x.mul(61).sin().mul(0.0035).add(p.x.mul(23).add(p.y.mul(40)).sin().mul(0.005)), arch = p.x.abs().mul(0.45);
  const wave = p.y.add(arch.mul(p.y.sign())).add(wander).div(0.027).mul(turn).cos(), sharp = wave.mul(0.5).add(0.5).pow(1.6) as F;
  const deep = near.mul(inner).mul(f.w) as F;
  return { height: sharp.mul(deep).mul(0.0052) as F, shade: float(1).sub(sharp.oneMinus().mul(deep).mul(0.42)) as F };
}
