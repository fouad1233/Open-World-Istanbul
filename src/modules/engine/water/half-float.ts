const float = new Float32Array(1), bits = new Uint32Array(float.buffer);

/** Rounds a number to the 16-bit float a texture stores. Tiny values become 0, huge ones the largest half float. */
export function half16(value: number): number {
  float[0] = value;
  const b = bits[0]!, sign = (b >>> 16) & 0x8000, magnitude = b & 0x7fffffff;
  if (magnitude < 0x38800000) return sign;
  if (magnitude >= 0x477fe000) return sign | 0x7bff;
  return sign | ((magnitude - 0x38000000 + 0x1000) >>> 13);
}
