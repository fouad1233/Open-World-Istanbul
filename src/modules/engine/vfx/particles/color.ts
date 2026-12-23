/** `#rrggbb` to linear light 0..1. */
export function srgbToLinear(hex: string): [number, number, number] {
  const v = parseInt(hex.slice(1), 16);
  return [linear((v >> 16) & 255), linear((v >> 8) & 255), linear(v & 255)];
}

function linear(byte: number): number {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Three 0..1 values in the 24 bits a float keeps exactly: 8 bits each. */
export function packColor(r: number, g: number, b: number): number {
  return Math.round(r * 255) * 65536 + Math.round(g * 255) * 256 + Math.round(b * 255);
}

/** Brightest lamp light a particle can store. */
export const LAMP_RANGE = 4;

/** Light of nearby lamps as square roots in 3 x 7 bits, plus the share of the sun in 3 bits. */
export function packLight(r: number, g: number, b: number, sun: number): number {
  return seven(r) * 131072 + seven(g) * 1024 + seven(b) * 8 + Math.round(Math.min(sun, 1) * 7);
}

function seven(v: number): number {
  return Math.round(Math.sqrt(Math.min(v / LAMP_RANGE, 1)) * 127);
}
