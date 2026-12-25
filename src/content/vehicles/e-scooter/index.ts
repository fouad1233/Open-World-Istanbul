import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import {
  bikeDef, bikeWheel, handlebar, kickFrame, lettering, mudguard, onFork, pod, slab, turning,
} from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Ten inch wheels, 920 mm wheelbase. */
const FRAME = { ...kickFrame(), front: { radius: 0.127, width: 0.065 }, rear: { radius: 0.127, width: 0.065 }, head: [0.33, -0.415] as Vec2 };
const DARK = '#24262a';

/** Two swept feathers, the mark of the invented firm, in the side or front plane. */
function wing(b: ModelBuilderApi, k: number): void {
  b.mat('white').ao(1);
  b.quad([0, 0, 0], [k, 0.55 * k, 0], [0.72 * k, 0.66 * k, 0], [-0.05 * k, 0.3 * k, 0]);
  b.quad([0.12 * k, -0.22 * k, 0], [0.92 * k, 0.18 * k, 0], [0.66 * k, 0.3 * k, 0], [0.06 * k, 0.04 * k, 0]);
}

/** A square of black cells: scan to ride. */
function qr(b: ModelBuilderApi, size: number): void {
  b.mat('white').ao(1).box(size * 1.2, size * 1.2, 0.002, { y: -size * 0.1 });
  b.mat('black');
  const n = 7, c = size / n;
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
    const corner = (i < 3 && k < 3) || (i < 3 && k > 3) || (i > 3 && k < 3);
    if (corner ? (i % 4) !== 1 || (k % 4) !== 1 : (i * 5 + k * 3 + i * k) % 3 === 0) b.box(c, c, 0.001, { x: (i - 3) * c, y: (size / n) * k, z: 0.0018 });
  }
}

function front(b: ModelBuilderApi): void {
  const f = FRAME, near = b.lod === 0, o = { segments: near ? 14 : b.lod === 1 ? 6 : 4 }, [, ry] = f.head;
  turning(b, f, (c) => {
    bikeWheel(c, f, 'front', 'cast', { color: '#3a3d42' });
    if (b.lod < 2) c.mirrorX((d) => d.mat('metal-painted', DARK).ao(1).tube([[0.05, f.front.radius, -f.base / 2], [0.048, 0.24, -f.base / 2 + 0.022], [0.012, 0.3, ry - 0.012]], 0.015, o));
    mudguard(c, f, 'front', 0.75, 2.55, { width: 0.085, gap: 0.016, material: 'metal-painted', tint: DARK });
    // The stem: thick below with the battery, thinner above.
    c.mat('paint').ao(1).tube([onFork(f, 0.29), onFork(f, 0.74)], 0.033, o).tube([onFork(f, 0.74), onFork(f, 1.1)], 0.025, o);
    const [, y, z] = onFork(f, 1.12);
    handlebar(c, [0, y, z], 0.265, { rise: 0.005, back: 0.02 });
    if (b.lod === 2) return;
    c.mat('black').at({ y: y + 0.005, z }, (d) => d.box(0.13, 0.042, 0.075, { y: -0.015, bevel: near ? 0.012 : 0 }));
    bikeLampBar(c, [0, y - 0.07, z - 0.035]);
    if (!near) return;
    c.mat('window', '#0f2b33').box(0.07, 0.003, 0.038, { y: y + 0.031, z }).mat('led-white').box(0.022, 0.002, 0.018, { y: y + 0.033, z });
    c.mat('chrome').sphere(0.022, { x: 0.11, y: y + 0.008, z, segments: 10, squash: 0.7 });
    c.mirrorX((d) => d.mat('black').tube([[0.17, y, z - 0.015], [0.07, y - 0.08, z - 0.08], [0.02, y - 0.3, z - 0.07]], 0.004, { segments: 4 }));
    // QR code facing the rider, the wing mark and the name down the stem.
    const [, qy, qz] = onFork(f, 0.9);
    c.at({ y: qy, z: qz + 0.028, rx: f.rake }, (d) => qr(d, 0.05));
    const [, wy, wz] = onFork(f, 0.93);
    c.at({ x: -0.0, y: wy, z: wz - 0.028, rx: f.rake, ry: Math.PI }, (d) => d.at({ x: -0.022, y: -0.015 }, (e) => wing(e, 0.048)));
    for (const side of [1, -1]) {
      const [, ly, lz] = onFork(f, 0.54);
      c.at({ x: side * 0.0345, y: ly, z: lz, rx: f.rake }, (d) => d.at({ ry: -side * Math.PI / 2 }, (e) => e.at({ rz: Math.PI / 2 }, (g) => void lettering(g.mat('white'), 'KANAT', 0.052, { align: 'centre' }))));
    }
  });
}

/** The small headlamp bar under the grips. */
function bikeLampBar(b: ModelBuilderApi, [x, y, z]: Vec3): void {
  b.at(x, y, z, (c) => {
    pod(c.mat('black').ao(1), [{ at: -0.012, w: 0.07, h: 0.045, n: 3 }, { at: 0.022, w: 0.05, h: 0.035, n: 3 }], { segments: 10 });
    c.mat('headlight', '#eef4ff').box(0.052, 0.028, 0.008, { y: -0.014, z: -0.015 });
  });
}

function deck(b: ModelBuilderApi): void {
  const near = b.lod === 0, o = { segments: near ? 12 : 4 }, rz = FRAME.base / 2, [, hz] = FRAME.head;
  const outline: Vec2[] = [[-0.33, 0.1], [0.33, 0.1], [0.4, 0.14], [0.36, 0.17], [-0.29, 0.17], [-0.34, 0.14]];
  b.mat('metal-painted', DARK).ao(1);
  slab(b, outline, 0.185, 0.02);
  // Neck from the deck up to the steering head.
  b.tube([[0, 0.135, -0.31], [0, 0.2, -0.37], onFork(FRAME, 0.31)], 0.031, { ...o, elbow: 0.05 });
  b.mirrorX((c) => c.mat('paint').ao(1).at({ x: 0.094 }, (d) => slab(d, [[-0.3, 0.11], [0.3, 0.11], [0.33, 0.135], [0.3, 0.155], [-0.29, 0.155]], 0.006)));
  if (b.lod === 2) return;
  b.mat('rubber', '#3a3c40').box(0.155, 0.006, 0.6, { y: 0.17, z: 0.015 });
  if (near) {
    for (let i = 0; i < 9; i++) b.mat('black').box(0.14, 0.002, 0.012, { y: 0.176, z: -0.22 + i * 0.058 });
    for (const side of [1, -1]) {
      b.at({ x: side * 0.099, y: 0.115, z: 0.03, ry: -side * Math.PI / 2 }, (c) => void lettering(c.mat('white'), 'KANAT', 0.033, { align: 'centre' }));
      b.at({ x: side * 0.0985, y: 0.125, z: side * -0.13 + 0.03, ry: -side * Math.PI / 2 }, (c) => wing(c, 0.034));
    }
  }
  // Rear forks, fender with the lamp on it, side stand.
  b.mirrorX((c) => c.mat('metal-painted', DARK).tube([[0.06, 0.13, 0.3], [0.05, FRAME.rear.radius, rz]], 0.016, o));
  mudguard(b, FRAME, 'rear', 0.9, 2.75, { width: 0.085, gap: 0.016, material: 'paint' });
  b.mat('iron-black').tube([[-0.08, 0.13, -0.05], [-0.17, 0.012, 0.03]], 0.011, { segments: 6 });
  if (near) b.sphere(0.014, { x: -0.17, y: 0, z: 0.03, segments: 8 });
}

function draw(b: ModelBuilderApi): void {
  const rz = FRAME.base / 2;
  bikeWheel(b, FRAME, 'rear', 'cast', { color: '#3a3d42' });
  front(b);
  deck(b);
  b.mat('taillight', '#d8180e').ao(1).box(0.05, 0.03, 0.018, { y: 0.245, z: rz + 0.135 });
}

export default bikeDef(manifest, FRAME, {
  mass: 93, power: 1.1, speed: 25, sound: { engine: 'electric', horn: 'none' }, seat: [0.176, 0.05], pose: 'stand', build: draw,
  physics: { grip: 1.25, brakeForce: 1300, centreOfMass: [0, 0.4, 0.02], suspension: { hz: 3, damping: 0.55, travel: 0.04 } },
});
