import type { ModelBuilderApi, Vec2 } from '@contracts';
import {
  bikeDef, bikeLamp, bikeSeat, bikeTail, forkLegs, frontAxle, handlebar, lettering, onFork, plateNumber, pod, rearAxle, slab,
  turning, type BikeFrame,
} from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };
import { knobbyWheel } from './wheel.ts';

/** 80/100-21 front, 120/80-19 rear, 1480 mm wheelbase. */
const FRAME: BikeFrame = { base: 1.48, front: { radius: 0.35, width: 0.085 }, rear: { radius: 0.34, width: 0.12 }, rake: 0.47, head: [1.02, -0.4] };

/** Thin plastic on both sides, `x` metres from the middle, drawn in the side view. */
function panels(b: ModelBuilderApi, material: string, tint: string | undefined, x: number, outline: readonly Vec2[], thick = 0.014): void {
  b.mirrorX((c) => c.mat(material, tint).ao(1).at({ x }, (d) => slab(d, outline, thick, 0.004)));
}

/** A fender: ridged blade whose rings run along z. */
function blade(b: ModelBuilderApi, rings: ReadonlyArray<readonly [z: number, y: number, w: number, h: number]>): void {
  pod(b.mat('paint').ao(1), rings.map(([z, y, w, h]) => ({ at: z, y, w, h, n: 2.2 })), { segments: 16 });
}

function front(b: ModelBuilderApi): void {
  const f = FRAME, near = b.lod === 0;
  turning(b, f, (c) => {
    knobbyWheel(c, 'wheel.f', frontAxle(f), f.front, 0.13);
    if (b.lod < 2) forkLegs(c, f, { x: 0.092, top: 1.03, r: 0.027, upside: true, material: 'gold', lower: 0.18 });
    else c.mat('steel').tube([frontAxle(f), onFork(f, 1.03)], 0.04, { segments: 3 });
    // Fork guards and the high beak that stays with the handlebar.
    if (near) c.mirrorX((d) => d.mat('black').ao(1).tube([onFork(f, 0.42, 0.015, 0.092), onFork(f, 0.62, 0.015, 0.092)], 0.035, { segments: 8 }));
    blade(c, [[-1.09, 0.945, 0.05, 0.012], [-0.98, 0.945, 0.17, 0.025], [-0.78, 0.93, 0.2, 0.04], [-0.6, 0.89, 0.19, 0.045], [-0.43, 0.82, 0.1, 0.03]]);
    // Number plate mask with the lamp.
    c.at({ y: 1.04, z: -0.53, rx: 0.3 }, (d) => {
      d.mat('paint').box(0.25, 0.22, 0.035, { y: -0.08, bevel: near ? 0.015 : 0 });
      if (b.lod === 2) return;
      d.mat('white', '#f4f4ef').box(0.2, 0.12, 0.004, { y: 0.0, z: -0.02 });
      if (near) d.at({ y: 0.02, z: -0.024 }, (e) => void lettering(e.mat('black'), '34', 0.085, { align: 'centre' }));
    });
    if (b.lod < 2) bikeLamp(c, [0, 0.99, -0.575], 0.09, 0.055, { n: 3 });
    const [, y, z] = onFork(f, 1.08);
    handlebar(c, [0, y, z], 0.41, { rise: 0.08, back: 0.05, material: 'steel' });
    if (near) c.mat('black').tube([[-0.14, y + 0.075, z + 0.02], [0.14, y + 0.075, z + 0.02]], 0.022, { segments: 8 }).mirrorX((d) => d.mat('paint').tube([[0.3, y + 0.05, z - 0.05], [0.39, y + 0.07, z - 0.055], [0.42, y + 0.07, z - 0.01]], 0.018, { segments: 6 }));
    for (const s of [-1, 1]) if (b.lod < 2) c.mat('indicator', '#d9812a').box(0.035, 0.03, 0.04, { x: s * 0.15, y: 0.96, z: -0.53 });
  });
}

function bodywork(b: ModelBuilderApi): void {
  const near = b.lod === 0;
  // Tank and long flat seat that runs up onto it.
  b.mat('paint').ao(1);
  pod(b, [{ at: -0.33, y: 0.93, w: 0.1, h: 0.09, n: 3 }, { at: -0.22, y: 0.925, w: 0.22, h: 0.17, n: 2.8 }, { at: -0.04, y: 0.88, w: 0.24, h: 0.17, n: 3 }, { at: 0.12, y: 0.85, w: 0.14, h: 0.1, n: 3 }], { segments: 18 });
  bikeSeat(b, [[-0.27, 1.01, 0.08], [-0.14, 0.985, 0.14], [0.08, 0.945, 0.2], [0.35, 0.95, 0.19], [0.55, 0.965, 0.15], [0.6, 0.955, 0.1]], 0.07);
  // Radiator shrouds with a white slash and the maker's name.
  panels(b, 'paint', undefined, 0.165, [[-0.47, 0.93], [-0.2, 0.97], [0.06, 0.9], [-0.08, 0.8], [-0.13, 0.63], [-0.26, 0.56], [-0.34, 0.66]], 0.022);
  if (b.lod < 2) panels(b, 'black', undefined, 0.179, [[-0.3, 0.73], [-0.13, 0.755], [-0.145, 0.66], [-0.25, 0.6], [-0.31, 0.66]], 0.006);
  if (near) {
    panels(b, 'white', '#f4f4ef', 0.18, [[-0.44, 0.905], [-0.19, 0.945], [0.02, 0.89], [-0.06, 0.845], [-0.36, 0.83]], 0.004);
    for (const side of [1, -1]) b.at({ x: side * 0.184, y: 0.857, z: -0.215, ry: -side * Math.PI / 2 }, (c) => void lettering(c.mat('black'), 'KAWAR', 0.052, { align: 'centre' }));
  }
  // Side number plates and the climbing rear fender.
  panels(b, 'paint', undefined, 0.11, [[0.08, 0.89], [0.56, 0.945], [0.66, 0.92], [0.42, 0.73], [0.2, 0.66]], 0.018);
  if (near) {
    panels(b, 'white', '#f4f4ef', 0.122, [[0.24, 0.875], [0.5, 0.905], [0.38, 0.77], [0.25, 0.74]], 0.004);
    for (const side of [1, -1]) b.at({ x: side * 0.126, y: 0.79, z: 0.34, ry: -side * Math.PI / 2 }, (c) => void lettering(c.mat('black'), '450', 0.065, { align: 'centre' }));
  }
  blade(b, [[0.36, 0.91, 0.14, 0.04], [0.6, 0.935, 0.2, 0.05], [0.85, 0.955, 0.18, 0.035], [1.0, 0.965, 0.11, 0.015], [1.05, 0.967, 0.03, 0.008]]);
}

function chassis(b: ModelBuilderApi): void {
  const near = b.lod === 0, o = { segments: near ? 9 : 4 }, [hy, hz] = FRAME.head, [, ry, rz] = rearAxle(FRAME);
  b.mirrorX((c) => {
    c.mat('metal-painted', '#26282b').ao(0.9).tube([[0.03, hy - 0.05, hz], [0.09, 0.83, -0.12], [0.11, 0.55, 0.2], [0.1, 0.34, 0.14]], 0.022, o);
    if (b.lod === 2) return;
    c.tube([[0.03, hy - 0.16, hz - 0.03], [0.09, 0.5, -0.3], [0.1, 0.28, -0.22], [0.1, 0.27, 0.12]], 0.019, o).tube([[0.09, 0.8, -0.05], [0.08, 0.89, 0.55]], 0.013, o).tube([[0.1, 0.55, 0.2], [0.08, 0.86, 0.5]], 0.013, o);
  });
  b.mirrorX((c) => c.mat('metal-painted', '#8d9298').ao(1).tube([[0.1, 0.45, 0.16], [0.085, ry, rz]], 0.032, o));
  // Single cylinder leaning forwards over its case, skid plate below.
  b.mat('metal-painted', '#46494e').ao(0.7);
  pod(b, [{ at: -0.21, y: 0.39, w: 0.15, h: 0.16, n: 3 }, { at: -0.05, y: 0.4, w: 0.23, h: 0.23, n: 2.6 }, { at: 0.14, y: 0.39, w: 0.17, h: 0.19, n: 3 }], { segments: 14 });
  b.at({ y: 0.45, z: -0.1, rx: -0.2 }, (c) => {
    c.mat('metal-painted', '#63676c').box(0.15, 0.25, 0.14, { y: 0.02, bevel: near ? 0.015 : 0 });
    if (near) for (let i = 0; i < 6; i++) c.box(0.2, 0.008, 0.19, { y: 0.07 + i * 0.028 });
    c.mat('black').box(0.13, 0.08, 0.15, { y: 0.27, bevel: near ? 0.02 : 0 });
  });
  if (b.lod === 2) return;
  b.mat('steel').ao(1).at({ rz: 0 }, (c) => slab(c, [[-0.34, 0.33], [-0.22, 0.24], [0.12, 0.23], [0.12, 0.26], [-0.2, 0.27], [-0.31, 0.36]], 0.2, 0.008));
  b.mirrorX((c) => c.mat('gold').at({ x: 0.115, y: 0.38, z: -0.02, rz: -Math.PI / 2 }, (d) => d.lathe([[0.075, 0], [0.068, 0.025], [0, 0.032]], { segments: near ? 20 : 8, caps: false })));
  // High exhaust: header round the right of the cylinder, can under the side plate.
  b.mat('steel', '#b3a68d').tube([[0.05, 0.64, -0.2], [0.13, 0.56, -0.3], [0.16, 0.45, -0.18], [0.15, 0.55, 0.08], [0.15, 0.68, 0.34]], 0.024, o);
  b.mat('metal-painted', '#b9bdc2').tube([[0.152, 0.69, 0.36], [0.17, 0.82, 0.86]], 0.056, { segments: near ? 14 : 5 });
  b.mat('black').tube([[0.17, 0.82, 0.86], [0.174, 0.85, 0.95]], 0.033, { segments: near ? 10 : 4 });
  b.anchor('exhaust', [0.174, 0.85, 0.95], Math.PI);
  // Monoshock with its yellow spring, pegs and chain.
  b.mat('steel').tube([[0, 0.42, 0.22], [0, 0.82, 0.2]], 0.022, o);
  if (!near) return;
  b.mat('plastic', '#e8c21a').tube(Array.from({ length: 49 }, (_, i): [number, number, number] => [Math.cos(i * 0.9) * 0.042, 0.55 + i * 0.0045, 0.214 + Math.sin(i * 0.9) * 0.042]), 0.008, { segments: 5 });
  b.mirrorX((c) => c.mat('iron-black').ao(1).tube([[0.1, 0.4, 0.16], [0.17, 0.38, 0.14]], 0.012, o).mat('steel').box(0.1, 0.02, 0.05, { x: 0.215, y: 0.37, z: 0.14 }));
  for (let i = 0; i <= 28; i++) for (const s of [1, -1]) b.mat('iron-black').box(0.014, 0.013, 0.018, { x: -0.11, y: 0.4 + ((ry - 0.4) * i) / 28 + s * (0.045 + (0.04 * i) / 28) - 0.006, z: 0.1 + ((rz - 0.1) * i) / 28 });
  b.mat('steel').at({ x: -0.1, y: ry, z: rz, rz: -Math.PI / 2 }, (c) => c.ring(36, 0.093, (d) => d.box(0.008, 0.007, 0.013), {}).torus(0.085, 0.008, { segments: 30 }));
}

function draw(b: ModelBuilderApi): void {
  const rz = FRAME.base / 2;
  knobbyWheel(b, 'wheel.r', rearAxle(FRAME), FRAME.rear, 0.12);
  front(b);
  chassis(b);
  bodywork(b);
  bikeTail(b, [0, 0.945, rz + 0.3], plateNumber(b), { w: 0.07, h: 0.035, drop: 0.14 });
  if (b.lod < 2) b.mirrorX((c) => c.mat('indicator', '#d9812a').box(0.035, 0.03, 0.04, { x: 0.105, y: 0.915, z: rz + 0.24 }));
}

export default bikeDef(manifest, FRAME, {
  mass: 190, power: 38, speed: 150, sound: { engine: 'moto', horn: 'scooter' }, seat: [0.955, 0.2], pillion: [0.965, 0.48],
  physics: { redlineRpm: 11500, gears: [2.4, 1.85, 1.5, 1.25, 1.05], grip: 1.0, drift: 0.4, suspension: { hz: 1.6, damping: 0.55, travel: 0.3 } },
  build: draw,
});
