import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import {
  bikeDef, bikeSeat, frontAxle, handlebar, lettering, onFork, rearAxle, slab, turning, type BikeFrame,
} from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };
import { wheel29 } from './wheel.ts';

/** 29 inch wheels with 2.3 inch tyres, 1160 mm wheelbase. */
const FRAME: BikeFrame = { base: 1.16, front: { radius: 0.37, width: 0.06 }, rear: { radius: 0.37, width: 0.06 }, rake: 0.37, head: [0.82, -0.37] };
const BOTTOM: Vec3 = [0, 0.33, 0.1];

function front(b: ModelBuilderApi): void {
  const f = FRAME, near = b.lod === 0, [hy] = f.head, o = { segments: near ? 12 : 4 };
  turning(b, f, (c) => {
    wheel29(c, 'wheel.f', frontAxle(f), f.front, false);
    // Suspension fork: dark lowers, polished stanchions, one crown and a brace.
    const [, ay, az] = frontAxle(f), along = (y: number, x: number): Vec3 => [x, y, az + (y - ay) * Math.tan(f.rake)];
    c.mirrorX((d) => {
      d.mat('metal-painted', '#1d1e20').ao(1).tube([along(ay - 0.015, 0.062), along(0.57, 0.062)], 0.024, o);
      if (b.lod < 2) d.mat('chrome').tube([along(0.57, 0.062), along(0.73, 0.062)], 0.016, o);
    });
    if (b.lod < 2) c.mat('metal-painted', '#1d1e20').tube([along(0.55, -0.062), [0, 0.6, along(0.55, 0)[2] - 0.06], along(0.55, 0.062)], 0.011, { segments: 6 }).box(0.17, 0.045, 0.07, { y: 0.715, z: along(0.737, 0)[2] });
    c.tube([along(0.73, 0), onFork(f, hy + 0.1)], 0.02, o);
    const [, y, z] = onFork(f, 0.985);
    c.mat('metal-painted', '#1d1e20').tube([onFork(f, hy + 0.08), [0, y, z], [0, y + 0.005, z - 0.06]], 0.019, o);
    handlebar(c, [0, y + 0.005, z - 0.06], 0.37, { rise: 0.012, back: 0.07, levers: true });
    if (near) {
      c.mirrorX((d) => d.mat('black').tube([[0.2, y + 0.01, z - 0.05], [0.12, y - 0.06, z - 0.15], [0.03, 0.82, -0.53], [0.075, 0.6, -0.6]], 0.004, { segments: 4 }));
      c.mat('steel').box(0.03, 0.08, 0.05, { x: -0.052, y: ay + 0.04, z: az + 0.07, bevel: 0.01 });
    }
  });
}

function frame(b: ModelBuilderApi): void {
  const f = FRAME, near = b.lod === 0, o = { segments: near ? 14 : 4 }, thin = { segments: near ? 9 : 3 }, rz = f.base / 2, ry = f.rear.radius;
  const headLow = onFork(f, 0.74), headTop = onFork(f, f.head[0] + 0.07), saddleJoin: Vec3 = [0, 0.73, 0.215];
  b.mat('paint').ao(1).tube([headLow, headTop], 0.03, o);
  b.tube([onFork(f, 0.855), saddleJoin], 0.022, o);
  b.tube([onFork(f, 0.775), [0, 0.6, -0.2], BOTTOM], 0.033, o);
  b.tube([BOTTOM, [0, 0.79, 0.232]], 0.024, o);
  b.mirrorX((c) => c.mat('paint').tube([BOTTOM, [0.04, 0.32, 0.22], [0.072, ry, rz]], 0.014, thin).tube([[0.016, 0.72, 0.215], [0.072, ry, rz]], 0.011, thin));
  if (near) for (const side of [1, -1]) b.at({ x: side * 0.034, y: 0.648, z: -0.228, ry: -side * Math.PI / 2 }, (c) => c.at({ rz: side * 0.7 }, (d) => void lettering(d.mat('white'), 'DORUK', 0.042, { align: 'centre' })));
  b.mat('steel').tube([[0, 0.77, 0.227], [0, 0.93, 0.262]], 0.014, thin);
  bikeSeat(b, [[0.13, 0.948, 0.035], [0.22, 0.952, 0.06], [0.31, 0.962, 0.14], [0.38, 0.967, 0.11]], 0.042);
  if (b.lod === 2) return;
  // Bottle in its cage.
  b.at({ y: 0.47, z: -0.035, rx: -0.78 }, (c) => c.mat('plastic', '#dfe6ea').ao(1).cylinder(0.035, 0.16, { segments: near ? 14 : 6 }).mat('plastic', '#1b6fd1').cylinder(0.02, 0.035, { y: 0.16, segments: 8 }));
}

/** Chain ring, cranks, cassette, derailleur and chain. */
function drive(b: ModelBuilderApi): void {
  const near = b.lod === 0, rz = FRAME.base / 2, ry = FRAME.rear.radius;
  if (b.lod === 2) return;
  const crank = (c: ModelBuilderApi): void => {
    c.mat('iron-black').ao(1).at({ x: 0.055, rz: -Math.PI / 2 }, (d) => d.ring(near ? 32 : 10, 0.082, (e) => e.box(0.012, 0.005, 0.012), {}).torus(0.075, 0.008, { segments: near ? 30 : 8 }));
    for (let i = 0; i < 4; i++) c.at({ x: 0.052, rx: i * (Math.PI / 2) + 0.4 }, (d) => d.box(0.006, 0.075, 0.016));
    for (const s of [-1, 1]) {
      c.mat('metal-painted', '#1d1e20').box(0.018, 0.17, 0.028, { x: s * 0.085, y: s > 0 ? 0 : -0.17 });
      c.mat('metal-painted', '#2b2d30').box(0.09, 0.02, 0.085, { x: s * 0.14, y: s * 0.17 - 0.01 });
      if (near) c.mat('steel').ring(1, 0, (d) => {
        for (const z of [-0.035, 0, 0.035]) d.box(0.08, 0.028, 0.006, { x: s * 0.14, y: s * 0.17 - 0.014, z });
      });
    }
  };
  if (near) b.node('crank', BOTTOM, crank);
  else b.at(...BOTTOM, crank);
  b.mat('steel').ao(1);
  const cogs = near ? 7 : 2;
  for (let i = 0; i < cogs; i++) b.at({ x: 0.036 + i * (0.028 / cogs), y: ry, z: rz, rz: -Math.PI / 2 }, (c) => c.cylinder(0.075 - i * (0.048 / cogs), 0.0025, { segments: near ? 26 : 10 }));
  b.mat('iron-black');
  b.tube([[0.055, BOTTOM[1] + 0.083, BOTTOM[2]], [0.052, ry + 0.06, rz]], 0.0045, { segments: 4 });
  b.tube([[0.055, BOTTOM[1] - 0.083, BOTTOM[2]], [0.052, ry - 0.155, rz - 0.04], [0.052, ry - 0.075, rz + 0.02]], 0.0045, { segments: 4 });
  // Rear derailleur with its two jockey wheels.
  const arm: Vec2[] = [[rz - 0.065, ry - 0.15], [rz - 0.04, ry - 0.175], [rz + 0.035, ry - 0.07], [rz + 0.015, ry - 0.02], [rz - 0.015, ry - 0.04]];
  b.mat('metal-painted', '#1d1e20').at({ x: 0.064 }, (c) => slab(c, arm, 0.016, 0.004));
  if (near) for (const [y, z] of [[ry - 0.155, rz - 0.04], [ry - 0.075, rz + 0.02]] as const) b.mat('plastic', '#3a3c40').at({ x: 0.046, y, z, rz: -Math.PI / 2 }, (c) => c.cylinder(0.022, 0.008, { segments: 12 }));
}

function draw(b: ModelBuilderApi): void {
  wheel29(b, 'wheel.r', rearAxle(FRAME), FRAME.rear, true);
  front(b);
  frame(b);
  drive(b);
}

export default bikeDef(manifest, FRAME, {
  mass: 92, power: 0.35, speed: 36, sound: { engine: 'none', horn: 'none' }, seat: [0.955, 0.27], build: draw,
  physics: { grip: 1.35, brakeForce: 1400, centreOfMass: [0, 0.55, 0.08], drift: 0.35, suspension: { hz: 2.4, damping: 0.55, travel: 0.1 } },
});
