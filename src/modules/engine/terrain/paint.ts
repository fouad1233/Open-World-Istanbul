/** Pictures of the ground, made in workers: normals and colours of one tile or of the whole city. */
import { TILE_SIZE } from '@kit/world/index.ts';
import { LOOKS, toByte, type GroundLook, type Rgb } from './ground-look.ts';

const view = new DataView(new ArrayBuffer(4));

/** IEEE half float; the terrain needs neither infinities nor denormals. */
export function toHalf(v: number): number {
  view.setFloat32(0, v);
  const bits = view.getUint32(0), exponent = ((bits >> 23) & 255) - 112;
  if (exponent <= 0) return (bits >>> 16) & 0x8000;
  return ((bits >>> 16) & 0x8000) | (Math.min(exponent, 30) << 10) | ((bits >> 13) & 1023);
}

/**
 * Horizontal part of the unit normal for every node of a height grid, as pairs of half floats. `border` rows and
 * columns around the grid only serve as neighbours.
 */
export function gridNormals(heights: Float32Array, row: number, rows: number, cell: number, border: 0 | 1): Uint16Array {
  const w = row - 2 * border, h = rows - 2 * border, out = new Uint16Array(w * h * 2);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const c = i + border, r = j + border;
    const l = Math.max(0, c - 1), e = Math.min(row - 1, c + 1), n = Math.max(0, r - 1), s = Math.min(rows - 1, r + 1);
    const dx = (heights[r * row + l] - heights[r * row + e]) / ((e - l) * cell), dz = (heights[n * row + c] - heights[s * row + c]) / ((s - n) * cell);
    const q = 1 / Math.hypot(dx, 1, dz);
    out[k++] = toHalf(dx * q);
    out[k++] = toHalf(dz * q);
  }
  return out;
}

function isPlain(classes: Uint8Array, at: number, width: number, scale: number, first: number): boolean {
  for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) if (classes[at + y * width + x] !== first) return false;
  return true;
}

/** Averages `scale` x `scale` cells of a class raster into sRGB colours; alpha = how natural the ground is. */
export function paintClasses(classes: Uint8Array, width: number, height: number, scale: number, pick: (look: GroundLook) => Rgb): Uint8Array {
  const w = Math.ceil(width / scale), h = Math.ceil(height / scale), out = new Uint8Array(w * h * 4);
  const table = new Float32Array(256 * 4);
  LOOKS.forEach((l, i) => table.set([...pick(l), l.natural], i * 4));
  // Most squares are one class, open sea above all: their colour is worked out once.
  const plain = Uint8Array.from(table, (v, i) => (i % 4 === 3 ? Math.round(v * 255) : toByte(v))), whole = new Uint32Array(plain.buffer), texels = new Uint32Array(out.buffer);
  const right = width - scale, low = height - scale;
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const first = classes[j * scale * width + i * scale]!;
    if (i * scale <= right && j * scale <= low && isPlain(classes, (j * width + i) * scale, width, scale, first)) {
      texels[k >> 2] = whole[first]!;
      k += 4;
      continue;
    }
    let r = 0, g = 0, b = 0, a = 0, n = 0;
    for (let y = j * scale; y < Math.min(height, (j + 1) * scale); y++) for (let x = i * scale; x < Math.min(width, (i + 1) * scale); x++, n++) {
      const t = classes[y * width + x] * 4;
      r += table[t];
      g += table[t + 1];
      b += table[t + 2];
      a += table[t + 3];
    }
    out[k++] = toByte(r / n);
    out[k++] = toByte(g / n);
    out[k++] = toByte(b / n);
    out[k++] = Math.round((a / n) * 255);
  }
  return out;
}

/** Colour texels per tile side: 2 m each. */
export const TINT_SIZE = 256;

export const paintTile = (ground: Uint8Array): Uint8Array => paintClasses(ground, TILE_SIZE, TILE_SIZE, TILE_SIZE / TINT_SIZE, (l) => l.near);
