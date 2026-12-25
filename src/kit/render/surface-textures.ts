import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, UnsignedByteType, type Node } from 'three/webgpu';
import { float, texture, vec2, vec3 } from 'three/tsl';
import { MASK_TEXTURES, TEXTURE_IDS, type TextureId } from '../materials/table.ts';
import type { SurfaceReply, SurfaceRequest } from './surface-worker.ts';
import { uploadOnce } from './upload-once.ts';

/**
 * The two shared texture arrays, one layer per entry of `TEXTURE_IDS`:
 * `color` = albedo (sRGB) + roughness factor in alpha, `detail` = normal x, normal y, ambient occlusion, height.
 * Until the real textures arrive every layer is white and flat, so everything can be drawn at once.
 */
export interface SurfaceArrays {
  color: DataArrayTexture;
  detail: DataArrayTexture;
  /** Resolves when the real textures are ready for the next frame. Never rejects: without files the city stays plain. */
  ready: Promise<void>;
}

/** Albedo is stored times this factor (see `tools/textures/pack.py`), so a tintable layer has room for highlights. */
const ALBEDO_SCALE = 0.7;
/** sRGB of ALBEDO_SCALE, so a placeholder reads as exactly 1. */
const PLAIN_COLOR = [218, 218, 218, 255] as const;
/** Flat normal, no occlusion, full height: an opacity mask stays opaque and no puddle forms. */
const PLAIN_DETAIL = [128, 128, 255, 255] as const;

let arrays: SurfaceArrays | null = null;
let size: 512 | 256 = 512;

/** Picks the download before the first material is made: 512 px (about 10 MB) or 256 px (about 3 MB). */
export function setSurfaceResolution(pixels: 512 | 256): void {
  if (arrays && pixels !== size) console.warn('setSurfaceResolution came after the first use of the surface textures and has no effect');
  else size = pixels;
}

export function surfaceArrays(): SurfaceArrays {
  if (!arrays) {
    const color = blank(PLAIN_COLOR, true), detail = blank(PLAIN_DETAIL, false);
    arrays = { color, detail, ready: load(color, detail) };
  }
  return arrays;
}

function blank(texel: readonly number[], srgb: boolean): DataArrayTexture {
  const edge = 4, layers = TEXTURE_IDS.length;
  const data = new Uint8Array(edge * edge * layers * 4);
  for (let i = 0; i < data.length; i++) data[i] = texel[i % 4]!;
  const t = new DataArrayTexture(data, edge, edge, layers);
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

async function load(color: DataArrayTexture, detail: DataArrayTexture): Promise<void> {
  // Tests and bake tools run without a page.
  if (typeof document === 'undefined' || typeof Worker === 'undefined') return;
  const base = new URL(import.meta.env.BASE_URL, document.baseURI);
  const request: SurfaceRequest = {
    urls: TEXTURE_IDS.map((id) => (id === 'flat' ? null : new URL(`textures/${size}/${id}.webp`, base).href)),
    masks: TEXTURE_IDS.map((id) => MASK_TEXTURES.has(id)),
    size, colorTexel: PLAIN_COLOR, detailTexel: PLAIN_DETAIL,
  };
  const worker = new Worker(new URL('./surface-worker.ts', import.meta.url), { type: 'module' });
  try {
    const reply = await new Promise<SurfaceReply>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<SurfaceReply>) => resolve(e.data);
      worker.onerror = (e) => reject(new Error(e.message));
      worker.postMessage(request);
    });
    if (reply.failed.length) console.warn(`Surface textures: ${reply.failed.length} layers stay plain.\n${reply.failed.join('\n')}`);
    replace(color, reply.color);
    replace(detail, reply.detail);
  } catch (e) {
    console.warn('Surface textures could not be loaded; surfaces stay plain.', e);
  } finally {
    worker.terminate();
  }
}

/** A texture cannot grow on the GPU: free the placeholder, the next draw creates the real one. */
function replace(t: DataArrayTexture, data: Uint8Array<ArrayBuffer>): void {
  t.dispose();
  t.image = { data, width: size, height: size, depth: TEXTURE_IDS.length };
  uploadOnce(t).needsUpdate = true;
}

export interface SurfaceSample {
  /** Relative to the mean for tintable layers: multiply with the material's tint. */
  color: Node<'vec3'>;
  /** Multiply with the material's roughness. */
  roughness: Node<'float'>;
  /** Tangent-space normal, z up. */
  normal: Node<'vec3'>;
  ao: Node<'float'>;
  /** 0..1 relief; for leaf layers (`MASK_TEXTURES`) the opacity mask. */
  height: Node<'float'>;
}

/** TSL: one layer of the arrays at `uv` (already divided by the size of one repeat). `layer` may be a node. */
export function sampleSurface(layer: Node<'int'>, uv: Node<'vec2'>): SurfaceSample {
  const { color, detail } = surfaceArrays();
  const c = texture(color, uv).depth(layer), d = texture(detail, uv).depth(layer);
  const xy = d.xy.mul(2).sub(1);
  return {
    color: c.rgb.mul(float(1 / ALBEDO_SCALE)) as Node<'vec3'>,
    roughness: c.a as Node<'float'>,
    normal: vec3(xy, vec2(xy).dot(xy).oneMinus().max(0).sqrt()) as Node<'vec3'>,
    ao: d.z as Node<'float'>,
    height: d.w as Node<'float'>,
  };
}

/** Layer number for a texture id. */
export const textureLayer = (id: TextureId): number => TEXTURE_IDS.indexOf(id);
