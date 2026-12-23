import type { ModelBuilderApi, Rng, Vec3 } from '@contracts';
import { railing } from './balconies.ts';
import { door } from './doors.ts';
import { bar, rod } from './shapes.ts';
import { dice } from './palette.ts';
import { arc } from './windows.ts';

/** Loose cloud of leaves: single folded leaves around a dark core. `size` is its extent in x, y, z; the middle is at the origin. */
export function foliage(b: ModelBuilderApi, o: { size: Vec3; count?: number; leaf?: number; colors?: readonly string[]; seed?: number }): void {
  leavesOn(b, o.size, o.count ?? 60, o.leaf ?? 0.12, o.colors ?? ['#4f7334', '#6a8d43', '#5d7d3a'], dice(b, o.seed));
}

function leavesOn(b: ModelBuilderApi, [sx, sy, sz]: Vec3, count: number, leaf: number, colors: readonly string[], rng: Rng): void {
  if (b.lod === 2) return;
  const n = b.lod === 0 ? count : Math.ceil(count / 6), l = b.lod === 0 ? leaf : leaf * 2.6;
  for (let i = 0; i < n; i++) {
    const [u, v, k] = [rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)];
    const f = 0.5 / Math.max(1, Math.hypot(u, v, k) * 0.8);
    b.mat('leaves', rng.pick(colors)).ao(0.65 + 0.35 * Math.abs(v));
    b.at({ x: u * f * sx, y: v * f * sy, z: k * f * sz, ry: rng.range(-1.2, 1.2), rx: rng.range(-0.6, 0.9), rz: rng.range(-0.8, 0.8) }, () => {
      b.quad([0, -l * 0.6, 0], [-l * 0.42, 0, l * 0.12], [0, l * 0.6, 0], [l * 0.42, 0, l * 0.12]);
    });
  }
  b.ao(1);
}

/** Climbing plant on a wall face: ivy, bougainvillea or roses, growing up from y = 0. */
export function climber(b: ModelBuilderApi, o: { w: number; h: number; bloom?: string; seed?: number }): void {
  if (b.lod === 2) return;
  const rng = dice(b, o.seed);
  if (b.detail) {
    b.mat('bark');
    for (let i = 0; i < 3; i++) {
      const x = rng.range(-0.15, 0.15);
      rod(b, [[x, 0, -0.05], [x + rng.range(-0.3, 0.3) * o.w * 0.4, o.h * 0.4, -0.05], [x + rng.range(-0.7, 0.7) * o.w * 0.5, o.h * 0.85, -0.05]], 0.022);
    }
  }
  const cells = Math.max(3, Math.round(o.w * o.h * 1.1));
  for (let i = 0; i < cells; i++) {
    const t = Math.sqrt((i + 0.5) / cells);
    const reach = o.w * (0.18 + 0.82 * t) * 0.5;
    const [x, y] = [rng.range(-reach, reach) * 0.85, o.h * t * 0.92];
    b.at(x, y, -0.12, () => leavesOn(b, [1, 0.95, 0.24], 42, 0.13, o.bloom && rng.chance(0.55) ? [o.bloom, o.bloom, '#5d7d3a'] : ['#41622d', '#557a38', '#4a6d31'], rng));
  }
}

export interface GardenWallOptions {
  length: number;
  h?: number;
  /** `rubble` stone with coping, `plaster`, `iron` low wall with railing, `timber` board fence. */
  style?: 'rubble' | 'plaster' | 'iron' | 'timber';
  color?: string;
  /** Tiles on top. */
  tiled?: boolean;
  ivy?: boolean;
  seed?: number;
}

/** Garden wall along x, centred, 0.35 m thick, front face on z = 0. */
export function gardenWall(b: ModelBuilderApi, o: GardenWallOptions): void {
  const style = o.style ?? 'rubble', l = o.length, h = o.h ?? (style === 'iron' ? 2 : 2.2);
  const t = 0.35;
  b.collideBox(l, h, t, { z: t / 2 });
  if (style === 'timber') {
    b.mat('white', o.color ?? '#ece5d6');
    if (!b.detail) return void b.box(l, h, 0.06, { z: 0.05 });
    const n = Math.round(l / 0.14);
    for (let i = 0; i < n; i++) b.box(0.1, h - 0.1 - (i % 2) * 0.12, 0.025, { x: -l / 2 + ((i + 0.5) * l) / n, y: 0.06, z: 0.02, skip: 'b' });
    for (const y of [0.35, h - 0.6]) bar(b, 0, y, 0.06, l, 0.09, 0.05, '');
    return;
  }
  const base = style === 'iron' ? 0.75 : h;
  b.mat(style === 'plaster' ? 'plaster-worn' : 'rubble-wall', o.color).box(l, base, t, { z: t / 2, skip: 'b' });
  if (b.lod === 2) return;
  if (o.tiled && style !== 'iron') {
    b.mat('roof-tile-old').polygon([[l / 2, base, -0.12], [-l / 2, base, -0.12], [-l / 2, base + 0.2, t / 2], [l / 2, base + 0.2, t / 2]]).polygon([[-l / 2, base, t + 0.12], [l / 2, base, t + 0.12], [l / 2, base + 0.2, t / 2], [-l / 2, base + 0.2, t / 2]]);
    if (b.detail) rod(b, [[l / 2, base + 0.2, t / 2], [-l / 2, base + 0.2, t / 2]], 0.09, 6);
  } else b.mat('limestone').box(l + 0.04, 0.12, t + 0.12, { y: base, z: t / 2, bevel: 0.02 });
  if (style === 'iron') {
    b.at(0, base + 0.12, t / 2, () => railing(b, { path: [[l / 2, 0], [-l / 2, 0]], style: 'scroll', h: h - base - 0.12, color: o.color }));
    b.mat('limestone');
    for (const s of [1, -1]) b.box(0.45, h + 0.1, 0.45, { x: s * (l / 2 - 0.22), z: t / 2 }).box(0.55, 0.12, 0.55, { x: s * (l / 2 - 0.22), y: h + 0.1, z: t / 2 });
  }
  if (o.ivy && b.detail) {
    const rng = dice(b, o.seed);
    for (let i = 0, n = Math.round(l / 0.9); i < n; i++) {
      const x = -l / 2 + 0.5 + rng.next() * (l - 1);
      b.at(x, base + 0.05, 0, () => leavesOn(b, [1.3, rng.range(0.4, 1), 0.5], 55, 0.12, ['#41622d', '#557a38'], rng));
    }
  }
}

/** Garden gate: two masonry piers with an arched or tiled top and a timber or iron door. */
export function gardenGate(b: ModelBuilderApi, o: { w?: number; h?: number; style?: 'timber' | 'iron'; color?: string; arched?: boolean; mat?: string; anchor?: string } = {}): void {
  const [w, h] = [o.w ?? 1.5, o.h ?? 2.3];
  const mat = o.mat ?? 'limestone', p = 0.5, top = h + 0.55;
  if (o.anchor) b.anchor(o.anchor, [0, 0, -0.8]);
  for (const s of [1, -1]) b.collideBox(p, top, 0.5, { x: s * (w / 2 + p / 2), z: 0.25 });
  if (b.lod === 2) return void b.mat(mat).box(w + p * 2, top, 0.5, { z: 0.25 });
  if (o.arched ?? true) {
    b.mat(mat).at(0, 0, 0.25, () => b.arch(w, h, 0.5, { pier: p, top: 0.55, shape: 'segmental' }));
    b.mat('roof-tile-old').at(0, top, 0.25, () => b.roof('gable', w + p * 2, 0.5, 0.28, { overhang: 0.2, thickness: 0.05 }));
  } else {
    b.mat(mat);
    for (const s of [1, -1]) b.box(p, h + 0.2, p, { x: s * (w / 2 + p / 2), z: 0.25, bevel: 0.02 }).box(p + 0.14, 0.12, p + 0.14, { x: s * (w / 2 + p / 2), y: h + 0.2, z: 0.25 }).sphere(0.2, { x: s * (w / 2 + p / 2), y: h + 0.3, z: 0.25, segments: 12 });
  }
  const color = o.color ?? '#2f4a3c';
  b.at(0, 0, 0.12, () => {
    if ((o.style ?? 'timber') === 'timber') return door(b, { w, h, shape: o.arched ?? true ? 'segmental' : 'rect', style: 'plank', color: o.color ?? '#6b4a32', trim: 'none' });
    for (const s of [1, -1]) railing(b, { path: [[(s * w) / 4 + w / 4 - 0.02, 0.1], [(s * w) / 4 - w / 4 + 0.02, 0.1]], style: 'scroll', h: h * 0.86, color });
    b.mat('iron-black', color);
    if (b.detail) for (const s of [1, -1]) rod(b, arc((s * w) / 4, h * 0.86, w * 0.2, 0, Math.PI, 8).map(([x, y]): Vec3 => [x, y, 0.1]), 0.016);
  });
}

/** Old garden well: carved marble ring, iron arch with pulley and bucket. */
export function well(b: ModelBuilderApi, o: { r?: number } = {}): void {
  const r = o.r ?? 0.55;
  b.collideCylinder(r + 0.1, 0.85);
  if (b.lod === 2) return;
  b.mat('marble', '#d9d4c8').lathe([[r * 1.05, 0], [r * 1.12, 0.06], [r * 0.98, 0.14], [r * 0.95, 0.62], [r * 1.12, 0.74], [r * 1.12, 0.84], [r * 0.78, 0.84], [r * 0.76, 0.1]], { segments: 20, caps: false });
  b.mat('black').at(0, 0.12, 0, () => b.cylinder(r * 0.78, 0.01, { segments: 16 }));
  b.mat('paving-slab').cylinder(r * 2, 0.05, { segments: 20 });
  if (!b.detail) return;
  b.mat('iron-black');
  rod(b, arc(0, 1.2, r * 1.04, 0, Math.PI, 12).flatMap(([x, y], i, all): Vec3[] => (i === 0 ? [[x, 0.75, 0], [x, y, 0]] : i === all.length - 1 ? [[x, y, 0], [x, 0.75, 0]] : [[x, y * 1.12 - 0.144, 0]])), 0.025, 5);
  const y = 1.2 + r * 1.04 * 1.12;
  b.at({ y: y - 0.18, x: 0.02, rz: Math.PI / 2 }, () => b.cylinder(0.11, 0.04, { segments: 10 }));
  rod(b, [[0, y - 0.1, 0.1], [0, 1.12, 0.1]], 0.01, 3);
  b.mat('steel', '#9aa09f').cylinder(0.11, 0.24, { y: 0.88, z: 0.1, top: 0.14, segments: 10 });
}

export interface PergolaOptions {
  w: number;
  d: number;
  h?: number;
  /** `wisteria` hangs in violet clusters, `vine` is green with grapes. */
  plant?: 'wisteria' | 'vine' | 'none';
  color?: string;
  seed?: number;
}

/** Timber pergola overgrown with wisteria or vine. */
export function pergola(b: ModelBuilderApi, o: PergolaOptions): void {
  const { w, d } = o;
  const h = o.h ?? 2.5, rng = dice(b, o.seed);
  if (b.lod === 2) return;
  b.mat('white', o.color ?? '#efe9dc');
  const nx = Math.max(1, Math.round(w / 2.6));
  for (let i = 0; i <= nx; i++) for (const z of [-d / 2, d / 2]) {
    const x = -w / 2 + (w * i) / nx;
    b.box(0.12, h, 0.12, { x, z, skip: 'b' }).collideBox(0.14, h, 0.14, { x, z });
    if (b.detail) for (const s of [1, -1]) if (Math.abs(x + s * 0.4) < w / 2 + 0.1) rod(b, [[x, h - 0.45, z], [x + s * 0.42, h, z]], 0.035);
  }
  for (const z of [-d / 2, d / 2]) b.box(w + 0.6, 0.16, 0.08, { y: h, z });
  const n = b.detail ? Math.round(w / 0.42) : 3;
  for (let i = 0; i <= n; i++) b.box(0.05, 0.12, d + 0.7, { x: -w / 2 + (w * i) / n, y: h + 0.16 });
  const plant = o.plant ?? 'wisteria';
  if (plant === 'none') return;
  if (b.detail) {
    b.mat('bark');
    for (const s of [1, -1]) rod(b, [[s * w * 0.5 + 0.1, 0, d / 2 + 0.08], [s * w * 0.5 - 0.02, h * 0.35, d / 2 + 0.12], [s * w * 0.5 + 0.1, h * 0.7, d / 2 - 0.02], [s * w * 0.36, h + 0.25, d * 0.3], [s * w * 0.1, h + 0.32, 0]], 0.055, 5);
  }
  const area = w * d;
  for (let i = 0, k = Math.round(area * 1.3); i < k; i++) b.at(rng.range(-w / 2 - 0.2, w / 2 + 0.2), h + 0.34, rng.range(-d / 2 - 0.3, d / 2 + 0.3), () => leavesOn(b, [1.5, 0.42, 1.5], 46, 0.17, ['#5e8240', '#77994c', '#4e7136'], rng));
  const clusters = Math.round(area * (plant === 'wisteria' ? 6 : 1.5));
  if (b.detail) b.instances(Array.from({ length: clusters }, () => {
    // Most of the blossoms hang at the edges, where the light is.
    const edge = rng.chance(0.55), front = rng.chance(0.5) ? 1 : -1;
    return { x: rng.range(-w / 2 - 0.2, w / 2 + 0.2), y: h + 0.2 - rng.range(0, 0.12), z: edge ? front * (d / 2 + rng.range(-0.15, 0.35)) : rng.range(-d / 2, d / 2), ry: rng.range(0, 6), s: rng.range(0.7, 1.25) };
  }), (t) => cluster(t, plant));
  else for (let i = 0; i < area; i++) b.mat('leaves', plant === 'wisteria' ? '#9b86cc' : '#5e8240').box(0.3, 0.35, 0.3, { x: rng.range(-w / 2, w / 2), y: h - 0.2, z: rng.range(-d / 2, d / 2) });
}

function cluster(b: ModelBuilderApi, plant: 'wisteria' | 'vine'): void {
  const violet = ['#8f7cc4', '#a593d6', '#b9a9e2', '#8570bd'];
  const n = plant === 'wisteria' ? 26 : 9;
  for (let i = 0; i < n; i++) {
    const t = i / n, r = plant === 'wisteria' ? 0.1 * (1 - t * 0.85) : 0.06 * (1 - t * 0.7);
    const a = i * 2.4, y = -t * (plant === 'wisteria' ? 0.46 : 0.18);
    if (plant === 'vine') b.mat('leaves', '#5b2f56').sphere(0.022, { x: Math.cos(a) * r, y, z: Math.sin(a) * r, segments: 4 });
    else {
      b.mat('leaves-judas', violet[i % 4]!);
      const s = 0.05 * (1.15 - t * 0.5);
      b.at({ x: Math.cos(a) * r, y, z: -Math.sin(a) * r, ry: a - Math.PI / 2 }, () => b.quad([s, -s, 0.02], [-s, -s, 0.02], [-s * 0.9, s, -0.01], [s * 0.9, s, -0.01]));
    }
  }
}

/** Marble street fountain slab with a basin, as in old gardens. */
export function gardenFountain(b: ModelBuilderApi): void {
  b.collideBox(1.3, 1.9, 0.6, { z: 0.1 });
  if (b.lod === 2) return;
  b.mat('marble').box(1.1, 1.9, 0.28, { z: 0.2, skip: 'b', bevel: 0.02 }).box(1.3, 0.14, 0.42, { y: 1.9, z: 0.17, bevel: 0.03 });
  b.box(1.0, 0.5, 0.12, { z: -0.42, skip: 'b' }).box(1.0, 0.08, 0.5, { y: 0.05, z: -0.2 });
  for (const s of [1, -1]) b.box(0.12, 0.5, 0.42, { x: s * 0.5, z: -0.18, skip: 'b' });
  b.mat('window', '#5f8088').box(0.88, 0.01, 0.36, { y: 0.36, z: -0.18 });
  if (!b.detail) return;
  b.mat('marble', '#cfcac0');
  bar(b, 0, 0.75, 0.05, 0.8, 0.95, 0.03);
  b.mat('brass').cylinder(0.03, 0.14, { y: 0.92, z: -0.02, segments: 6 }).box(0.03, 0.03, 0.14, { y: 0.93, z: -0.06 });
}
