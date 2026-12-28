import type { LandmarkBuilder, Vec3 } from '@contracts';
import LANES from './parts/lanes.json' with { type: 'json' };

/**
 * The cycle lanes of the campus, bright blue with a white edge, exactly where OpenStreetMap has them. Origin: middle of the campus at sea level, so all
 * heights are heights above the sea; -Z looks north. `parts/make-lanes.mjs` lays the lines on the ground of the compiled map.
 */
const HALF = 0.75, LIFT = 0.035;

export default {
  build(b) {
    for (const flat of LANES as readonly (readonly number[])[]) {
      // On the horizon every third point is enough, a little higher so that the ground does not swallow the longer pieces.
      const p: Vec3[] = [], step = b.lod === 2 ? 9 : 3, up = b.lod === 2 ? 0.2 : LIFT;
      for (let i = 0; i < flat.length; i += i + step < flat.length || i === flat.length - 3 ? step : flat.length - 3 - i) p.push([flat[i]! / 100, flat[i + 1]! / 100 + up, flat[i + 2]! / 100]);
      if (p.length > 1) lane(b, p);
    }
  },
} satisfies LandmarkBuilder;

function lane(b: Parameters<LandmarkBuilder['build']>[0], p: readonly Vec3[]): void {
  // Direction across the lane at every point, half way between its two pieces.
  const across = p.map((_, i) => {
    const [a, c] = [p[Math.max(0, i - 1)]!, p[Math.min(p.length - 1, i + 1)]!], l = Math.hypot(c[0] - a[0], c[2] - a[2]) || 1;
    return [-(c[2] - a[2]) / l, (c[0] - a[0]) / l] as const;
  });
  const strip = (from: number, to: number, up: number): void => {
    for (let i = 1; i < p.length; i++) {
      const [q, r, m, n] = [p[i - 1]!, p[i]!, across[i - 1]!, across[i]!], at = (v: Vec3, k: readonly [number, number], d: number): Vec3 => [v[0] + k[0] * d, v[1] + up, v[2] + k[1] * d];
      b.quad(at(q, m, to), at(r, n, to), at(r, n, from), at(q, m, from));
    }
  };
  b.mat('concrete', '#2f8fdc');
  strip(-HALF, HALF, 0);
  if (b.lod > 0) return;
  b.mat('metal-painted', '#e9ecea');
  strip(HALF - 0.12, HALF, 0.006);
}
