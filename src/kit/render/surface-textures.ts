import {
  CompressedArrayTexture, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBA_ASTC_4x4_Format, RGBA_BPTC_Format, RGBAFormat, SRGBColorSpace, UnsignedByteType, type Node,
} from 'three/webgpu';
import { exp2, float, renderGroup, texture, uniform, vec2, vec3 } from 'three/tsl';
import { MASK_TEXTURES, TEXTURE_IDS, type TextureId } from '../materials/table.ts';
import { encodeBlocks, type BlockFormat } from './block-encoder.ts';
import { SHARP_LAYERS, SURFACE_VERSION } from './surface-files.ts';
import type { SurfaceJob, SurfaceReply } from './surface-worker.ts';
import { uploadOnce } from './upload-once.ts';

type SurfaceTexture = CompressedArrayTexture | DataArrayTexture;

/**
 * The two shared texture arrays, one layer per entry of `TEXTURE_IDS`:
 * `color` = albedo (sRGB) + roughness factor in alpha, `detail` = normal x, normal y, ambient occlusion, height.
 * Until the real textures arrive every layer is white and flat, so everything can be drawn at once.
 */
export interface SurfaceArrays {
  color: SurfaceTexture;
  detail: SurfaceTexture;
  /** Resolves when the real textures are ready for the next frame. Never rejects: without files the city stays plain. */
  ready: Promise<void>;
}

/** Albedo is stored times this factor (see `tools/textures/pack.py`), so a tintable layer has room for highlights. */
export const ALBEDO_SCALE = 0.7;
/** sRGB of ALBEDO_SCALE, so a placeholder reads as exactly 1. */
const PLAIN_COLOR = [218, 218, 218, 255] as const;
/** Flat normal, no occlusion, full height: an opacity mask stays opaque and no puddle forms. */
const PLAIN_DETAIL = [128, 128, 255, 255] as const;

/** The small part of a renderer that decides how the textures are packed. */
interface Card { hasFeature(name: string): boolean }

let arrays: SurfaceArrays | null = null;
let size: 1024 | 512 | 256 = 512;
let format: BlockFormat | null = null;

/**
 * Before the first material: 1024 px for what lies at the feet and at eye height (12 MB to load), or 512 px for everything (5 MB).
 * Packed in the format of the card a texel takes one byte instead of four; a card that knows neither format gets 256 px.
 */
export function setSurfaceResolution(pixels: 1024 | 512, card: Card): void {
  if (arrays) {
    console.warn('setSurfaceResolution came after the first use of the surface textures and has no effect');
    return;
  }
  format = card.hasFeature('texture-compression-bc') ? 'bc7' : card.hasFeature('texture-compression-astc') ? 'astc' : null;
  size = format ? pixels : 256;
}

export function surfaceArrays(): SurfaceArrays {
  if (!arrays) {
    const color = blank(PLAIN_COLOR, true), detail = blank(PLAIN_DETAIL, false);
    arrays = { color, detail, ready: load(color, detail) };
  }
  return arrays;
}

/** A 4 x 4 square of one colour, ready for the card. */
function plain(texel: readonly number[]): Uint8Array<ArrayBuffer> {
  const px = Uint8Array.from({ length: 64 }, (_, i) => texel[i & 3]!);
  if (!format) return px;
  const block = new Uint8Array(16);
  encodeBlocks(px, 4, format, false, block, 0);
  return block;
}

function blank(texel: readonly number[], srgb: boolean): SurfaceTexture {
  const edge = 4, layers = TEXTURE_IDS.length, one = plain(texel), data = new Uint8Array(one.length * layers);
  for (let i = 0; i < layers; i++) data.set(one, i * one.length);
  const t = format
    ? new CompressedArrayTexture([{ data, width: edge, height: edge }], edge, edge, layers, format === 'bc7' ? RGBA_BPTC_Format : RGBA_ASTC_4x4_Format, UnsignedByteType)
    : new DataArrayTexture(data, edge, edge, layers);
  if (!format) t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = !format;
  // Streets are seen at a flat angle; a phone gets by with half the reads.
  t.anisotropy = size === 1024 ? 8 : 4;
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

interface Level { data: Uint8Array<ArrayBuffer>; width: number; height: number }

async function load(color: SurfaceTexture, detail: SurfaceTexture): Promise<void> {
  // Tests and bake tools run without a page.
  if (typeof document === 'undefined' || typeof Worker === 'undefined') return;
  const base = new URL(import.meta.env.BASE_URL, document.baseURI), store = `owi-surfaces-${SURFACE_VERSION}`, layers = TEXTURE_IDS.length;
  if (typeof caches !== 'undefined') void caches.keys().then((all) => all.filter((k) => k.startsWith('owi-surfaces-') && k !== store).forEach((k) => void caches.delete(k))).catch(() => undefined);

  const levels = (): Level[] => {
    const out: Level[] = [];
    for (let n: number = size; n > 0; n = format ? n >> 1 : 0) out.push({ data: new Uint8Array((format ? Math.max(1, n >> 2) ** 2 * 16 : n * n * 4) * layers), width: n, height: n });
    return out;
  };
  const maps = [levels(), levels()] as const;
  const keep = (layer: number, data: Uint8Array | undefined): void => {
    let at = 0;
    maps.forEach((list, k) => {
      const one = data ? null : plain(k ? PLAIN_DETAIL : PLAIN_COLOR);
      for (const { data: all } of list) {
        const bytes = all.length / layers, start = bytes * layer;
        if (one) for (let i = 0; i < bytes; i += one.length) all.set(one, start + i);
        else all.set(data!.subarray(at, at + bytes), start);
        at += bytes;
      }
    });
  };

  const jobs: SurfaceJob[] = [], failed: string[] = [];
  TEXTURE_IDS.forEach((id, layer) => {
    if (id === 'flat') return keep(layer, undefined);
    const source = size === 1024 && SHARP_LAYERS.has(id) ? 1024 : 512;
    jobs.push({ layer, source, size, format, store, mask: MASK_TEXTURES.has(id), url: new URL(`textures/${source}/${id}.webp?${SURFACE_VERSION}`, base).href });
  });
  // The large ones first, so no worker is left alone with one at the end.
  jobs.sort((a, b) => b.source - a.source);
  const crew = Math.min(4, Math.max(2, (navigator.hardwareConcurrency || 4) - 1));
  try {
    await Promise.all(Array.from({ length: crew }, () => new Promise<void>((resolve, reject) => {
      const worker = new Worker(new URL('./surface-worker.ts', import.meta.url), { type: 'module' });
      const next = (): void => {
        const job = jobs.shift();
        worker.postMessage(job ?? null);
        if (!job) resolve();
      };
      worker.onmessage = ({ data: r }: MessageEvent<SurfaceReply>) => {
        if (r.failed) failed.push(r.failed);
        keep(r.layer, r.data);
        next();
      };
      worker.onerror = (e) => reject(new Error(e.message));
      next();
    })));
    if (failed.length) console.warn(`Surface textures: ${failed.length} layers stay plain.\n${failed.join('\n')}`);
    replace(color, maps[0]);
    replace(detail, maps[1]);
  } catch (e) {
    console.warn('Surface textures could not be loaded; surfaces stay plain.', e);
  }
}

/** A texture cannot grow on the GPU: free the placeholder, the next draw creates the real one. */
function replace(t: SurfaceTexture, levels: Level[]): void {
  t.dispose();
  const image = { width: size, height: size, depth: TEXTURE_IDS.length };
  if (t instanceof CompressedArrayTexture) {
    t.image = image as typeof t.image;
    t.mipmaps = levels;
  } else t.image = { ...image, data: levels[0]!.data };
  uploadOnce(t).needsUpdate = true;
}

/** Strength of the normal maps of all surfaces: 1, or 0 to see what they do (F3 panel). */
export const normalMaps = uniform(1);

/**
 * Doublings of the size in which surfaces are read, at most 0. The smoothing over time puts several pictures of the scene into the finer pixels of the
 * canvas, so each of them may read as if it had these pixels already. 0 without it: a single picture would sparkle.
 */
export const surfaceDetail = uniform(0).setGroup(renderGroup);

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

/**
 * TSL: one layer of the arrays at `uv` (already divided by the size of one repeat). `layer` may be a node. Only what the material
 * uses of the result is read. `slopes`: the change of `uv` per pixel, needed where neighbouring pixels may show different layers.
 */
export function sampleSurface(layer: Node<'int'>, uv: Node<'vec2'>, slopes?: readonly [Node<'vec2'>, Node<'vec2'>]): SurfaceSample {
  const { color, detail } = surfaceArrays();
  const read = (map: SurfaceTexture): Node<'vec4'> => {
    const t = texture(map, uv).depth(layer);
    return (slopes ? t.grad(slopes[0].mul(exp2(surfaceDetail)), slopes[1].mul(exp2(surfaceDetail))) : t.bias(surfaceDetail)) as unknown as Node<'vec4'>;
  };
  const c = read(color), d = read(detail);
  const xy = d.xy.mul(2).sub(1).mul(normalMaps);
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
