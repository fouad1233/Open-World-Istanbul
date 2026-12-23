const FAR = 1e10;

/**
 * Turns the coverage picture of a text (0..255) into a signed distance field: 128 on the outline, more inside.
 * `spread` pixels map to the full range. Letters stay sharp from any distance at a quarter of the resolution.
 */
export function distanceField(coverage: ArrayLike<number>, w: number, h: number, spread: number): Uint8Array {
  const outside = new Float64Array(w * h), inside = new Float64Array(w * h);
  for (let i = 0; i < outside.length; i++) {
    // Half covered pixels lie on the outline: their distance to it is known better than a pixel.
    const a = coverage[i]! / 255;
    outside[i] = a >= 1 ? 0 : a <= 0 ? FAR : Math.max(0, 0.5 - a) ** 2;
    inside[i] = a <= 0 ? 0 : a >= 1 ? FAR : Math.max(0, a - 0.5) ** 2;
  }
  transform(outside, w, h);
  transform(inside, w, h);
  const out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(255, Math.round(127.5 + ((Math.sqrt(inside[i]!) - Math.sqrt(outside[i]!)) / spread) * 127.5)));
  return out;
}

/** Exact squared Euclidean distance transform: columns, then rows (Felzenszwalb and Huttenlocher). */
function transform(grid: Float64Array, w: number, h: number): void {
  const n = Math.max(w, h);
  const f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const line = (offset: number, stride: number, length: number): void => {
    for (let q = 0; q < length; q++) f[q] = grid[offset + q * stride]!;
    let k = 0;
    v[0] = 0;
    z[0] = -FAR;
    z[1] = FAR;
    for (let q = 1; q < length; q++) {
      let s: number;
      do {
        const r = v[k]!;
        s = (f[q]! - f[r]! + q * q - r * r) / (q - r) / 2;
      } while (s <= z[k]! && --k > -1);
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = FAR;
    }
    for (let q = 0, i = 0; q < length; q++) {
      while (z[i + 1]! < q) i++;
      const r = v[i]!;
      grid[offset + q * stride] = f[r]! + (q - r) ** 2;
    }
  };
  for (let x = 0; x < w; x++) line(x, w, h);
  for (let y = 0; y < h; y++) line(y * w, 1, w);
}
