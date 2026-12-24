import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import {
  bikeDef, bikeLamp, bikeSeat, bikeTail, bikeWheel, forkLegs, handlebar, mudguard, onFork, plateNumber, pod, slab,
  turning, type BikeFrame,
} from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** 21 inch front, fat 16 inch rear, fork raked 38 degrees. */
const FRAME: BikeFrame = { base: 1.76, front: { radius: 0.345, width: 0.085 }, rear: { radius: 0.325, width: 0.2 }, rake: 0.66, head: [0.9, -0.45] };

function front(b: ModelBuilderApi): void {
  const f = FRAME, near = b.lod === 0, [hy] = f.head;
  turning(b, f, (c) => {
    bikeWheel(c, f, 'front', 'wire', { color: '#d8dade', disc: 0.13 });
    forkLegs(c, f, { x: 0.085, top: hy + 0.04, r: 0.024, material: 'chrome', lower: 0.16 });
    mudguard(c, f, 'front', 1.15, 2.2, { gap: 0.02, width: 0.11 });
    const [, y, z] = onFork(f, hy + 0.06);
    if (b.lod === 2) {
      c.mat('chrome').tube([[-0.3, y + 0.24, z + 0.2], [-0.2, y + 0.1, z], [0.2, y + 0.1, z], [0.3, y + 0.24, z + 0.2]], 0.014, { segments: 3 });
      return;
    }
    // Risers and a mid-high ape hanger.
    c.mirrorX((d) => d.mat('chrome').ao(1).tube([[0.06, y - 0.02, z], [0.07, y + 0.08, z + 0.03], [0.2, y + 0.1, z + 0.05], [0.27, y + 0.24, z + 0.11]], 0.014, { segments: near ? 9 : 4, elbow: 0.04 }));
    handlebar(c, [0, y + 0.24, z + 0.11], 0.4, { rise: 0.0, back: 0.14, material: 'chrome', mirrors: 'round' });
    const [, ly, lz] = onFork(f, hy - 0.05, 0.17);
    if (near) c.mat('chrome').tube([onFork(f, hy - 0.04), [0, ly, lz + 0.09]], 0.018, { segments: 8 });
    bikeLamp(c, [0, ly, lz], 0.15, 0.15, { shell: 'chrome' });
    for (const s of [-1, 1]) if (b.lod < 2) c.at({ x: s * 0.15, y: ly - 0.09, z: lz + 0.11 }, (d) => pod(d.mat('indicator', '#d9812a'), [{ at: -0.03, w: 0, h: 0 }, { at: -0.015, w: 0.048, h: 0.048, n: 2 }, { at: 0.02, w: 0.038, h: 0.038, n: 2 }], { segments: 8 }));
    for (const s of [-1, 1]) if (near) c.mat('chrome').tube([[s * 0.085, ly - 0.09, lz + 0.11], [s * 0.135, ly - 0.09, lz + 0.11]], 0.008, { segments: 5 });
  });
}

/** One cylinder of the V with its cooling fins, leaning `rx` from the crankcase. */
function cylinder(b: ModelBuilderApi, rx: number): void {
  const near = b.lod === 0;
  b.at({ y: 0.36, z: -0.04, rx }, (c) => {
    if (b.lod === 2) {
      c.mat('metal-painted', '#8b8f94').box(0.17, 0.3, 0.17, { y: 0.06, skip: 'b' });
      return;
    }
    c.mat('metal-painted', '#232427').ao(0.8).cylinder(0.075, 0.27, { y: 0.06, segments: near ? 16 : 6 });
    if (near) for (let i = 0; i < 8; i++) c.mat('metal-painted', '#8b8f94').ao(1).cylinder(0.106 - i * 0.0018, 0.007, { y: 0.085 + i * 0.027, segments: 18 });
    c.mat('chrome').ao(1).cylinder(0.088, 0.055, { y: 0.31, top: 0.075, segments: near ? 18 : 6 });
    if (near) c.cylinder(0.045, 0.028, { y: 0.362, segments: 14 });
    if (near) for (const x of [0.092, 0.115]) c.mat('chrome').tube([[x, 0.02, x === 0.092 ? -0.03 : 0.03], [x * 0.95, 0.31, x === 0.092 ? -0.035 : 0.035]], 0.009, { segments: 6 });
  });
}

function engine(b: ModelBuilderApi): void {
  const near = b.lod === 0;
  b.mat('metal-painted', '#2a2b2e').ao(0.7);
  if (b.lod === 2) {
    b.box(0.22, 0.24, 0.46, { y: 0.19, z: 0.02 });
    cylinder(b, -0.42);
    cylinder(b, 0.42);
    return;
  }
  pod(b, [{ at: -0.21, y: 0.3, w: 0.19, h: 0.18, n: 3 }, { at: -0.1, y: 0.32, w: 0.24, h: 0.27, n: 2.6 }, { at: 0.08, y: 0.32, w: 0.24, h: 0.25, n: 2.6 }, { at: 0.26, y: 0.33, w: 0.16, h: 0.17, n: 3 }], { segments: 14 });
  cylinder(b, -0.42);
  cylinder(b, 0.42);
  if (b.lod === 2) return;
  b.mirrorX((c) => c.mat('chrome').ao(1).at({ x: 0.12, y: 0.31, z: -0.02, rz: -Math.PI / 2 }, (d) => d.lathe([[0.11, 0], [0.105, 0.025], [0.075, 0.04], [0.03, 0.045], [0, 0.045]], { segments: near ? 22 : 8, caps: false })));
  // Round air cleaner on the right.
  b.mat('chrome').ao(1).at({ x: 0.115, y: 0.565, z: -0.02, rz: -Math.PI / 2 }, (c) => c.lathe([[0.095, 0], [0.095, 0.055], [0.07, 0.075], [0, 0.082]], { segments: near ? 24 : 8, caps: false }));
  if (near) b.mat('chrome').at({ x: 0.195, y: 0.565, z: -0.02, rz: -Math.PI / 2 }, (c) => c.cylinder(0.018, 0.014, { segments: 8 }).torus(0.055, 0.005, { segments: 24 }));
}

/** Two pipes from the heads down to fishtails on the right. */
function pipes(b: ModelBuilderApi): void {
  const near = b.lod === 0, seg = { segments: near ? 12 : b.lod === 1 ? 6 : 4 };
  const runs: Vec3[][] = [
    [[0.08, 0.6, -0.26], [0.18, 0.54, -0.36], [0.2, 0.34, -0.3], [0.2, 0.27, -0.12], [0.2, 0.27, 0.6], [0.205, 0.3, 1.08]],
    [[0.08, 0.62, 0.17], [0.19, 0.55, 0.24], [0.21, 0.4, 0.3], [0.22, 0.37, 0.48], [0.22, 0.39, 1.08]],
  ];
  runs.forEach((run) => {
    if (b.lod === 2) {
      b.mat('chrome').tube([run[3]!, run[run.length - 1]!], 0.04, seg);
      return;
    }
    b.mat('chrome').ao(1).tube(run, 0.027, { ...seg, elbow: 0.08 });
    const [x, y, z] = run[run.length - 1]!;
    if (b.lod < 2) b.tube([[x, y, z - 0.46], [x, y, z - 0.02]], 0.044, seg);
    b.at({ x, y, z }, (c) => pod(c, [{ at: -0.04, w: 0.088, h: 0.088, n: 2 }, { at: 0.11, w: 0.05, h: 0.13, n: 2 }], { segments: 12 }));
    if (near) b.mat('black').at({ x, y, z: z + 0.111 }, (c) => c.box(0.026, 0.09, 0.002, { y: -0.045 }));
  });
  b.anchor('exhaust', [0.205, 0.3, 1.2], Math.PI);
}

function frameTubes(b: ModelBuilderApi): void {
  const near = b.lod === 0, o = { segments: near ? 8 : 4 }, [hy, hz] = FRAME.head, rz = FRAME.base / 2, ry = FRAME.rear.radius;
  b.mirrorX((c) => {
    c.mat('metal-painted', '#17181a').ao(0.9).tube([[0.02, hy - 0.04, hz], [0.07, 0.74, -0.08], [0.11, 0.6, 0.3], [0.13, ry, rz]], 0.022, o);
    c.tube([[0.02, hy - 0.16, hz - 0.03], [0.1, 0.45, -0.34], [0.12, 0.19, -0.22], [0.12, 0.18, 0.25], [0.13, ry, rz]], 0.022, o);
    if (near) {
      // Twin shocks, forward foot pegs, axle nuts.
      c.mat('chrome').tube([[0.14, ry + 0.02, rz - 0.02], [0.14, 0.62, rz - 0.22]], 0.021, o);
      c.mat('chrome').tube([[0.1, 0.24, -0.36], [0.2, 0.27, -0.42]], 0.012, o).mat('rubber').tube([[0.2, 0.27, -0.42], [0.31, 0.27, -0.42]], 0.022, o);
      c.mat('chrome').at({ x: 0.135, y: ry, z: rz, rz: -Math.PI / 2 }, (d) => d.cylinder(0.035, 0.02, { segments: 12 }));
    }
  });
  if (near) b.mat('iron-black').box(0.035, 0.012, 0.66, { x: -0.13, y: 0.415, z: 0.56 }).box(0.035, 0.012, 0.66, { x: -0.13, y: 0.235, z: 0.56 }).mat('steel').at({ x: -0.12, y: ry, z: rz, rz: -Math.PI / 2 }, (c) => c.cylinder(0.11, 0.012, { segments: 24 }));
}

/** Flame tongues licking back along the tank, on both sides. */
function flames(b: ModelBuilderApi): void {
  if (!b.detail) return;
  const tongue: Vec2[] = [[-0.335, 0.83], [-0.29, 0.885], [-0.16, 0.9], [-0.22, 0.865], [-0.04, 0.855], [-0.19, 0.83], [-0.11, 0.8], [-0.25, 0.795]];
  b.mirrorX((c) => {
    c.mat('metal-painted', '#e8590c').ao(1).at({ x: 0.137 }, (d) => slab(d, tongue, 0.012));
    c.mat('metal-painted', '#f7c325').at({ x: 0.144 }, (d) => slab(d, tongue.map(([z, y]): Vec2 => [-0.3 + (z + 0.3) * 0.62, 0.845 + (y - 0.845) * 0.55]), 0.004));
  });
}

function bodywork(b: ModelBuilderApi): void {
  const near = b.lod === 0, rz = FRAME.base / 2, o = { segments: near ? 8 : 4 };
  // Peanut tank that falls towards the low seat.
  b.mat('paint').ao(1);
  pod(b, [
    { at: -0.42, y: 0.855, w: 0.09, h: 0.08, n: 2.2 }, { at: -0.33, y: 0.86, w: 0.25, h: 0.19, n: 2.2 }, { at: -0.19, y: 0.845, w: 0.28, h: 0.19, n: 2.2 },
    { at: 0.0, y: 0.79, w: 0.2, h: 0.14, n: 2.3 }, { at: 0.12, y: 0.73, w: 0.11, h: 0.07, n: 2.4 },
  ], { segments: 22 });
  if (b.lod < 2) b.mat('chrome').cylinder(0.04, 0.022, { y: 0.945, z: -0.25, segments: near ? 16 : 6 });
  flames(b);
  // Stepped seat: low for the rider, a small pad behind.
  bikeSeat(b, [[0.06, 0.73, 0.13], [0.18, 0.69, 0.25], [0.36, 0.675, 0.31], [0.47, 0.72, 0.26], [0.52, 0.775, 0.18]], 0.085);
  if (b.lod < 2) bikeSeat(b, [[0.55, 0.77, 0.15], [0.63, 0.8, 0.18], [0.8, 0.785, 0.14]], 0.065);
  // Bobbed fender hugging the fat tyre.
  mudguard(b, FRAME, 'rear', 0.85, 2.55, { gap: 0.04, width: 0.23 });
  if (b.lod === 2) return;
  b.mirrorX((c) => c.mat('chrome').ao(1).tube([[0.115, 0.62, rz - 0.18], [0.085, 1.0, rz + 0.02], [0.05, 1.14, rz + 0.04]], 0.012, o));
  b.mat('chrome').tube([[-0.05, 1.14, rz + 0.04], [0.05, 1.14, rz + 0.04]], 0.012, o);
  b.mat('leather').ao(1).at({ y: 1.0, z: rz + 0.015, rx: 0.12 }, (c) => c.box(0.15, 0.12, 0.05, { bevel: near ? 0.02 : 0 }));
}

function draw(b: ModelBuilderApi): void {
  const rz = FRAME.base / 2;
  bikeWheel(b, FRAME, 'rear', 'wire', { color: '#d8dade', disc: 0.12 });
  front(b);
  frameTubes(b);
  engine(b);
  pipes(b);
  bodywork(b);
  bikeTail(b, [0, 0.6, rz + 0.335], plateNumber(b), { w: 0.1, h: 0.05, drop: 0.14 });
  if (b.lod < 2) b.mirrorX((c) => c.mat('chrome').tube([[0.03, 0.66, rz + 0.3], [0.15, 0.66, rz + 0.31]], 0.008, { segments: 5 }).mat('indicator', '#d9812a').at({ x: 0.16, y: 0.66, z: rz + 0.31 }, (d) => d.box(0.04, 0.036, 0.05, { y: -0.018, bevel: b.lod === 0 ? 0.012 : 0 })));
}

export default bikeDef(manifest, FRAME, {
  mass: 400, power: 62, speed: 175, sound: { engine: 'moto', horn: 'scooter' }, seat: [0.69, 0.33], pillion: [0.8, 0.68],
  physics: { redlineRpm: 5800, gears: [2.8, 1.9, 1.4, 1.15, 0.95], maxSteerDeg: 32 },
  build: draw,
});
