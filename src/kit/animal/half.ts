const F32 = new Float32Array(1), U32 = new Uint32Array(F32.buffer);
/** IEEE half float, rounded to nearest; numbers under 6e-5 become 0. */
export function toHalf(v: number): number {
  F32[0] = v;
  const x = U32[0]!, sign = (x >>> 16) & 0x8000, e = ((x >>> 23) & 0xff) - 112;
  if (e <= 0) return sign;
  if (e >= 31) return sign | 0x7bff;
  return sign | (((e << 10) | ((x >>> 13) & 0x3ff)) + ((x >>> 12) & 1));
}
