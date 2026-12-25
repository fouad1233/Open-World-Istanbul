import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import {
  bikeDef, bikeLamp, bikeSeat, bikeWheel, handlebar, lettering, mudguard, onFork, slab, turning, type BikeFrame,
} from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** 26 inch wheels, long upright frame. */
const FRAME: BikeFrame = { base: 1.14, front: { radius: 0.33, width: 0.045 }, rear: { radius: 0.33, width: 0.045 }, rake: 0.33, head: [0.78, -0.375] };
const BOTTOM: Vec3 = [0, 0.29, 0.07];
const WHITE = '#f2f3f0';

/** Open wire basket on the front carrier. */
function basket(b: ModelBuilderApi, z: number): void {
  if (b.lod === 2) return void b.mat('iron-black').box(0.32, 0.2, 0.24, { y: 0.78, z });
  const y = 0.78, h = 0.21, o = { segments: b.lod === 0 ? 5 : 3 };
  const ring = (w: number, d: number, up: number): Vec3[] => [[-w, y + up, z - d], [w, y + up, z - d], [w, y + up, z + d], [-w, y + up, z + d]];
  b.mat('iron-black').ao(1);
  for (const [w, d, up] of [[0.13, 0.09, 0], [0.147, 0.105, 0.07], [0.163, 0.12, 0.14], [0.18, 0.135, h]] as const) b.tube(ring(w, d, up), up === h ? 0.009 : 0.0045, { ...o, closed: true });
  if (b.lod > 0) return void b.box(0.26, 0.01, 0.18, { y, z });
  b.mirrorX((c) => {
    for (let i = 0; i <= 4; i++) c.tube([[0.13, y, z - 0.09 + i * 0.045], [0.18, y + h, z - 0.135 + i * 0.0675]], 0.0035, o);
  });
  for (let i = 1; i < 6; i++) {
    const x = -0.13 + i * (0.26 / 6), top = x * 1.38;
    for (const s of [-1, 1]) b.tube([[x, y, z + s * 0.09], [top, y + h, z + s * 0.135]], 0.0035, o);
    b.tube([[x, y, z - 0.09], [x, y, z + 0.09]], 0.0035, o);
  }
}

function front(b: ModelBuilderApi): void {
  const f = FRAME, near = b.lod === 0, [hy] = f.head, o = { segments: near ? 9 : 4 };
  turning(b, f, (c) => {
    bikeWheel(c, f, 'front', 'wire', { color: '#c3c6ca', wall: '#1d1d1f' });
    c.mirrorX((d) => d.mat('paint').ao(1).tube([[0.02, 0.69, onFork(f, 0.69)[2]], [0.04, 0.62, onFork(f, 0.62)[2] - 0.01], [0.044, f.front.radius, -f.base / 2]], 0.015, o));
    c.mat('paint').tube([onFork(f, 0.66), onFork(f, hy + 0.1)], 0.026, o);
    mudguard(c, f, 'front', 0.55, 3.0, { width: 0.075, gap: 0.018 });
    const [, y, z] = onFork(f, 0.99);
    c.mat('steel').tube([onFork(f, hy + 0.08), [0, y, z], [0, y + 0.015, z - 0.035]], 0.016, o);
    handlebar(c, [0, y + 0.015, z - 0.035], 0.3, { rise: 0.065, back: 0.19, material: 'steel', levers: true });
    if (near) c.mat('chrome').sphere(0.024, { x: -0.11, y: y + 0.035, z: z - 0.01, segments: 10, squash: 0.7 });
    basket(c, -0.6);
    if (b.lod < 2) c.mat('iron-black').tube([onFork(f, 0.82), [0, 0.775, -0.58]], 0.011, { segments: 6 });
    if (b.lod < 2) bikeLamp(c, [0, 0.725, -0.69], 0.07, 0.07, { shell: 'paint' });
  });
}

function frame(b: ModelBuilderApi): void {
  const f = FRAME, near = b.lod === 0, o = { segments: near ? 12 : 4 }, rz = f.base / 2, ry = f.rear.radius, low = onFork(f, 0.62), top = onFork(f, f.head[0] + 0.04);
  b.mat('paint').ao(1).tube([low, top], 0.03, o);
  // The low, fat step-through tube that every hire bike has.
  b.tube([onFork(f, 0.69), [0, 0.45, -0.24], [0, 0.31, -0.08], BOTTOM], 0.038, { ...o, elbow: 0.12 });
  b.tube([BOTTOM, [0, 0.78, 0.22]], 0.026, o);
  b.mirrorX((c) => c.mat('paint').tube([BOTTOM, [0.055, ry, rz]], 0.013, { segments: near ? 7 : 3 }).tube([[0.018, 0.65, 0.19], [0.055, ry, rz]], 0.012, { segments: near ? 7 : 3 }));
  b.mat('steel').tube([[0, 0.74, 0.21], [0, 0.89, 0.245]], 0.015, o);
  bikeSeat(b, [[0.11, 0.928, 0.04], [0.19, 0.932, 0.07], [0.29, 0.945, 0.19], [0.36, 0.95, 0.13]], 0.06);
}

/** Crank with its two pedals, chain case and the guard over the rear wheel. */
function drive(b: ModelBuilderApi): void {
  const near = b.lod === 0, rz = FRAME.base / 2, ry = FRAME.rear.radius;
  if (b.lod === 2) return;
  const crank = (c: ModelBuilderApi): void => {
    for (const s of [-1, 1]) {
      c.mat('steel').ao(1).box(0.016, 0.17, 0.024, { x: s * 0.085, y: s > 0 ? 0 : -0.17 });
      c.mat('rubber').box(0.09, 0.024, 0.075, { x: s * 0.138, y: s * 0.17 - 0.012 });
      if (near) c.mat('plastic', '#e8920c').box(0.06, 0.012, 0.004, { x: s * 0.138, y: s * 0.17 - 0.006, z: 0.0385 });
    }
  };
  if (near) b.node('crank', BOTTOM, crank);
  else b.at(...BOTTOM, crank);
  // Closed chain case on the right: no trouser ever got caught.
  const outline: Vec2[] = [[BOTTOM[2] - 0.12, BOTTOM[1]], [BOTTOM[2] - 0.075, BOTTOM[1] + 0.1], [BOTTOM[2] + 0.04, BOTTOM[1] + 0.105], [rz, ry + 0.052], [rz + 0.052, ry], [rz, ry - 0.052], [BOTTOM[2] + 0.04, BOTTOM[1] - 0.095], [BOTTOM[2] - 0.075, BOTTOM[1] - 0.085]];
  b.mat('paint').ao(1).at({ x: 0.06 }, (c) => slab(c, outline, 0.022, 0.008));
  // Skirt guard: a half disc on both sides of the rear wheel with the service's name.
  const skirt: Vec2[] = [];
  const n = near ? 14 : 6;
  for (let i = 0; i <= n; i++) {
    const a = 0.22 + (i / n) * 2.55;
    skirt.push([rz - Math.cos(a) * 0.35, ry + Math.sin(a) * 0.35]);
  }
  for (let i = n; i >= 0; i--) {
    const a = 0.22 + (i / n) * 2.55;
    skirt.push([rz - Math.cos(a) * 0.17, ry + Math.sin(a) * 0.17]);
  }
  b.mirrorX((c) => c.mat('plastic', WHITE).ao(1).at({ x: 0.05 }, (d) => slab(d, skirt, 0.008)));
  if (!near) return;
  for (const side of [1, -1]) {
    b.at({ x: side * 0.056, y: ry + 0.253, z: rz, ry: -side * Math.PI / 2 }, (c) => void lettering(c.mat('metal-painted', '#0b6f76'), 'İSTANBUL', 0.046, { align: 'centre' }));
    b.at({ x: side * 0.056, y: ry + 0.196, z: rz, ry: -side * Math.PI / 2 }, (c) => void lettering(c.mat('black'), '0421', 0.036, { align: 'centre' }));
  }
}

function rear(b: ModelBuilderApi): void {
  const near = b.lod === 0, rz = FRAME.base / 2, ry = FRAME.rear.radius;
  bikeWheel(b, FRAME, 'rear', 'wire', { color: '#c3c6ca', wall: '#1d1d1f' });
  mudguard(b, FRAME, 'rear', 0.25, 3.05, { width: 0.08, gap: 0.018 });
  b.mat('taillight', '#d8180e').ao(1).box(0.07, 0.045, 0.022, { y: 0.585, z: rz + 0.29 });
  if (b.lod === 2) return;
  b.mat('iron-black').tube([[-0.07, 0.725, rz - 0.1], [-0.07, 0.725, rz + 0.22], [0.07, 0.725, rz + 0.22], [0.07, 0.725, rz - 0.1]], 0.008, { segments: near ? 6 : 3 });
  b.mirrorX((c) => c.tube([[0.07, 0.725, rz + 0.12], [0.06, ry, rz]], 0.007, { segments: near ? 6 : 3 }));
  if (near) b.tube([[-0.05, 0.3, 0.2], [-0.16, 0.03, 0.33]], 0.012, { segments: 8 }).box(0.06, 0.015, 0.05, { x: -0.165, y: 0.015, z: 0.335 });
}

function draw(b: ModelBuilderApi): void {
  front(b);
  frame(b);
  drive(b);
  rear(b);
}

export default bikeDef(manifest, FRAME, {
  mass: 100, power: 0.3, speed: 26, sound: { engine: 'none', horn: 'none' }, seat: [0.94, 0.25], build: draw,
  physics: { grip: 1.25, brakeForce: 1300, centreOfMass: [0, 0.55, 0.06] },
});
