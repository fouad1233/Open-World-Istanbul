import type { LandmarkBuilder, Vec3 } from '@contracts';
import { LANE_BLUE, LANE_WHITE, PAVERS } from './parts/along.ts';
import { flatRail, ringBollard } from './parts/fittings.ts';
import type { Skin } from './parts/front.ts';
import { castWall, Ground, ribbon } from './parts/laid.ts';
import DATA from './parts/stream.json' with { type: 'json' };

/**
 * Road bridge over the stream between the stationer and the plane avenue, after a film of December 2026: a concrete slab between two walls, pavers from edge to edge, the blue
 * lane in the north, a walk in the south, iron railings and two rows of bollards. Origin: middle of the road at sea level, -Z looks north. It takes the place of the deck of the
 * map, whose height along the road is baked in `parts/stream.json`.
 */
const WALK: Skin = ['paving-interlock', '#857b72'], LIFT = 0.045, WESTERN = -14.3, EASTERN = 13.8;
/** Direction of the stream under the bridge, radians from south to west; half the clear width between the walls. */
const SKEW = 0.34, HALF = 6.1;

export default {
  build(b) {
    const deck = DATA.bridge as unknown as ReadonlyArray<readonly [number, number]>, y = (x: number): number => {
      const next = deck.findIndex((p) => p[0] > x), k = next < 0 ? deck.length - 2 : Math.max(0, next - 1), [a, c] = [deck[k]!, deck[k + 1]!];
      return a[1] + ((c[1] - a[1]) * Math.min(1, Math.max(0, (x - a[0]) / (c[0] - a[0]))));
    };
    const parts = b.lod === 2 ? 3 : 14, xs = Array.from({ length: parts + 1 }, (_, i) => WESTERN + ((EASTERN - WESTERN) * i) / parts), line = (z: number, up = LIFT): Vec3[] => xs.map((x) => [x, y(x) + up, z]), floor = new Ground();
    // The way runs east: north lies on its left.
    for (const [skin, from, to] of [[LANE_BLUE, -7.2, -5.3], [LANE_WHITE, -5.3, -5], [PAVERS, -5, 3.7], [WALK, 3.7, 5.75]] as const) { b.mat(...skin); ribbon(b, line(from), line(to)); }
    floor.add(line(-7.3), line(5.8)).done(b);
    const top = y(0), bottom = top - 0.62;
    b.mat('concrete', '#a09a8e');
    for (const [from, to] of [[-8.1, -7.2], [5.75, 6.9]] as const) b.box(21, 0.72, to - from, { y: top - 0.6, z: (from + to) / 2 });
    b.mat('concrete', '#7f7a70').box(20, 0.1, 13.4, { y: bottom, z: -0.6 });
    for (const [z, x] of [[-7.55, 1.3], [6.05, -1.3]] as const) b.at({ x, y: top + 0.12, z }, () => flatRail(b, 17));
    for (const side of [-1, 1]) b.at({ x: side * HALF + 0.2, y: 7.9, z: -0.6, ry: side * (Math.PI / 2) - SKEW }, () => { castWall(b, 16, bottom - 7.9 + 0.05, { tint: '#9a958a', wet: 0.7 }); b.collideBox(16, bottom - 7.9, 0.8, { z: 0.4 }); });
    b.collideBox(20, 0.6, 15, { y: bottom, z: -0.6 });
    // Water mains under both edges. They also tell the raster of floors that nobody walks below, so people on the bridge stay on it.
    for (const z of [-7.6, 6.4]) b.mat('metal-painted', '#6f7c80').tube([[-8.5 - z * 0.33, 9.85, z], [8.5 - z * 0.33, 9.85, z]], 0.16, { segments: b.detail ? 9 : 5 }).collideBox(17, 0.32, 0.32, { x: -z * 0.33, y: 9.69, z });
    if (b.lod === 2) return;
    const spots = [...Array.from({ length: 11 }, (_, i): [number, number] => [8.6 - i * 1.9, 3.75]), ...Array.from({ length: 12 }, (_, i): [number, number] => [9 - i * 1.9, -4.7]), [-12.4, 2.9], [-13.6, 2.1], [-13.6, -2.6]];
    b.instances(spots.map(([x, z]) => ({ x, y: y(x) + LIFT, z })), () => ringBollard(b));
    for (const [x, z] of spots) b.collideCylinder(0.13, 0.75, { x, y: y(x), z });
  },
} satisfies LandmarkBuilder;
