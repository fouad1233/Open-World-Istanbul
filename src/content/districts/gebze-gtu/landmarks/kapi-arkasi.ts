import type { LandmarkBuilder, Vec3 } from '@contracts';
import { roadSign } from '@kit/props/street/signs.ts';
import { BARBERRY, GREY_HEDGE, hedgeRow } from './parts/topiary.ts';
import { binTrio, cutPlane, mapBoard, noticePanel, pathLamp, slatBench } from './parts/yard.ts';

/**
 * What stands along the walk behind the main gate: board with the plan of the campus, bins, hedges, two plane trees cut back to their trunks, bench,
 * low white lamps, notice board. Metres from the gate, x east, z south, -Z looks north, heights above the sea; places after the film, walks of OpenStreetMap.
 */
const GROUND: ReadonlyArray<readonly [x: number, y: number]> = [[-90, 10.05], [-77.5, 10.23], [-64.8, 10.56], [-59, 10.75], [-46, 11.08], [-37, 11.13], [-30, 11.12], [-15, 11.14]];
const FLOOR = 10.1;
const height = (x: number): number => {
  const i = Math.max(1, GROUND.findIndex(([e]) => e >= x)), [p, q] = [GROUND[i - 1]!, GROUND[i]!];
  return p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]);
};
/** Southern edge of the lawn between the two walks, and how the walks run. */
const walk = (x: number, z0: number): number => z0 + (x + 33) * 0.0745;

export default {
  build(b) {
    // Everything has a foot down to the lowest ground of the walk: the parts of one model have to stand on one floor.
    const foot = (x: number, z: number): void => void (b.detail && b.mat('concrete').box(0.06, height(x) - FLOOR + 0.05, 0.06, { x, y: FLOOR, z }));
    const on = (x: number, z: number, ry: number, fn: () => void): void => {
      foot(x, z);
      b.at({ x, y: height(x), z, ry }, fn);
    };
    // A patch of bare earth under every hedge reaches its skin on both sides.
    const row = (w: number, ...p: ReadonlyArray<readonly [number, number]>): Vec3[] => {
      foot((p[0]![0] + p[1]![0]) / 2, (p[0]![1] + p[1]![1]) / 2);
      if (b.detail) b.mat('dirt', '#6b5a44').box(w, 0.05, w, { x: (p[0]![0] + p[1]![0]) / 2, y: height(p[1]![0]) - 0.03, z: (p[0]![1] + p[1]![1]) / 2 });
      return p.map(([x, z]) => [x, height(x), z]);
    };
    on(-20.6, -3.5, -Math.PI / 2, () => mapBoard(b));
    on(-30.1, -0.1, -Math.PI / 2, () => binTrio(b));
    // Red-brown barberry between the two walks, grey-green cushions left and right of them.
    hedgeRow(b, row(1.5, [-31, -2.9], [-31.2, -8.3]), { w: 1.5, h: 1.05, leaf: BARBERRY, twigs: 260, length: 0.2, rough: 0.05, seed: 2 });
    hedgeRow(b, row(1.7, [-30.4, -11.3], [-33.6, -11.6]), { w: 1.7, h: 0.95, leaf: GREY_HEDGE, twigs: 290, length: 0.17, rough: 0.06, seed: 3 });
    // The roads of the map run closer to the lawn than in the film: these two stand on its corners, not where they were measured, to leave the carriageway free.
    hedgeRow(b, row(1.4, [-30.9, 0.6], [-32.3, 0.8]), { w: 1.4, h: 1.1, leaf: GREY_HEDGE, twigs: 270, length: 0.18, rough: 0.12, seed: 4 });
    hedgeRow(b, row(1.6, [-65.1, -9.8], [-65.4, -6]), { w: 1.6, h: 1.25, leaf: GREY_HEDGE, twigs: 330, length: 0.18, rough: 0.14, seed: 7 });
    on(-34.4, -13.6, 0, () => cutPlane(b, { h: 6.6, r: 0.33, lean: -0.5, seed: 3, branches: [[6.2, 0.4, 0.5, 0.95], [6, 3.4, 0.45, 0.85]] }));
    on(-35.7, 0.75, 0, () => cutPlane(b, { h: 3.1, r: 0.36, seed: 5, branches: [[2.9, 1.7, 1.7, 1.2], [3, -1.3, 0.75, 2.2], [2.5, 2.6, 0.8, 0.7], [4.4, -1.2, 1.25, 1]] }));
    on(-30.2, -11.6, -Math.PI / 2, () => roadSign(b, 'no-left', { h: 2.35, size: 0.62 }));
    foot(-32.5, -7.77);
    on(-32.5, -6.7, Math.PI / 2, () => slatBench(b));
    // Lamps stand on the north side of both walks.
    for (const [i, x] of [-37, -46.7, -52.7, -59.4].entries()) {
      on(x, walk(x, -9.75) - 1.55, Math.PI, () => pathLamp(b, i === 1 || i === 2));
      on(x + 1, walk(x, -1.45) - 1.5, Math.PI, () => pathLamp(b));
    }
    on(-76.3, -8.3, -Math.PI / 2, () => noticePanel(b));
  },
} satisfies LandmarkBuilder;
