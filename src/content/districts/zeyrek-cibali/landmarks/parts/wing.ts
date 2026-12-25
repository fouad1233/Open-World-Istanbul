import type { ModelBuilderApi } from '@contracts';

export interface WingOptions {
  /** Along X, along Z and up to the eaves, metres. */
  len: number; depth: number; h: number;
  wall: string; trim: string; roof: string;
  /** Height of the roof above the eaves. */
  rise: number;
  kind?: 'hip' | 'gable';
  /** Window sill heights, one per storey. */
  rows: readonly number[];
  bay?: number;
  win?: readonly [width: number, height: number];
}

/** One long hall: walls, cornice, tiled roof and rows of windows on both long sides. Front face at -depth / 2. */
export function wing(b: ModelBuilderApi, o: WingOptions, lod: number): void {
  const { len, depth, h, bay = 4, win = [1.4, 2.2] } = o;
  b.mat(o.wall).box(len, h, depth);
  b.mat(o.trim).box(len + 0.6, 0.45, depth + 0.6, { y: h - 0.05 });
  b.mat(o.roof).roof(o.kind ?? 'hip', len + 0.6, depth + 0.6, o.rise, { y: h + 0.4 });
  b.collideBox(len, h, depth);
  if (lod === 2) return;
  const n = Math.max(1, Math.floor((len - 1.5) / bay));
  const step = len / n;
  for (const y of o.rows) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i += 1) {
        const x = -len / 2 + step * (i + 0.5);
        b.mat('glass-dark').box(win[0], win[1], 0.1, { x, y, z: side * (depth / 2 + 0.02) });
        if (!b.detail) continue;
        b.mat(o.trim).box(win[0] + 0.5, 0.25, 0.3, { x, y: y + win[1], z: side * (depth / 2 + 0.06) });
        b.box(win[0] + 0.3, 0.14, 0.34, { x, y: y - 0.14, z: side * (depth / 2 + 0.06) });
        b.mat('iron-black').box(0.07, win[1], 0.06, { x, y, z: side * (depth / 2 + 0.09) });
      }
    }
  }
}
