/**
 * Filters. A look is a colour matrix, one curve per channel, darker corners and grain. The live picture gets it as an SVG
 * filter, the saved one through `develop`: both do the same sums on the same numbers.
 */
import type { LocalText } from '@contracts';

export interface Look {
  id: string;
  name: LocalText;
  /** Rows r, g, b: factors for r, g, b and an offset. */
  matrix: readonly number[];
  /** Output at 0, 1/4, 1/2, 3/4, 1 for r, g, b. */
  curves: readonly [readonly number[], readonly number[], readonly number[]];
  vignette: number;
  grain: number;
}

const PLAIN = [0, 0.25, 0.5, 0.75, 1] as const;
const ONE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0] as const;
const saturate = (s: number, r = 1, g = 1, b = 1, lift = 0): number[] => {
  const [R, G, B] = [0.2126 * (1 - s), 0.7152 * (1 - s), 0.0722 * (1 - s)];
  return [[R + s, G, B, r], [R, G + s, B, g], [R, G, B + s, b]].flatMap(([x, y, z, gain]) => [x! * gain!, y! * gain!, z! * gain!, lift]);
};
const film = (toe: number, top: number): number[] => [toe, 0.21 + toe * 0.5, 0.51, 0.785, top];

export const LOOKS: readonly Look[] = [
  { id: 'none', name: { tr: 'Doğal', en: 'Natural' }, matrix: ONE, curves: [PLAIN, PLAIN, PLAIN], vignette: 0, grain: 0 },
  { id: 'golden', name: { tr: 'Altın saat', en: 'Golden hour' }, matrix: saturate(1.12, 1.09, 1, 0.8, 0.012), curves: [[0.02, 0.27, 0.56, 0.82, 1], [0.01, 0.235, 0.5, 0.77, 0.98], [0.03, 0.22, 0.45, 0.68, 0.88]], vignette: 0.22, grain: 0 },
  { id: 'postcard', name: { tr: 'Eski kartpostal', en: 'Old postcard' }, matrix: saturate(0.52, 1.05, 1, 0.84, 0.02), curves: [film(0.13, 0.97), film(0.1, 0.94), film(0.1, 0.82)], vignette: 0.26, grain: 0.055 },
  { id: 'night-blue', name: { tr: 'Gece mavisi', en: 'Night blue' }, matrix: saturate(0.72, 0.78, 0.94, 1.22), curves: [[0, 0.17, 0.42, 0.72, 0.98], [0.015, 0.21, 0.48, 0.76, 0.99], [0.06, 0.32, 0.58, 0.82, 1]], vignette: 0.34, grain: 0.015 },
  { id: 'black-white', name: { tr: 'Siyah beyaz', en: 'Black and white' }, matrix: [0.36, 0.54, 0.1, 0, 0.36, 0.54, 0.1, 0, 0.36, 0.54, 0.1, 0], curves: [[0.01, 0.19, 0.51, 0.82, 1], [0.01, 0.19, 0.51, 0.82, 1], [0.012, 0.192, 0.508, 0.815, 0.99]], vignette: 0.3, grain: 0.07 },
  { id: 'yesilcam', name: { tr: 'Yeşilçam', en: 'Seventies film' }, matrix: saturate(1.18, 1.08, 1.02, 0.86), curves: [[0.05, 0.3, 0.57, 0.82, 0.98], [0.055, 0.27, 0.53, 0.78, 0.95], [0.1, 0.29, 0.49, 0.69, 0.85]], vignette: 0.28, grain: 0.04 },
  { id: 'crisp', name: { tr: 'Canlı', en: 'Vivid' }, matrix: saturate(1.32), curves: [[0, 0.21, 0.51, 0.8, 1], [0, 0.21, 0.51, 0.8, 1], [0, 0.215, 0.515, 0.8, 1]], vignette: 0.08, grain: 0 },
];

/** The look at `strength` 0..1, with a brightness of -1..1 on top. */
export function mixed(look: Look, strength: number, light = 0): Look {
  const mix = (a: number, b: number): number => a + (b - a) * strength, gamma = 2 ** -light;
  const curve = (c: readonly number[]): number[] => c.map((v, i) => mix(PLAIN[i]!, v) ** gamma);
  return { ...look, matrix: look.matrix.map((v, i) => mix(ONE[i]!, v)), curves: [curve(look.curves[0]), curve(look.curves[1]), curve(look.curves[2])], vignette: look.vignette * strength, grain: look.grain * strength };
}

/** Body of an SVG `<filter color-interpolation-filters="sRGB">`. */
export function svgFilter({ matrix: m, curves }: Look): string {
  const row = (i: number): string => [m[i], m[i + 1], m[i + 2], 0, m[i + 3]].map((v) => v!.toFixed(4)).join(' ');
  const table = (id: string, c: readonly number[]): string => `<feFunc${id} type="table" tableValues="${c.map((v) => v.toFixed(4)).join(' ')}"/>`;
  return `<feColorMatrix type="matrix" values="${row(0)} ${row(4)} ${row(8)} 0 0 0 1 0"/><feComponentTransfer>${table('R', curves[0])}${table('G', curves[1])}${table('B', curves[2])}</feComponentTransfer>`;
}

/** Darkness of the corners at a place in the picture, -1..1 each. */
export const shade = (x: number, y: number, vignette: number): number => {
  const t = Math.min(1, Math.max(0, ((x * x + y * y) / 2 - 0.22) / 0.78));
  return 1 - vignette * 1.9 * t * t * (3 - 2 * t) * 0.75;
};

/** Paints the look into RGBA bytes. `seed` moves the grain. */
export function develop(data: Uint8ClampedArray, width: number, height: number, look: Look, seed = 1): void {
  const { matrix: m, curves, vignette, grain } = look;
  const tables = curves.map((c) => Float32Array.from({ length: 256 }, (_, i) => {
    const t = (i / 255) * 4, k = Math.min(3, Math.floor(t));
    return (c[k]! + (c[k + 1]! - c[k]!) * (t - k)) * 255;
  }));
  const o0 = m[3]! * 255, o1 = m[7]! * 255, o2 = m[11]! * 255, clip = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : (v + 0.5) | 0);
  let n = (seed * 0x9e3779b1) | 1;
  for (let y = 0, i = 0; y < height; y++) {
    const v = (y / height) * 2 - 1;
    for (let x = 0; x < width; x++, i += 4) {
      const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!, dim = vignette ? shade((x / width) * 2 - 1, v, vignette) : 1;
      let add = 0;
      if (grain) {
        n ^= n << 13;
        n ^= n >>> 17;
        n ^= n << 5;
        add = (n / 2147483648) * grain * 128;
      }
      data[i] = tables[0]![clip(m[0]! * r + m[1]! * g + m[2]! * b + o0)]! * dim + add;
      data[i + 1] = tables[1]![clip(m[4]! * r + m[5]! * g + m[6]! * b + o1)]! * dim + add;
      data[i + 2] = tables[2]![clip(m[8]! * r + m[9]! * g + m[10]! * b + o2)]! * dim + add;
    }
  }
}
