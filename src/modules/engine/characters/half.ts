/** 16-bit floats: a twentieth of a millimetre near a joint, a millimetre two metres from it. */
const f = new Float32Array(1), u = new Uint32Array(f.buffer);

/** For numbers of matrices: up to 65504, tiny ones become zero. */
export function toHalf(x: number): number {
  f[0] = x;
  const b = u[0]!, sign = (b >>> 16) & 0x8000, e = ((b >>> 23) & 0xff) - 112;
  if (e <= 0) return sign;
  // The carry of rounding may walk into the exponent, which is right.
  return sign | (((e << 10) | ((b >>> 13) & 0x3ff)) + ((b >>> 12) & 1));
}

export function fromHalf(h: number): number {
  const e = (h >>> 10) & 31;
  return e === 0 ? 0 : (h & 0x8000 ? -1 : 1) * 2 ** (e - 15) * (1 + (h & 0x3ff) / 1024);
}
