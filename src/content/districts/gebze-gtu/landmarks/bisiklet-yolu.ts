import type { LandmarkBuilder, Vec3 } from '@contracts';
import { LANE_BLUE, LANE_WHITE, strip } from './parts/along.ts';
import LANES from './parts/lanes.json' with { type: 'json' };

/**
 * The cycle lanes of the campus, painted blue on the zigzag paving with a white edge, exactly where OpenStreetMap has them. Origin: middle of the campus at
 * sea level, so all heights are heights above the sea; -Z looks north. `parts/make-lanes.mjs` lays the lines on the ground of the compiled map.
 */
const HALF = 1.1, EDGE = 0.24, LIFT = 0.035;

export default {
  build(b) {
    for (const flat of LANES as readonly (readonly number[])[]) {
      // On the horizon every third point is enough, a little higher so that the ground does not swallow the longer pieces.
      const p: Vec3[] = [], step = b.lod === 2 ? 9 : 3, up = b.lod === 2 ? 0.2 : LIFT;
      for (let i = 0; i < flat.length; i += i + step < flat.length || i === flat.length - 3 ? step : flat.length - 3 - i) p.push([flat[i]! / 100, flat[i + 1]! / 100 + up, flat[i + 2]! / 100]);
      if (p.length < 2) continue;
      b.mat(...LANE_BLUE);
      strip(b, p, -HALF, b.lod === 2 ? HALF : HALF - EDGE);
      if (b.lod === 2) continue;
      b.mat(...LANE_WHITE);
      strip(b, p, HALF - EDGE, HALF);
    }
  },
} satisfies LandmarkBuilder;
