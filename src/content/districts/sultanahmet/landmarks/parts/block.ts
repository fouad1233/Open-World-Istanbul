import type { ModelBuilderApi } from '@contracts';
import { facade, Parts, type WindowRow } from '@kit/ottoman/index.ts';

/** A plain stone house on a rectangular plan: `x0..x1` and `z0..z1` are its outer walls in the frame of the caller. */
export interface BlockOptions {
  x0: number; x1: number; z0: number; z1: number;
  /** Foot and top of the walls. */
  y0?: number; h: number;
  stone: string;
  tint?: string;
  /** Rows of windows for a wall of this length; `side` counts front, left (−X), back, right as seen from above. */
  rows?: (length: number, side: number) => readonly WindowRow[];
  /** Height of a hipped lead roof; without it the top is flat lead. */
  roof?: number;
  eave?: number;
  roofMaterial?: string;
}

export function block(b: ModelBuilderApi, parts: Parts, o: BlockOptions): void {
  const w = o.x1 - o.x0, d = o.z1 - o.z0, y0 = o.y0 ?? 0, h = o.h - y0, eave = o.eave ?? 0.6;
  parts.at(b, { x: (o.x0 + o.x1) / 2, y: y0, z: (o.z0 + o.z1) / 2 }, () => {
    if (b.lod === 2) b.mat(o.stone, o.tint).box(w, h, d, { skip: 'b' });
    else for (const [k, length, off] of [[0, w, d / 2], [1, d, w / 2], [2, w, d / 2], [3, d, w / 2]] as const) {
      const a = (k * Math.PI) / 2;
      parts.at(b, { x: -off * Math.sin(a), z: -off * Math.cos(a), ry: a }, () => facade(b, { length, h, thickness: 0.8, stone: o.stone, tint: o.tint, rows: o.rows?.(length, k) ?? [], collide: false }, parts));
    }
    b.collideBox(w, h, d);
    const lip = o.roof ? 0.2 : 0.5;
    b.mat('limestone-pale').box(w + lip, 0.35, d + lip, { y: h - (o.roof ? 0.45 : 0.2) });
    b.mat(o.roofMaterial ?? 'lead');
    if (o.roof) b.roof('hip', w, d, o.roof, { y: h + 0.14, overhang: eave });
    else b.box(w - 0.3, 0.12, d - 0.3, { y: h + 0.14, skip: 'b' });
  });
}

/** Brick chimney with a small lead cap, as over the rooms of palaces and madrasas. */
export function chimney(b: ModelBuilderApi, x: number, y: number, z: number, h = 2.6): void {
  b.at(x, y, z, () => b.mat('brick-old', '#a8705a').box(0.8, h, 0.8).mat('lead').cone(0.62, 0.7, { y: h, segments: 8 }));
}
