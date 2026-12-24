import type { ModelBuilderApi, Vec3 } from '@contracts';
import {
  bikeDef, bikeLamp, bikeSeat, bikeTail, bikeWheel, forkLegs, handlebar, mudguard, onFork, plate, plateNumber, pod, slab,
  turning, type BikeFrame, type PodRing,
} from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** 12 inch steel wheels, 1340 mm wheelbase. */
const FRAME: BikeFrame = { base: 1.32, front: { radius: 0.232, width: 0.11 }, rear: { radius: 0.232, width: 0.12 }, rake: 0.44, head: [0.84, -0.37] };
const SADDLE = '#7a4a26';

/** Front wheel with mudguard, fork cover and the handlebar housing with its round lamp. */
function front(b: ModelBuilderApi): void {
  const f = FRAME, near = b.lod === 0;
  turning(b, f, (c) => {
    bikeWheel(c, f, 'front', 'cast', { color: '#d9d6cc', disc: 0.1 });
    if (b.lod < 2) forkLegs(c, f, { x: 0.075, top: 0.5, r: 0.018, material: 'steel' });
    // The big rounded mudguard that turns with the wheel, with a chrome crest.
    c.mat('paint').ao(1);
    pod(c, [
      { at: -0.93, y: 0.415, w: 0.03, h: 0.03 }, { at: -0.88, y: 0.44, w: 0.15, h: 0.1, n: 2.6 }, { at: -0.76, y: 0.483, w: 0.215, h: 0.13, n: 2.6 },
      { at: -0.62, y: 0.487, w: 0.22, h: 0.13, n: 2.6 }, { at: -0.5, y: 0.45, w: 0.19, h: 0.11, n: 2.6 }, { at: -0.43, y: 0.4, w: 0.06, h: 0.04 },
    ], { segments: 36 });
    if (near) c.mat('chrome').tube([[0, 0.505, -0.86], [0, 0.556, -0.74], [0, 0.56, -0.63], [0, 0.515, -0.52]], 0.009, { segments: 6 });
    c.mat('paint').tube([onFork(f, 0.45), onFork(f, 0.9)], 0.047, { segments: near ? 14 : 4 });
    const [, y, z] = onFork(f, 0.97);
    // Housing around the bar.
    pod(c, [
      { at: z - 0.125, y: y - 0.01, w: 0.11, h: 0.1, n: 2 }, { at: z - 0.08, y, w: 0.24, h: 0.15, n: 2.4 }, { at: z + 0.01, y: y + 0.005, w: 0.3, h: 0.12, n: 2.8 },
      { at: z + 0.075, y: y - 0.005, w: 0.2, h: 0.09, n: 2.8 }, { at: z + 0.1, y: y - 0.01, w: 0.07, h: 0.04 },
    ], { segments: 36 });
    bikeLamp(c, [0, y - 0.005, z - 0.17], 0.125, 0.125, { shell: 'chrome' });
    handlebar(c, [0, y, z + 0.01], 0.34, { rise: 0.012, back: 0.07, mirrors: 'round', material: 'chrome' });
    for (const s of [-1, 1]) if (b.lod < 2) c.mat('indicator', '#d9812a').at({ x: s * 0.155, y, z: z - 0.05, ry: -s * 0.5 }, (d) => d.box(0.05, 0.03, 0.03, { y: -0.015, bevel: near ? 0.01 : 0 }));
    if (near) c.at({ y: y + 0.072, z: z - 0.015, rx: 0.25 }, (d) => d.mat('chrome').cylinder(0.045, 0.012, { segments: 18 }).mat('white', '#f2efe4').cylinder(0.037, 0.002, { y: 0.012, segments: 18 }).mat('black').box(0.004, 0.002, 0.03, { y: 0.014, z: -0.012 }));
  });
}

/** Curved front shield with its central tie, the horn cover and the chrome edge. */
function shield(b: ModelBuilderApi): void {
  const near = b.lod === 0, rows: Array<readonly [y: number, z: number, w: number]> = [[0.24, -0.33, 0.29], [0.36, -0.405, 0.4], [0.52, -0.425, 0.45], [0.68, -0.4, 0.42], [0.8, -0.365, 0.3], [0.87, -0.34, 0.13]];
  const n = near ? 24 : 5, front: number[] = [], back: number[] = [], idx: number[] = [], rev: number[] = [], edge: [Vec3[], Vec3[]] = [[], []];
  for (const [y, z, w] of rows) for (let i = 0; i <= n; i++) {
    const s = (i / n) * 2 - 1, p: Vec3 = [(s * w) / 2, y, z + 0.11 * s * s];
    front.push(...p);
    back.push(p[0] * 0.95, y, p[2] + 0.028);
    if (i === 0) edge[0].push(p);
    if (i === n) edge[1].push(p);
  }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) {
    const p = j * (n + 1) + i;
    idx.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2);
    rev.push(p, p + 1, p + n + 1, p + 1, p + n + 2, p + n + 1);
  }
  b.mat('paint').ao(1).mesh(front, idx, { smooth: true });
  b.mat('paint').ao(0.75).mesh(back, rev, { smooth: true });
  if (b.lod === 2) return;
  // Chrome trim round the edge joins the two skins.
  b.mat('chrome').ao(1).tube([...edge[0], ...[...edge[1]].reverse()].map(([x, y, z]): Vec3 => [x, y, z + 0.012]), 0.014, { segments: near ? 7 : 3 });
  // The tie down the middle and the horn cover on it.
  b.mat('paint');
  pod(b, rows.slice(0, 5).map(([y, z]): PodRing => ({ at: y, y: z - 0.004, w: 0.05 + (y > 0.6 ? 0.02 : 0), h: 0.05, n: 2.4 })), { axis: 'y', segments: 10 });
  b.mat('chrome');
  pod(b, [{ at: 0.6, y: -0.442, w: 0.03, h: 0.02 }, { at: 0.68, y: -0.436, w: 0.07, h: 0.026, n: 2.4 }, { at: 0.76, y: -0.418, w: 0.1, h: 0.024, n: 2.4 }, { at: 0.79, y: -0.405, w: 0.07, h: 0.012 }], { axis: 'y', segments: 12 });
  if (!near) return;
  for (let i = 0; i < 3; i++) b.mat('black').box(0.05 - i * 0.006, 0.006, 0.004, { y: 0.66 + i * 0.022, z: -0.452 + i * 0.006 });
  // Glove box on the inner side.
  b.mat('paint').box(0.26, 0.2, 0.07, { y: 0.56, z: -0.355, round: 0.03 });
  b.mat('chrome').cylinder(0.012, 0.004, { y: 0.69, z: -0.318, segments: 8 });
}

/** Floor, centre body and the two bulging side cowls over the rear wheel. */
function body(b: ModelBuilderApi): void {
  const near = b.lod === 0, rz = FRAME.base / 2;
  plate(b, [[-0.36, 0.2], [0.14, 0.2], [0.14, 0.27], [-0.34, 0.27]], 0.36, 'paint');
  if (near) b.ring(1, 0, (c) => {
    c.mat('rubber', '#33302c');
    for (const x of [-0.115, -0.057, 0, 0.057, 0.115]) c.box(0.026, 0.01, 0.42, { x, y: 0.268, z: -0.11 });
  });
  b.mat('chrome').ao(1);
  if (b.lod < 2) b.mirrorX((c) => c.tube([[0.182, 0.225, -0.34], [0.182, 0.225, 0.14]], 0.011, { segments: 5 }));
  // Centre body under the saddle, rising out of the floor.
  b.mat('paint');
  pod(b, [
    { at: 0.09, y: 0.33, w: 0.24, h: 0.18, n: 3 }, { at: 0.18, y: 0.47, w: 0.28, h: 0.42, n: 3.2 }, { at: 0.34, y: 0.55, w: 0.3, h: 0.34, n: 3 },
    { at: 0.6, y: 0.59, w: 0.29, h: 0.25, n: 2.8 }, { at: 0.82, y: 0.6, w: 0.24, h: 0.2, n: 2.6 }, { at: 0.95, y: 0.59, w: 0.1, h: 0.09, n: 2.4 },
  ], { segments: 40 });
  b.mirrorX((c) => {
    c.mat('paint').ao(1);
    pod(c, [
      { at: 0.26, x: 0.13, y: 0.45, w: 0.04, h: 0.08 }, { at: 0.34, x: 0.15, y: 0.45, w: 0.12, h: 0.26, n: 2.4 }, { at: 0.52, x: 0.165, y: 0.48, w: 0.17, h: 0.35, n: 2.4 },
      { at: 0.7, x: 0.162, y: 0.495, w: 0.165, h: 0.34, n: 2.4 }, { at: 0.86, x: 0.135, y: 0.52, w: 0.11, h: 0.25, n: 2.4 }, { at: 0.95, x: 0.09, y: 0.55, w: 0.03, h: 0.08 },
    ], { segments: 40 });
    if (b.lod === 2) return;
    // Chrome strip along the widest line of the cowl.
    c.mat('chrome').tube([[0.215, 0.47, 0.36], [0.253, 0.49, 0.52], [0.248, 0.505, 0.7], [0.19, 0.53, 0.86]], 0.007, { segments: near ? 6 : 3 });
    if (!near) return;
    c.mat('black').ao(0.8);
    for (let i = 0; i < 4; i++) c.at({ x: 0.238 - Math.abs(i - 1.5) * 0.004, y: 0.4, z: 0.55 + i * 0.045, rz: -0.3 }, (d) => d.box(0.008, 0.055, 0.016));
  });
  // Engine arm, silencer and centre stand.
  if (b.lod === 2) return;
  b.mat('metal-painted', '#55595d').ao(0.7).at({ x: -0.095 }, (c) => slab(c, [[rz - 0.38, 0.26], [rz - 0.05, 0.16], [rz + 0.07, 0.22], [rz, 0.3], [rz - 0.34, 0.37]], 0.075, 0.015));
  b.mat('iron-black').tube([[0.05, 0.22, 0.34], [0.14, 0.2, 0.42], [0.155, 0.23, 0.52]], 0.022, { segments: 8 });
  b.mat('chrome').ao(1).tube([[0.155, 0.23, 0.5], [0.165, 0.25, 0.62], [0.17, 0.27, 0.86]], 0.05, { segments: near ? 14 : 5 });
  if (near) b.mat('black').tube([[0.17, 0.27, 0.86], [0.171, 0.272, 0.9]], 0.02, { segments: 8 }).mirrorX((c) => c.mat('iron-black').tube([[0.07, 0.22, 0.1], [0.16, 0.05, 0.17], [0.19, 0.045, 0.17]], 0.011, { segments: 6 }));
  b.anchor('exhaust', [0.171, 0.272, 0.9], Math.PI);
}

function rear(b: ModelBuilderApi): void {
  const near = b.lod === 0;
  bikeSeat(b, [[0.13, 0.755, 0.15], [0.2, 0.778, 0.24], [0.36, 0.775, 0.28], [0.47, 0.79, 0.24], [0.6, 0.815, 0.25], [0.74, 0.8, 0.19], [0.78, 0.78, 0.1]], 0.095, SADDLE);
  if (b.lod < 2) {
    b.mat('chrome').ao(1);
    // Saddle piping and the rear rack.
    b.mirrorX((c) => c.tube([[0.1, 0.685, 0.22], [0.125, 0.71, 0.48], [0.1, 0.73, 0.74]], 0.005, { segments: 4 }));
    b.tube([[-0.08, 0.7, 0.74], [-0.13, 0.775, 0.88], [-0.09, 0.78, 0.985], [0.09, 0.78, 0.985], [0.13, 0.775, 0.88], [0.08, 0.7, 0.74]], 0.01, { segments: near ? 8 : 3 });
    for (const z of [0.86, 0.92]) b.tube([[-0.115, 0.778, z], [0.115, 0.778, z]], 0.007, { segments: 5 });
    b.tube([[0, 0.68, 0.93], [0, 0.775, 0.93]], 0.009, { segments: 5 });
    b.mirrorX((c) => c.mat('indicator', '#d9812a').at({ x: 0.165, y: 0.6, z: 0.855, ry: 0.45 }, (d) => d.box(0.03, 0.05, 0.04, { y: -0.025, bevel: near ? 0.01 : 0 })));
  }
  bikeTail(b, [0, 0.615, 0.962], plateNumber(b), { w: 0.085, h: 0.075, drop: 0.19 });
}

function draw(b: ModelBuilderApi): void {
  bikeWheel(b, FRAME, 'rear', 'cast', { color: '#d9d6cc' });
  front(b);
  shield(b);
  body(b);
  rear(b);
  if (b.lod < 2) mudguard(b, FRAME, 'rear', 1.2, 2.6, { material: 'black', gap: 0.022, width: 0.13 });
}

export default bikeDef(manifest, FRAME, {
  mass: 215, power: 9.5, speed: 98, sound: { engine: 'scooter', horn: 'scooter' }, seat: [0.785, 0.34], pillion: [0.82, 0.63],
  build: draw,
});
