import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { bar, edges, growPlan, plate, rod, slab } from './shapes.ts';
import { shade } from './palette.ts';
import { onSite } from './site.ts';
import { arc } from './windows.ts';

/** Straight moulding over one wall, or around a plan. */
interface AlongWall {
  /** Width of a single wall whose face is on z = 0. */
  w?: number;
  /** Or the corners of a building, from left to right as seen from outside. */
  plan?: readonly Vec2[];
  /** Does the plan close? Default true. */
  closed?: boolean;
}

/** Path for `sweep`: the profile's x points outwards. A single wall gets short returns so its ends look finished. */
function pathOf(o: AlongWall): { path: Vec3[]; closed: boolean } {
  if (o.plan) return { path: o.plan.map(([x, z]): Vec3 => [x, 0, z]), closed: o.closed ?? true };
  const r = (o.w ?? 4) / 2;
  return { path: [[r, 0, 0.02], [r, 0, 0], [-r, 0, 0], [-r, 0, 0.02]], closed: false };
}

export interface CorniceOptions extends AlongWall {
  /** `dentil` small blocks, `modillion` scrolled consoles, `saw` rows of diagonal bricks (kirpi saçak), `plain` mouldings only. */
  style?: 'plain' | 'dentil' | 'modillion' | 'saw';
  /** How far it stands out. */
  out?: number;
  h?: number;
  mat?: string;
  color?: string;
}

/** Crowning cornice; its foot is at y = 0. */
export function cornice(b: ModelBuilderApi, o: CorniceOptions): void {
  const [out, h, style] = [o.out ?? 0.45, o.h ?? 0.55, o.style ?? 'plain'];
  const { path, closed } = pathOf(o);
  b.mat(o.mat ?? 'limestone-pale', o.color);
  if (b.lod > 0) {
    b.sweep([[0, 0], [out, h * 0.7], [out, h], [0, h]], path, { closed });
    return;
  }
  if (style === 'saw') {
    const rows = 3, k = h / (rows + 0.5);
    b.sweep([[0, 0], [0.03, 0], [0.03, h * 0.05], [out * 0.8, h - k * 0.5], [out, h - k * 0.5], [out, h], [0, h]], path, { closed });
    for (let r = 0; r < rows; r++) {
      const reach = (out * (r + 1)) / (rows + 0.5);
      for (const e of edges(growPlan(o.plan ?? [[(o.w ?? 4) / 2, 0], [-(o.w ?? 4) / 2, 0], [0, 40]], reach - 0.06), o.plan ? closed : false).slice(0, o.plan ? undefined : 1)) {
        b.at({ x: e.x, z: e.z, y: r * k, ry: e.ry }, () => {
          const n = Math.floor(e.length / 0.17);
          for (let i = 0; i < n; i++) {
            const x = (i + 0.5 - n / 2) * 0.17;
            b.quad([x + 0.085, 0, 0.09], [x, 0, 0], [x, k, 0], [x + 0.085, k, 0.09]);
            b.quad([x, 0, 0], [x - 0.085, 0, 0.09], [x - 0.085, k, 0.09], [x, k, 0]);
          }
          b.quad([e.length / 2, k, -0.03], [-e.length / 2, k, -0.03], [-e.length / 2, k * 0.98, 0.1], [e.length / 2, k * 0.98, 0.1]);
        });
      }
    }
    return;
  }
  b.sweep([[0, 0], [0.05, 0], [0.07, h * 0.12], [0.07, h * 0.42], [out * 0.8, h * 0.5], [out * 0.82, h * 0.72], [out * 0.9, h * 0.76], [out, h * 0.94], [out, h], [0, h + 0.03]], path, { closed });
  if (style === 'plain') return;
  const walls = o.plan ? edges(o.plan, closed) : [{ x: 0, z: 0, ry: 0, length: o.w ?? 4 }];
  const color = o.color, mat = o.mat ?? 'limestone-pale';
  onSite(b, (s) => {
    for (const e of walls) s.within({ x: e.x, z: e.z, ry: e.ry }, () => {
      const pitch = style === 'dentil' ? 0.22 : 0.62;
      const n = Math.max(1, Math.floor(e.length / pitch));
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5 - n / 2) * (e.length / n);
        if (style === 'dentil') bar(b, x, h * 0.3, -0.12, 0.11, h * 0.2, 0.14, 'kt');
        else s.part('modillion', [out, h, mat, color], { x }, (t) => {
          t.mat(mat, color);
          plate(t, [[0, h * 0.02], [0.08, h * 0.02], [0.11, h * 0.2], [out * 0.45, h * 0.3], [out * 0.76, h * 0.36], [out * 0.76, h * 0.5], [0, h * 0.5]], 0.16);
        });
      }
    });
  });
}

/** Moulding between two floors. */
export function stringCourse(b: ModelBuilderApi, o: AlongWall & { h?: number; out?: number; mat?: string; color?: string }): void {
  if (b.lod === 2) return;
  const [h, out] = [o.h ?? 0.22, o.out ?? 0.1];
  const { path, closed } = pathOf(o);
  b.mat(o.mat ?? 'limestone-pale', o.color);
  b.sweep(b.detail ? [[0, 0], [out * 0.5, 0], [out * 0.6, h * 0.45], [out, h * 0.6], [out, h], [0, h + 0.02]] : [[0, 0], [out, 0], [out, h], [0, h]], path, { closed });
}

/** Vertical boards at the corners of a timber house. */
export function cornerBoards(b: ModelBuilderApi, o: { plan: readonly Vec2[]; h: number; width?: number; color?: string; mat?: string }): void {
  if (b.lod === 2) return;
  const w = o.width ?? 0.16;
  b.mat(o.mat ?? 'white', o.color ?? '#f3efe6');
  for (const e of edges(o.plan)) b.at({ x: e.x, z: e.z, ry: e.ry }, () => {
    for (const s of [1, -1]) bar(b, s * (e.length / 2 - w / 2 + 0.03), 0, -0.015, w, o.h, 0.03, s > 0 ? 'ktbr' : 'ktbl');
  });
}

/** Curved timber strut under an overhanging storey (eliböğründe). Its top is at y = 0, it reaches `out` from the wall. */
export function curvedBracket(b: ModelBuilderApi, o: { out: number; drop?: number; width?: number; color?: string; mat?: string; kind?: 'curved' | 'scroll' | 'straight' }): void {
  if (b.lod === 2) return;
  const { out } = o;
  const drop = o.drop ?? Math.max(0.7, out * 1.25);
  const w = o.width ?? 0.13;
  b.mat(o.mat ?? 'white', o.color ?? '#f3efe6');
  if (b.lod === 1) return plate(b, [[0, -drop], [out, -0.02], [out, 0], [0, 0]], w);
  const t = 0.13;
  if (o.kind === 'straight') {
    plate(b, [[0, -drop], [0, -drop + t * 1.6], [out - t * 1.4, 0], [out, 0]], w);
  } else if (o.kind === 'scroll') {
    plate(b, [[0, -drop], [0.06, -drop - 0.05], [0.14, -drop + 0.03], ...arc(out, -drop * 1.02, out * 0.86, Math.PI * 0.97, Math.PI * 0.55, 6), [out * 0.9, -0.16], [out, -0.14], [out, 0], [0, 0]], w);
  } else {
    // Quarter circle, hollow side outwards, like a rib.
    const n = 8;
    const at = (r: number, q: number, i: number): Vec2 => [out - r * Math.cos((i * Math.PI) / 2 / n), -drop + q * Math.sin((i * Math.PI) / 2 / n)];
    const outer = Array.from({ length: n + 1 }, (_, i) => at(out, drop, i)), inner = Array.from({ length: n + 1 }, (_, i) => at(out - t, drop - t, i));
    plate(b, [...inner, ...outer.reverse()], w);
    bar(b, 0, -drop - 0.12, -0.05, w + 0.05, 0.3, 0.1);
  }
  bar(b, 0, -0.1, -out / 2, w + 0.04, 0.1, out, 'kt');
}

/** Row of brackets under an overhang `w` wide. */
export function bracketRow(b: ModelBuilderApi, o: { w: number; n: number } & Parameters<typeof curvedBracket>[1]): void {
  const { w, n, ...bracket } = o;
  onSite(b, (s) => {
    for (let i = 0; i < n; i++) s.part('bracket', bracket, { x: n === 1 ? 0 : w / 2 - 0.1 - ((w - 0.2) * i) / (n - 1) }, (t) => curvedBracket(t, bracket));
  });
}

/** Flat pillar with base and capital against a wall. */
export function pilaster(b: ModelBuilderApi, o: { h: number; w?: number; out?: number; fluted?: boolean; mat?: string; color?: string }): void {
  if (b.lod === 2) return;
  const [w, out, h] = [o.w ?? 0.45, o.out ?? 0.12, o.h];
  b.mat(o.mat ?? 'limestone-pale', o.color);
  bar(b, 0, 0, -out / 2, w, h, out, b.detail ? 'ktb' : 'kb');
  if (!b.detail) return;
  bar(b, 0, 0, -out / 2 - 0.03, w + 0.1, 0.35, out + 0.06, 'kb');
  // Ionic hint: two volutes under an abacus.
  bar(b, 0, h - 0.12, -out / 2 - 0.04, w + 0.16, 0.12, out + 0.08);
  for (const s of [1, -1]) b.at({ x: s * w * 0.42, y: h - 0.24, z: -out - 0.04, rx: Math.PI / 2 }, () => b.cylinder(0.12, 0.08, { segments: 8 }));
  bar(b, 0, h - 0.5, -out / 2 - 0.02, w + 0.04, 0.05, out + 0.04);
  if (o.fluted) {
    b.mat(o.mat ?? 'limestone-pale', shade(o.color ?? '#d8cfbd', 0.72));
    for (let i = 0; i < 4; i++) b.box(0.035, h - 1.1, 0.01, { x: ((i - 1.5) * w) / 4.6, y: 0.48, z: -out - 0.002, skip: 'ktblr' });
  }
}

/** Blocks with deep joints for a ground floor. Openings are given as `[x, y, w, h]` and stay free. */
export function rustication(b: ModelBuilderApi, o: { w: number; h: number; free?: ReadonlyArray<readonly [number, number, number, number]>; mat?: string; color?: string; course?: number }): void {
  if (!b.detail) return;
  const course = o.h / Math.max(1, Math.round(o.h / (o.course ?? 0.42)));
  b.mat(o.mat ?? 'limestone', o.color);
  for (let i = 0; i * course < o.h - 0.05; i++) {
    const [y0, y1] = [i * course, (i + 1) * course];
    const blocked = (o.free ?? []).filter(([, y, , h]) => y < y1 - 0.03 && y + h > y0 + 0.03).map(([x, , w]) => [x - w / 2, x + w / 2] as const).sort((a, c) => a[0] - c[0]);
    let from = -o.w / 2;
    for (const [l, r] of [...blocked, [o.w / 2, o.w / 2] as const]) {
      if (l - from > 0.12) b.box(l - from - 0.015, course - 0.045, 0.07, { x: (l + from) / 2, y: y0 + 0.02, z: -0.035, skip: 'k', bevel: 0.025 });
      from = Math.max(from, r);
    }
  }
}

/** Alternating corner stones, for one wall. */
export function quoins(b: ModelBuilderApi, o: { w: number; h: number; mat?: string; color?: string }): void {
  if (!b.detail) return;
  b.mat(o.mat ?? 'limestone-pale', o.color);
  const n = Math.round(o.h / 0.36), k = o.h / n;
  for (let i = 0; i < n; i++) for (const s of [1, -1]) {
    const l = i % 2 ? 0.3 : 0.52;
    bar(b, s * (o.w / 2 - l / 2 + 0.03), i * k + 0.01, -0.02, l, k - 0.025, 0.05);
  }
}

/** Hanging garland with ribbons, `w` wide; its ends are at y = 0. */
export function garland(b: ModelBuilderApi, o: { w: number; color?: string; mat?: string }): void {
  if (!b.detail) return;
  const r = o.w / 2, n = 8;
  b.mat(o.mat ?? 'limestone-pale', o.color);
  const p = (i: number): Vec3 => {
    const t = (i / n) * 2 - 1;
    return [t * r, -o.w * 0.24 * (1 - t * t), -0.05];
  };
  for (let i = 0; i < n; i++) {
    const [a, c] = [p(i), p(i + 1)];
    const fat = 0.035 + 0.05 * (1 - Math.abs(((i + 0.5) / n) * 2 - 1));
    b.tube([a, c], fat, { segments: 5 });
  }
  for (const s of [1, -1]) {
    b.sphere(0.075, { x: s * r, y: -0.075, z: -0.05, segments: 6 });
    slab(b, [[s * r - 0.05, -0.38], [s * r + 0.05, -0.34], [s * r + 0.03, 0], [s * r - 0.03, 0]], -0.05, 0.05);
  }
}

/** Round stone medallion with a wreath. */
export function medallion(b: ModelBuilderApi, o: { r?: number; color?: string; mat?: string }): void {
  if (!b.detail) return;
  const r = o.r ?? 0.35;
  b.mat(o.mat ?? 'limestone-pale', o.color);
  b.at({ rx: -Math.PI / 2 }, () => b.lathe([[r, 0], [r, 0.05], [r * 0.8, 0.07], [r * 0.7, 0.03], [r * 0.45, 0.05], [0, 0.07]], { segments: 14, caps: false }));
}

/** Half figure growing out of a tapered pillar, a hint of a caryatid; `h` high, carries what is above. */
export function caryatid(b: ModelBuilderApi, o: { h: number; color?: string; mat?: string }): void {
  if (b.lod === 2) return;
  const k = o.h / 3;
  b.mat(o.mat ?? 'limestone-pale', o.color);
  if (b.lod === 1) return void b.box(0.45, o.h, 0.35, { z: -0.17, skip: 'k' });
  b.box(0.5 * k, 0.22 * k, 0.42 * k, { z: -0.2 * k, skip: 'k' });
  b.box(0.3 * k, 1.35 * k, 0.26 * k, { y: 0.22 * k, z: -0.16 * k, taper: [1.55, 1.3], skip: 'k' });
  b.at(0, 0, -0.19 * k, () => {
    // Drapery, waist, chest and shoulders as one turned body, then neck and head with a cushion.
    b.at({ s: [1.25, 1, 0.85] }, () => b.lathe([[0.19 * k, 1.5 * k], [0.215 * k, 1.62 * k], [0.15 * k, 1.85 * k], [0.19 * k, 2.08 * k], [0.215 * k, 2.2 * k], [0.12 * k, 2.32 * k], [0.06 * k, 2.36 * k], [0.06 * k, 2.44 * k]], { segments: 12 }));
    b.sphere(0.135 * k, { y: 2.42 * k, z: -0.02, segments: 10, squash: 1.2 });
    b.cylinder(0.15 * k, 0.1 * k, { y: 2.7 * k, top: 0.2 * k, segments: 10 });
    for (const s of [1, -1]) {
      b.sphere(0.075 * k, { x: s * 0.09 * k, y: 2.05 * k, z: -0.15 * k, segments: 6 });
      rod(b, [[s * 0.25 * k, 2.18 * k, 0], [s * 0.36 * k, 2.4 * k, -0.05], [s * 0.2 * k, 2.74 * k, 0]], 0.06 * k, 5);
    }
  });
  b.box(0.6 * k, 0.2 * k, 0.5 * k, { y: 2.8 * k, z: -0.24 * k, skip: 'k' });
}

/** Brick courses in a stone wall (almaşık). Bands stop at the window zones given in `keep`, where they only fill the piers. */
export function plateBands(b: ModelBuilderApi, o: { plan: readonly Vec2[]; from: number; to: number; step?: number; w: number; n: number; keep?: ReadonlyArray<{ y0: number; y1: number }>; color?: string }): void {
  if (!b.detail) return;
  const step = o.step ?? 0.8, k = 0.2;
  b.mat('brick-old', o.color ?? '#9c6249');
  for (const [i, e] of edges(o.plan).entries()) b.at({ x: e.x, z: e.z, ry: e.ry }, () => {
    for (let y = o.from; y < o.to; y += step) {
      const zone = i % 2 === 0 && o.keep?.find((q) => y + k > q.y0 && y < q.y1);
      if (!zone) bar(b, 0, y, -0.004, e.length, k, 0.02, 'klr');
      else if (zone.y0 > 0.1) for (let j = 0; j <= o.n; j++) {
        const pitch = e.length / o.n, half = pitch / 2 - 0.68;
        const [l, r] = [Math.max(-e.length / 2, e.length / 2 - j * pitch - half), Math.min(e.length / 2, e.length / 2 - j * pitch + half)];
        if (r - l > 0.1) bar(b, (l + r) / 2, y, -0.004, r - l, k, 0.02, 'klr');
      }
    }
  });
}
