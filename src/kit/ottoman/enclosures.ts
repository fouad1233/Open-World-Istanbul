import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { pointed } from './domes.ts';
import { type Parts, withParts } from './parts.ts';
import { ironGrille } from './windows.ts';

/** Precinct wall with grilles. */
export interface CourtyardWallOptions {
  length: number;
  h?: number;
  thickness?: number;
  /** Grilled openings; 0 = blind wall. Default one per 3.2 m. */
  windows?: number;
  style?: 'classical' | 'baroque';
  stone?: string;
}

/** Outer wall of a mosque precinct with a row of grilled openings one can look through; outer face on z = 0. */
export function courtyardWall(b: ModelBuilderApi, o: CourtyardWallOptions, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const { length } = o, h = o.h ?? 3, t = o.thickness ?? 0.6, n = o.windows ?? Math.max(1, Math.round(length / 3.2)), stone = o.stone ?? 'limestone';
    const pitch = length / Math.max(1, n), w = Math.min(1.7, pitch * 0.56), sill = h * 0.3, wh = h * 0.5, shape = o.style === 'baroque' ? 'round' : 'rect';
    b.at(0, 0, 0, () => {
      b.collideBox(length, h, t, { z: t / 2 });
      b.mat(stone);
      if (b.lod === 0 && n > 0) {
        const holes = Array.from({ length: n }, (_, i) => ({ x: pitch * (i + 0.5), y: sill, w, h: wh, shape } as const));
        b.wall(length, h, t, holes, { glass: 'none', frame: 'none', reveal: t / 2 });
        b.at({ z: t, ry: Math.PI }, () => void b.wall(length, h, t, holes, { glass: 'none', frame: 'none', reveal: t / 2 }));
      } else {
        b.box(length, h, t, { z: t / 2, skip: 'b' });
        if (b.lod === 1) b.mat('black', '#3f3c36').repeat(n, [pitch, 0, 0], () => b.box(w, wh, t + 0.06, { x: -length / 2 + pitch / 2, y: sill, z: t / 2, skip: 'tblr' }));
      }
      if (b.detail) for (let i = 0; i < n; i++) parts.add(`grille${w.toFixed(2)},${wh.toFixed(2)}`, { x: (i + 0.5) * pitch - length / 2, y: sill, z: 0 }, (p) => {
        ironGrille(p, w, wh, t / 2, 0.2);
        p.mat('marble').box(w + 0.3, 0.14, 0.2, { y: -0.14, z: 0.03, skip: 'k' }).box(w + 0.3, 0.14, 0.2, { y: wh, z: 0.03, skip: 'k' });
      });
      b.mat(stone, '#d9d0bb').box(length, 0.18, t + 0.24, { y: h, z: t / 2, taper: [1, 0.7] });
    });
  });
}

/** Kind of headgear on a gravestone. */
export interface TombstoneOptions {
  /** `turban` man of rank, `fez` 19th-century official, `flower` woman, `plain` pointed slab. */
  kind: 'turban' | 'fez' | 'flower' | 'plain';
  h?: number;
}

/** Old Ottoman headstone; the inscription looks to -Z. */
export function tombstone(b: ModelBuilderApi, o: TombstoneOptions): void {
  const h = o.h ?? 1.3, w = h * 0.26, t = 0.09, neck = h * 0.74;
  b.at(0, 0, 0, () => {
    b.mat('marble', '#cfcabd');
    if (b.lod > 0) return void b.box(w, h * 0.95, t, { skip: 'b' });
    if (o.kind === 'plain' || o.kind === 'flower') {
      const outline = pointed(w * 1.1, h, 8);
      b.polygon(outline.map(([x, y]): Vec3 => [x, y, -t / 2])).polygon(outline.map(([x, y]): Vec3 => [-x, y, t / 2]));
      outline.forEach(([x, y], i) => {
        const [x1, y1] = outline[(i + 1) % outline.length]!;
        b.quad([x, y, -t / 2], [x, y, t / 2], [x1, y1, t / 2], [x1, y1, -t / 2]);
      });
      if (o.kind === 'flower') for (const [x, y] of [[0, 0.86], [0.24, 0.79], [-0.24, 0.79]] as const) b.at({ x: x * w, y: y * h, z: -t / 2, rx: -Math.PI / 2 }, () => void b.cone(w * 0.15, 0.03, { segments: 6, caps: false }));
    } else {
      b.box(w, neck * 0.94, t, { skip: 'b', taper: [1.12, 1] });
      b.cylinder(w * 0.2, h * 0.08, { y: neck * 0.93, segments: 6, caps: false });
      const y = neck + h * 0.02;
      if (o.kind === 'fez') b.mat('marble', '#c9b8aa').cylinder(w * 0.42, h * 0.17, { y, top: w * 0.34, segments: 10 }).cylinder(0.012, 0.08, { x: 0, y: y + h * 0.17, segments: 4 });
      else b.lathe(([[0.3, 0], [0.62, 0.02], [0.68, 0.07], [0.6, 0.13], [0.36, 0.15], [0.34, 0.22], [0.2, 0.26], [0, 0.27]] as Vec2[]).map(([r, v]): Vec2 => [r * w, y + v * h]), { segments: 10, caps: false });
    }
    // Lines of the epitaph.
    b.mat('marble', '#8f897b');
    for (let i = 0; i < 4; i++) b.box(w * 0.66, h * 0.028, 0.01, { y: h * (0.26 + i * 0.1), z: -t / 2 - 0.002, skip: 'kbtlr' });
  });
}

/** Area and density of a graveyard. */
export interface GraveyardOptions {
  width: number;
  depth: number;
  /** Number of graves. Default by area. */
  count?: number;
  /** Low wall with grilles around it. Default true. */
  wall?: boolean;
}

/** Small burial ground of a mosque: leaning turbaned headstones, footstones, sarcophagi, grass; open at the front gate. */
export function graveyard(b: ModelBuilderApi, o: GraveyardOptions, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const { width, depth } = o, count = Math.min(160, o.count ?? Math.round((width * depth) / 6));
    b.at(0, 0, 0, () => {
      b.mat('grass').quad([width / 2, 0.04, -depth / 2], [-width / 2, 0.04, -depth / 2], [-width / 2, 0.04, depth / 2], [width / 2, 0.04, depth / 2]);
      const columns = Math.max(1, Math.round(Math.sqrt((count * width) / depth))), rows = Math.ceil(count / columns);
      const kinds = ['turban', 'plain', 'turban', 'fez', 'flower'] as const;
      if (b.lod < 2) for (let i = 0; i < count; i++) {
        const x = ((i % columns) + 0.5 + b.random(-0.3, 0.3)) * ((width - 1.6) / columns) - width / 2 + 0.8;
        const z = (Math.floor(i / columns) + 0.5 + b.random(-0.25, 0.25)) * ((depth - 1.6) / rows) - depth / 2 + 0.8;
        const kind = kinds[Math.floor(b.random(0, kinds.length))]!, lean = Math.floor(b.random(0, 3)), h = [1.1, 1.4, 1.7][Math.floor(b.random(0, 3))]!;
        const ry = Math.PI + b.random(-0.25, 0.25);
        // Three fixed leanings per kind keep the stones instanced.
        parts.add(`stone:${kind}:${lean}`, { x, z, ry, s: h / 1.4 }, (p) => p.at({ rx: [0, 0.09, -0.07][lean]!, rz: [0.05, -0.06, 0.02][lean]! }, () => tombstone(p, { kind, h: 1.4 })));
        if (i % 4 === 0) parts.add('kerb', { x: x - 0.95 * Math.sin(ry), z: z - 0.95 * Math.cos(ry), ry }, (p) => p.mat('marble', '#bdb7a8').box(0.75, 0.32, 1.7, { bevel: 0.03, skip: 'b' }).mat('dirt').box(0.5, 0.04, 1.4, { y: 0.31, skip: 'bfklr' }));
      }
      if (o.wall === false) return;
      parts.at(b, { x: 0, z: depth / 2, ry: Math.PI }, () => courtyardWall(b, { length: width, h: 2 }, parts));
      for (const s of [1, -1]) {
        parts.at(b, { x: s * width / 2, z: 0, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 }, () => courtyardWall(b, { length: depth, h: 2 }, parts));
        const l = (width - 1.6) / 2;
        if (l > 1) parts.at(b, { x: s * (0.8 + l / 2), z: -depth / 2 }, () => courtyardWall(b, { length: l, h: 2 }, parts));
      }
    });
  });
}
