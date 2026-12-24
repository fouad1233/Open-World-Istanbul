import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, type Node } from 'three/webgpu';
import { texture, uniform, vec2 } from 'three/tsl';
import { hash2 } from '@core/math/index.ts';

const SIZE = 128;
let map: DataTexture | null = null;

/** Seamless clouds, four independent fields, each 0..1 with a mean of one half. */
function clouds(): DataTexture {
  if (map) return map;
  const data = new Uint8Array(SIZE * SIZE * 4), field = new Float32Array(SIZE * SIZE);
  for (let c = 0; c < 4; c++) {
    let low = Infinity, high = -Infinity;
    field.fill(0);
    for (let octave = 0, cells = 4, weight = 1; octave < 5; octave++, cells *= 2, weight *= 0.55) {
      const grid = Float64Array.from({ length: cells * cells }, (_, i) => hash2(i % cells, Math.floor(i / cells), 100 + c * 8 + octave));
      const at = (p: number, q: number): number => grid[(p % cells) + (q % cells) * cells];
      for (let y = 0, k = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, k++) {
        const u = (x / SIZE) * cells, v = (y / SIZE) * cells, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
        field[k] += weight * ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t);
      }
    }
    for (const v of field) low = Math.min(low, v), high = Math.max(high, v);
    for (let k = 0; k < field.length; k++) data[k * 4 + c] = ((field[k] - low) / (high - low)) * 255;
  }
  map = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

/** `metres` = one repeat; divisors of 512 run on from tile to tile without a seam. */
export const cloud = (xz: Node<'vec2'>, metres: number): Node<'vec4'> => texture(clouds(), vec2(xz).div(metres)) as unknown as Node<'vec4'>;

/** 0..1 live dial of the F3 panel: how worn streets are. */
export const wear = uniform(1);

export function disposeNoise(): void {
  map?.dispose();
  map = null;
}
