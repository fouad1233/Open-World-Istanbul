import type { ModelBuilderApi } from '@contracts';
import { madrasa, moulding, rectOutline, type CloisterOptions, type Parts } from '@kit/ottoman/index.ts';

/** Madrasa of the kit; on the horizon only its square of roofs with one dome per two cells. The front looks to -Z. */
export function cloister(b: ModelBuilderApi, parts: Parts, o: CloisterOptions & { width: number; depth: number }): void {
  if (b.lod < 2) return madrasa(b, o, parts);
  const { width, depth } = o, h = 5.6, ring = 7.8;
  b.mat('limestone');
  for (const s of [1, -1]) b.box(width, h, ring, { z: s * (depth - ring) / 2, skip: 'b' }).box(ring, h, depth - ring * 2, { x: s * (width - ring) / 2, skip: 'bfk' });
  b.mat('lead');
  const [nx, nz] = [Math.round(width / 9), Math.round(depth / 9)];
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if (i === 0 || i === nx - 1 || k === 0 || k === nz - 1) {
    b.dome(2.9, { rise: 2, x: (i / (nx - 1) - 0.5) * (width - 6), y: h, z: (k / (nz - 1) - 0.5) * (depth - 6), segments: 5 });
  }
  if (o.hall !== false) b.mat('limestone').box(9.4, 9, 9.4, { z: depth / 2 - 4.4, skip: 'b' }).mat('lead').dome(4.4, { rise: 4.4, y: 9, z: depth / 2 - 4.4, segments: 8 });
}

/**
 * Cloister on the slope north-west of the mosque: the front stands level with the street, the back on a high basement.
 * `drop` = height of the basement below the floor. The front looks to -Z.
 */
export function terracedCloister(b: ModelBuilderApi, parts: Parts, o: CloisterOptions & { width: number; depth: number; drop: number }): void {
  const { width, depth, drop } = o;
  b.mat('ashlar-rough', '#b9ad94').box(width + 0.5, drop, depth + 0.5, { y: -drop, skip: 'tb' }).collideBox(width + 0.5, drop, depth + 0.5, { y: -drop });
  if (b.lod < 2) {
    b.mat('limestone');
    moulding(b, rectOutline(width + 0.5, depth + 0.5), -0.45, 0.5);
    // Vaulted store rooms and stables open to the lower street.
    const n = Math.round(width / 5), pitch = width / n;
    for (let i = 0; i < n; i++) parts.add('basement-arch', { x: (i - (n - 1) / 2) * pitch, y: -drop + 1.6, z: depth / 2 + 0.25, ry: Math.PI }, (p) => {
      p.mat('limestone-pale').at({ z: -0.03 }, () => p.polygon([[1.45, 0, 0], [-1.45, 0, 0], [-1.45, 2.5, 0], [-0.8, 3.6, 0], [0, 4.1, 0], [0.8, 3.6, 0], [1.45, 2.5, 0]]));
      p.mat('wood-dark', '#4a3c30').at({ z: -0.07 }, () => p.polygon([[1.1, 0, 0], [-1.1, 0, 0], [-1.1, 2.4, 0], [-0.6, 3.25, 0], [0, 3.65, 0], [0.6, 3.25, 0], [1.1, 2.4, 0]]));
    });
    for (const s of [1, -1]) for (let k = 0, m = Math.round(depth / 5); k < m; k++) if (((k + 0.5) / m) > 0.45) parts.add('basement-slit', { x: s * (width / 2 + 0.25), y: -drop * 0.6, z: ((k + 0.5) / m - 0.5) * depth, ry: -s * Math.PI / 2 }, (p) => {
      p.mat('marble').box(1.1, 1.7, 0.08, { z: -0.02, skip: 'bk' }).mat('window', '#4d5a60').box(0.8, 1.4, 0.06, { y: 0.15, z: -0.05, skip: 'bk' });
    });
  }
  cloister(b, parts, o);
}
