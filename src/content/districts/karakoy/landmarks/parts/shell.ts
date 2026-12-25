import type { ModelBuilderApi, OpeningSpec } from '@contracts';

/** One row of equal windows of a storey; `y` is the sill above the foot of the shell. */
export interface Row { y: number; w: number; h: number; shape?: OpeningSpec['shape'] }

export interface ShellOptions {
  w: number;
  d: number;
  h: number;
  mat: string;
  tint?: string;
  rows: readonly Row[];
  /** Target width of one window bay. */
  bay: number;
}

/** Four walls with windows round a dark core: the body of a stone building. Foot at y = 0, centred. */
export function shell(b: ModelBuilderApi, o: ShellOptions): void {
  const { w, d, h, mat, tint, rows, bay } = o;
  if (b.lod === 2) { b.mat(mat, tint).box(w, h, d); return; }
  b.mat('plaster', '#232220').box(w - 0.9, h - 0.05, d - 0.9, { skip: 'b' });
  const sides = [
    { length: w, x: 0, z: -d / 2, ry: 0 }, { length: w, x: 0, z: d / 2, ry: Math.PI },
    { length: d - 0.8, x: w / 2, z: 0, ry: -Math.PI / 2 }, { length: d - 0.8, x: -w / 2, z: 0, ry: Math.PI / 2 },
  ];
  for (const side of sides) {
    const n = Math.max(1, Math.round(side.length / bay));
    const step = side.length / n;
    const openings = rows.flatMap((row) => Array.from({ length: n }, (_, i) => ({ x: step * (i + 0.5), y: row.y, w: row.w, h: row.h, shape: row.shape })));
    b.at({ x: side.x, z: side.z, ry: side.ry }, (c) => c.mat(mat, tint).wall(side.length, h, 0.4, openings, { glass: 'glass-dark', frame: 'wood-dark', reveal: 0.22 }));
  }
}

/** A moulding all round a w x d body at height y, standing `out` metres proud. */
export function band(b: ModelBuilderApi, w: number, d: number, y: number, h: number, out: number, mat: string, tint?: string): void {
  b.mat(mat, tint);
  for (const s of [-1, 1]) {
    b.box(w + 2 * out, h, out + 0.2, { y, z: s * (d / 2 + out / 2 - 0.1) });
    b.box(out + 0.2, h, d, { y, x: s * (w / 2 + out / 2 - 0.1) });
  }
}
