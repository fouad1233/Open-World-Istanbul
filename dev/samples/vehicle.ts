import type { ModelBuilderApi, Vec3 } from '@contracts';
import { carrier, deliveryBox } from '../../src/kit/vehicle/bikes.ts';
import { bodyPanels, Panels, type PanelPlan } from '../../src/kit/vehicle/body.ts';
import { car, panelPlan, type CarSpec } from '../../src/kit/vehicle/car.ts';
import { bonnet, boot, doors } from '../../src/kit/vehicle/doors.ts';
import { lettering, numberPlate } from '../../src/kit/vehicle/lettering.ts';
import { CarBody, type CarShape } from '../../src/kit/vehicle/shape.ts';
import { classicShape, coupeShape, hatchShape, pickupShape, saloonShape, supercarShape, suvShape, vanShape, wagonShape } from '../../src/kit/vehicle/styles.ts';
import { bicycle, bicycleFrame, kickScooter, motorcycle, motorcycleFrame, scooter, scooterFrame } from '../../src/kit/vehicle/two-wheelers.ts';
import type { GrilleShape } from '../../src/kit/vehicle/face.ts';
import type { LampShape } from '../../src/kit/vehicle/lamps.ts';
import { cargoBox, crates, dropSides, garbageBody, mixerDrum, shippingContainer, tank, tarpaulin, tipper } from '../../src/kit/vehicle/loads.ts';
import { chassis, Lorry, lorryCab } from '../../src/kit/vehicle/lorry.ts';
import { crawlerTracks, diggerArm, dozerBlade, loaderBucket, tractor, tractorShape, workCab } from '../../src/kit/vehicle/machines.ts';
import { RIM_STYLES, wheel, wheels } from '../../src/kit/vehicle/wheels.ts';

const spec: CarSpec = {
  shape: saloonShape({ length: 4.53, width: 1.79, height: 1.5, wheelbase: 2.64, frontOverhang: 0.87, wheel: { radius: 0.32, width: 0.205 } }),
  wheels: { rim: 'cover' },
  head: [{ shape: [[0.5, 0.62], [0.52, 0.685], [0.8, 0.725], [1.08, 0.765], [1.14, 0.75], [0.98, 0.66], [0.78, 0.615]], look: 'projector', strip: 'bottom', indicator: 0.16 }],
  tail: [{ shape: [[0.36, 0.83], [0.36, 0.95], [0.72, 0.965], [1.0, 0.97], [1.06, 0.93], [0.88, 0.8], [0.66, 0.79]], look: 'slats', indicator: 0.2, reverse: 0.18 }],
  grilles: [
    { shape: [[0, 0.63], [0.46, 0.63], [0.47, 0.695], [0.44, 0.715], [0, 0.715]], look: 'bars', count: 4, bar: 'chrome', frame: 'chrome' },
    { shape: [[0, 0.26], [0.42, 0.26], [0.52, 0.33], [0.46, 0.38], [0, 0.38]], look: 'mesh', count: 14 },
    { shape: [[0.68, 0.3], [0.86, 0.32], [0.9, 0.4], [0.7, 0.4]], look: 'closed' },
  ],
  seams: { front: [[1.1, 0.68]], rear: [[1.0, 0.8]] },
  badge: { shape: 'oval', front: 0.672, rear: 0.9 },
  plates: { front: 0.44, rear: 0.74, rearOnBoot: true },
  exhaust: { x: -0.52, y: 0.28 },
};

export function saloon(b: ModelBuilderApi): void {
  car(b, spec);
}

export function rims(b: ModelBuilderApi): void {
  RIM_STYLES.forEach((rim, i) => b.at({ x: (i % 5) * -0.8, y: 0.34 + Math.floor(i / 5) * 0.8, ry: Math.PI / 2 }, (c) => wheel(c, { radius: 0.34, width: 0.22 }, { rim, rimSize: 0.72 })));
  b.at({ x: -0.6, y: 2.5 }, (c) => numberPlate(c, '34 ABC 123')).at({ x: -1.4, y: 2.5 }, (c) => numberPlate(c, '34 TBK 58', { twoLines: true }));
  b.mat('black').at({ x: -1.6, y: 3.05 }, (c) => lettering(c, 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ', 0.09)).at({ x: -1.6, y: 2.85 }, (c) => lettering(c, '0123456789 QWX-/+:', 0.09));
}

/** Many vehicles in one picture would repeat node names: draws every movable part as fixed geometry. */
const still = (b: ModelBuilderApi): ModelBuilderApi => Object.assign(b, {
  node: (_name: string, pivot: Vec3, fn: (b: ModelBuilderApi) => void) => b.at(pivot[0], pivot[1], pivot[2], fn), anchor: () => b,
});

/** Every body style without face or cabin, in one row. */
export function bodies(b: ModelBuilderApi, _opts?: unknown, place = (i: number): { x?: number; y?: number; z?: number } => ({ x: (i % 3) * -2.6, z: Math.floor(i / 3) * 6.2 })): void {
  const mid = { radius: 0.32, width: 0.21 }, big = { radius: 0.37, width: 0.24 };
  const all: Array<[CarShape, Partial<PanelPlan>, (0 | 1 | 2)?]> = [
    [saloonShape({ length: 4.53, width: 1.79, height: 1.5, wheelbase: 2.64, frontOverhang: 0.87, wheel: mid }), {}],
    [hatchShape({ length: 4.05, width: 1.75, height: 1.48, wheelbase: 2.55, frontOverhang: 0.82, wheel: mid }), { rear: 'hatch' }],
    [wagonShape({ length: 4.6, width: 1.8, height: 1.5, wheelbase: 2.68, frontOverhang: 0.88, wheel: mid }), { rear: 'hatch' }],
    [suvShape({ length: 4.55, width: 1.86, height: 1.7, wheelbase: 2.68, frontOverhang: 0.88, wheel: big }), { rear: 'hatch' }],
    [coupeShape({ length: 4.45, width: 1.85, height: 1.32, wheelbase: 2.6, frontOverhang: 0.88, wheel: { radius: 0.34, width: 0.25 } }), {}, 1],
    [supercarShape({ length: 4.5, width: 1.98, height: 1.17, wheelbase: 2.65, frontOverhang: 1.02, wheel: { radius: 0.345, width: 0.26 } }), {}, 1],
    [vanShape({ length: 5.9, width: 2.02, height: 2.55, wheelbase: 3.6, frontOverhang: 0.98, wheel: { radius: 0.35, width: 0.23 } }), { rear: 'hatch' }, 1],
    [pickupShape({ length: 5.3, width: 1.88, height: 1.8, wheelbase: 3.15, frontOverhang: 0.88, wheel: { radius: 0.39, width: 0.26 } }), { rear: 'bed' }],
    [classicShape({ length: 4.15, width: 1.6, height: 1.42, wheelbase: 2.42, frontOverhang: 0.72, wheel: { radius: 0.3, width: 0.165 } }), {}],
  ];
  all.forEach(([shape, plan, sides], i) => still(b).at(place(i), (c) => {
    const body = new CarBody(shape), p = new Panels(c, body, panelPlan(body, plan, sides));
    bodyPanels(c, p);
    doors(c, p);
    bonnet(c, p);
    boot(c, p);
    wheels(c, shape, { rim: RIM_STYLES[i]! });
  }));
}

/** Everything on two wheels. */
export function bikes(b: ModelBuilderApi): void {
  const row: Array<(b: ModelBuilderApi) => void> = [
    (c) => {
      scooter(c, { frame: scooterFrame(), style: 'city', plate: '34 VZR 76', screen: 0.3 });
      carrier(c, 0.86, 0.62, 0.98);
      c.at(0, 0.87, 0.8, (d) => deliveryBox(d));
    },
    (c) => scooter(c, { frame: scooterFrame(1.27, 0.215), style: 'retro', rim: 'disc', rimColor: '#c9ccce', seat: '#6b3f22', plate: '34 RTR 12' }),
    ...(['naked', 'sport', 'cruiser', 'enduro', 'classic'] as const).map((style) => (c: ModelBuilderApi) => motorcycle(c, { frame: motorcycleFrame(style), style, plate: '34 MTR 55' })),
    ...(['city', 'road', 'mountain'] as const).map((style) => (c: ModelBuilderApi) => bicycle(c, { frame: bicycleFrame(style), style })),
    (c) => kickScooter(c),
  ];
  row.forEach((draw, i) => still(b).at({ x: (i % 6) * -1.15, z: Math.floor(i / 6) * 2.4 }, draw));
}

const LORRY = new Lorry({ length: 7.6, width: 2.4, axles: [-2.55, 1.75], twin: [1, 2], wheel: { radius: 0.48, width: 0.25 }, cab: { length: 1.95, height: 2.75 }, frame: 1.05 });
const LORRY_HEAD: LampShape = { shape: [[0.72, 0.68], [0.7, 0.84], [1.08, 0.88], [1.2, 0.86], [1.2, 0.7], [1.0, 0.66]], round: 0.03, look: 'reflector', count: 2, indicator: 0.2 };
const LORRY_GRILLES: GrilleShape[] = [{ shape: [[0, 0.95], [0.8, 0.95], [0.74, 1.32], [0, 1.34]], look: 'slats', count: 5 }, { shape: [[0, 0.62], [0.6, 0.62], [0.6, 0.76], [0, 0.76]], look: 'cells', count: 9 }];

/** One lorry with every load. */
export function lorries(b: ModelBuilderApi): void {
  const { load } = LORRY, w = 2.4, l = load.length;
  const loads: Array<(c: ModelBuilderApi) => void> = [
    (c) => cargoBox(c, [l, w, 2.35]),
    (c) => {
      dropSides(c, [l, w, 0.5]);
      c.at({ y: 0.14 }, (d) => crates(d, [l - 0.4, w - 0.2, 0.9]));
    },
    (c) => {
      dropSides(c, [l, w, 0.5], '#4f5b45');
      c.at({ y: 0.58 }, (d) => tarpaulin(d, [l, w, 1.6], '#3d5a3a'));
    },
    (c) => tipper(c, [l, w, 0.95]),
    (c) => tank(c, [l, w * 0.98, 1.7]),
    (c) => garbageBody(c, [l, w, 2.0]),
    (c) => mixerDrum(c, [l, w, 2.7]),
    (c) => {
      dropSides(c, [l, w, 0.06]);
      c.at({ y: 0.14 }, (d) => shippingContainer(d, 5.4));
    },
  ];
  loads.forEach((draw, i) => still(b).at({ x: (i % 4) * 4.4 - 6.6, z: Math.floor(i / 4) * 10 }, (c) => {
    chassis(c, LORRY, { wheels: { rim: 'truck', rimSize: 0.6, color: '#c6c9cb' }, plate: '34 KMY 507' });
    lorryCab(c, LORRY, { head: LORRY_HEAD, grilles: LORRY_GRILLES, skirt: ['plastic', '#2a2c2f', 0.66], plate: '34 KMY 507', deflector: i === 0 ? 0.62 : 0, visor: true });
    c.at({ y: LORRY.shape.frame, z: load.z }, draw);
  }));
}

/** Tractors and crawlers. */
export function machines(b: ModelBuilderApi): void {
  const row: Array<(c: ModelBuilderApi) => void> = [
    (c) => tractor(c),
    (c) => tractor(c, tractorShape(1.05), { cab: true, roof: '#e9e6dc' }),
    (c) => {
      crawlerTracks(c, 2.1, 0.5, 1.6, 0.32);
      c.mat('iron-black').box(1.0, 0.18, 1.2, { y: 0.36 });
      c.at({ ry: 0.25 }, (d) => {
        d.mat('paint').box(1.45, 0.62, 1.25, { y: 0.56, z: 0.5, round: 0.14 });
        workCab(d, [-0.26, 0.58, -0.3], [0.86, 1.6, 0.95]);
        d.at({ x: 0.32, y: 0.75, z: -0.5 }, (e) => diggerArm(e, 2.7, 0.7));
      });
    },
    (c) => {
      crawlerTracks(c, 2.9, 0.85, 2.2, 0.45);
      c.mat('paint').box(1.1, 0.7, 1.6, { y: 0.7, z: -0.75, bevel: 0.06 }).box(1.4, 0.5, 1.1, { y: 0.7, z: 0.8, bevel: 0.05 });
      workCab(c, [0, 1.15, 0.6], [1.25, 1.5, 1.25], '#d9a514');
      c.at({ z: -1.95 }, (d) => dozerBlade(d, 2.7, 0.85));
    },
    (c) => {
      tractor(c, tractorShape(1), { roof: '#c8a21a' });
      c.at({ z: -2.25 }, (d) => loaderBucket(d, 1.8, [1.5, 1.25]));
    },
  ];
  row.forEach((draw, i) => still(b).at({ x: (i - 2) * 3.2 }, draw));
}
