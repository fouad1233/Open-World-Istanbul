/** Letters made of triangles: number plates, race numbers, taxi signs and badges without extra textures or draw calls. */
import type { ModelBuilderApi, Vec2 } from '@contracts';

/** Strokes on a 4 x 6 grid, two characters per point; `m` = -1, `7` and `8` lie above the letter. */
const GLYPHS: Record<string, string> = {
  A: '002640 1232', B: '0006 063645443303 3342413000', C: '4536160501103041', D: '00063645413000', E: '46060040 0333', F: '460600 0333',
  G: '4536160501103041 4323', H: '0006 4046 0343', I: '2026', J: '4641301001', K: '0006 4602 1340', L: '060040', M: '0006234640', N: '00064046',
  O: '103041453616050110', P: '00063645443303', Q: '103041453616050110 2240', R: '00063645443303 2340', S: '453616050413334241301001', T: '0646 2620',
  U: '060110304146', V: '062046', W: '0610233046', X: '0046 0640', Y: '062346 2320', Z: '06460040',
  Ç: '4536160501103041 202m', Ğ: '4536160501103041 4323 182738', İ: '2026 2728', Ö: '103041453616050110 1718 3738', Ş: '453616050413334241301001 202m', Ü: '060110304146 1718 3738',
  0: '103041453616050110', 1: '052620', 2: '05163645440040', 3: '0516364544334241301001 1333', 4: '260242 3430', 5: '460603334241301001', 6: '4536160501103041423303', 7: '064610',
  8: '133344453616050413 1302011030414233', 9: '0110304145361605041343', '-': '1333', '.': '2021', ':': '2122 2425', '/': '0046', '+': '1333 2224', "'": '2627',
};

const VALUE = (c: string): number => (c === 'm' ? -1 : Number(c));

export interface LetteringOptions {
  /** Stroke width as a share of the height. Default 0.15. */
  weight?: number;
  /** Letter width as a share of the height. Default 0.56. */
  width?: number;
  spacing?: number;
  align?: 'centre' | 'left';
}

/** Width of a text drawn with `lettering`. */
export function letteringWidth(text: string, h: number, opts: LetteringOptions = {}): number {
  const w = (opts.width ?? 0.56) * h, gap = (opts.spacing ?? 0.26) * h;
  return [...text].reduce((sum, c) => sum + (c === ' ' ? w * 0.6 : narrow(c) ? w * 0.3 : w) + gap, -gap);
}

const narrow = (c: string): boolean => 'Iİ.:\''.includes(c);

/** Flat letters in the plane z = 0 that look to -Z; the text stands on y = 0. Capitals, digits and a few signs. */
export function lettering(b: ModelBuilderApi, text: string, h: number, opts: LetteringOptions = {}): void {
  if (b.lod === 2) return;
  const upper = text.toLocaleUpperCase('tr');
  const t = ((opts.weight ?? 0.15) * h) / 2, w = (opts.width ?? 0.56) * h - 2 * t, gap = (opts.spacing ?? 0.26) * h;
  let x = opts.align === 'left' ? 0 : -letteringWidth(upper, h, opts) / 2;
  const pos: number[] = [], idx: number[] = [];
  for (const c of upper) {
    if (c === ' ') {
      x += w * 0.6 + 2 * t * 0.6 + gap;
      continue;
    }
    const glyph = GLYPHS[c];
    if (!glyph) throw new Error(`No letter "${c}" in the vehicle lettering`);
    const thin = narrow(c), full = w + 2 * t;
    // Narrow letters are drawn in the middle of a full field and moved into their own narrow one.
    const base = x + t - (thin ? w * 0.5 + t - (full * 0.3) / 2 : 0);
    for (const stroke of glyph.split(' ')) {
      const pts: Vec2[] = [];
      for (let i = 0; i + 1 < stroke.length; i += 2) pts.push([base + (VALUE(stroke[i]!) / 4) * w, t + (VALUE(stroke[i + 1]!) / 6) * (h - 2 * t)]);
      for (let i = 0; i < pts.length - 1; i++) {
        const [p, q] = [pts[i]!, pts[i + 1]!];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, dx = ((q[0] - p[0]) / l) * t, dy = ((q[1] - p[1]) / l) * t;
        // Ends reach half a stroke further, which closes the corners.
        const k = pos.length / 3, e = 0.72;
        for (const [px, py] of [[p[0] - dx * e + dy, p[1] - dy * e - dx], [q[0] + dx * e + dy, q[1] + dy * e - dx], [q[0] + dx * e - dy, q[1] + dy * e + dx], [p[0] - dx * e - dy, p[1] - dy * e + dx]] as const) pos.push(-px, py, 0);
        idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    }
    x += (thin ? full * 0.3 : full) + gap;
  }
  const nor = pos.map((_, i) => (i % 3 === 2 ? -1 : 0));
  if (idx.length) b.mesh(pos, idx, { normals: nor });
}

const PLATE_LETTERS = 'ABCDEFGHIJKLMNPRSTUVYZ';

/** A plate number in the Turkish format, from the model's own random numbers: `34 ABC 123`. `series` fixes the first letters. */
export function plateNumber(b: ModelBuilderApi, opts: { city?: string; series?: string } = {}): string {
  const pick = (): string => PLATE_LETTERS[Math.floor(b.random(0, PLATE_LETTERS.length - 1e-6))]!;
  const series = opts.series ?? '';
  const letters = series.length > 1 ? series : series + pick() + pick() + (b.random() > 0.35 && !series ? pick() : '');
  const digits = letters.length === 3 ? 3 : letters.length === 2 ? 4 : 4;
  return `${opts.city ?? '34'} ${letters} ${String(Math.floor(b.random(10 ** (digits - 1), 10 ** digits - 1)))}`;
}

/** Number plate, 52 x 11 cm (or two lines, 30 x 20 cm), standing on y = 0 and looking to -Z. */
export function numberPlate(b: ModelBuilderApi, text: string, opts: { twoLines?: boolean; scale?: number } = {}): void {
  if (b.lod === 2) return;
  const two = opts.twoLines ?? false, k = opts.scale ?? 1;
  const w = (two ? 0.3 : 0.52) * k, h = (two ? 0.2 : 0.112) * k;
  b.mat('white').box(w, h, 0.008, { skip: 'k', bevel: 0.002 });
  if (!b.detail) {
    // Three dark groups where the characters are.
    if (!two) b.mat('metal-painted', '#4a4c50').at({ y: 0.028 * k, z: -0.011 }, (c) => {
      for (const [x, wide] of [[0.165, 0.075], [0.025, 0.13], [-0.145, 0.13]] as const) c.box(wide * k, 0.052 * k, 0.001, { x: x * k, skip: 'ktblr' });
    });
    return;
  }
  // Letters closer to the plate than 3 mm flicker from fifteen metres on.
  b.at({ z: -0.0075 }, (c) => {
    c.mat('plastic', '#1f3f9c').box(0.04 * k, two ? h * 0.48 : h * 0.94, 0.001, { x: w / 2 - 0.022 * k, y: two ? h * 0.49 : h * 0.03, skip: 'ktblr' });
    c.at({ x: w / 2 - 0.022 * k, y: (two ? h * 0.52 : 0.01 * k), z: -0.0012 }, (d) => {
      d.mat('white');
      lettering(d, 'TR', 0.017 * k, { width: 0.6, weight: 0.17 });
    });
    c.mat('black');
    /** Letters squeezed to a given total width. */
    const fit = (d: ModelBuilderApi, line: string, tall: number, total: number): void => {
      const spacing = 0.17, letters = [...line].filter((q) => q !== ' ').length, gaps = (line.length - 1) * spacing * tall;
      lettering(d, line, tall, { spacing, width: Math.min(0.56, (total - gaps) / (letters + (line.length - letters) * 0.6) / tall) });
    };
    if (two) {
      const [city, letters, digits] = text.split(' ');
      c.at({ x: -0.02 * k, y: 0.112 * k, z: -0.001 }, (d) => fit(d, `${city} ${letters ?? ''}`, 0.07 * k, 0.235 * k));
      c.at({ y: 0.018 * k, z: -0.001 }, (d) => fit(d, digits ?? '', 0.07 * k, 0.24 * k));
    } else c.at({ x: -0.022 * k, y: 0.017 * k, z: -0.001 }, (d) => fit(d, text, 0.078 * k, 0.455 * k));
  });
}
