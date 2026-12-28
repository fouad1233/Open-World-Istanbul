import {
  ClampToEdgeWrapping, DataArrayTexture, DataTexture, FloatType, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RedFormat, RepeatWrapping, RGBAFormat, RGFormat, SRGBColorSpace, UnsignedByteType,
  type PixelFormat, type Texture, type TextureDataType,
} from 'three/webgpu';

export interface TextureLook {
  format: PixelFormat;
  type: TextureDataType;
  /** `nearest` = read texel by texel, `mip` = linear with a mip chain. */
  filter: 'nearest' | 'linear' | 'mip';
  srgb?: boolean;
  repeat?: boolean;
}

/** All pictures the terrain uses, by kind. */
export const HEIGHTS: TextureLook = { format: RedFormat, type: FloatType, filter: 'nearest' };
/** Heights of the tiles with their moves at the edge of the sea. */
export const EDGED_HEIGHTS: TextureLook = { ...HEIGHTS, format: RGFormat };
export const NORMALS: TextureLook = { format: RGFormat, type: HalfFloatType, filter: 'linear' };
export const TINTS: TextureLook = { format: RGBAFormat, type: UnsignedByteType, filter: 'mip', srgb: true };
export const CLASSES: TextureLook = { format: RedFormat, type: UnsignedByteType, filter: 'nearest' };
export const NOISE: TextureLook = { format: RGBAFormat, type: UnsignedByteType, filter: 'mip', repeat: true };
export const TABLE: TextureLook = { format: RGBAFormat, type: FloatType, filter: 'nearest' };

function dress<T extends Texture>(t: T, look: TextureLook, name: string): T {
  t.name = `terrain-${name}`;
  t.format = look.format;
  t.type = look.type;
  t.magFilter = look.filter === 'nearest' ? NearestFilter : LinearFilter;
  t.minFilter = look.filter === 'nearest' ? NearestFilter : look.filter === 'mip' ? LinearMipmapLinearFilter : LinearFilter;
  t.generateMipmaps = look.filter === 'mip';
  if (look.filter === 'mip') t.anisotropy = 8;
  t.wrapS = t.wrapT = look.repeat ? RepeatWrapping : ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  if (look.srgb) t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export const flatTexture = (data: Uint8Array | Uint16Array | Float32Array, width: number, height: number, look: TextureLook, name: string): DataTexture => dress(new DataTexture(data as Uint8Array<ArrayBuffer>, width, height), look, name);

export const layerTexture = (data: Uint8Array | Uint16Array | Float32Array, size: number, layers: number, look: TextureLook, name: string): DataArrayTexture => dress(new DataArrayTexture(data as Uint8Array<ArrayBuffer>, size, size, layers), look, name);
