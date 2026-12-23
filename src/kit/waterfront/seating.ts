import type { ModelBuilderApi } from '@contracts';

/** Wooden or plastic chair looking to -Z, 0.44 m wide, seat at 0.45 m. */
export function terraceChair(b: ModelBuilderApi, o: { color?: string; cushion?: string; style?: 'wood' | 'plastic' | 'rattan' } = {}): void {
  const { style = 'wood', color = { wood: '#8a5a34', plastic: '#e9e7e0', rattan: '#b08a5a' }[o.style ?? 'wood'] } = o;
  if (b.lod === 2) return;
  b.mat(style === 'plastic' ? 'plastic' : 'wood-light', color);
  if (!b.detail) { b.box(0.44, 0.06, 0.42, { y: 0.4 }).box(0.44, 0.42, 0.04, { y: 0.46, z: 0.2 }); return; }
  b.box(0.42, 0.035, 0.4, { y: 0.43, bevel: 0.01 });
  for (const x of [-0.18, 0.18]) { b.box(0.035, 0.43, 0.035, { x, z: -0.17, skip: 'bt' }); b.at({ x, z: 0.18, rx: 0.08 }, (c) => c.box(0.035, 0.9, 0.035, { skip: 'b' })); }
  if (style === 'rattan') b.at({ y: 0.5, z: 0.225, rx: 0.08 }, (c) => c.lattice(0.36, 0.36, { pattern: 'diamond', step: 0.07, bar: 0.016, depth: 0.02, border: 0.02 }));
  else for (const y of [0.56, 0.68, 0.8]) b.at({ y, z: 0.225 + (y - 0.5) * 0.08, rx: 0.08 }, (c) => c.box(0.35, 0.06, 0.02));
  if (o.cushion) b.mat('fabric', o.cushion).box(0.38, 0.05, 0.36, { y: 0.465, round: 0.02 });
}

/** Low stool of the shore: `plastic` as at the fish boats, `wood` kürsü with a woven seat, `kilim` cushion on top. */
export function lowStool(b: ModelBuilderApi, o: { color?: string; style?: 'plastic' | 'wood' | 'kilim'; h?: number } = {}): void {
  const { style = 'wood', h = 0.34, color = style === 'plastic' ? '#b5241f' : '#9b6a3d' } = o;
  if (b.lod === 2) return;
  if (style === 'plastic') { b.mat('plastic', color).box(0.27, h, 0.27, { taper: 0.8, skip: 'b', bevel: b.detail ? 0.015 : 0 }); return; }
  b.mat('wood-light', color).box(0.32, 0.05, 0.32, { y: h - 0.05, bevel: b.detail ? 0.01 : 0 });
  if (!b.detail) return;
  for (const x of [-0.13, 0.13]) for (const z of [-0.13, 0.13]) b.box(0.035, h - 0.05, 0.035, { x, z, skip: 'bt' });
  for (const s of [-0.13, 0.13]) b.box(0.24, 0.025, 0.02, { y: 0.1, z: s }).box(0.02, 0.025, 0.24, { y: 0.14, x: s });
  if (style === 'kilim') b.mat('kilim').box(0.3, 0.05, 0.3, { y: h, round: 0.02 });
}

/** Tea in its thin-waisted glass on a red and white saucer, sugar and spoon; stands at y = 0. */
export function teaGlass(b: ModelBuilderApi): void {
  if (!b.detail) return;
  b.mat('plastic', '#f3f1ec').cylinder(0.05, 0.012, { segments: 10, top: 0.058 }).mat('plastic', '#a6381a').lathe([[0.021, 0.012], [0.026, 0.03], [0.018, 0.055], [0.027, 0.09], [0, 0.09]], { segments: 8 });
}

export type TableStyle = 'tea' | 'cloth' | 'low' | 'cafe';

export interface TableSetOptions {
  style?: TableStyle;
  seats?: 2 | 4;
  color?: string;
  /** Prefix of the anchors `<name>.1` ... at the seats. */
  anchor?: string;
}

/** Table with its seats and what stands on it: `tea` wooden chairs and tulip glasses, `cloth` white restaurant table, `low` stools at knee height, `cafe` round bistro table. */
export function tableSet(b: ModelBuilderApi, o: TableSetOptions = {}): void {
  const { style = 'tea', seats = 4 } = o, low = style === 'low', top = low ? 0.48 : 0.74, s = style === 'cloth' ? 0.86 : low ? 0.56 : 0.7;
  b.collideBox(s, top, s);
  if (b.lod === 2) return;
  if (style === 'cloth') {
    b.mat('fabric', o.color ?? '#f4f1ea').box(s, 0.32, s, { y: top - 0.32, bevel: b.detail ? 0.015 : 0, skip: 'b' });
    if (b.detail) {
      b.mat('wood-dark').box(0.08, top - 0.3, 0.08).box(0.5, 0.04, 0.5);
      b.mat('fabric', '#b9322b').at({ ry: Math.PI / 4 }, (c) => c.box(0.5, 0.006, 0.5, { y: top }));
      for (const [x, z] of [[-0.26, 0], [0.26, 0], [0, -0.26], [0, 0.26]] as const) b.mat('tile-white').cylinder(0.075, 0.012, { x, z, y: top + 0.006, top: 0.11, segments: 12 });
      b.mat('glass').cylinder(0.028, 0.13, { x: 0.14, z: 0.14, y: top, segments: 8 }).cylinder(0.028, 0.13, { x: -0.14, z: -0.14, y: top, segments: 8 });
      b.mat('lamp', '#ffcf8a').cylinder(0.03, 0.06, { y: top + 0.006, segments: 8 });
    }
  } else {
    b.mat('wood-light', o.color ?? (low ? '#a06c3e' : '#8a5a34'));
    if (style === 'cafe') b.cylinder(s / 2, 0.03, { y: top - 0.03, segments: b.detail ? 18 : 8 }).mat('iron-black').cylinder(0.03, top - 0.03, { segments: 6, caps: false }).cylinder(0.22, 0.03, { segments: 10 });
    else { b.box(s, 0.035, s, { y: top - 0.035, bevel: b.detail ? 0.008 : 0 }); if (b.detail) { b.box(s - 0.12, 0.07, s - 0.12, { y: top - 0.105, skip: 'tb' }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.045, top - 0.035, 0.045, { x: x * (s / 2 - 0.07), z: z * (s / 2 - 0.07), skip: 'bt' }); } }
    if (b.detail && !low) { b.at(0.17, top, 0.05, teaGlass).at(-0.16, top, -0.1, teaGlass).mat('plastic', '#d9d9d6').cylinder(0.05, 0.05, { y: top, segments: 10 }); }
    if (b.detail && low) b.mat('plastic', '#d9b52a').cylinder(0.026, 0.13, { y: top, x: 0.1, segments: 8, top: 0.014 }).mat('plastic', '#f0f0ec').cylinder(0.03, 0.08, { y: top, x: 0.02, z: 0.08, segments: 8 }).mat('paper').box(0.18, 0.03, 0.1, { y: top, x: -0.12, z: -0.1, ry: 0.4 }).mat('food', '#c78a48').box(0.17, 0.045, 0.075, { y: top + 0.02, x: -0.12, z: -0.1, ry: 0.4, round: 0.02 });
  }
  const r = s / 2 + (low ? 0.24 : 0.2);
  for (let i = 0; i < seats; i++) {
    const a = (i * Math.PI * 2) / seats + (seats === 2 ? Math.PI / 2 : 0), x = Math.sin(a) * r, z = Math.cos(a) * r, turn = a + b.random(-0.25, 0.25);
    b.at({ x, z, ry: turn }, (c) => (low ? lowStool(c, { style: 'plastic' }) : terraceChair(c, { style: style === 'cafe' ? 'rattan' : 'wood', cushion: style === 'cloth' ? '#7d2a26' : undefined })));
    if (o.anchor) b.anchor(`${o.anchor}.${i + 1}`, [x, low ? 0.34 : 0.45, z], a);
  }
}

/** Big square or round parasol with a valance, pole foot at y = 0. */
export function parasol(b: ModelBuilderApi, o: { w?: number; h?: number; color?: string; round?: boolean } = {}): void {
  const { w = 3, h = 2.6, color = '#e9dfc8', round = false } = o, n = round ? 8 : 4, r = round ? w / 2 : w / Math.SQRT2;
  const p = (i: number, k: number, y: number): [number, number, number] => { const a = ((i + 0.5) * Math.PI * 2) / n; return [Math.sin(a) * r * k, y, Math.cos(a) * r * k]; };
  b.mat('canvas-awning', color);
  for (let i = 0; i < n; i++) {
    const [p0, p1, top] = [p(i, 1, h - 0.45), p(i + 1, 1, h - 0.45), [0, h, 0] as const];
    b.tri(p0, p1, top);
    if (b.lod === 2) continue;
    b.tri(p1, p0, [0, h - 0.03, 0]).quad(p(i, 1.001, h - 0.65), p(i + 1, 1.001, h - 0.65), p1, p0).quad(p(i + 1, 1, h - 0.65), p(i, 1, h - 0.65), p0, p1);
  }
  if (b.lod === 2) return;
  b.mat('wood-light', '#a87b4c').cylinder(0.03, h + 0.05, { segments: 6 });
  if (!b.detail) return;
  for (let i = 0; i < n; i++) b.tube([[0, h - 0.08, 0], p(i, 0.98, h - 0.49)], 0.012, { segments: 4 });
  b.mat('concrete').cylinder(0.26, 0.09, { segments: 14 }).collideCylinder(0.05, h);
}
