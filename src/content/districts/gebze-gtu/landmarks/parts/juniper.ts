/** Slopes under spreading juniper: a dark lumpy body that no eye gets through, and feathery shoots on it that make the outline. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { SeededRng } from '@core';
import { shade, spray, unit } from '@kit/plants/growth.ts';

export interface JuniperSlope {
  /** Lower and upper edge of the slope, the same number of points; the upper edge lies to the right of the way. */
  low: readonly Vec3[];
  high: readonly Vec3[];
  /** Metres the bushes stand over the soil, 0 = nothing grows; `i` counts the points, `t` 0..1 from the lower edge to the upper. Default 0.6. */
  tall?: (i: number, t: number) => number;
  seed: number;
  /** Shoots per square metre. */
  dense?: number;
}

const SHADY = '#27311f', GREENS = ['#46562f', '#3d4e31', '#526238', '#3a4b34', '#5b6a3b'], FRESH = ['#6f7d3c', '#7b8743', '#646f35'];
/** Rows of the body across the slope. */
const ACROSS = 5;

const mid = (a: Vec3, c: Vec3, t: number): Vec3 => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];
const smooth = (t: number): number => t * t * (3 - 2 * t);
/** Soft hills between -1 and 1, one or two metres wide. */
const lumps = (x: number, z: number, seed: number): number => (Math.sin(x * 2.3 + seed) * Math.cos(z * 1.9 - seed * 2) + Math.sin(x * 0.9 - z * 1.3 + seed * 3) * 0.8 + Math.sin(x * 4.1 + z * 3.7) * 0.35) / 2.15;

export function juniperSlope(b: ModelBuilderApi, { low, high, tall = () => 0.6, seed, dense = 8 }: JuniperSlope): void {
  const n = low.length;
  /** Top of the body: it leans out over the lower edge and runs into the soil at the upper one and where nothing grows. */
  const body = (i: number, t: number, over = 0): Vec3 => {
    const k = Math.min(n - 2, Math.max(0, Math.floor(i))), f = i - k, soil = mid(mid(low[k]!, low[k + 1]!, f), mid(high[k]!, high[k + 1]!, f), t), h = Math.max(0, tall(i, t));
    const rise = h * (0.45 + 0.55 * smooth(Math.min(1, t * 3.2 + 0.25))) * (1 - smooth(Math.max(0, (t - 0.84) / 0.16)) * 0.85), hill = 1 + 0.32 * lumps(soil[0], soil[2], seed);
    return [soil[0], soil[1] + rise * hill * (1 + over), soil[2]];
  };
  const rows = b.lod === 0 ? ACROSS : b.lod === 1 ? 2 : 1, skip = b.lod === 0 ? 1 : b.lod === 1 ? 2 : Math.max(1, Math.floor((n - 1) / 3));
  const steps = Array.from({ length: Math.ceil((n - 1) / skip) + 1 }, (_, i) => Math.min(n - 1, i * skip));
  const positions: number[] = [], indices: number[] = [];
  for (const i of steps) for (let r = 0; r <= rows + 1; r++) positions.push(...(r === 0 ? mid(low[i]!, high[i]!, 0) : body(i, (r - 1) / rows)));
  for (let s = 0; s + 1 < steps.length; s++) for (let r = 0; r <= rows; r++) {
    const q = s * (rows + 2) + r;
    indices.push(q, q + rows + 3, q + rows + 2, q, q + 1, q + rows + 3);
  }
  b.mat('hedge', b.lod === 0 ? SHADY : '#5f7049').ao(b.lod === 0 ? 0.7 : 0.9).mesh(positions, indices, { smooth: true });
  b.ao(1);
  if (b.lod === 2) return;

  const rng = new SeededRng(seed), few = b.lod === 1;
  for (let i = 0; i + 1 < n; i++) {
    const a = mid(low[i]!, low[i + 1]!, 0.5), c = mid(high[i]!, high[i + 1]!, 0.5), wide = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), long = Math.hypot(low[i + 1]![0] - low[i]![0], low[i + 1]![2] - low[i]![2]);
    const out = unit([a[0] - c[0], 0, a[2] - c[2]]), area = wide * long, count = Math.round(area * dense * (few ? 0.11 : 1) + rng.next());
    for (let k = 0; k < count; k++) {
      // More of them along the lower edge: that is where one looks.
      const t = rng.next() ** 1.7, s = i + rng.next(), h = tall(s, t);
      if (h < 0.12) continue;
      const p = body(s, t, -0.2), patch = lumps(p[0] * 0.45, p[2] * 0.45, seed + 7), fresh = patch + rng.range(-0.35, 0.35) > 0.42;
      const lean = 0.35 + 0.65 * (1 - t), to = unit([out[0] * lean + rng.range(-0.75, 0.75), rng.range(0.45, 1.05), out[2] * lean + rng.range(-0.75, 0.75)]), size = (few ? 1.9 : 1) * (0.4 + 0.26 * Math.min(1, h)) * rng.range(0.75, 1.3);
      const deep = rng.next(), greens = fresh ? FRESH : GREENS;
      spray(b, rng, { mat: 'leaves-cypress', at: [p[0], p[1] - deep * 0.16, p[2]], to, face: unit([out[0] + rng.range(-0.8, 0.8), 0.75, out[2] + rng.range(-0.8, 0.8)]), length: size, width: size * rng.range(0.5, 0.68), normal: unit([out[0] * 0.6 + to[0] * 0.4, 0.85, out[2] * 0.6 + to[2] * 0.4]), tint: shade(greens[Math.floor(rng.next() * greens.length)]!, rng.range(0.82, 1.14)), ao: 0.98 - deep * 0.34, twigs: few ? 9 : 4 });
    }
  }
}
