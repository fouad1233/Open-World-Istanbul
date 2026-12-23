import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, UnsignedByteType, type Node } from 'three/webgpu';
import { texture, vec2, vec3 } from 'three/tsl';
import { TEXTURE_IDS } from '../materials/table.ts';

/**
 * The two shared texture arrays, one layer per entry of `TEXTURE_IDS`:
 * `color` = albedo (sRGB) + roughness factor in alpha, `detail` = normal x, normal y, ambient occlusion, height.
 * Until the real textures arrive every layer is white and flat, so shaders can be written and seen at once.
 */
export interface SurfaceArrays {
  color: DataArrayTexture;
  detail: DataArrayTexture;
  /** Resolves when the real textures are on the GPU. */
  ready: Promise<void>;
}

let arrays: SurfaceArrays | null = null;

export function surfaceArrays(): SurfaceArrays {
  return (arrays ??= { color: blank([255, 255, 255, 255], true), detail: blank([128, 128, 255, 128], false), ready: Promise.resolve() });
}

function blank(texel: readonly number[], srgb: boolean): DataArrayTexture {
  const size = 4, layers = TEXTURE_IDS.length;
  const data = new Uint8Array(size * size * layers * 4);
  for (let i = 0; i < data.length; i++) data[i] = texel[i % 4];
  const t = new DataArrayTexture(data, size, size, layers);
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export interface SurfaceSample {
  color: Node<'vec3'>;
  /** Multiply with the material's roughness. */
  roughness: Node<'float'>;
  /** Tangent-space normal, z up. */
  normal: Node<'vec3'>;
  ao: Node<'float'>;
  height: Node<'float'>;
}

/** TSL: one layer of the arrays at `uv` (already divided by the size of one repeat). `layer` may be a node. */
export function sampleSurface(layer: Node<'int'>, uv: Node<'vec2'>): SurfaceSample {
  const { color, detail } = surfaceArrays();
  const c = texture(color, uv).depth(layer), d = texture(detail, uv).depth(layer);
  const xy = d.xy.mul(2).sub(1);
  return {
    color: c.rgb as Node<'vec3'>,
    roughness: c.a as Node<'float'>,
    normal: vec3(xy, vec2(xy).dot(xy).oneMinus().max(0).sqrt()) as Node<'vec3'>,
    ao: d.z as Node<'float'>,
    height: d.w as Node<'float'>,
  };
}

/** Layer number for a texture id. */
export const textureLayer = (id: (typeof TEXTURE_IDS)[number]): number => TEXTURE_IDS.indexOf(id);
