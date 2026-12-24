import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { GlowLines } from '@kit/bridges/glow-lines.ts';
import { bascule, bridgeTower, deckLine, stairway } from '@kit/bridges/index.ts';
import { AXIS, FLOOR, GATE, HALF, road, TOWER, WIDTH } from './parts/axis.ts';
import { lowerLevel } from './parts/lower-level.ts';
import { anglersGear, anglersRail, lamps, railSpots, westWalk } from './parts/road-level.ts';

/** Below the deck of the map, which is 1.2 m thick and brings the road; the railings of the leaves disappear inside it. */
const leaves = deckLine(AXIS.map(([x, y, z]) => [x, y - 1.35, z] as const), WIDTH);

/**
 * Galata Bridge (1994): 42 m wide, lifting span between four towers, fish restaurants below the road, anglers along both railings.
 * Origin: sea level below the middle of the lifting span; the model is not turned (x east, z south), because the deck, the lanes and the tram come
 * from the map. This model adds everything above, below and beside that road.
 */
export default {
  build(b) {
    lowerLevel(b);
    bascule(b, leaves, { ...GATE, water: 0 });
    westWalk(b);
    for (const [i, s] of [GATE.from - TOWER, GATE.to + TOWER].entries()) for (const k of [-1, 1]) {
      const p = road.at(s, k * (HALF + 1.6));
      b.at({ x: p[0], y: 0, z: p[2], ry: road.yaw(s) + (k > 0 ? -Math.PI / 2 : Math.PI / 2) }, () => {
        bridgeTower(b, { road: p[1] });
        // The kit leaves the mast out far away; the silhouette keeps it.
        if (b.lod) b.mat('iron-black').box(0.14, 3.4, 0.14, { y: p[1] + 13, skip: 'b' });
        if (b.lod === 0) b.at({ y: p[1] + 7.15, z: 2.58, ry: Math.PI }, () => b.sign('GALATA KÖPRÜSÜ', 3.8, 0.5, { color: '#e8edf0', background: '#33444e', glow: 0.5 }));
      });
      if (b.lod === 0) b.anchor(`photo.${i * 2 + (k > 0 ? 2 : 1)}`, road.at(s + (i ? 9.5 : -9.5) * 1.6, k * (HALF - 1.2), 0.17), road.yaw(s) - (k * Math.PI) / 2);
    }
    anglersRail(b);
    anglersGear(b);
    lamps(b);
    railSpots(b);
    quayStairs(b);
    glow(b);
  },
} satisfies LandmarkBuilder;

/** On the Eminönü side the quay to the east lies 2.7 m above the boardwalk. */
function quayStairs(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const y = 4.02, a = road.at(-14), c = road.at(14);
  stairway(b, deckLine([[a[0], y, a[2]], [c[0], y, c[2]]], WIDTH + 1.4), { s: 13.2, side: 1, run: 1, width: 2.2 }, FLOOR, '#5d7683', false);
}

/** Blue line of light below both edges. */
function glow(b: ModelBuilderApi): void {
  const lines = new GlowLines(), radius = [0.04, 0.1, 0.3][b.lod]!, from = 12, to = road.length - 6;
  for (const k of [-1, 1]) {
    const path = road.path({ from, to, x: k * (HALF + 0.34), y: -0.75, step: 30, tolerance: 0.3 });
    lines.add(path, '#3d7bff', radius, path.map((_, i) => from + ((to - from) * i) / (path.length - 1)), path.map(() => -0.75));
  }
  lines.flush(b);
}
