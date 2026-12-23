import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { lerp } from '../../core/math/index.ts';
import { dip, PALETTE, type Paint } from './paint.ts';

/** One frame of a shell: position, half width at the foot and at the roof, heights of foot and roof. */
export type ShellRow = readonly [z: number, foot: number, roof: number, y0: number, y1: number];

/** Streamlined cabin over a few frames, closed at both ends, with a dark glass band between two shares of the wall height. */
export function shell(b: ModelBuilderApi, rows: readonly ShellRow[], o: { paint?: Paint; glass?: Paint; band?: readonly [number, number]; from?: number; to?: number; posts?: number; door?: boolean; collide?: boolean } = {}): void {
  const paint = o.paint ?? PALETTE.white, round = b.lod === 2 ? 0 : 0.16;
  const outline = ([, foot, roof, y0, y1]: ShellRow): Vec2[] => {
    const r = Math.min(round, roof * 0.4, (y1 - y0) * 0.4), k = (foot - roof) / Math.max(0.01, y1 - y0);
    return [[foot, y0], [roof + k * r, y1 - r], [roof - r * 0.3, y1 - r * 0.3], [roof - r, y1], [0, y1 + (round ? 0.05 : 0)], [-roof + r, y1], [-roof + r * 0.3, y1 - r * 0.3], [-roof - k * r, y1 - r], [-foot, y0]];
  };
  dip(b, paint).loft(rows.map((r) => ({ z: r[0], outline: outline(r) })));
  if (o.collide) for (let i = 0; i < rows.length - 1; i++) {
    const points: number[] = [];
    for (const [z, foot, roof, y0, y1] of [rows[i]!, rows[i + 1]!]) points.push(-foot, y0, z, foot, y0, z, -roof, y1, z, roof, y1, z);
    b.collide({ shape: 'hull', points: Float32Array.from(points) });
  }
  if (!o.band) return;
  const [lo, hi] = o.band, off = b.lod === 0 ? 0.012 : 0.04;
  const at = (z: number): ShellRow => {
    const i = Math.min(rows.length - 2, Math.max(0, rows.findIndex((r) => r[0] >= z) - 1));
    const [p, q] = [rows[i]!, rows[i + 1]!], t = (z - p[0]) / (q[0] - p[0]);
    return [z, lerp(p[1], q[1], t), lerp(p[2], q[2], t), lerp(p[3], q[3], t), lerp(p[4], q[4], t)];
  };
  const point = ([z, foot, roof, y0, y1]: ShellRow, v: number): Vec3 => [lerp(foot, roof, v) + off, lerp(y0, y1, v), z];
  const [from, to] = [o.from ?? rows[0]![0], o.to ?? rows[rows.length - 1]![0]];
  const zs = [from, ...rows.map((r) => r[0]).filter((z) => z > from + 0.05 && z < to - 0.05), to];
  dip(b, o.glass ?? 'window').mirrorX((m) => {
    for (let i = 0; i < zs.length - 1; i++) {
      const [p, q] = [at(zs[i]!), at(zs[i + 1]!)];
      m.quad(point(q, lo), point(p, lo), point(p, hi), point(q, hi));
    }
  });
  if (b.detail && o.posts) dip(b, paint).mirrorX((m) => {
    for (let i = 1; i < o.posts!; i++) {
      const r = at(lerp(from, to, i / o.posts!)), [p, q] = [point(r, lo), point(r, hi)];
      m.quad([p[0] + 0.01, p[1], p[2] + 0.04], [p[0] + 0.01, p[1], p[2] - 0.04], [q[0] + 0.01, q[1], q[2] - 0.04], [q[0] + 0.01, q[1], q[2] + 0.04]);
    }
  });
  if (o.door) {
    // Glass door and two side windows in the after wall.
    const [z, foot, roof, y0, y1] = rows[rows.length - 1]!, h = y1 - y0;
    dip(b, o.glass ?? 'window');
    const pane = (x0: number, x1: number, v0: number, v1: number): void => void b.quad([x0, y0 + h * v0, z + off], [x1, y0 + h * v0, z + off], [x1, y0 + h * v1, z + off], [x0, y0 + h * v1, z + off]);
    pane(-0.4, 0.4, 0.05, hi);
    const side = Math.min(foot, roof) - 0.15;
    if (side > 0.65) { pane(0.5, side, lo, hi); pane(-side, -0.5, lo, hi); }
  }
  // Windscreen on the sloping front, when the first two frames make one.
  const [f, g] = [rows[0]!, rows[1]!];
  if (g[4] - f[4] > 0.25) {
    const y = (t: number): Vec3 => [0, lerp(f[4], g[4], t) + 0.05 + off, lerp(f[0], g[0], t) - off];
    const w = (t: number): number => lerp(f[2], g[2], t) - 0.12, n = b.detail ? 3 : 1;
    const [t0, t1] = [0.12, 0.9];
    dip(b, o.glass ?? 'window');
    for (let i = 0; i < n; i++) {
      const [u0, u1] = [(i + 0.03) / n, (i + 0.97) / n].map((u) => u * 2 - 1) as [number, number];
      const [p, q] = [y(t0), y(t1)];
      b.quad([w(t0) * u1, p[1], p[2]], [w(t0) * u0, p[1], p[2]], [w(t1) * u0, q[1], q[2]], [w(t1) * u1, q[1], q[2]]);
    }
  }
}

/** Curved wrap-around windscreen of an open boat, foot on a deck height function; centre at z, open to the back. */
export function windscreen(b: ModelBuilderApi, o: { w: number; z: number; depth?: number; h?: number; rake?: number; foot: (x: number, z: number) => number; frame?: Paint }): void {
  if (b.lod === 2) return;
  const n = b.detail ? 14 : 6, h = o.h ?? 0.42, depth = o.depth ?? 0.9, rake = o.rake ?? 0.45;
  const base: Vec3[] = [], top: Vec3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 - 1, x = (o.w / 2) * Math.sin((t * Math.PI) / 2) , z = o.z + depth * (1 - Math.cos((t * Math.PI) / 2)) ** 1.2;
    const y = o.foot(x, z), lift = h * (1 - 0.45 * Math.abs(t) ** 3);
    base.push([x, y, z]);
    top.push([x * 0.93, y + lift, z + rake * lift + 0.05]);
  }
  b.mat('glass', '#5c7480');
  for (let i = 0; i < n; i++) b.quad(base[i + 1]!, base[i]!, top[i]!, top[i + 1]!);
  dip(b, o.frame ?? 'chrome').tube(top, 0.014, { segments: 5 }).tube(base, 0.012, { segments: 4 });
  if (b.detail) for (const i of [n / 2 - 3, n / 2 + 3]) b.tube([base[i]!, top[i]!], 0.011, { segments: 4 });
}

/** Small steering wheel of a sports boat; node `wheel`, tilted towards the driver who looks to -Z. */
export function sportWheel(b: ModelBuilderApi, at: Vec3, o: { r?: number; name?: string } = {}): void {
  if (b.lod === 2) return;
  b.at({ x: at[0], y: at[1], z: at[2], rx: -0.45 }, (t) => t.node(o.name ?? 'wheel', [0, 0, 0], (m) => {
    const r = o.r ?? 0.18;
    m.at({ rx: Math.PI / 2 }, (k) => k.mat('leather', '#1c1d20').torus(r, 0.017, { segments: 16 }).mat('chrome').cylinder(0.04, 0.03, { segments: 8 }));
    m.mat('chrome');
    for (const a of [0.5, 2.6, 4.71]) m.tube([[0, 0, 0.01], [r * Math.cos(a), r * Math.sin(a), 0.015]], 0.01, { segments: 4 });
  }));
}

/** Upholstered cushion block with piping, w x h x d. */
export function cushion(b: ModelBuilderApi, w: number, h: number, d: number, o: { x?: number; y?: number; z?: number; paint?: Paint } = {}): void {
  if (b.lod === 2) return;
  dip(b, o.paint ?? 'leather#ece7dc').box(w, h, d, { x: o.x, y: o.y, z: o.z, bevel: Math.min(0.05, h * 0.35) });
}

/** Sports seat of a boat that looks to -Z. */
export function boatSeat(b: ModelBuilderApi, o: { w?: number; paint?: Paint; accent?: Paint; base?: number } = {}): void {
  if (b.lod === 2) return;
  const w = o.w ?? 0.54, y = o.base ?? 0.3;
  dip(b, '#d9d9d6').box(w * 0.7, y, 0.4, { taper: 1.1 });
  cushion(b, w, 0.15, 0.5, { y, paint: o.paint });
  b.at({ y: y + 0.1, z: 0.24, rx: 0.2 }, (m) => {
    cushion(m, w, 0.52, 0.12, { paint: o.paint });
    if (m.detail) dip(m, o.accent ?? 'leather#8c1f1f').box(w * 0.5, 0.4, 0.012, { y: 0.06, z: -0.066 });
  });
}

/** Chrome mooring cleat. */
export function cleat(b: ModelBuilderApi, at: Vec3, yaw = 0): void {
  if (!b.detail) return;
  b.mat('chrome').at({ x: at[0], y: at[1], z: at[2], ry: yaw }, (m) => m.box(0.03, 0.05, 0.08).at(0, 0.05, 0, (t) => t.tube([[0, 0, -0.11], [0, 0.012, 0], [0, 0, 0.11]], 0.013, { segments: 5 })));
}
