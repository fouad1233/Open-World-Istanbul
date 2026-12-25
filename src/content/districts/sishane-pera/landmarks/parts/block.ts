import type { ModelBuilderApi } from '@contracts';

export type Face = 'front' | 'back' | 'left' | 'right';

export interface BlockOptions {
  w: number; d: number; floors: number;
  /** Height of the ground floor and of every floor above it, metres. */
  ground: number; floor: number;
  color: string; trim: string;
  /** Sides that have windows; the others are party walls. */
  faces?: readonly Face[];
  /** Upper floors (1 = first) with round-headed windows and with iron balconies. */
  arched?: readonly number[]; balconies?: readonly number[];
  bay?: number;
}

const TURN: Record<Face, number> = { front: 0, back: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 };

/** Runs `draw` once per chosen face in a frame where the wall is at z = 0 and looks to -Z; `len` is its width. */
export function faces(b: ModelBuilderApi, w: number, d: number, list: readonly Face[], draw: (len: number, face: Face) => void): void {
  for (const face of list) {
    const side = face === 'left' || face === 'right', half = (side ? w : d) / 2, ry = TURN[face];
    b.at({ x: -Math.sin(ry) * half, z: -Math.cos(ry) * half, ry }, () => draw(side ? d : w, face));
  }
}

/** A stone town house of old Pera: rusticated base, rows of framed windows, cornices, flat roof. Returns the top of the parapet. */
export function block(b: ModelBuilderApi, o: BlockOptions): number {
  const { w, d, floors, ground, floor, color, trim, faces: list = ['front', 'back', 'left', 'right'], arched = [], balconies = [], bay = 3 } = o;
  const eaves = ground + (floors - 1) * floor, top = eaves + 1;
  b.mat('plaster', color).box(w, eaves, d);
  b.mat('limestone', trim).box(w + 0.9, 0.35, d + 0.9, { y: eaves - 0.3 });
  b.mat('plaster', color).box(w, 1.1, 0.3, { y: eaves, z: -d / 2 + 0.15 }).box(w, 1.1, 0.3, { y: eaves, z: d / 2 - 0.15 });
  b.box(0.3, 1.1, d - 0.6, { y: eaves, x: -w / 2 + 0.15 }).box(0.3, 1.1, d - 0.6, { y: eaves, x: w / 2 - 0.15 });
  b.mat('roof-felt', '#8d857b').box(w - 0.6, 0.1, d - 0.6, { y: eaves });
  b.collideBox(w, eaves, d);
  faces(b, w, d, list, (len) => {
    const n = Math.max(1, Math.floor((len - 0.8) / bay)), step = (len - 0.8) / n, ww = Math.min(1.5, step * 0.48);
    b.mat('limestone', trim).box(len + 0.2, ground - 0.5, 0.18, { z: -0.04 });
    b.box(len + 0.4, 0.3, 0.5, { y: ground - 0.5 });
    for (let f = 1; f < floors; f++) {
      const y = ground + (f - 1) * floor;
      if (b.lod === 2) { b.mat('glass-dark').box(len - 1.4, floor * 0.55, 0.1, { y: y + floor * 0.22, z: -0.05 }); continue; }
      b.mat('limestone', trim).box(len + 0.15, 0.16, 0.24, { y: y - 0.08 });
      const wh = floor * 0.6, sill = y + floor * 0.18, round = arched.includes(f);
      for (let i = 0; i < n; i++) {
        const x = -len / 2 + 0.4 + step * (i + 0.5);
        b.mat('limestone', trim).box(ww + 0.34, wh + 0.2, 0.14, { x, y: sill - 0.1, z: -0.05 });
        b.mat('glass-dark').box(ww, wh, 0.1, { x, y: sill, z: -0.11 });
        if (round) {
          b.at({ x, y: sill + wh, z: -0.02, rx: Math.PI / 2 }, () => b.mat('limestone', trim).cylinder(ww / 2 + 0.17, 0.12, { y: -0.06, segments: 14 }));
          b.at({ x, y: sill + wh, z: -0.09, rx: Math.PI / 2 }, () => b.mat('glass-dark').cylinder(ww / 2, 0.1, { y: -0.05, segments: 14 }));
        } else b.mat('limestone', trim).box(ww + 0.6, 0.16, 0.32, { x, y: sill + wh + 0.14, z: -0.1 });
        if (b.detail) b.mat('wood-painted', '#e9e4d8').box(0.07, wh, 0.04, { x, y: sill, z: -0.17 }).box(ww, 0.07, 0.04, { x, y: sill + wh * 0.68, z: -0.17 });
      }
      if (balconies.includes(f)) {
        b.mat('limestone', trim).box(len - 0.6, 0.18, 0.95, { y: y - 0.02, z: -0.45 });
        b.mat('iron-black').box(len - 0.6, 0.07, 0.07, { y: y + 1.05, z: -0.86 });
        if (b.detail) for (let x = -len / 2 + 0.45; x < len / 2 - 0.3; x += 0.28) b.box(0.035, 0.9, 0.035, { x, y: y + 0.16, z: -0.86 });
      }
    }
    if (b.lod === 2) return;
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + 0.4 + step * (i + 0.5), h = ground - 1.5;
      b.mat('glass-dark').box(step * 0.62, h, 0.08, { x, y: 0.35, z: -0.14 });
      b.at({ x, y: 0.35 + h, z: -0.12, rx: Math.PI / 2 }, () => b.cylinder(step * 0.31, 0.06, { y: -0.03, segments: 14 }));
    }
  });
  return top;
}
