/** Police touring motorcycle: frame-mounted fairing with tall screen, boxer heads with crash bars, side cases, top box, blue and red lamps. */
import type { ModelBuilderApi } from '@contracts';
import { bikeDef, lettering, motorcycle, motorcycleFrame, pod } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const FRAME = motorcycleFrame('classic', 1.48);
const BLUE = '#12306e', STRIPE = '#1598c9';
const HEAD_Z = FRAME.head[1];

/** Fairing around the steering head with lamps, screen and mirrors. It stays put when the bar turns. */
function fairing(b: ModelBuilderApi): void {
  const near = b.lod === 0, z = HEAD_Z;
  b.mat('paint').ao(1);
  pod(b, [
    { at: z - 0.4, y: 0.86, w: 0.12, h: 0.09, n: 2.4 }, { at: z - 0.33, y: 0.87, w: 0.36, h: 0.25, n: 2.6 }, { at: z - 0.18, y: 0.87, w: 0.54, h: 0.35, n: 2.9 },
    { at: z - 0.02, y: 0.85, w: 0.56, h: 0.34, n: 3 }, { at: z + 0.08, y: 0.81, w: 0.46, h: 0.24, n: 3 },
  ], { segments: near ? 20 : 8 });
  // Lower cheeks that shield the rider's legs.
  if (b.lod === 2) return;
  b.mirrorX((c) => c.at({ x: 0.19 }, (d) => pod(d.mat('paint'), [
    { at: z - 0.14, y: 0.7, w: 0.04, h: 0.1 }, { at: z - 0.02, y: 0.6, w: 0.11, h: 0.34, n: 3 }, { at: z + 0.16, y: 0.57, w: 0.1, h: 0.3, n: 3 }, { at: z + 0.24, y: 0.6, w: 0.04, h: 0.12 },
  ], { segments: near ? 12 : 6 })));
  // Screen: a curved sheet raked back towards the rider.
  b.mat('glass', '#5d6c73').ao(1);
  pod(b, [{ at: 1.0, y: z - 0.27, w: 0.4, h: 0.012, n: 2 }, { at: 1.16, y: z - 0.2, w: 0.42, h: 0.012 }, { at: 1.3, y: z - 0.12, w: 0.37, h: 0.012 }, { at: 1.39, y: z - 0.06, w: 0.22, h: 0.01 }], { axis: 'y', segments: near ? 16 : 6 });
  b.mirrorX((c) => {
    c.mat('headlight', '#eef3f8').at({ x: 0.09, y: 0.87, z: z - 0.365, ry: -0.45 }, (d) => d.box(0.12, 0.05, 0.02, { bevel: near ? 0.008 : 0 }));
    // Mirrors on stalks, indicators set into them.
    c.mat('paint').at({ x: 0.36, y: 1.05, z: z - 0.14 }, (d) => pod(d, [{ at: -0.035, w: 0.06, h: 0.04 }, { at: 0, w: 0.17, h: 0.085, n: 3 }, { at: 0.02, w: 0.17, h: 0.085, n: 3 }], { segments: near ? 12 : 6 }));
    c.mat('black').tube([[0.2, 0.98, z - 0.16], [0.31, 1.04, z - 0.14]], 0.016, { segments: 5 });
    if (near) c.mat('indicator', '#d9812a').box(0.07, 0.018, 0.012, { x: 0.37, y: 1.04, z: z - 0.178 });
  });
  // Blue and red lamps on the flanks of the nose.
  for (const [side, material] of [[-1, 'led-blue'], [1, 'led-red']] as const) b.mat(material).at({ x: side * 0.235, y: 0.93, z: z - 0.26, ry: -side * 0.6 }, (c) => c.box(0.12, 0.055, 0.04, { bevel: near ? 0.012 : 0 }));
  if (!near) return;
  b.mat('black').box(0.16, 0.05, 0.02, { y: 0.77, z: z - 0.34 });
  b.mirrorX((c) => c.mat('paint').box(0.004, 0.05, 0.26, { x: 0.284, y: 0.83, z: z - 0.08 }).mat('metal-painted', BLUE).box(0.005, 0.05, 0.26, { x: 0.285, y: 0.83, z: z - 0.08 }));
  for (const side of [1, -1]) b.at({ x: side * 0.29, y: 0.9, z: z - 0.08, ry: -side * Math.PI / 2 }, (c) => void lettering(c.mat('metal-painted', BLUE), 'POLİS', 0.06, { align: 'centre', weight: 0.2 }));
}

/** Cylinder heads sticking out to both sides, guarded by steel bows. */
function boxer(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const seg = b.lod === 0 ? 12 : 6;
  b.mirrorX((c) => {
    c.mat('metal-painted', '#54585d').ao(0.9).at({ x: 0.22, y: 0.37, z: -0.07, rz: -Math.PI / 2 }, (d) => d.cylinder(0.085, 0.2, { y: -0.1, segments: seg }));
    c.mat('black').box(0.07, 0.19, 0.22, { x: 0.33, y: 0.275, z: -0.07, bevel: b.lod === 0 ? 0.03 : 0 });
    c.mat('chrome').tube([[0.14, 0.42, -0.28], [0.38, 0.46, -0.17], [0.4, 0.3, -0.19], [0.17, 0.24, -0.23]], 0.016, { segments: b.lod === 0 ? 7 : 4 });
  });
}

/** Side cases, top box and the pole lamp behind the rider. */
function luggage(b: ModelBuilderApi): void {
  const half = FRAME.base / 2, near = b.lod === 0, seg = near ? 16 : 6;
  if (b.lod === 2) {
    // Three blocks on the horizon.
    b.mat('paint').box(0.83, 0.32, 0.55, { y: 0.47, z: half - 0.07 }).box(0.4, 0.26, 0.36, { y: 0.9, z: half + 0.18 }).mat('black').box(0.34, 0.24, 0.03, { y: 1.14, z: half + 0.2 });
    return;
  }
  b.mirrorX((c) => {
    c.at({ x: 0.31 }, (d) => pod(d.mat('paint').ao(1), [
      { at: half - 0.38, y: 0.62, w: 0.13, h: 0.24, n: 4 }, { at: half - 0.3, y: 0.62, w: 0.21, h: 0.35, n: 5 }, { at: half + 0.14, y: 0.64, w: 0.21, h: 0.34, n: 5 }, { at: half + 0.24, y: 0.66, w: 0.13, h: 0.22, n: 4 },
    ], { segments: seg }));
    c.mat('metal-painted', BLUE).box(0.006, 0.06, 0.48, { x: 0.417, y: 0.56, z: half - 0.08 });
    c.mat('metal-painted', STRIPE).box(0.006, 0.018, 0.48, { x: 0.417, y: 0.535, z: half - 0.08 });
    c.mat('taillight', '#d8180e').box(0.09, 0.07, 0.02, { x: 0.31, y: 0.64, z: half + 0.245 });
    // Pole with a blue lamp on the right and the aerial on the left.
    c.mat('black').tube([[0.14, 0.82, half + 0.12], [0.16, 1.3, half + 0.2]], 0.012, { segments: 5 });
  });
  b.mat('led-blue').at({ x: 0.16, y: 1.3, z: half + 0.2 }, (c) => c.cylinder(0.042, 0.085, { segments: near ? 10 : 5, top: 0.032 }));
  b.mat('led-red').at({ x: -0.16, y: 1.3, z: half + 0.2 }, (c) => c.cylinder(0.042, 0.085, { segments: near ? 10 : 5, top: 0.032 }));
  b.mat('paint').ao(1);
  pod(b, [
    { at: half + 0.0, y: 1.02, w: 0.3, h: 0.19, n: 4 }, { at: half + 0.07, y: 1.03, w: 0.41, h: 0.27, n: 4 }, { at: half + 0.3, y: 1.03, w: 0.41, h: 0.27, n: 4 }, { at: half + 0.37, y: 1.02, w: 0.3, h: 0.18, n: 3 },
  ], { segments: seg });
  if (b.lod === 2) return;
  b.mat('black').box(0.3, 0.03, 0.34, { y: 0.865, z: half + 0.18 });
  b.mat('taillight', '#d8180e').box(0.2, 0.045, 0.014, { y: 1.0, z: half + 0.374 });
  if (!near) return;
  b.mat('black').box(0.412, 0.012, 0.3, { y: 1.04, z: half + 0.185 });
  for (const side of [1, -1]) {
    b.at({ x: side * 0.421, y: 0.66, z: half - 0.08, ry: -side * Math.PI / 2 }, (c) => void lettering(c.mat('metal-painted', BLUE), 'POLİS', 0.085, { align: 'centre', weight: 0.2 }));
    b.at({ x: side * 0.211, y: 0.95, z: half + 0.185, ry: -side * Math.PI / 2 }, (c) => void lettering(c.mat('metal-painted', BLUE), 'POLİS', 0.065, { align: 'centre', weight: 0.2 }));
  }
  b.at({ y: 1.07, z: half + 0.376, ry: Math.PI }, (c) => void lettering(c.mat('metal-painted', BLUE), 'POLİS', 0.06, { align: 'centre', weight: 0.2 }));
}

function draw(b: ModelBuilderApi, seed: number): void {
  motorcycle(b, { frame: FRAME, style: 'classic', rim: 'cast', rimColor: '#2a2d31', engine: 'single', plate: `34 A ${2100 + (Math.abs(seed * 17) % 700)}` });
  fairing(b);
  boxer(b);
  luggage(b);
}

/** Where the rider sits, `[y, z]`. */
const SEAT: [number, number] = [0.82, 0.22];

export default bikeDef(manifest, FRAME, {
  mass: 355, power: 100, speed: 215, sound: { engine: 'moto', horn: 'scooter', siren: 'police' }, seat: SEAT,
  physics: { gears: [2.6, 1.9, 1.5, 1.25, 1.1, 1], redlineRpm: 9000, grip: 1.05 }, build: (b, _, seed) => draw(b, seed),
});
