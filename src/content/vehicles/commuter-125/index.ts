import type { ModelBuilderApi, Vec3 } from '@contracts';
import {
  bikeDef, bikeIndicators, bikeLamp, bikeSeat, bikeTail, bikeWheel, forkLegs, handlebar, mudguard, onFork, plateNumber, pod, slab,
  turning, type BikeFrame,
} from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };
import { load, LOADS } from './loads.ts';

/** 2.75-18 front, 3.00-17 rear, 1280 mm wheelbase. */
const FRAME: BikeFrame = { base: 1.29, front: { radius: 0.3, width: 0.075 }, rear: { radius: 0.3, width: 0.095 }, rake: 0.45, head: [0.86, -0.33] };

function front(b: ModelBuilderApi): void {
  const f = FRAME, near = b.lod === 0, [hy] = f.head;
  turning(b, f, (c) => {
    bikeWheel(c, f, 'front', 'wire', { color: '#cfd2d6', disc: 0.085 });
    forkLegs(c, f, { x: 0.075, top: hy + 0.05, r: 0.019, material: 'steel', lower: 0.17 });
    if (near) c.mirrorX((d) => d.mat('rubber').ao(1).tube([onFork(f, 0.48, 0, 0.075), onFork(f, 0.64, 0, 0.075)], 0.026, { segments: 9 }));
    mudguard(c, f, 'front', 0.6, 2.5, { gap: 0.025, width: 0.11 });
    const [, y, z] = onFork(f, hy + 0.08);
    handlebar(c, [0, y + 0.04, z], 0.36, { rise: 0.06, back: 0.1, mirrors: 'round', material: 'chrome' });
    const [, ly, lz] = onFork(f, hy - 0.03, 0.14);
    if (b.lod < 2) c.mat('paint').ao(1).at({ y: ly, z: lz + 0.08 }, (d) => d.box(0.19, 0.075, 0.09, { y: -0.04, bevel: near ? 0.025 : 0 }));
    bikeLamp(c, [0, ly, lz], 0.16, 0.15, { shell: 'chrome' });
    if (near) c.at({ y: ly + 0.115, z: lz + 0.08, rx: 0.7 }, (d) => d.mat('chrome').cylinder(0.052, 0.045, { segments: 18 }).mat('white', '#f2efe4').cylinder(0.043, 0.002, { y: 0.045, segments: 18 }).mat('black').box(0.004, 0.002, 0.036, { y: 0.047, z: -0.012 }));
    bikeIndicators(c, 0.16, ly - 0.005, lz + 0.09);
  });
}

function chassis(b: ModelBuilderApi): void {
  const near = b.lod === 0, o = { segments: near ? 9 : 4 }, [hy, hz] = FRAME.head, rz = FRAME.base / 2, ry = FRAME.rear.radius;
  b.mirrorX((c) => {
    c.mat('metal-painted', '#1b1c1e').ao(0.9).tube([[0.02, hy - 0.04, hz], [0.09, 0.66, -0.04], [0.1, 0.62, 0.44], [0.085, 0.66, rz + 0.04]], 0.02, o);
    if (b.lod === 2) return;
    c.tube([[0.02, hy - 0.14, hz - 0.02], [0.07, 0.42, -0.27], [0.09, 0.24, -0.14], [0.09, 0.26, 0.17], [0.1, 0.62, 0.18]], 0.017, o);
    c.tube([[0.09, ry + 0.06, 0.16], [0.085, ry, rz]], 0.022, o);
    // Chrome twin shocks with black springs.
    c.mat('chrome').ao(1).tube([[0.115, ry + 0.02, rz - 0.02], [0.115, 0.66, rz - 0.12]], 0.026, o);
    if (near) c.mat('iron-black').tube(Array.from({ length: 57 }, (_, i): Vec3 => [0.115 + Math.cos(i * 0.9) * 0.031, ry + 0.06 + i * 0.0047, rz - 0.028 - i * 0.00128 + Math.sin(i * 0.9) * 0.031]), 0.006, { segments: 4 });
  });
  // Air cooled single with fins, chrome side covers.
  b.mat('metal-painted', '#8d9196').ao(0.8);
  pod(b, [{ at: -0.17, y: 0.33, w: 0.14, h: 0.14, n: 3 }, { at: -0.05, y: 0.34, w: 0.2, h: 0.21, n: 2.6 }, { at: 0.13, y: 0.33, w: 0.15, h: 0.16, n: 3 }], { segments: 14 });
  b.at({ y: 0.4, z: -0.11, rx: -0.55 }, (c) => {
    c.mat('metal-painted', '#5d6166').box(0.13, 0.19, 0.12, { y: 0.02 });
    if (near) for (let i = 0; i < 7; i++) c.mat('metal-painted', '#a9adb2').box(0.19 - i * 0.004, 0.007, 0.18 - i * 0.004, { y: 0.045 + i * 0.022 });
    c.mat('metal-painted', '#a9adb2').box(0.14, 0.04, 0.13, { y: 0.2, bevel: near ? 0.012 : 0 });
  });
  if (b.lod === 2) return;
  b.mirrorX((c, side) => c.mat('chrome').ao(1).at({ x: 0.1, y: 0.33, z: -0.02, rz: -Math.PI / 2 }, (d) => d.lathe([[side > 0 ? 0.09 : 0.075, 0], [0.072, 0.025], [0.04, 0.035], [0, 0.035]], { segments: near ? 22 : 8, caps: false })));
  // Chrome exhaust low on the right.
  b.mat('chrome').tube([[0.05, 0.47, -0.2], [0.1, 0.38, -0.29], [0.13, 0.22, -0.2], [0.15, 0.2, 0.05], [0.16, 0.24, 0.3]], 0.021, { segments: near ? 10 : 4 });
  b.tube([[0.16, 0.24, 0.28], [0.17, 0.27, 0.45], [0.18, 0.32, 0.86]], 0.043, { segments: near ? 16 : 5 });
  b.mat('black').tube([[0.18, 0.32, 0.86], [0.182, 0.33, 0.89]], 0.02, { segments: near ? 10 : 4 });
  b.anchor('exhaust', [0.182, 0.33, 0.89], Math.PI);
  // Chain case on the left, foot pegs, kick starter, centre stand.
  b.mat('metal-painted', '#1b1c1e').at({ x: -0.105 }, (c) => slab(c, [[0.04, 0.34], [0.12, 0.41], [rz, ry + 0.07], [rz + 0.07, ry], [rz, ry - 0.07], [0.12, 0.27], [0.04, 0.31]], 0.03, 0.01));
  if (!near) return;
  b.mirrorX((c) => c.mat('iron-black').tube([[0.09, 0.26, -0.05], [0.16, 0.27, -0.08]], 0.011, { segments: 6 }).mat('rubber').tube([[0.16, 0.27, -0.08], [0.27, 0.27, -0.08]], 0.019, { segments: 10 }).mat('iron-black').tube([[0.07, 0.24, 0.12], [0.15, 0.05, 0.2], [0.19, 0.045, 0.2]], 0.011, { segments: 6 }));
  b.mat('chrome').tube([[0.13, 0.33, 0.06], [0.19, 0.36, 0.08], [0.19, 0.46, 0.14], [0.24, 0.46, 0.14]], 0.011, { segments: 6 });
  // Crash bar in front of the engine: every delivery rider has one.
  b.tube([[-0.04, 0.6, -0.3], [-0.24, 0.5, -0.32], [-0.25, 0.3, -0.25], [-0.1, 0.24, -0.2], [0.1, 0.24, -0.2], [0.25, 0.3, -0.25], [0.24, 0.5, -0.32], [0.04, 0.6, -0.3]], 0.014, { segments: 8, elbow: 0.05 });
}

function bodywork(b: ModelBuilderApi): void {
  const near = b.lod === 0, rz = FRAME.base / 2;
  b.mat('paint').ao(1);
  pod(b, [{ at: -0.3, y: 0.79, w: 0.11, h: 0.11, n: 2.4 }, { at: -0.21, y: 0.805, w: 0.25, h: 0.2, n: 2.4 }, { at: -0.07, y: 0.8, w: 0.26, h: 0.19, n: 2.6 }, { at: 0.06, y: 0.76, w: 0.15, h: 0.11, n: 2.8 }], { segments: 22 });
  // Side cover and tail cowl.
  b.mirrorX((c) => c.mat('paint').ao(1).at({ x: 0.108 }, (d) => slab(d, [[-0.01, 0.69], [0.3, 0.72], [0.22, 0.56], [0.06, 0.48], [-0.02, 0.56]], 0.03, 0.012)));
  pod(b, [{ at: 0.34, y: 0.69, w: 0.22, h: 0.09, n: 3 }, { at: 0.6, y: 0.7, w: 0.2, h: 0.09, n: 3 }, { at: rz + 0.19, y: 0.7, w: 0.11, h: 0.055, n: 3 }], { segments: 16 });
  if (near) {
    b.mat('chrome').cylinder(0.035, 0.016, { y: 0.897, z: -0.16, segments: 16 });
    // Knee pads and the two pinstripes of the tank.
    b.mirrorX((c) => {
      c.mat('rubber').ao(1).at({ x: 0.122, y: 0.77, z: -0.055 }, (d) => d.box(0.018, 0.075, 0.11, { y: -0.04, bevel: 0.008 }));
      c.mat('white', '#f3f3ee').tube([[0.085, 0.84, -0.27], [0.127, 0.835, -0.19], [0.129, 0.835, -0.09], [0.098, 0.805, 0.02]], 0.0055, { segments: 5 }).mat('gold').tube([[0.092, 0.82, -0.27], [0.131, 0.81, -0.19], [0.133, 0.81, -0.09], [0.1, 0.785, 0.02]], 0.0035, { segments: 4 });
      c.mat('chrome').at({ x: 0.126, y: 0.62, z: 0.13, rz: -Math.PI / 2 }, (d) => d.cylinder(0.034, 0.008, { segments: 14 }));
    });
  }
  bikeSeat(b, [[0.02, 0.775, 0.14], [0.1, 0.77, 0.22], [0.3, 0.765, 0.23], [0.5, 0.775, 0.21], [0.57, 0.77, 0.14]], 0.08);
  mudguard(b, FRAME, 'rear', 0.75, 2.75, { gap: 0.035, width: 0.135 });
  if (b.lod < 2) b.mat('rubber').box(0.15, 0.15, 0.01, { y: 0.27, z: rz + 0.325 });
}

function draw(b: ModelBuilderApi, livery: string | undefined, seed: number): void {
  bikeWheel(b, FRAME, 'rear', 'wire', { color: '#cfd2d6', disc: 0.085 });
  front(b);
  chassis(b);
  bodywork(b);
  bikeTail(b, [0, 0.685, FRAME.base / 2 + 0.29], plateNumber(b), { w: 0.11, drop: 0.16 });
  load(b, livery ?? LOADS[Math.abs(seed) % LOADS.length]!);
}

export default bikeDef(manifest, FRAME, {
  mass: 190, power: 8, speed: 95, sound: { engine: 'moto', horn: 'scooter' }, seat: [0.775, 0.28], pillion: [0.78, 0.48],
  build: draw,
});
