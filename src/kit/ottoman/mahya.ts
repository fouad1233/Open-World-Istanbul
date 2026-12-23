import type { ModelBuilderApi, Vec3 } from '@contracts';

/** 5 x 7 lamps per letter, rows from the top. Turkish capitals included. */
const FONT: Record<string, readonly string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'], B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'], Ç: ['01111', '10000', '10000', '10000', '10000', '01111', '00100'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'], E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'], G: ['01111', '10000', '10000', '10011', '10001', '10001', '01111'],
  Ğ: ['01110', '00000', '01111', '10000', '10011', '10001', '01111'], H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['00100', '00100', '00100', '00100', '00100', '00100', '00100'], İ: ['00100', '00000', '00100', '00100', '00100', '00100', '00100'],
  J: ['00011', '00001', '00001', '00001', '00001', '10001', '01110'], K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'], M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10101', '10011', '10001', '10001'], O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  Ö: ['01010', '00000', '01110', '10001', '10001', '10001', '01110'], P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'], S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  Ş: ['01111', '10000', '01110', '00001', '11110', '00000', '00100'], T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'], Ü: ['01010', '00000', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'], Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'], ' ': [],
};

/** Two hanging points and the text between them. */
export interface MahyaOptions {
  /** The two hanging points, usually the lower balconies of two minarets; the text reads from the -Z side when `from` has the greater x. */
  from: Vec3;
  to: Vec3;
  text: string;
  /** Height of the letters. Default by the length of the text. */
  size?: number;
}

/** Lamps strung between two minarets that write a greeting in the night sky of Ramadan. */
export function mahya(b: ModelBuilderApi, o: MahyaOptions): void {
  const { from, to } = o, text = [...o.text.toLocaleUpperCase('tr')], dx = to[0] - from[0], dz = to[2] - from[2], span = Math.hypot(dx, dz);
  const columns = text.length * 6 - 1, step = Math.min((span * 0.86) / columns, (o.size ?? 9) / 6), h = step * 6;
  const sag = span * 0.03, rope = (t: number): number => from[1] + (to[1] - from[1]) * t - 4 * sag * t * (1 - t);
  if (b.lod < 2) b.mat('iron-black').cable(from, to, sag, 0.02, 12).cable([from[0], from[1] - h - 1, from[2]], [to[0], to[1] - h - 1, to[2]], sag, 0.02, 12);
  const spots: Array<{ x: number; y: number; z: number; ry: number; s: number }> = [], start = (span - (columns - 1) * step) / 2, ry = Math.atan2(dz, -dx);
  text.forEach((letter, i) => {
    const glyph = FONT[letter];
    if (!glyph) throw new Error(`mahya: no lamps for the letter "${letter}"`);
    glyph.forEach((row, r) => [...row].forEach((on, c) => {
      if (on === '0') return;
      const t = (start + (i * 6 + c) * step) / span;
      spots.push({ x: from[0] + dx * t, y: rope(t) - 0.5 - r * step, z: from[2] + dz * t, ry, s: step * (b.lod === 2 ? 1.5 : 1) });
    }));
  });
  b.instances(spots, (p) => {
    p.mat('lamp', '#ffe2a6');
    if (p.lod === 2) p.quad([0.3, -0.3, 0], [-0.3, -0.3, 0], [-0.3, 0.3, 0], [0.3, 0.3, 0]);
    else p.cone(0.36, 0.36, { segments: 4, caps: false }).at({ rx: Math.PI }, () => void p.cone(0.36, 0.4, { segments: 4, caps: false }));
  });
}
