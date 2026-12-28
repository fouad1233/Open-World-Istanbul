import { ClampToEdgeWrapping, DataTexture, HalfFloatType, LinearFilter, RGBAFormat, Vector3, Vector4, type Node } from 'three/webgpu';
import { float, texture, uniform, vec2 } from 'three/tsl';
import type { SeaMapData } from '@contracts/ext/water.ts';
import { clamp } from '@core/math/index.ts';
import { uploadOnce } from '@kit/render/upload-once.ts';
import { DEPTH_SCALE, encodeRoot, SHORE_SCALE } from './sea-grid.ts';
import { half16 } from './half-float.ts';

/** 0..255 as halves of 0..1. */
const HALVES = Uint16Array.from({ length: 256 }, (_, i) => half16(i / 255));

/** Both maps in one texture, the current below the sea: water reads nearly as many textures as a shader may. */
function sheet({ sea, width, height, current, currentWidth, currentHeight }: SeaMapData): DataTexture {
  const data = new Uint16Array(width * (height + currentHeight) * 4);
  for (let i = 0; i < width * height * 4; i++) data[i] = HALVES[sea[i]!]!;
  for (let j = 0; j < currentHeight; j++) data.set(current.subarray(j * currentWidth * 4, (j + 1) * currentWidth * 4), (height + j) * width * 4);
  const t = new DataTexture(data, width, height + currentHeight, RGBAFormat, HalfFloatType);
  t.magFilter = t.minFilter = LinearFilter;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.generateMipmaps = false;
  uploadOnce(t).needsUpdate = true;
  return t;
}

/** Open water in every direction: what the module uses until a map arrives, or without one. */
export function openSea(exposure = 0.5, current = 0): SeaMapData {
  return {
    x: 0, z: 0, cell: 1e6, width: 1, height: 1,
    sea: Uint8Array.of(Math.round(exposure * 255), encodeRoot(40, DEPTH_SCALE), 255, 0),
    current: Uint16Array.of(0, 0, half16(0), half16(current)), currentWidth: 1, currentHeight: 1,
    coast: new Float32Array(0),
  };
}

/**
 * The sea of the whole city in one small texture. The processor reads the exposure from the same bytes with the same
 * bilinear weights as the shader, so boats float on the waves that are drawn.
 */
export class SeaMap {
  data: SeaMapData = openSea();
  readonly #sheet = texture(sheet(this.data));
  /** (p + xy) * z = texels of the sea map, for a position relative to the local origin. */
  readonly #frame = uniform(new Vector3());
  /** Width and height of the sea map, width and height of the current. */
  readonly #size = uniform(new Vector4(1, 1, 1, 1));
  readonly #origin = { x: 0, z: 0 };

  set(data: SeaMapData): void {
    this.#sheet.value.dispose();
    this.data = data;
    this.#sheet.value = sheet(data);
    this.#size.value.set(data.width, data.height, data.currentWidth, data.currentHeight);
    this.setOrigin(this.#origin.x, this.#origin.z);
  }

  setOrigin(x: number, z: number): void {
    const { data } = this, c = data.cell;
    this.#origin.x = x;
    this.#origin.z = z;
    this.#frame.value.set(x - data.x + c / 2, z - data.z + c / 2, 1 / c);
  }

  /** Half a texel stays free at the border of each map, so that nothing of the other one is mixed in. */
  #read(texels: Node<'vec2'>, size: Node<'vec2'>, top: Node<'float'>): Node<'vec4'> {
    const all = this.#size, at = texels.clamp(vec2(0.5), size.sub(0.5)).add(vec2(0, top));
    // `level(0)`: also allowed in the vertex stage.
    return this.#sheet.sample(at.div(vec2(all.x, all.y.add(all.w)))).level(float(0)) as unknown as Node<'vec4'>;
  }

  /** Exposure, depth root, shore root, green. */
  seaNode(p: Node<'vec2'>): Node<'vec4'> {
    return this.#read(p.add(this.#frame.xy).mul(this.#frame.z), this.#size.xy, float(0));
  }

  /** Stream function, 0, current x, current z. */
  currentNode(p: Node<'vec2'>): Node<'vec4'> {
    // Its cell (i, j) covers the nodes 2i, 2i+1 of the sea map: its middle lies half a fine cell further.
    return this.#read(p.add(this.#frame.xy).mul(this.#frame.z.mul(0.5)), this.#size.zw, this.#size.y);
  }

  static depth(root: Node<'float'>): Node<'float'> {
    return root.mul(root).mul(DEPTH_SCALE);
  }

  static shore(root: Node<'float'>): Node<'float'> {
    return root.mul(root).mul(SHORE_SCALE);
  }

  exposureAt(x: number, z: number): number {
    const { sea, cell, width: w, height: h, x: x0, z: z0 } = this.data;
    const gx = clamp((x - x0) / cell, 0, w - 1), gz = clamp((z - z0) / cell, 0, h - 1);
    const i = Math.min(Math.floor(gx), Math.max(w - 2, 0)), j = Math.min(Math.floor(gz), Math.max(h - 2, 0)), fx = gx - i, fz = gz - j;
    const a = (j * w + i) * 4, right = w > 1 ? 4 : 0, down = h > 1 ? w * 4 : 0;
    const top = sea[a]! * (1 - fx) + sea[a + right]! * fx, bottom = sea[a + down]! * (1 - fx) + sea[a + down + right]! * fx;
    return (top * (1 - fz) + bottom * fz) / 255;
  }

  dispose(): void {
    this.#sheet.value.dispose();
  }
}
