import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import {
  bikeDef, bikeSeat, bikeTail, bikeWheel, forkLegs, handlebar, lettering, mudguard, onFork, plateNumber, pod, slab,
  turning, type BikeFrame,
} from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** 120/70 and 190/55 on 17 inch rims, 1405 mm wheelbase, 24 degrees of rake. */
const FRAME: BikeFrame = { base: 1.405, front: { radius: 0.3, width: 0.12 }, rear: { radius: 0.315, width: 0.19 }, rake: 0.42, head: [0.86, -0.405] };

/** Side view of one fairing flank: nose, tank line, cut-out for the frame, belly, arch around the front wheel. */
const FLANK: Vec2[] = [[-0.82, 0.77], [-0.66, 0.93], [-0.4, 0.92], [-0.17, 0.8], [-0.2, 0.66], [0.0, 0.5], [0.14, 0.27], [0.08, 0.17], [-0.24, 0.17], [-0.34, 0.27], [-0.41, 0.47], [-0.53, 0.6], [-0.7, 0.67]];

/** Plate that lies on the flank: a slab of the side view, `x` metres from the middle, on both sides. */
function flanks(b: ModelBuilderApi, material: string, tint: string | undefined, x: number, outline: readonly Vec2[], thick = 0.016): void {
  b.mirrorX((c) => c.mat(material, tint).ao(1).at({ x }, (d) => slab(d, outline, thick, 0.005)));
}

function front(b: ModelBuilderApi): void {
  const f = FRAME, near = b.lod === 0;
  turning(b, f, (c) => {
    bikeWheel(c, f, 'front', 'cast', { color: '#232528', disc: 0.16 });
    forkLegs(c, f, { x: 0.096, top: 0.9, r: 0.026, upside: true, material: 'gold' });
    mudguard(c, f, 'front', 0.75, 2.45, { gap: 0.015, width: 0.14 });
    if (near) c.mirrorX((d) => d.mat('steel').box(0.035, 0.1, 0.06, { x: 0.085, y: 0.36, z: -0.57, bevel: 0.01 }));
    const [, y, z] = onFork(f, 0.88);
    handlebar(c, [0, y, z], 0.32, { rise: -0.03, back: 0.09, mirrors: false });
  });
}

function fairing(b: ModelBuilderApi): void {
  const near = b.lod === 0, seg = { segments: 20 };
  // Upper cowl with the pointed nose.
  b.mat('paint').ao(1);
  pod(b, [
    { at: -0.9, y: 0.775, w: 0.05, h: 0.035, n: 2.4 }, { at: -0.85, y: 0.805, w: 0.17, h: 0.1, n: 2.6 }, { at: -0.73, y: 0.845, w: 0.29, h: 0.19, n: 2.8 },
    { at: -0.56, y: 0.85, w: 0.37, h: 0.23, n: 3 }, { at: -0.38, y: 0.83, w: 0.34, h: 0.2, n: 3 },
  ], seg);
  // Ram air intake and two slim LED eyes under the nose.
  if (b.lod < 2) {
    b.mat('black').ao(0.5);
    pod(b, [{ at: -0.875, y: 0.752, w: 0.06, h: 0.03, n: 4 }, { at: -0.8, y: 0.742, w: 0.11, h: 0.06, n: 4 }, { at: -0.66, y: 0.74, w: 0.14, h: 0.08, n: 4 }], { segments: 10 });
  }
  b.mirrorX((c) => c.mat('headlight', '#eef4ff').ao(1).at({ x: 0.082, y: 0.76, z: -0.828, ry: -0.5, rz: 0.22 }, (d) => d.box(0.1, 0.03, 0.03, { bevel: near ? 0.008 : 0 })));
  flanks(b, 'paint', undefined, 0.18, FLANK, 0.028);
  if (b.lod === 2) return;
  // Belly pan joins the flanks under the engine.
  b.mat('carbon').ao(0.8);
  pod(b, [{ at: -0.32, y: 0.24, w: 0.2, h: 0.1, n: 4 }, { at: -0.18, y: 0.215, w: 0.32, h: 0.11, n: 4 }, { at: 0.07, y: 0.215, w: 0.28, h: 0.1, n: 4 }, { at: 0.13, y: 0.24, w: 0.1, h: 0.05, n: 3 }], { segments: 12 });
  // Layers on the flank: a white blade, a black vent and the dark lower third.
  flanks(b, 'white', '#f2f3f4', 0.196, [[-0.78, 0.76], [-0.56, 0.855], [-0.3, 0.84], [-0.19, 0.78], [-0.45, 0.78]], 0.006);
  flanks(b, 'black', undefined, 0.196, [[-0.5, 0.69], [-0.27, 0.73], [-0.22, 0.65], [-0.12, 0.56], [-0.31, 0.45], [-0.4, 0.55]], 0.006);
  flanks(b, 'carbon', undefined, 0.196, [[-0.36, 0.38], [-0.1, 0.34], [0.09, 0.27], [0.07, 0.18], [-0.23, 0.18], [-0.32, 0.27]], 0.006);
  if (!near) return;
  flanks(b, 'white', '#f2f3f4', 0.198, [[-0.28, 0.45], [-0.08, 0.545], [-0.055, 0.51], [-0.25, 0.415]], 0.004);
  for (const i of [0, 1, 2]) flanks(b, 'iron-black', undefined, 0.2, [[-0.42 + i * 0.065, 0.655], [-0.39 + i * 0.065, 0.668], [-0.33 + i * 0.065, 0.57], [-0.36 + i * 0.065, 0.56]], 0.005);
  for (const side of [1, -1]) b.at({ x: side * 0.202, y: 0.787, z: -0.45, ry: -side * Math.PI / 2 }, (c) => void lettering(c.mat('black'), 'YAMURA', 0.045, { align: 'centre' }));
}

function screen(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.mat('glass', '#4b5a66').ao(1);
  // A bubble: rings of the upper half only, rising towards the rider.
  const rows: Array<readonly [z: number, y: number, w: number, h: number]> = [[-0.74, 0.925, 0.13, 0.02], [-0.66, 0.945, 0.22, 0.08], [-0.55, 0.955, 0.27, 0.15], [-0.45, 0.955, 0.25, 0.205]];
  const n = b.lod === 0 ? 10 : 5, pos: number[] = [], idx: number[] = [];
  for (const [z, y, w, h] of rows) for (let i = 0; i <= n; i++) {
    const a = (Math.PI * i) / n;
    pos.push((Math.cos(a) * w) / 2, y + Math.sin(a) ** 0.8 * h, z);
  }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) {
    const p = j * (n + 1) + i;
    idx.push(p, p + 1, p + n + 1, p + 1, p + n + 2, p + n + 1);
  }
  b.mesh(pos, idx);
  b.mirrorX((c) => {
    c.mat('black').tube([[0.15, 0.905, -0.64], [0.25, 0.975, -0.63], [0.29, 0.985, -0.625]], 0.011, { segments: 5 });
    c.at({ x: 0.305, y: 0.99, z: -0.625, ry: -0.2 }, (d) => {
      pod(d.mat('paint'), [{ at: -0.045, w: 0.03, h: 0.03 }, { at: -0.01, w: 0.11, h: 0.066, n: 3 }, { at: 0.022, w: 0.115, h: 0.068, n: 3 }], { segments: 12 });
      if (b.lod === 0) d.mat('chrome').box(0.09, 0.048, 0.004, { y: -0.024, z: 0.024 }).mat('indicator', '#d9812a').box(0.05, 0.008, 0.02, { x: 0.015, y: -0.004, z: -0.04 });
    });
  });
}

function chassis(b: ModelBuilderApi): void {
  const near = b.lod === 0, o = { segments: near ? 10 : 4 }, [, hz] = FRAME.head, rz = FRAME.base / 2, ry = FRAME.rear.radius;
  if (b.lod === 2) {
    b.mat('metal-painted', '#3a3d41').box(0.26, 0.35, 0.5, { y: 0.25, z: -0.05 });
  } else {
    // Twin spar frame of brushed aluminium and the swing arm.
    flanks(b, 'metal-painted', '#8d9298', 0.135, [[hz - 0.03, 0.93], [hz + 0.2, 0.84], [0.08, 0.62], [0.2, 0.42], [0.1, 0.33], [-0.01, 0.52], [hz - 0.02, 0.76]], 0.05);
    flanks(b, 'metal-painted', '#8d9298', 0.125, [[0.06, 0.48], [rz + 0.05, ry + 0.035], [rz + 0.05, ry - 0.035], [0.1, 0.34]], 0.042);
    b.mat('metal-painted', '#34373b').ao(0.6).box(0.24, 0.26, 0.4, { y: 0.24, z: -0.09, bevel: near ? 0.05 : 0 });
    b.at({ y: 0.45, z: -0.18, rx: -0.45 }, (c) => c.mat('metal-painted', '#5b5f65').box(0.25, 0.22, 0.17, { bevel: near ? 0.03 : 0 }));
  }
  if (!near) return;
  b.mirrorX((c) => {
    c.mat('steel').ao(1).at({ x: 0.13, y: 0.34, z: -0.04, rz: -Math.PI / 2 }, (d) => d.lathe([[0.095, 0], [0.09, 0.025], [0.055, 0.035], [0, 0.035]], { segments: 22, caps: false }));
    c.mat('iron-black').tube([[0.11, 0.4, 0.22], [0.2, 0.39, 0.23]], 0.013, { segments: 6 }).tube([[0.12, 0.4, 0.22], [0.12, 0.66, 0.34]], 0.009, o);
  });
  b.mat('steel').tube([[0, 0.42, 0.24], [0, 0.7, 0.34]], 0.028, o);
  b.mat('iron-black').tube([[-0.09, ry + 0.055, rz], [-0.09, 0.41, 0.14]], 0.008, { segments: 4 }).tube([[-0.09, ry - 0.055, rz], [-0.09, 0.3, 0.14]], 0.008, { segments: 4 });
}

function rearBody(b: ModelBuilderApi): void {
  const near = b.lod === 0, [, hz] = FRAME.head, rz = FRAME.base / 2;
  // Tank with its hump, narrow at the knees.
  b.mat('paint').ao(1);
  pod(b, [
    { at: hz + 0.04, y: 0.88, w: 0.2, h: 0.12, n: 2.6 }, { at: hz + 0.14, y: 0.91, w: 0.3, h: 0.2, n: 2.6 }, { at: hz + 0.27, y: 0.915, w: 0.33, h: 0.22, n: 2.6 },
    { at: hz + 0.42, y: 0.87, w: 0.27, h: 0.17, n: 2.8 }, { at: hz + 0.56, y: 0.815, w: 0.17, h: 0.1, n: 3 },
  ], { segments: 20 });
  if (near) {
    b.mat('black').box(0.07, 0.006, 0.18, { y: 1.022, z: hz + 0.27 }).mat('chrome').cylinder(0.035, 0.012, { y: 1.022, z: hz + 0.24, segments: 14 });
    flanks(b, 'white', '#f2f3f4', 0.163, [[hz + 0.13, 0.93], [hz + 0.28, 0.955], [hz + 0.4, 0.9], [hz + 0.24, 0.905]], 0.006);
  }
  bikeSeat(b, [[hz + 0.5, 0.835, 0.14], [hz + 0.58, 0.845, 0.23], [hz + 0.7, 0.85, 0.28], [hz + 0.78, 0.875, 0.22]], 0.075);
  // Slim tail that climbs: the rear wheel stands free below it.
  b.mat('paint');
  pod(b, [
    { at: 0.14, y: 0.76, w: 0.21, h: 0.1, n: 3 }, { at: 0.4, y: 0.835, w: 0.24, h: 0.14, n: 3 }, { at: 0.6, y: 0.885, w: 0.2, h: 0.12, n: 3 },
    { at: 0.76, y: 0.93, w: 0.11, h: 0.075, n: 3 }, { at: 0.85, y: 0.95, w: 0.03, h: 0.025, n: 3 },
  ], { segments: 18 });
  bikeSeat(b, [[0.38, 0.945, 0.12], [0.47, 0.955, 0.16], [0.62, 0.975, 0.13], [0.68, 0.975, 0.08]], 0.05);
  if (b.lod < 2) {
    flanks(b, 'white', '#f2f3f4', 0.104, [[0.36, 0.815], [0.66, 0.91], [0.73, 0.925], [0.47, 0.875]], 0.012);
    b.mat('black').ao(0.6);
    pod(b, [{ at: 0.18, y: 0.69, w: 0.16, h: 0.08, n: 4 }, { at: 0.5, y: 0.775, w: 0.17, h: 0.07, n: 4 }, { at: 0.78, y: 0.895, w: 0.04, h: 0.03 }], { segments: 10 });
    mudguard(b, FRAME, 'rear', 1.25, 2.5, { material: 'carbon', gap: 0.03, width: 0.17 });
  }
  // Short titanium silencer on the right.
  const can: Vec3[] = [[0.12, 0.27, 0.1], [0.17, 0.33, 0.3], [0.19, 0.5, 0.64]];
  b.mat('steel', '#6d6a66').ao(1).tube([can[0]!, can[1]!], 0.032, { segments: near ? 8 : 4 }).tube([can[1]!, can[2]!], 0.062, { segments: near ? 14 : 5 });
  if (near) b.mat('carbon').tube([[0.188, 0.485, 0.61], [0.194, 0.525, 0.685]], 0.066, { segments: 14 }).mat('black').tube([[0.193, 0.52, 0.675], [0.197, 0.545, 0.72]], 0.03, { segments: 8 });
  b.anchor('exhaust', [0.197, 0.545, 0.72], Math.PI);
  bikeTail(b, [0, 0.915, 0.845], plateNumber(b), { w: 0.09, h: 0.03, drop: 0.24 });
  if (b.lod < 2) b.mirrorX((c) => c.mat('black').tube([[0.02, 0.73, rz + 0.11], [0.12, 0.73, rz + 0.13]], 0.007, { segments: 4 }).mat('indicator', '#d9812a').at({ x: 0.13, y: 0.73, z: rz + 0.13 }, (d) => d.box(0.045, 0.024, 0.035, { y: -0.012, bevel: near ? 0.008 : 0 })));
}

/** Everything a rider's mechanic looks at: chain, header pipes, radiator, rearsets, calipers, dashboard. */
function mechanics(b: ModelBuilderApi): void {
  if (!b.detail) return;
  const [hy, hz] = FRAME.head, rz = FRAME.base / 2, ry = FRAME.rear.radius;
  // Chain: links along both runs and round the rear sprocket.
  b.mat('iron-black').ao(0.9);
  for (let i = 0; i <= 26; i++) for (const s of [1, -1]) b.box(0.014, 0.014, 0.017, { x: -0.09, y: ry + (s * 0.056 * (26 - i)) / 26 + (s * 0.028 * i) / 26 + (s > 0 ? 0.02 * (i / 26) : 0.05 * (i / 26)), z: rz - (i * (rz - 0.14)) / 26 });
  b.mat('steel').at({ x: -0.078, y: ry, z: rz, rz: -Math.PI / 2 }, (c) => c.ring(28, 0.074, (d) => d.box(0.009, 0.006, 0.014), {}).torus(0.066, 0.007, { segments: 26 }));
  // Four headers sweep down under the engine.
  for (const x of [-0.09, -0.03, 0.03, 0.09]) b.mat('steel', '#a89a82').tube([[x, 0.5, -0.24], [x, 0.43, -0.34], [x, 0.29, -0.33], [x * 0.8, 0.17, -0.19], [0.09 + x * 0.25, 0.17, 0.05]], 0.019, { segments: 8 });
  // Radiator behind the front wheel.
  b.mat('black').ao(0.5).at({ y: 0.5, z: -0.335, rx: -0.25 }, (c) => c.box(0.3, 0.24, 0.035).mat('steel').lattice(0.27, 0.21, { pattern: 'grid', step: 0.022, bar: 0.004, depth: 0.004, z: -0.02, y: 0.015 }));
  b.mirrorX((c) => {
    // Rearsets, fairing screws and brake discs' calipers.
    c.mat('iron-black').ao(1).tube([[0.11, 0.42, 0.18], [0.19, 0.4, 0.24]], 0.011, { segments: 6 }).tube([[0.19, 0.4, 0.24], [0.265, 0.4, 0.24]], 0.015, { segments: 10 });
    c.mat('metal-painted', '#8d9298').at({ x: 0.15, y: 0.45, z: 0.2, rz: -Math.PI / 2 }, (d) => d.cylinder(0.045, 0.012, { segments: 14 }));
    for (const [y, z] of [[0.74, -0.74], [0.89, -0.4], [0.2, -0.2], [0.2, 0.05], [0.5, -0.42]] as const) c.mat('steel').at({ x: 0.192, y, z, rz: -Math.PI / 2 }, (d) => d.cylinder(0.011, 0.012, { segments: 8 }));
    c.mat('metal-painted', '#c6a047').box(0.04, 0.085, 0.055, { x: 0.075, y: 0.335, z: -0.575, bevel: 0.012 });
    c.mat('black').tube([[0.075, 0.42, -0.57], [0.11, 0.62, -0.58], [0.07, 0.83, -0.46], [0.03, 0.9, -0.42]], 0.006, { segments: 5 });
    c.mat('chrome').at({ x: 0.096, y: 0.3, z: -rz, rz: -Math.PI / 2 }, (d) => d.cylinder(0.024, 0.03, { segments: 12 }));
  });
  b.at({ y: hy + 0.11, z: hz - 0.09, rx: 0.75 }, (c) => c.mat('black').box(0.15, 0.03, 0.09, { bevel: 0.01 }).mat('window', '#16344c').box(0.1, 0.004, 0.06, { y: 0.03 }).mat('led-white').box(0.05, 0.002, 0.012, { y: 0.034, z: 0.005 }));
}

function draw(b: ModelBuilderApi): void {
  bikeWheel(b, FRAME, 'rear', 'cast', { color: '#232528', disc: 0.11 });
  front(b);
  fairing(b);
  screen(b);
  chassis(b);
  rearBody(b);
  mechanics(b);
}

export default bikeDef(manifest, FRAME, {
  mass: 275, power: 140, speed: 299, sound: { engine: 'moto', horn: 'scooter' }, seat: [0.86, 0.22], pillion: [0.975, 0.55],
  physics: { redlineRpm: 14500, gears: [2.6, 2.05, 1.7, 1.45, 1.27, 1.15], grip: 1.3, downforce: 120 },
  build: draw,
});
