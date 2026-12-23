import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { bar, edges, plate, slab } from '../houses/shapes.ts';
import { type Parts, withParts } from '../ottoman/parts.ts';
import { sunburst } from './relief.ts';
import { lay, MASONRY, turned, type Stone } from './stone.ts';

/** Architrave with two fasciae, frieze, cornice; x and y relative to projection and height. */
const FULL: readonly Vec2[] = [[0, 0], [0.12, 0], [0.12, 0.13], [0.17, 0.14], [0.17, 0.27], [0.27, 0.31], [0.09, 0.35], [0.09, 0.62], [0.24, 0.7], [0.86, 0.79], [0.88, 0.89], [1, 0.97], [1, 1], [0, 1]];
/** Cornice only, for the courses between storeys. */
const COURSE: readonly Vec2[] = [[0, 0], [0.18, 0.02], [0.24, 0.3], [0.82, 0.55], [0.86, 0.78], [1, 0.94], [1, 1], [0, 1]];
const FAR: readonly Vec2[] = [[0, 0], [0.15, 0.6], [1, 0.85], [1, 1], [0, 1]];

interface Along {
  /** Width of a single wall on z = 0. */
  w?: number;
  /** Or the corners of a plan, from left to right as seen from outside. */
  plan?: readonly Vec2[];
  closed?: boolean;
}

export interface EntablatureOptions extends Along {
  h: number;
  /** How far the cornice stands out. */
  out?: number;
  /** `full` architrave, frieze and cornice; `course` cornice alone. */
  kind?: 'full' | 'course';
  /** Small blocks under the cornice; on the sides listed, all when left out. */
  dentils?: boolean;
  dentilSides?: readonly number[];
  stone?: Stone;
}

const planOf = (o: Along): { plan: readonly Vec2[]; closed: boolean } => (o.plan
  ? { plan: o.plan, closed: o.closed ?? true }
  : { plan: [[(o.w ?? 4) / 2, 0.02], [(o.w ?? 4) / 2, 0], [-(o.w ?? 4) / 2, 0], [-(o.w ?? 4) / 2, 0.02]], closed: false });

/** Entablature or string course along a wall or around a plan; foot at y = 0. */
export function entablature(b: ModelBuilderApi, o: EntablatureOptions): void {
  if (b.lod === 2) return;
  const { plan, closed } = planOf(o), kind = o.kind ?? 'full', out = o.out ?? o.h * (kind === 'full' ? 0.5 : 0.8);
  const profile = b.lod === 1 ? FAR : kind === 'full' ? FULL : COURSE;
  lay(b, o.stone ?? MASONRY.dolmabahce.trim).sweep(profile.map(([x, y]): Vec2 => [x * out, y * o.h]), plan.map(([x, z]): Vec3 => [x, 0, z]), { closed });
  if (!b.detail || !o.dentils) return;
  const size = Math.max(0.12, o.h * 0.085), y = o.h * (kind === 'full' ? 0.69 : 0.3), deep = out * 0.55;
  for (const [i, e] of edges(plan, closed).entries()) if (e.length > size * 3 && (!o.dentilSides || o.dentilSides.includes(i))) b.at({ x: e.x, z: e.z, ry: e.ry, y }, () => {
    const n = Math.round(e.length / (size * 2.1));
    for (let k = 0; k < n; k++) bar(b, (((k + 0.5) / n) - 0.5) * e.length, 0, -deep / 2 - out * 0.1, size, size * 1.25, deep, 'kt');
  });
}

export interface PedimentOptions {
  w: number;
  /** Rise above the cornice; default w / 5 as on temples, w / 6 for `segment`. */
  h?: number;
  kind?: 'triangle' | 'segment' | 'broken';
  /** Depth of the gable block behind the face. */
  depth?: number;
  out?: number;
  /** Sunburst and sprays in the field. */
  relief?: boolean;
  stone?: Stone;
  wall?: Stone;
}

/** Triangular, segmental or broken pediment standing on a cornice at y = 0, face on z = 0. */
export function pediment(b: ModelBuilderApi, o: PedimentOptions): void {
  const kind = o.kind ?? 'triangle', h = o.h ?? o.w / (kind === 'segment' ? 6 : 5), r = o.w / 2, d = o.depth ?? 0.5, out = o.out ?? Math.min(0.7, h * 0.3), stone = o.stone ?? MASONRY.dolmabahce.trim;
  const n = b.lod === 0 ? (o.w < 4 ? 6 : 12) : 6, R = (r * r + h * h) / (2 * h), a = Math.asin(Math.min(1, r / R));
  const rake: Vec2[] = kind === 'segment' ? Array.from({ length: n + 1 }, (_, i): Vec2 => [R * Math.sin(a - (2 * a * i) / n), h - R + R * Math.cos(a - (2 * a * i) / n)]) : [[r, 0], [0, h], [-r, 0]];
  lay(b, o.wall ?? stone);
  if (kind === 'broken') {
    for (const s of [1, -1]) slab(b, s > 0 ? [[r * 0.36, 0], [r, 0], [r * 0.36, h * 0.64]] : [[-r, 0], [-r * 0.36, 0], [-r * 0.36, h * 0.64]], 0, d);
  } else {
    b.polygon([...rake].reverse().map(([x, y]): Vec3 => [x, y, 0])).polygon(rake.map(([x, y]): Vec3 => [x, y, d]));
    for (let i = 0; i < rake.length - 1; i++) b.quad([...rake[i]!, d], [...rake[i + 1]!, d], [...rake[i + 1]!, 0], [...rake[i]!, 0]);
  }
  if (b.lod === 2) return;
  lay(b, stone);
  const t = Math.min(0.55, h * 0.26), profile: Vec2[] = b.lod ? [[0, 0], [out, t * 0.6], [out, t], [-0.05, t]] : [[0, 0], [out * 0.3, 0], [out * 0.35, t * 0.35], [out * 0.88, t * 0.5], [out, t * 0.85], [out, t], [-0.05, t]];
  const rakes = kind === 'broken' ? [[[r, 0], [r * 0.36, h * 0.64]], [[-r * 0.36, h * 0.64], [-r, 0]]] as Vec2[][] : [rake];
  for (const path of rakes) b.sweep(profile, path.map(([x, y]): Vec3 => [x, y, 0]), { capEnds: true });
  if (o.relief && b.detail && kind !== 'broken') b.at(0, h * 0.42, -0.02, () => sunburst(b, { r: h * 0.3, sprays: true, stone }));
}

/** Turned stone baluster, `h` high; three-sided when it stands far up. */
export function baluster(b: ModelBuilderApi, h: number, fine = false): void {
  turned(b, fine ? [[0.075, 0], [0.075, 0.09], [0.045, 0.14], [0.085, 0.33], [0.078, 0.45], [0.036, 0.74], [0.06, 0.84], [0.075, 0.92], [0.075, 1]] : [[0.07, 0], [0.1, 0.32], [0.045, 0.76], [0.08, 1]], 1, h, fine ? 8 : 4);
}

export interface StoneBalustradeOptions {
  /** Straight length centred in x, or corners in x, z. */
  length?: number;
  path?: readonly Vec2[];
  closed?: boolean;
  h?: number;
  /** Distance of the balusters. */
  step?: number;
  /** Distance of the pedestals. */
  bay?: number;
  /** Urns on every n-th pedestal; 0 = none. */
  urns?: number;
  urnHeight?: number;
  /** Round balusters for terraces that people walk on. */
  fine?: boolean;
  /** Closed panels instead of balusters, for back sides. */
  solid?: boolean;
  collide?: boolean;
  stone?: Stone;
}

/** Stone balustrade with pedestals and urns: roof edges, terraces, stairs. */
export function stoneBalustrade(b: ModelBuilderApi, o: StoneBalustradeOptions, shared?: Parts): void {
  const h = o.h ?? 1, stone = o.stone ?? MASONRY.dolmabahce.trim, path = o.path ?? [[(o.length ?? 6) / 2, 0], [-(o.length ?? 6) / 2, 0]], t = 0.26;
  withParts(b, shared, (parts) => {
    for (const e of edges(path, o.closed ?? false)) parts.at(b, { x: e.x, z: e.z, ry: e.ry }, () => {
      if (o.collide) b.collideBox(e.length, h, t);
      lay(b, stone);
      if (b.lod > 0) return void (b.lod === 1 && b.box(e.length, h, t * 0.7, { skip: 'b' }));
      const n = Math.max(1, Math.round(e.length / (o.bay ?? 3.2))), bay = e.length / n;
      b.box(e.length, h * 0.14, t, { skip: 'b' }).box(e.length, h * 0.13, t * 1.1, { y: h * 0.87 });
      if (o.solid) b.box(e.length, h * 0.73, t * 0.5, { y: h * 0.14, skip: 'tb' });
      for (let i = 0; i <= n; i++) {
        const x = e.length / 2 - i * bay;
        if (i < n || !o.closed) b.box(t * 1.5, h * 1.04, t * 1.5, { x, skip: 'b' }).box(t * 1.8, h * 0.08, t * 1.8, { x, y: h * 1.04 });
        if (o.urns && i % o.urns === 0 && (i < n || !o.closed)) parts.add(`urn${stone.tint}${o.urnHeight ?? 1}`, { x, y: h * 1.12, z: 0 }, () => urn(b, { h: o.urnHeight ?? 1, stone }));
        if (o.solid || i === n) continue;
        const free = bay - t * 1.7, m = Math.max(1, Math.round(free / (o.step ?? (o.fine ? 0.24 : 0.46))));
        for (let k = 0; k < m; k++) parts.add(`baluster${o.fine}${h}${stone.tint}`, { x: x - bay / 2 + (((k + 0.5) / m) - 0.5) * free, y: h * 0.14, z: 0 }, () => { lay(b, stone); baluster(b, h * 0.73, o.fine); });
      }
    });
  });
}

/** Marble urn with foot, bowl and flame or lid. */
export function urn(b: ModelBuilderApi, o: { h?: number; stone?: Stone; open?: boolean } = {}): void {
  const h = o.h ?? 1;
  if (b.lod === 2) return;
  lay(b, o.stone ?? MASONRY.dolmabahce.trim);
  const bowl: Vec2[] = [[0.2, 0], [0.2, 0.06], [0.07, 0.12], [0.06, 0.2], [0.2, 0.3], [0.29, 0.44], [0.26, 0.58], [0.2, 0.66], [0.3, 0.72]];
  turned(b, b.lod ? [[0.18, 0], [0.06, 0.15], [0.29, 0.5], [0.2, 0.7], [0, 1]] : o.open ? [...bowl, [0.26, 0.73], [0, 0.66]] : [...bowl, [0.24, 0.76], [0.1, 0.84], [0.09, 0.9], [0, 1]], h, h, h < 1.3 ? 8 : 14);
}

/** Scrolled console that carries a cornice or balcony; back on z = 0, top at y = h. */
export function scrollConsole(b: ModelBuilderApi, o: { h: number; out: number; w?: number; stone?: Stone }): void {
  if (b.lod > 0) return;
  const { h, out } = o;
  lay(b, o.stone ?? MASONRY.dolmabahce.trim);
  plate(b, [[0, 0], [out * 0.28, h * 0.06], [out * 0.36, h * 0.2], [out * 0.26, h * 0.4], [out * 0.42, h * 0.62], [out * 0.95, h * 0.74], [out, h], [0, h]], o.w ?? h * 0.3);
}

/** Low storey above the main cornice with pilaster strips and panels; optional round windows are left to the caller. */
export function atticWall(b: ModelBuilderApi, o: { w: number; h: number; d: number; bays?: number; stone?: Stone; wall?: Stone }): void {
  const n = o.bays ?? Math.round(o.w / 3.4), stone = o.stone ?? MASONRY.dolmabahce.trim;
  lay(b, o.wall ?? MASONRY.dolmabahce.wall).box(o.w, o.h, o.d, { z: o.d / 2, skip: 'b' });
  if (b.lod === 2) return;
  b.at(0, o.h - 0.4, 0, () => entablature(b, { plan: [[o.w / 2, 0], [-o.w / 2, 0], [-o.w / 2, o.d], [o.w / 2, o.d]], h: 0.42, kind: 'course', stone }));
  if (!b.detail) return;
  lay(b, stone);
  bar(b, 0, 0, -0.08, o.w + 0.16, 0.3, 0.16);
  for (let i = 0; i <= n; i++) bar(b, o.w / 2 - 0.25 - (i * (o.w - 0.5)) / n, 0.3, -0.05, 0.5, o.h - 0.7, 0.1, 'ktb');
}
