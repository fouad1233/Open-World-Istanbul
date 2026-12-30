import type { LandmarkBuilder, ModelBuilderApi, Vec3 } from '@contracts';
import { fireHydrant } from '@kit/props/street/water.ts';
import { roadSign } from '@kit/props/street/signs.ts';
import { stroke } from '@kit/props/street/shapes.ts';
import { LANE_BLUE, LANE_WHITE, paintedKerb } from './parts/along.ts';
import { axis, EAST, FROM, ground, logs, MOUTH, NORTH, OUTER, RAISED, road, ROAD, SOUTH, stations, TO, WEST } from './parts/cut.ts';
import { barRail, bentLamp, lanePosts } from './parts/fittings.ts';
import { juniperSlope } from './parts/juniper.ts';
import { Ground, ribbon } from './parts/laid.ts';
import { logWall } from './parts/logs.ts';
import { underBridge } from './parts/under-bridge.ts';

/**
 * Underpass between the two halves of the campus, after a film the owner of the game walked in December 2026: the road dives between walls of concrete logs and slopes of
 * juniper under the four tracks. Origin: middle of the bridge at sea level, -Z looks north up the road. All lines are in `parts/cut.ts`; run `parts/make-ground.mjs`
 * after a change of them. The road, the lane and the pavement are thin sheets of our own over the lowered ground, because the grid of the terrain is too coarse for a cut.
 */
const KERB = 0.22, WHITE_BAND = 0.3;
const SIDES = [['west', WEST, -1], ['east', EAST, 1]] as const;

export default {
  build(b) {
    const step = b.lod === 0 ? 2 : b.lod === 1 ? 4 : 11, floor = new Ground(), at = (z: number, x: number, up = 0): Vec3 => [axis(z) + x, road(z) + up, z], line = (from: number, to: number, x: number, up = 0, every = step): Vec3[] => stations(from, to, every).map((z) => at(z, x, up));
    // The way runs south, so west lies on its right.
    b.mat('asphalt', '#66686b');
    ribbon(b, line(NORTH, SOUTH, ROAD), line(NORTH, SOUTH, -ROAD));
    b.mat(...LANE_WHITE);
    ribbon(b, line(FROM, TO, -ROAD - KERB, RAISED), line(FROM, TO, -ROAD - KERB - WHITE_BAND, RAISED));
    b.mat(...LANE_BLUE);
    ribbon(b, line(FROM, TO, -ROAD - KERB - WHITE_BAND, RAISED), line(FROM, TO, WEST - 0.02, RAISED));
    b.mat('paving-interlock', '#6d6660');
    ribbon(b, line(FROM, TO, EAST + 0.02, RAISED), line(FROM, TO, ROAD + KERB, RAISED));
    paintedKerb(b, line(FROM, TO, -ROAD), { width: KERB, height: RAISED + 0.01, ends: true });
    paintedKerb(b, line(FROM, TO, ROAD).reverse(), { width: KERB, height: RAISED + 0.01, ends: true });
    floor.add(line(NORTH, SOUTH, ROAD, 0, 4), line(NORTH, SOUTH, -ROAD, 0, 4)).add(line(FROM, TO, -ROAD, RAISED, 4), line(FROM, TO, WEST - 0.3, RAISED, 4)).add(line(FROM, TO, EAST + 0.3, RAISED, 4), line(FROM, TO, ROAD, RAISED, 4));
    floor.add(line(FROM, TO, -ROAD, 0, 4), line(FROM, TO, -ROAD, RAISED, 4)).add(line(FROM, TO, ROAD, RAISED, 4), line(FROM, TO, ROAD, 0, 4));

    for (const [side, foot, out] of SIDES) for (const [from, to] of [[side === 'west' ? -67 : -68, -MOUTH - 0.1], [MOUTH + 0.1, side === 'west' ? 57 : 52.5]] as const) wall(b, floor, side, foot, out, from, to, step);
    underBridge(b, floor);
    furnish(b, at);
    floor.done(b);
  },
} satisfies LandmarkBuilder;

/** Logs and the slope behind them, on one side of one ramp. */
function wall(b: ModelBuilderApi, floor: Ground, side: 'west' | 'east', foot: number, out: 1 | -1, from: number, to: number, step: number): void {
  // Walls are drawn with the logs to the right of the way: southwards in the west, northwards in the east.
  const zs = stations(from, to, step), way = out < 0 ? zs : zs.reverse(), low = way.map((z): Vec3 => [axis(z) + foot, road(z) + RAISED, z]);
  const near = (z: number): number => 0.14 + 0.86 * Math.min(1, Math.max(0, 1 - (Math.abs(z) - 16) / 26)) * (z < 0 ? 1 : 0.55);
  const crown = logWall(b, low, { rows: (i) => logs(side, way[i]!), moss: (i) => near(way[i]!) }), high = way.map((z): Vec3 => [axis(z) + OUTER * out, ground(side, z) - 0.05, z]);
  // Lawn between the bushes, a little higher in the middle.
  const ridge = way.map((_, i): Vec3 => [(crown[i]![0] + high[i]![0]) / 2, Math.max(crown[i]![1], (crown[i]![1] + high[i]![1]) / 2) + 0.12, way[i]!]);
  b.mat('grass', '#5f7a3a');
  ribbon(b, crown, ridge);
  ribbon(b, ridge, high);
  juniperSlope(b, { low: crown, high, seed: Math.round(from) + (out < 0 ? 200 : 400), dense: 9, tall: (i, t) => {
    const z = way[Math.min(way.length - 1, Math.max(0, Math.round(i)))]!, rows = logs(side, z), end = Math.min(1, rows / 3.2);
    // North-east of the bridge lawn and pines come down to the road; there only single bushes stand.
    const gap = side === 'east' && z < -26 ? Math.max(0, Math.sin(z * 0.42 + 1.2)) * 0.9 : 1;
    return end * gap * (0.72 + 0.9 * t * (1 - t) * 2) * (side === 'east' && z < 0 ? 0.9 : 1);
  } });
  floor.add(low, crown).add(crown, ridge).add(ridge, high);
}

function furnish(b: ModelBuilderApi, at: (z: number, x: number, up?: number) => Vec3): void {
  const rail = (x: number): Vec3[] => stations(-15.4, 18.4, 4.2).map((z) => at(z, x, RAISED));
  barRail(b, rail(-ROAD - KERB / 2));
  barRail(b, rail(ROAD + KERB / 2));
  lanePosts(b, stations(-69, 52, 4.5).map((z) => at(z, 0)));
  for (const [z, x, up, turn, h] of [[-52, WEST - 0.75, 1.25, 1, 8.2], [-29, WEST - 0.9, 1.6, 1, 8.2], [33, WEST - 0.85, 1.6, 1, 8.6], [50, WEST - 0.5, 0.5, 1, 8.2], [30, EAST + 1.6, 1.8, -1, 8.2]] as const) {
    const p = at(z, x, up);
    b.at({ x: p[0], y: p[1] - 0.5, z: p[2], ry: (-turn * Math.PI) / 2 }, () => bentLamp(b, h));
  }
  // Mast of a telephone company behind the tracks: the first thing one sees of the place.
  b.at(-36.6, 0.3, 26, () => {
    b.mat('metal-painted', '#a3aaae').cylinder(0.42, 33, { top: 0.3, segments: b.lod === 0 ? 10 : 5, caps: false }).box(2.3, 2.2, 1.5, { y: 32.8 });
    if (b.detail) for (const x of [-0.8, 0, 0.7]) b.cylinder(0.12, 0.7, { x, y: 34.9, segments: 6 });
    b.collideCylinder(0.5, 12);
  });
  if (!b.detail) return;
  const put = (z: number, x: number, up: number, ry: number, fn: () => void): void => { const p = at(z, x, up); b.at({ x: p[0], y: p[1], z: p[2], ry }, fn); };
  put(-64.5, EAST - 0.9, RAISED, 0.3, () => fireHydrant(b, { color: '#8e2a22' }));
  put(-70.3, ROAD + 0.62, RAISED - 0.02, Math.PI, () => roadSign(b, 'bump', { h: 2.2 }));
  put(54.6, WEST - 0.95, 0.42, 0, () => exitSigns(b));
  for (const [z, x] of [[-15.6, -ROAD + 0.3], [19.6, -ROAD + 0.3], [19.6, ROAD - 0.3]] as const) put(z, x, 0.006, 0, () => { b.mat('black', '#1d1d1c').box(0.5, 0.008, 0.72); b.mat('iron-black').repeat(6, [0, 0, 0.12], () => b.box(0.48, 0.014, 0.05, { z: -0.3 })); });
  for (const [z, away] of [[-33, 1], [-20, -1], [23, 1], [47, -1]] as const) put(z, (WEST - ROAD - KERB - WHITE_BAND) / 2, RAISED + 0.012, 0, () => b.at({ rx: Math.PI / 2 - Math.atan((road(z + 0.5) - road(z - 0.5)) / 1) }, () => cycle(b, away)));
}

/** Warning, way out and two boards with arrows where the lane comes up to the junction. */
function exitSigns(b: ModelBuilderApi): void {
  roadSign(b, 'bump', { h: 3 });
  b.mat('metal-painted', '#b3322c').box(0.86, 0.46, 0.03, { y: 2.08, z: -0.05 });
  b.sign('ÇIKIŞ', 0.78, 0.4, { y: 2.11, z: -0.07, background: '#b3322c', color: '#f4f2ec', glow: 0 });
  b.mat('metal-painted', '#dcdcd6').box(0.8, 0.34, 0.03, { y: 1.66, z: -0.05 });
  b.mat('plastic', '#23262b');
  stroke(b, [[-0.26, 1.83], [0.2, 1.83]], 0.05, -0.07);
  stroke(b, [[0.08, 1.93], [0.24, 1.83], [0.08, 1.73]], 0.05, -0.07);
  b.at({ x: -0.5, z: -1.1 }, () => {
    b.mat('metal-painted', '#3b4045').box(0.04, 0.5, 0.04).mat('metal-painted', '#1f2c55').box(1.02, 0.5, 0.03, { y: 0.42 }).mat('metal-painted', '#eceae4').box(0.97, 0.45, 0.01, { y: 0.445, z: -0.02 });
    b.sign('TEKNOPARK', 0.82, 0.2, { y: 0.62, z: -0.03, background: '#eceae4', color: '#23262b', glow: 0 });
    b.mat('plastic', '#23262b');
    for (const u of [-0.28, 0, 0.28]) stroke(b, [[u - 0.1, 0.54], [u + 0.08, 0.54]], 0.03, -0.03), stroke(b, [[u + 0.03, 0.58], [u + 0.1, 0.54], [u + 0.03, 0.5]], 0.025, -0.03);
  });
}

/** White bicycle with an arrow, lying on the lane; drawn upright and tipped over. */
function cycle(b: ModelBuilderApi, away: 1 | -1): void {
  const line = (...points: Array<readonly [number, number]>): void => stroke(b, points, 0.045, 0), wheel = (u: number): void => line(...Array.from({ length: 11 }, (_, i): [number, number] => [u + 0.21 * Math.cos((i * Math.PI) / 5), 0.21 * Math.sin((i * Math.PI) / 5)]));
  b.mat(...LANE_WHITE);
  wheel(-0.36);
  wheel(0.36);
  line([-0.36, 0], [-0.16, 0.36], [0.26, 0.36], [0.02, 0], [-0.36, 0]);
  line([-0.16, 0.36], [0.02, 0]);
  line([0.36, 0], [0.24, 0.48], [0.12, 0.5]);
  line([-0.24, 0.45], [-0.08, 0.45]);
  for (const [u, k] of [[-0.36, 1], [0.36, -1]] as const) line([u, -0.36 - 0.12 * k * away], [u, -0.36 + 0.12 * k * away]), line([u - 0.08, -0.36 + 0.05 * k * away], [u, -0.36 + 0.14 * k * away], [u + 0.08, -0.36 + 0.05 * k * away]);
}
