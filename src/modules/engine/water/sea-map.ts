import { ClampToEdgeWrapping, DataTexture, HalfFloatType, LinearFilter, RGBAFormat, UnsignedByteType, Vector4, type Node } from 'three/webgpu';
import { float, texture, uniform } from 'three/tsl';
import type { SeaMapData } from '@contracts/ext/water.ts';
import { clamp } from '@core/math/index.ts';
import { DEPTH_SCALE, encodeRoot, SHORE_SCALE } from './sea-grid.ts';
import { half16 } from './half-float.ts';

function dataTexture(data: Uint8Array<ArrayBuffer> | Uint16Array<ArrayBuffer>, width: number, height: number): DataTexture {
  const t = new DataTexture(data, width, height, RGBAFormat, data instanceof Uint16Array ? HalfFloatType : UnsignedByteType);
  t.magFilter = t.minFilter = LinearFilter;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.needsUpdate = true;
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
 * The sea of the whole city in two small textures. The processor reads the exposure from the same bytes with the same
 * bilinear weights as the shader, so boats float on the waves that are drawn.
 */
export class SeaMap {
  data: SeaMapData = openSea();
  readonly #sea = texture(dataTexture(this.data.sea, 1, 1));
  readonly #current = texture(dataTexture(this.data.current, 1, 1));
  /** uv = (p + xy) * zw, for a position relative to the local origin. */
  readonly #seaFrame = uniform(new Vector4());
  readonly #currentFrame = uniform(new Vector4());
  readonly #origin = { x: 0, z: 0 };

  set(data: SeaMapData): void {
    this.#sea.value.dispose();
    this.#current.value.dispose();
    this.data = data;
    this.#sea.value = dataTexture(data.sea, data.width, data.height);
    this.#current.value = dataTexture(data.current, data.currentWidth, data.currentHeight);
    this.setOrigin(this.#origin.x, this.#origin.z);
  }

  setOrigin(x: number, z: number): void {
    const { data } = this, c = data.cell;
    this.#origin.x = x;
    this.#origin.z = z;
    this.#seaFrame.value.set(x - data.x + c / 2, z - data.z + c / 2, 1 / (c * data.width), 1 / (c * data.height));
    // Current cell (i, j) covers the nodes 2i, 2i+1: its middle lies half a fine cell further.
    this.#currentFrame.value.set(x - data.x + c / 2, z - data.z + c / 2, 1 / (2 * c * data.currentWidth), 1 / (2 * c * data.currentHeight));
  }

  /** Exposure, depth root, shore root, green. `level(0)`: also allowed in the vertex stage. */
  seaNode(p: Node<'vec2'>): Node<'vec4'> {
    return this.#sea.sample(p.add(this.#seaFrame.xy).mul(this.#seaFrame.zw)).level(float(0)) as unknown as Node<'vec4'>;
  }

  /** Stream function, 0, current x, current z. */
  currentNode(p: Node<'vec2'>): Node<'vec4'> {
    return this.#current.sample(p.add(this.#currentFrame.xy).mul(this.#currentFrame.zw)).level(float(0)) as unknown as Node<'vec4'>;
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
    this.#sea.value.dispose();
    this.#current.value.dispose();
  }
}
