import type { ModelBuilderApi, Vec3 } from '@contracts';
import { noise } from './noise.ts';
import { PlanLine } from './plan-line.ts';

const IVY = ['#4d6b33', '#5b7a3a', '#3f5c2c', '#6a8443'], BUSH = ['#6f8446', '#5f7a3c', '#84924f'], DRY = ['#9a9458', '#7f8c48', '#b0a565'];

/** Irregular pad of leaves, domed towards -Z, about `r` in radius: no straight edge gives the card away. */
function leafPad(b: ModelBuilderApi, r: number, bulge: number): void {
  const n = b.lod === 0 ? 7 : 5, p: number[] = [0, 0, -bulge], q: number[] = [0, 0, -1], uv: number[] = [0, 0], idx: number[] = [], turn = b.random(0, 6), k = 1 / 1.3, off = b.random(0, 1);
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2, f = r * b.random(0.62, 1.15), [x, y] = [Math.cos(a) * f, Math.sin(a) * f];
    p.push(x, y, 0);
    q.push(x * 0.55 / r, y * 0.55 / r + 0.25, -0.8);
    uv.push(x * k + off, y * k);
    idx.push(0, 1 + ((i + 1) % n), 1 + i);
  }
  uv[0] = off;
  b.mesh(p, idx, { normals: q, uvs: uv });
}

/** Where ivy grows. */
export interface IvyOptions {
  path: readonly Vec3[];
  closed?: boolean;
  /** Height of the wall above its foot, a number or a function of the way along the wall. */
  h: number | ((s: number) => number);
  /** 0..1: covered share of the face. Default 0.4. */
  amount?: number;
  /** `climb` grows up from the foot, `hang` falls from the crest. Default `climb`. */
  habit?: 'climb' | 'hang';
  /** Inward lean of the wall per metre. */
  batter?: number;
  from?: number;
  to?: number;
  seed?: number;
}

/** Ivy on a wall face, in tongues of different height, with loose shoots at the rim. */
export function ivy(b: ModelBuilderApi, o: IvyOptions): void {
  if (b.lod === 2) return;
  const line = new PlanLine(o.path, o.closed), { amount = 0.4, habit = 'climb', batter = 0, from = 0, to = line.length, seed = 0 } = o, size = b.lod === 0 ? 0.8 : 2, step = size * 0.95;
  const height = (s: number): number => (typeof o.h === 'number' ? o.h : o.h(s));
  for (let s = from + step / 2; s < to; s += step) {
    const h = height(s), tongue = h * Math.max(0, noise(s / 4.5, 0.5, seed + 31) * 0.8 + noise(s / 1.4, 2.5, seed + 32) * 0.35 - (1 - amount) * 0.75) * 1.7;
    for (let k = 0; k * step < Math.min(tongue, h); k++) {
      const y = habit === 'climb' ? k * step : h - k * step - size * 0.6, p = line.frame(s + b.random(-0.3, 0.3) * step, line.at(s).y + y, 0.1 - batter * y);
      b.mat('leaves-ivy', IVY[Math.floor(b.random(0, IVY.length))]).ao(0.75 + 0.25 * Math.min(1, k / 4));
      const grow = size * b.random(0.75, 1.2);
      b.at({ ...p, y: p.y + size * 0.4 }, () => void b.at({ rx: b.random(-0.3, 0.15), ry: b.random(-0.3, 0.3), z: b.random(-0.14, 0.02) }, () => leafPad(b, grow, grow * 0.3)));
    }
  }
  b.ao(1);
}

/** Capers, grass and small figs that root in the joints of a wall face; `perMetre` counts along the wall. */
export function jointPlants(b: ModelBuilderApi, o: { path: readonly Vec3[]; closed?: boolean; h: number | ((s: number) => number); perMetre?: number; batter?: number }): void {
  if (!b.detail) return;
  const line = new PlanLine(o.path, o.closed), n = Math.round(line.length * (o.perMetre ?? 0.35)), { batter = 0 } = o;
  for (let i = 0; i < n; i++) {
    const s = b.random(0, line.length), h = typeof o.h === 'number' ? o.h : o.h(s), y = h * b.random(0.15, 0.97), p = line.frame(s, line.at(s).y + y, 0.03 - batter * y), size = b.random(0.35, 0.8);
    b.mat('leaves', DRY[i % 3]).at({ ...p, rx: -0.5 }, () => {
      for (const a of [-0.7, 0.1, 0.8]) b.at({ ry: a, rz: a * 0.5, y: -size * 0.45 }, () => void b.card(size, size, { bend: 0.5, soft: 0.4 }));
    });
  }
}

/** Bush or young fig tree of crossed leaf cards, for wall crests and rubble. */
export function bush(b: ModelBuilderApi, o: { r?: number; color?: string } = {}): void {
  if (b.lod === 2) return;
  const r = o.r ?? 0.9, n = b.lod === 0 ? 12 : 4;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, up = (i + 0.5) / n, wide = Math.sqrt(1 - (up * 0.95) ** 2) * r * 0.55;
    b.mat('leaves', o.color ?? BUSH[i % 3]).ao(0.7 + 0.3 * up).at({ x: Math.cos(a) * wide, z: -Math.sin(a) * wide, y: up * r * 1.25, ry: a - Math.PI / 2 + b.random(-0.5, 0.5), rx: up * 1.1 - 0.2 }, () => leafPad(b, r * b.random(0.45, 0.65) * (b.detail ? 1 : 1.5), r * 0.22));
  }
  b.ao(1);
}

/** Dry grass and bushes along a broken crest; `y` gives the height, `out` the line to grow on. */
export function crestPlants(b: ModelBuilderApi, o: { path: readonly Vec3[]; closed?: boolean; y: (s: number) => number; out: number; spread: number; step?: number; bushes?: number }): void {
  if (b.lod === 2) return;
  const line = new PlanLine(o.path, o.closed), step = (o.step ?? 1.6) * (b.lod === 0 ? 1 : 4);
  for (const s of line.spread(step)) {
    const at = s + b.random(-0.4, 0.4) * step, [x, y, z] = line.point(at, o.y(at), o.out + b.random(-0.5, 0.5) * o.spread);
    if (b.random() < (o.bushes ?? 0.18)) b.at(x, y, z, () => bush(b, { r: b.random(0.5, 1.2) }));
    else if (b.detail) b.mat('grass-blades', DRY[Math.floor(b.random(0, 3))]).at({ x, y: y - 0.04, z, ry: b.random(0, 3) }, () => void b.card(b.random(0.5, 0.8), b.random(0.4, 0.7), { cross: 3, soft: 0.6, uv: [0, 0.01, 0.75, 0.58] }));
  }
}
