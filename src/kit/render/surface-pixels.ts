/** Work on the pixels of one surface layer: unpack a sheet, halve, double. Everything wraps around like the texture does. */

/** RGBA8 of the two arrays, see `SurfaceArrays`. */
export interface Pair { color: Uint8Array; detail: Uint8Array }

/** Sheet of `2n` pixels to two layers of `n`. Picture rows run downwards, texture rows upwards (v = 0 is the bottom edge). */
export function unpack(src: Uint8ClampedArray, n: number, mask: boolean): Pair {
  const w = n * 2, h = n / 2, color = new Uint8Array(n * n * 4), detail = new Uint8Array(n * n * 4);
  const at = (x: number, y: number): number => src[(y * w + x) * 4]!;
  /** Half-size plane read at full size. */
  const coarse = (x0: number, y0: number, x: number, y: number): number => {
    const fx = x / 2 - 0.25, fy = y / 2 - 0.25;
    const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const xa = x0 + ((ix + h) % h), xb = x0 + ((ix + 1) % h), ya = y0 + ((iy + h) % h), yb = y0 + ((iy + 1) % h);
    return (at(xa, ya) * (1 - tx) + at(xb, ya) * tx) * (1 - ty) + (at(xa, yb) * (1 - tx) + at(xb, yb) * tx) * ty;
  };
  for (let y = 0; y < n; y++) {
    let o = (n - 1 - y) * n * 4;
    for (let x = 0; x < n; x++, o += 4) {
      const p = (y * w + x) * 4;
      color[o] = src[p]!;
      color[o + 1] = src[p + 1]!;
      color[o + 2] = src[p + 2]!;
      color[o + 3] = coarse(n, n, x, y);
      const fine = at(x, n + y), rest = coarse(n, n + h, x, y);
      detail[o] = at(n + x, y);
      detail[o + 1] = mask ? rest : fine;
      detail[o + 2] = coarse(n + h, n, x, y);
      detail[o + 3] = mask ? fine : rest;
    }
  }
  return { color, detail };
}

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const STEPS = 8191;
const SRGB = Uint8Array.from({ length: STEPS + 1 }, (_, i) => {
  const v = i / STEPS;
  return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
});

/** Next smaller level. `srgb`: light is averaged, not the stored numbers, otherwise far surfaces turn darker. */
export function half(px: Uint8Array, n: number, srgb: boolean): Uint8Array {
  const m = n >> 1, out = new Uint8Array(m * m * 4), row = n * 4;
  for (let y = 0, o = 0; y < m; y++) for (let x = 0; x < m; x++, o += 4) {
    const a = y * 2 * row + x * 8, b = a + 4, c = a + row, d = c + 4;
    for (let k = 0; k < 4; k++) {
      out[o + k] = srgb && k < 3
        ? SRGB[Math.round((LINEAR[px[a + k]!]! + LINEAR[px[b + k]!]! + LINEAR[px[c + k]!]! + LINEAR[px[d + k]!]!) * (STEPS / 4))]!
        : (px[a + k]! + px[b + k]! + px[c + k]! + px[d + k]! + 2) >> 2;
    }
  }
  return out;
}

/** Twice the size, smooth in between: layers that need no more sharpness still fill their place in the array. */
export function double(px: Uint8Array, n: number): Uint8Array {
  const m = n * 2, out = new Uint8Array(m * m * 4), wrap = n - 1;
  for (let y = 0, o = 0; y < m; y++) {
    const near = (y >> 1) * n, far = (((y >> 1) + (y & 1 ? 1 : -1)) & wrap) * n;
    for (let x = 0; x < m; x++, o += 4) {
      const xn = x >> 1, xf = (xn + (x & 1 ? 1 : -1)) & wrap;
      const a = (near + xn) * 4, b = (near + xf) * 4, c = (far + xn) * 4, d = (far + xf) * 4;
      for (let k = 0; k < 4; k++) out[o + k] = (px[a + k]! * 9 + (px[b + k]! + px[c + k]!) * 3 + px[d + k]! + 8) >> 4;
    }
  }
  return out;
}
