/** Head, hands and eyes of the player: a sheet made from photographs. What lies where: `tools/human/portrait.py`. */
import { DataArrayTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RGBAFormat, UnsignedByteType, type Node, type Texture } from 'three/webgpu';
import { float, int, mix, smoothstep, texture, vec2, vec3 } from 'three/tsl';
import { uploadOnce } from '../render/upload-once.ts';
import type { Slope } from './detail.ts';
import { SKIN_SHEET } from './hero.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

export interface HeroSkinTextures { readonly detail: DataTexture; readonly soft: DataArrayTexture }

const { width: W, height: H, low: LOW, eye: EYE } = SKIN_SHEET;

function filtered<T extends Texture>(t: T): T {
  t.type = UnsignedByteType;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** `data`: see `readHeroSkin`; `scale` = 1 or 0.5. */
export function heroSkinTextures(data: Uint8Array, scale: number): HeroSkinTextures {
  const w = W * scale, h = H * scale, all = data as Uint8Array<ArrayBuffer>;
  return {
    detail: uploadOnce(filtered(new DataTexture(all.subarray(0, w * h), w, h, RedFormat))),
    soft: uploadOnce(filtered(Object.assign(new DataArrayTexture(all.subarray(w * h), w / LOW, h / LOW, 2), { format: RGBAFormat }))),
  };
}

export interface HeroSkin {
  readonly color: V3;
  readonly rough: F;
  /** Light comes through: ears, wings of the nose, fingers. */
  readonly thin: F;
  readonly relief: Slope;
}

/** `beard`, `scalp`: how much of the hair in these zones this person has; `red`: lipstick, 0..1. */
export function heroSkin(s: HeroSkinTextures, at: V2, colors: { skin: V3; hair: V3 }, amount: { beard: F; scalp: F; red: F; brightness: F }): HeroSkin {
  const value = texture(s.detail, at).x, right = texture(s.detail, at.add(vec2(1 / W, 0))).x, below = texture(s.detail, at.add(vec2(0, 1 / H))).x;
  const [a, b] = [0, 1].map((i) => texture(s.soft, at).depth(int(i)) as unknown as V4) as [V4, V4];
  const beard = b.y, scalp = b.z, lips = b.w;
  const bare = beard.mul(amount.beard.oneMinus()).max(scalp.mul(amount.scalp.oneMinus())) as F;
  const hair = value.sub(0.5).mul(-2).clamp().mul(bare.oneMinus()) as F, light = mix(value.sub(0.5).max(0).mul(2).add(0.5), float(1), bare.max(hair.mul(6).clamp())) as F;
  const red = a.x.mul(2), blue = a.y.mul(2), green = float(1).sub(red.mul(0.2126)).sub(blue.mul(0.0722)).div(0.7152);
  let color = colors.skin.mul(vec3(red, green, blue)).mul(light) as V3;
  color = mix(color, color.mul(vec3(0.95, 0.5, 0.5)), lips.mul(amount.red)) as V3;
  const dark = hair.oneMinus().pow(2).oneMinus().mul(0.96).toVar() as F;
  color = color.mul(dark.oneMinus()).add(colors.hair.add(color.mul(beard.max(scalp)).mul(0.06)).mul(dark)) as V3;
  const shade = a.z.mul(amount.brightness) as F;
  // Folds of skin are red inside, not grey.
  color = color.mul(vec3(shade.pow(0.7), shade, shade.pow(1.15))) as V3;
  const slope = vec2(value.sub(right), value.sub(below)).mul(mix(1.5, 0.7, beard.max(scalp))) as V2, square = vec2(1, H / W);
  return { color, rough: mix(a.w, float(0.8), hair.mul(0.8)) as F, thin: b.x as F, relief: { slope, dx: at.dFdx().mul(square) as V2, dy: at.dFdy().mul(square) as V2 } };
}

/** Radius of the iris on the front of the eyeball, whose uv are -1..1. */
const IRIS = 0.475;

export function heroEye(detail: DataTexture, front: V2, color: V3): V3 {
  // Relaxed eyes look a little down.
  const at = front.add(vec2(0, 0.06)) as V2;
  const r = at.length(), place = at.div(IRIS * 1.12).clamp(-1, 1).mul(vec2(EYE.size / 2 / W, EYE.size / 2 / H)).add(vec2((EYE.x + EYE.size / 2) / W, (EYE.y + EYE.size / 2) / H));
  const photo = texture(detail, place).x, open = smoothstep(0.13, 0.19, r) as F;
  // Light that enters above leaves at the lower edge of the iris.
  const glow = at.y.div(-IRIS).mul(0.5).add(0.75).clamp(0.45, 1.25);
  const iris = color.mul(photo.mul(3.6).add(0.35)).mul(glow).mul(smoothstep(IRIS * 1.03, IRIS * 0.8, r).mul(0.72).add(0.28)).mul(open.mul(0.985).add(0.015)) as V3;
  const white = mix(vec3(0.58, 0.525, 0.485), vec3(0.6, 0.37, 0.31), smoothstep(0.62, 1.0, at.x.abs()).mul(0.65)) as V3;
  const eye = mix(iris, white, smoothstep(IRIS * 0.95, IRIS * 1.08, r)) as V3;
  // The sky in the cornea: it is as bright as the day.
  const sky = smoothstep(0.1, 0.05, at.sub(vec2(-0.16, 0.12)).div(vec2(1, 1.2)).length()).mul(0.75);
  return mix(eye.mul(smoothstep(0.6, 0.15, at.y).mul(0.5).add(0.5)), vec3(1), sky) as V3;
}
