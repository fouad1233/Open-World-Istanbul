import type { ModelBuilderApi, Rng } from '@contracts';
import { bar, face, rod } from './shapes.ts';
import { dice, shade } from './palette.ts';

export interface ShopfrontOptions {
  w: number;
  h?: number;
  /** Text on the fascia; an empty string leaves the board blank. */
  sign?: string;
  signBackground?: string;
  signColor?: string;
  font?: 'sans' | 'serif' | 'display' | 'neon';
  /** `timber` panelled old front, `modern` aluminium and big glass, `closed` roller shutter down. */
  style?: 'timber' | 'modern' | 'closed';
  color?: string;
  awning?: string;
  /** What stands in the window. */
  goods?: 'grocery' | 'books' | 'antiques' | 'sweets' | 'clothes';
  seed?: number;
  anchor?: string;
}

const GOODS: Record<NonNullable<ShopfrontOptions['goods']>, readonly string[]> = {
  grocery: ['#d08a2e', '#b8372a', '#6d8f3c', '#e5c65a', '#8a5a34'],
  books: ['#7a2f2a', '#2f4d6b', '#c9b98e', '#3c5b45', '#8a6a3a'],
  antiques: ['#b98d3e', '#6f4a2c', '#8f9a94', '#a8623d', '#d8cfb8'],
  sweets: ['#e9b7c0', '#f0dca8', '#b5603a', '#9fc48a', '#f6efe0'],
  clothes: ['#31465f', '#b34a55', '#d8c6a4', '#4c5a4a', '#1f2226'],
};

/** Sign names for shops without one; invented, everyday Turkish. */
export const SHOP_NAMES = ['KÖŞE BAKKAL', 'ÇINARALTI KAHVESİ', 'TERZİ NURİ', 'MAVİ KAPI KİTABEVİ', 'ŞEKERCİ HAFİZE', 'YORGANCI SALİH', 'LEYLEK FIRINI', 'ANTİKA SANDIK', 'BERBER RIZA', 'TURŞUCU NAZMİ', 'MARTI BALIK', 'SAATÇİ KEMAL', 'İNCİ TUHAFİYE', 'KUMRU PASTANESİ'] as const;

function goodsShelf(b: ModelBuilderApi, w: number, h: number, colors: readonly string[], rng: Rng): void {
  for (let r = 0; r < 3; r++) {
    const y = 0.55 + r * (h - 0.9) / 3;
    b.mat('wood-light').box(w - 0.1, 0.04, 0.34, { y, z: 0.55, skip: 'k' });
    for (let x = -w / 2 + 0.15; x < w / 2 - 0.15;) {
      const bw = rng.range(0.1, 0.32), bh = rng.range(0.12, (h - 1) / 3 - 0.12);
      b.mat('white', rng.pick(colors));
      if (rng.chance(0.3)) b.cylinder(bw * 0.4, bh, { x: x + bw / 2, y: y + 0.04, z: 0.5, segments: 7 });
      else b.box(bw, bh, 0.2, { x: x + bw / 2, y: y + 0.04, z: 0.52, skip: 'kb' });
      x += bw + rng.range(0.02, 0.12);
    }
  }
}

/** Shop in a hole of the ground floor: window with goods, door, fascia with the name, awning. Stands on y = 0, wall face on z = 0. */
export function shopfront(b: ModelBuilderApi, o: ShopfrontOptions): void {
  const rng = dice(b, o.seed);
  const [w, h] = [o.w, o.h ?? 3];
  const color = o.color ?? rng.pick(['#2f4a3c', '#5c2b26', '#33475a', '#2b2b2b', '#7b5a34']);
  const name = o.sign ?? rng.pick(SHOP_NAMES);
  const bg = o.signBackground ?? shade(color, 0.85), fg = o.signColor ?? '#f2dfae';
  const style = o.style ?? 'timber';
  const fascia = 0.55, open = h - fascia;
  if (b.lod === 2) return;
  if (o.anchor) b.anchor(o.anchor, [w * 0.3, 0, -0.6]);
  b.light([0, open - 0.3, -0.9], { color: '#ffdca6', intensity: 45, range: 9 });
  if (name) b.sign(name, w - 0.3, fascia - 0.14, { y: open + 0.07, z: -0.125, background: bg, color: fg, font: o.font ?? 'serif', glow: 0.7 });
  b.mat('white', color);
  if (!b.detail) {
    b.box(w, fascia, 0.12, { y: open, z: -0.06, skip: 'k' });
    if (style === 'closed') b.mat('corrugated');
    else b.mat('window', '#9a7d52');
    face(b, 0, 0, -0.07, w, open);
    if (o.awning) awning(b, { w, color: o.awning, y: open });
    return;
  }
  bar(b, 0, open, -0.04, w + 0.1, fascia, 0.16);
  bar(b, 0, h, -0.1, w + 0.24, 0.07, 0.28);
  const [dw, side] = [0.95, rng.chance(0.5) ? 1 : -1];
  if (style === 'closed') {
    b.mat('corrugated', '#8f9698').box(w, open, 0.04, { z: 0.08, skip: 'k' });
    const n = Math.round(open / 0.12);
    b.mat('metal-painted', '#7a8184');
    for (let i = 0; i < n; i++) bar(b, 0, i * 0.12 + 0.05, 0.05, w, 0.05, 0.025, 'klr');
    return;
  }
  // The room behind the glass is one metre deep: enough for goods and warm light.
  const k = 1.05;
  b.mat('plaster', '#d9c7a2');
  face(b, 0, 0, k, w, h);
  b.mat('glass-lit', '#e8c890').quad([w / 2, open, k], [-w / 2, open, k], [-w / 2, open, 0.05], [w / 2, open, 0.05]);
  b.mat('parquet').quad([w / 2, 0.02, 0.05], [-w / 2, 0.02, 0.05], [-w / 2, 0.02, k], [w / 2, 0.02, k]);
  b.mat('plaster', '#c9b48c').quad([w / 2, 0, 0], [w / 2, 0, k], [w / 2, open, k], [w / 2, open, 0]).quad([-w / 2, 0, k], [-w / 2, 0, 0], [-w / 2, open, 0], [-w / 2, open, k]);
  const glass = w - dw - 0.2;
  const gx = -side * (dw + 0.1) / 2;
  b.at(gx, 0, 0, () => goodsShelf(b, glass, open, GOODS[o.goods ?? rng.pick(['grocery', 'books', 'antiques', 'sweets', 'clothes'] as const)], rng));
  const z = 0.06;
  b.mat('white', color);
  const riser = style === 'timber' ? 0.55 : 0.2;
  bar(b, gx, 0, z, glass, riser, 0.1);
  const posts = style === 'timber' ? Math.max(1, Math.round(glass / 1.1)) : 1;
  for (let i = 0; i <= posts; i++) bar(b, gx - glass / 2 + (glass * i) / posts, 0, z - 0.02, 0.09, open, 0.12, 'ktb');
  if (style === 'timber') {
    bar(b, 0, open - 0.55, z, w, 0.07, 0.08);
    for (let i = 0; i < posts; i++) b.mat('white', shade(color, 1.15)).box(glass / posts - 0.3, riser - 0.2, 0.05, { x: gx - glass / 2 + ((i + 0.5) * glass) / posts, y: 0.1, z: z - 0.06, bevel: 0.02, skip: 'k' }).mat('white', color);
  }
  for (const s of [1, -1]) bar(b, s * (w / 2 - 0.06), 0, z - 0.06, 0.16, open, 0.18, 'ktb');
  b.mat('glass').quad([gx + glass / 2, riser, z], [gx - glass / 2, riser, z], [gx - glass / 2, open, z], [gx + glass / 2, open, z]);
  // Door set back in the doorway.
  const dx = side * (w / 2 - dw / 2 - 0.14), dz = 0.35;
  b.mat('white', shade(color, 1.1));
  for (const s of [1, -1]) bar(b, dx + s * (dw / 2 - 0.05), 0, dz, 0.1, open - 0.5, 0.06, 'tb');
  bar(b, dx, 0, dz, dw, 0.45, 0.06, 'b');
  bar(b, dx, open - 0.55, dz, dw, 0.08, 0.06, '');
  b.mat('glass').quad([dx + dw / 2, 0.45, dz], [dx - dw / 2, 0.45, dz], [dx - dw / 2, open, dz], [dx + dw / 2, open, dz]);
  b.mat('brass').box(0.03, 0.3, 0.06, { x: dx - side * 0.36, y: 0.95, z: dz - 0.05 });
  if (o.awning) awning(b, { w, color: o.awning, y: open });
}

/** Striped awning on two iron arms; `y` is the height of its upper edge. */
export function awning(b: ModelBuilderApi, o: { w: number; color?: string; second?: string; depth?: number; y?: number }): void {
  if (b.lod === 2) return;
  const d = o.depth ?? 1.3, drop = d * 0.38, y = o.y ?? 2.5;
  const n = b.detail ? Math.max(3, Math.round(o.w / 0.32)) : 1;
  const colors = [o.color ?? '#a8322a', o.second ?? '#f0e8d8'];
  for (let i = 0; i < n; i++) {
    const [x0, x1] = [o.w / 2 - (o.w * i) / n, o.w / 2 - (o.w * (i + 1)) / n];
    b.mat('canvas-awning', colors[i % 2]);
    b.quad([x0, y - drop, -d], [x1, y - drop, -d], [x1, y, -0.13], [x0, y, -0.13]).quad([x0, y, -0.14], [x1, y, -0.14], [x1, y - drop - 0.01, -d], [x0, y - drop - 0.01, -d]);
    b.quad([x0, y - drop - 0.22, -d - 0.02], [x1, y - drop - 0.22, -d - 0.02], [x1, y - drop, -d], [x0, y - drop, -d]).quad([x1, y - drop - 0.22, -d + 0.01], [x0, y - drop - 0.22, -d + 0.01], [x0, y - drop, -d + 0.01], [x1, y - drop, -d + 0.01]);
  }
  if (!b.detail) return;
  b.mat('iron-black');
  for (const s of [1, -1]) rod(b, [[(s * o.w) / 2, y - drop, -d], [(s * o.w) / 2, y - drop - 0.35, -0.1]], 0.015);
}
