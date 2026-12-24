/** The Turkish electric SUV: closed nose covered in small tulips, two-storey lamps, black floating roof, a light bar across the tail. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import { carDef, lettering, onSurface, suvShape, tailSpoiler, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const LENGTH = 4.6, fa = -LENGTH / 2 + 0.86, ra = fa + 2.89;

const shape = suvShape({ length: LENGTH, width: 1.886, height: 1.676, wheelbase: 2.89, frontOverhang: 0.86, wheel: { radius: 0.362, width: 0.245 }, clearance: 0.21 }, {
  noseBow: 0.3, noseCorner: 0.34, crown: 0.55,
  cabin: { cowl: fa + 0.14, header: fa + 1.04, roofEnd: ra + 0.12, heel: ra + 0.66 },
});

/** A tulip seen from the front, as `[x, y]` with a height of 2: cup of three petals on a short foot. */
const TULIP: readonly Vec2[] = [[0, -1], [-0.55, -0.45], [-0.66, 0.72], [-0.28, 0.22], [0, 1], [0.28, 0.22], [0.66, 0.72], [0.55, -0.45]];

/** One raised chrome tulip facing outwards. */
function tulip(b: ModelBuilderApi, r: number): void {
  b.at({ rx: -Math.PI / 2 }, (c) => c.mat('chrome').extrude(TULIP.map(([x, y]): Vec2 => [x * r, y * r]), 0.004));
}

/** The same tulip as six flat triangles, for the many on the nose. */
function flatTulip(b: ModelBuilderApi, r: number): void {
  b.mat('metal-painted', '#b9c0c8').mesh(TULIP.flatMap(([x, y]) => [x * r, y * r, 0]), TULIP.slice(2).flatMap((_, i) => [0, i + 1, i + 2]));
}

/** The pattern of the closed nose: staggered rows of tulips, smaller towards the ends. */
function tulipField(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { wall } = p.car;
  b.mirrorX((c) => {
    [0.66, 0.725, 0.79].forEach((y, row) => {
      for (let a = row % 2 ? 0.078 : 0.043; a < 0.47; a += 0.07) {
        onSurface(c, wall, ...wall.nose(a, y), (d) => flatTulip(d, 0.028 * (1 - a * 0.45)), -0.004);
      }
    });
  });
}

/** The invented sign: a red disc with a chrome tulip. */
function emblem(b: ModelBuilderApi, r: number): void {
  b.at({ rx: -Math.PI / 2 }, (c) => c.mat('chrome').cylinder(r, 0.006, { segments: 20 }).mat('plastic', '#b0141c').cylinder(r * 0.82, 0.008, { segments: 18 }));
  b.at({ z: -0.008 }, (c) => tulip(c, r * 0.62));
}

const spec: CarSpec = {
  shape,
  panels: {
    rear: 'hatch', bootSill: 0.72, bootWidth: 0.7, roof: 'black', pillar: 'black', frame: 'black', glassEnd: [ra + 0.3, ra - 0.12], glassBand: [0.07, 0.86],
    archTrim: ['black', 0.075], cladding: ['black', 0.12], trim: '#c9c4b8',
  },
  wheels: { rim: 'aero', rimSize: 0.73, color: '#c6cace' },
  head: [
    { shape: [[0.52, 0.845], [0.56, 0.885], [0.86, 0.915], [1.1, 0.925], [1.13, 0.895], [0.9, 0.855], [0.64, 0.835]], round: 0.012, look: 'led', strip: 'top', indicator: 0.22 },
    { shape: [[0.7, 0.57], [0.72, 0.72], [0.9, 0.75], [0.97, 0.64], [0.9, 0.56]], round: 0.035, look: 'projector', count: 1, indicator: 0, depth: 0.03 },
  ],
  tail: [{ shape: [[0, 0.975], [0, 1.03], [0.72, 1.035], [1.08, 1.03], [1.08, 0.97], [0.72, 0.975]], round: 0.012, look: 'bar', strip: 'top', indicator: 0.14 }],
  grilles: [
    { shape: [[0, 0.615], [0.48, 0.615], [0.56, 0.69], [0.5, 0.835], [0, 0.835]], look: 'closed' },
    { shape: [[0, 0.33], [0.5, 0.33], [0.66, 0.49], [0.56, 0.53], [0, 0.53]], look: 'closed', frame: 'chrome', frameWidth: 0.008 },
    { shape: [[0, 0.36], [0.5, 0.36], [0.62, 0.5], [0, 0.5]], look: 'closed', end: 'tail' },
  ],
  seams: { front: [[1.1, 0.84]], rear: [[1.02, 0.9]] },
  mirror: 'modern', mirrorPaint: 'black', handle: 'flush', aerial: 'fin',
  plates: { front: 0.55, rear: 0.74, rearOnBoot: true, series: 'TG' },
  cabin: { look: { dash: '#2a2c30', seat: '#cfc9bd', seatMaterial: 'leather', strip: 'chrome' } },
  extra: (b, p) => {
    tulipField(b, p);
    if (b.detail) onSurface(b, p.car.wall, ...p.car.wall.nose(0, 0.89), (c) => emblem(c, 0.045), 0.004);
  },
  bootExtra: (b, p) => {
    tailSpoiler(b, p, 'roof', 1.15, 0.2, 0.035, 'black');
    if (!b.detail) return;
    onSurface(b, p.car.wall, ...p.car.wall.tail(0, 0.9), (c) => c.at({ y: -0.035, z: -0.006 }, (d) => lettering(d.mat('chrome'), 'T O G A', 0.062, { align: 'centre', weight: 0.14 })), 0.004);
    onSurface(b, p.car.wall, ...p.car.wall.tail(0, 1.075), (c) => emblem(c, 0.028), 0.006);
  },
};

export default carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'electric', horn: 'car' },
  physics: { mass: 2130, power: 160, topSpeedKmh: 185, gears: [1], redlineRpm: 16000, centreOfMass: [0, 0.46, 0] },
});
