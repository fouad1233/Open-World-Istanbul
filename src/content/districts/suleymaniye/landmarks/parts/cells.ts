import type { ModelBuilderApi } from '@contracts';
import { chimney, littleDome, moulding, rectOutline, type Parts } from '@kit/ottoman/index.ts';

/** Row of students' cells along x; the doors look to -Z. */
export interface CellRowOptions {
  count: number;
  pitch: number;
  depth: number;
  /** Top of the walls. */
  h?: number;
  /** How far the walls go down below the floor on a slope. */
  foot?: number;
  chimneys?: boolean;
  /** Doors only in these cells; default all. */
  doors?: (i: number) => boolean;
  /** Rows of blind basement windows below the floor on the back side. */
  basement?: boolean;
}

/** Domed cells side by side: ashlar walls, lead roof, one little dome, door and window per cell, grilled windows at the back. */
export function cellRow(b: ModelBuilderApi, parts: Parts, o: CellRowOptions): void {
  const { count, pitch, depth } = o, h = o.h ?? 4.7, foot = o.foot ?? 0, length = count * pitch, r = Math.min(pitch, depth) * 0.41;
  b.mat('limestone').box(length, h + foot, depth, { y: -foot, skip: 'b' }).collideBox(length, h + foot, depth, { y: -foot });
  if (b.lod === 2) {
    b.mat('lead');
    for (let i = 0; i < count; i++) b.cylinder(r, r * 0.85, { top: r * 0.45, x: (i - (count - 1) / 2) * pitch, y: h, segments: 4 });
    return;
  }
  moulding(b, rectOutline(length, depth), h - 0.4, 0.6);
  b.mat('lead').box(length + 0.2, 0.16, depth + 0.2, { y: h + 0.1, skip: 'b' });
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * pitch;
    parts.add(`cell-dome${r.toFixed(2)}`, { x, y: h + 0.2, z: 0 }, (p) => littleDome(p, r, { alem: false }));
    if (o.chimneys !== false) parts.add('cell-chimney', { x: x + pitch * 0.36, y: h, z: depth * 0.34 }, (p) => chimney(p, { h: 2.3, r: 0.32 }));
    if (!o.doors || o.doors(i)) parts.add('cell-front', { x, z: -depth / 2 }, cellFront);
    parts.add('cell-back', { x, z: depth / 2, ry: Math.PI }, cellWindow);
    if (o.basement) for (let y = -2.9; y > -foot + 0.8; y -= 3.1) parts.add('cell-back', { x, y: y - 1.2, z: depth / 2, ry: Math.PI }, cellWindow);
  }
}

/** Low door with a marble lintel beside a window. */
function cellFront(p: ModelBuilderApi): void {
  p.mat('marble').box(1.3, 2.25, 0.1, { x: 0.8, z: -0.03, skip: 'bk' }).mat('wood-dark').box(0.95, 2, 0.08, { x: 0.8, z: -0.07, skip: 'bk' });
  p.at({ x: -0.8, y: 0.9, z: 0 }, () => cellWindow(p));
}

/** Grilled window in a marble frame, sill 1.2 m above the frame's ground. */
function cellWindow(p: ModelBuilderApi): void {
  p.mat('marble').box(1.15, 1.6, 0.1, { y: 0.9, z: -0.03, skip: 'bk' }).mat('window', '#4d5a60').box(0.85, 1.3, 0.06, { y: 1.05, z: -0.07, skip: 'bk' });
  if (p.detail) {
    p.mat('iron-black');
    for (const x of [-0.21, 0, 0.21]) p.box(0.03, 1.3, 0.03, { x, y: 1.05, z: -0.12 });
    for (const y of [1.35, 1.7, 2.05]) p.box(0.85, 0.03, 0.03, { y, z: -0.12 });
  }
}
