/** Catalogue of `@kit/vehicle`: bodies, complete cars, two-wheelers, lorries, buses, machines and loose parts in rows. `--export <name>` shows one group. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import * as kit from '../../src/kit/vehicle/index.ts';
import type { CarShape, CarSpec, GrilleShape, LampShape, PanelPlan } from '../../src/kit/vehicle/index.ts';

type Draw = (b: ModelBuilderApi) => void;

/** Many vehicles in one picture would repeat node names: draws every movable part as fixed geometry. */
const still = (b: ModelBuilderApi): ModelBuilderApi => Object.assign(b, {
  node: (_name: string, pivot: Vec3, fn: (b: ModelBuilderApi) => void) => b.at(pivot[0], pivot[1], pivot[2], fn), anchor: () => b,
});

/** Draws a list side by side, `perRow` in each row. */
function rows(b: ModelBuilderApi, list: readonly Draw[], perRow: number, dx: number, dz: number): void {
  const last = Math.min(perRow, list.length) - 1;
  list.forEach((draw, i) => still(b).at({ x: (last / 2 - (i % perRow)) * dx, z: (Math.floor(i / perRow) - (Math.ceil(list.length / perRow) - 1) / 2) * dz }, draw));
}

const MID = { radius: 0.32, width: 0.21 }, BIG = { radius: 0.37, width: 0.24 };
const SALOON = kit.saloonShape({ length: 4.6, width: 1.8, height: 1.47, wheelbase: 2.7, frontOverhang: 0.88, wheel: MID });
const HATCH = kit.hatchShape({ length: 4.05, width: 1.77, height: 1.46, wheelbase: 2.55, frontOverhang: 0.82, wheel: { radius: 0.325, width: 0.225 } });
const WAGON = kit.wagonShape({ length: 4.6, width: 1.8, height: 1.5, wheelbase: 2.68, frontOverhang: 0.88, wheel: MID });
const SUV = kit.suvShape({ length: 4.55, width: 1.86, height: 1.7, wheelbase: 2.68, frontOverhang: 0.88, wheel: BIG });
const COUPE = kit.coupeShape({ length: 4.45, width: 1.85, height: 1.32, wheelbase: 2.6, frontOverhang: 0.88, wheel: { radius: 0.34, width: 0.25 } });
const ROADSTER = kit.roadsterShape({ length: 4.05, width: 1.78, height: 1.24, wheelbase: 2.38, frontOverhang: 0.8, wheel: { radius: 0.315, width: 0.225 } });
const SUPERCAR = kit.supercarShape({ length: 4.5, width: 1.98, height: 1.17, wheelbase: 2.65, frontOverhang: 1.02, wheel: { radius: 0.345, width: 0.26 } });
const VAN = kit.vanShape({ length: 5.9, width: 2.02, height: 2.55, wheelbase: 3.6, frontOverhang: 0.98, wheel: { radius: 0.35, width: 0.23 } });
const PICKUP = kit.pickupShape({ length: 5.3, width: 1.88, height: 1.8, wheelbase: 3.15, frontOverhang: 0.88, wheel: { radius: 0.39, width: 0.26 } }, { cabEnd: 0.45 });
const CLASSIC = kit.classicShape({ length: 4.15, width: 1.6, height: 1.42, wheelbase: 2.42, frontOverhang: 0.72, wheel: { radius: 0.3, width: 0.165 } });

/** Every body style without face or cabin. */
export function bodies(b: ModelBuilderApi): void {
  const all: Array<[CarShape, Partial<PanelPlan>, (0 | 1 | 2)?]> = [
    [SALOON, {}], [HATCH, { rear: 'hatch' }], [WAGON, { rear: 'hatch' }], [SUV, { rear: 'hatch' }], [CLASSIC, {}],
    [COUPE, {}, 1], [ROADSTER, { open: true }, 1], [SUPERCAR, {}, 1], [VAN, { rear: 'hatch' }, 1], [PICKUP, { rear: 'bed' }],
  ];
  rows(b, all.map(([shape, plan, sides], i): Draw => (c) => {
    const body = kit.carBody(shape), p = new kit.Panels(c, body, kit.panelPlan(body, plan, sides));
    kit.bodyPanels(c, p);
    kit.doors(c, p);
    kit.bonnet(c, p);
    kit.boot(c, p);
    kit.wheels(c, shape, { rim: kit.RIM_STYLES[i]! });
  }), 5, 2.7, 6.2);
}

const head = (y: number, look: LampShape['look'], more: Partial<LampShape> = {}): LampShape => ({ shape: [[0.5, y], [0.52, y + 0.07], [0.8, y + 0.11], [1.06, y + 0.14], [1.12, y + 0.12], [0.96, y + 0.03], [0.78, y - 0.01]], look, round: 0.015, indicator: 0.16, ...more });
const tail = (y: number, look: LampShape['look'], more: Partial<LampShape> = {}): LampShape => ({ shape: [[0.42, y], [0.42, y + 0.12], [0.74, y + 0.14], [1.0, y + 0.14], [1.04, y + 0.09], [0.86, y - 0.02]], look, round: 0.015, indicator: 0.18, reverse: 0.16, ...more });
const mouth = (y: number, w: number, h: number, look: GrilleShape['look'], more: Partial<GrilleShape> = {}): GrilleShape => ({ shape: [[0, y], [w, y], [w + 0.05, y + h * 0.6], [w - 0.02, y + h], [0, y + h]], look, ...more });

const police: CarSpec = {
  shape: SALOON, wheels: { rim: 'steel', color: '#2b2d30' }, head: [head(0.62, 'projector')], tail: [tail(0.82, 'slats')], grilles: [mouth(0.6, 0.42, 0.1, 'mesh'), mouth(0.26, 0.5, 0.13, 'cells')], plates: { series: 'A' }, exhaust: { x: -0.5, y: 0.27 }, badge: { shape: 'shield', front: 0.66, rear: 0.9 },
  extra: (b, p) => {
    kit.onRoof(b, p, 0, -0.1, (c) => kit.sirenBar(c));
  },
  decor: (b, p, side) => {
    kit.sideStrip(b, p, -0.9, 0.95, 0.42, 'metal-painted#1d3f8f', 0.09, 0.003);
    kit.wallText(b, p, p.car.wall.side(-0.32, 0.66), 'POLİS', 0.14, 'black', { side });
  },
};
const rally: CarSpec = {
  shape: HATCH, panels: { rear: 'hatch', archTrim: ['paint', 0.05] }, wheels: { rim: 'multi', color: '#f0efe9', rimSize: 0.7 }, head: [head(0.6, 'matrix', { indicator: 0 })], tail: [tail(0.8, 'rings')], grilles: [mouth(0.52, 0.46, 0.1, 'cells'), mouth(0.22, 0.56, 0.2, 'open')],
  exhaust: { x: 0, y: 0.26, style: 'twin' }, cabin: { rows: 1, kind: 'sport', look: { dash: '#1c1d1f' } },
  extra: (b, p) => {
    kit.splitter(b, p, 0.06);
    kit.mudFlaps(b, p);
    kit.rollCage(b, p);
  },
  bootExtra: (b, p) => kit.tailSpoiler(b, p, 'roof', 1.1, 0.24, 0.08, 'carbon'),
  decor: (b, p, side) => {
    kit.stripes(b, p, [[0.06, 0.2]], 'metal-painted#1f3f8c');
    kit.doorNumber(b, p, '34', -0.2, 0.66, side, { r: 0.17 });
  },
};
const cabrio: CarSpec = {
  shape: ROADSTER, doors: 1, panels: { open: true, glassTrim: 'chrome' }, wheels: { rim: 'star' }, head: [{ shape: [[0.56, 0.54], [0.56, 0.68], [0.7, 0.7], [0.74, 0.62], [0.68, 0.54]], round: 0.05, look: 'round', indicator: 0 }], tail: [tail(0.66, 'round')],
  grilles: [mouth(0.32, 0.34, 0.15, 'vertical', { frame: 'chrome', count: 9 })], exhaust: { x: 0.42, y: 0.25 }, plates: { front: 0.25, rear: 0.5 }, cabin: { rows: 1, kind: 'sport', look: { dash: '#3a2418', seat: '#8a4a26' } }, aerial: null,
};
const jeep: CarSpec = {
  shape: SUV, panels: { rear: 'hatch', cladding: ['black', 0.3], archTrim: ['black', 0.06] }, wheels: { rim: 'five' }, head: [head(0.82, 'led', { strip: 'top' })], tail: [tail(0.92, 'bar')], grilles: [mouth(0.72, 0.44, 0.17, 'bars', { frame: 'chrome', count: 5 }), mouth(0.36, 0.5, 0.14, 'slats')],
  exhaust: { x: -0.55, y: 0.33 }, plates: { front: 0.55, rear: 0.78, rearOnBoot: true },
  extra: (b, p) => {
    kit.roofRails(b, p, -0.5, 1.3);
    kit.onRoof(b, p, 0, 0.35, (c) => kit.roofRack(c, 1.15, 1.5), 0.05);
    kit.onRoof(b, p, 0.2, 0.35, (c) => kit.ladder(c, 1.6), 0.13);
  },
};
const truck: CarSpec = {
  shape: PICKUP, panels: { rear: 'bed', archTrim: ['black', 0.05] }, wheels: { rim: 'split' }, head: [head(0.86, 'reflector')], tail: [{ shape: [[0.74, 0.86], [0.74, 1.1], [0.98, 1.1], [0.98, 0.86]], round: 0.02, look: 'slats', indicator: 0, reverse: 0 }],
  grilles: [mouth(0.72, 0.44, 0.24, 'slats', { frame: 'chrome', count: 4 }), mouth(0.42, 0.5, 0.14, 'mesh')], plates: { front: 0.58, rear: 0.56 }, cabin: { rows: 2 },
  extra: (b, p) => {
    kit.bumperStrip(b, p, 'tail', 0.48, 0.07, 'chrome', undefined, 0.12);
    b.at({ y: 0.72, z: 1.8 }, (c) => kit.crates(c, [1.3, 1.3, 0.6]));
  },
};
const family: CarSpec = {
  shape: WAGON, panels: { rear: 'hatch' }, wheels: { rim: 'ten' }, head: [head(0.62, 'led', { strip: 'bottom' })], tail: [tail(0.84, 'led')], grilles: [mouth(0.6, 0.42, 0.11, 'bars'), mouth(0.26, 0.5, 0.13, 'cells')], exhaust: { x: -0.5, y: 0.27 }, plates: { rear: 0.74, rearOnBoot: true },
  extra: (b, p) => kit.onRoof(b, p, 0, 0.3, (c) => kit.roofBox(c), 0.02),
};
const old: CarSpec = {
  shape: CLASSIC, wheels: { rim: 'classic', band: '#e9e6da' }, mirror: 'round', head: [{ shape: [[0.42, 0.5], [0.42, 0.66], [0.58, 0.67], [0.6, 0.5]], round: 0.07, look: 'round', indicator: 0 }], tail: [{ shape: [[0.5, 0.56], [0.5, 0.7], [0.68, 0.7], [0.68, 0.56]], round: 0.01, look: 'plain', indicator: 0.3 }],
  grilles: [{ shape: [[0, 0.51], [0.38, 0.51], [0.38, 0.65], [0, 0.65]], look: 'bars', count: 7, bar: 'chrome', frame: 'chrome' }], plates: { front: 0.3, rear: 0.36 }, exhaust: { x: -0.4, y: 0.24 }, cabin: { rows: 2, look: { dash: '#4a3424', seat: '#6b4a30' } },
  extra: (b, p) => {
    kit.bumperStrip(b, p, 'nose', 0.42, 0.07, 'chrome', undefined, 0.09);
    kit.bumperStrip(b, p, 'tail', 0.46, 0.07, 'chrome', undefined, 0.09);
  },
  decor: (b, p) => kit.sideStrip(b, p, -1.9, 1.95, 0.6, 'chrome', 0.02),
};
const ambulance: CarSpec = {
  shape: VAN, doors: 1, panels: { rear: 'hatch', blind: 'sides', archTrim: ['black', 0.03] }, mirror: 'van', wheels: { rim: 'steel', color: '#c9cccf' }, head: [head(0.8, 'reflector')], tail: [{ shape: [[0.78, 0.9], [0.78, 1.3], [0.94, 1.3], [0.94, 0.9]], round: 0.02, look: 'slats', indicator: 0, reverse: 0 }],
  grilles: [mouth(0.74, 0.44, 0.17, 'slats'), mouth(0.36, 0.5, 0.14, 'mesh')], plates: { front: 0.6, rear: 0.8 }, cabin: { rows: 1 },
  extra: (b, p) => {
    kit.onRoof(b, p, 0, -1.0, (c) => kit.sirenBar(c, 1.3, ['led-blue', 'led-blue']));
  },
  decor: (b, p, side) => kit.wallText(b, p, p.car.wall.side(1.1, 0.95), 'AMBULANS', 0.24, 'metal-painted#c1121f', { side }),
};
const racer: CarSpec = {
  shape: SUPERCAR, doors: 1, panels: { rear: 'engine', frameless: true }, engine: 'rear', wheels: { rim: 'race', color: '#c9a227' }, head: [{ shape: [[0.6, 0.5], [0.62, 0.54], [0.95, 0.6], [1.12, 0.6], [0.95, 0.54]], round: 0.01, look: 'led', indicator: 0 }], tail: [{ shape: [[0.3, 0.7], [0.3, 0.75], [0.98, 0.75], [0.94, 0.69]], round: 0.01, look: 'bar', indicator: 0.1 }],
  grilles: [mouth(0.2, 0.5, 0.12, 'mesh')], plates: { front: null, rear: null }, exhaust: { x: 0.12, y: 0.5, style: 'twin' }, cabin: { rows: 1, kind: 'sport' }, aerial: null, scoops: [{ outline: [[0.64, 0.4], [0.7, 0.68], [0.96, 0.74], [0.92, 0.42]], depth: 0.1 }],
  extra: (b, p) => {
    kit.diffuser(b, p, 1.3, 7);
    kit.splitter(b, p, 0.1);
    kit.louvres(b, p);
  },
  bootExtra: (b, p) => kit.rearWing(b, p, 1.95, 1.8, { height: 0.3, chord: 0.3, strut: 'swan', double: true }),
  decor: (b, p, side) => {
    kit.stripes(b, p, [[0.1, 0.32]], 'metal-painted#e9e6da');
    kit.doorNumber(b, p, '7', 0.1, 0.5, side, { r: 0.16 });
  },
};

/** Complete cars that wear the service and race parts. */
export function cars(b: ModelBuilderApi): void {
  rows(b, [police, rally, cabrio, jeep, truck, family, old, ambulance, racer].map((spec): Draw => (c) => void kit.car(c, spec)), 5, 2.9, 6.6);
}

/** Everything on two wheels. */
export function bikes(b: ModelBuilderApi): void {
  rows(b, [
    (c) => {
      kit.scooter(c, { frame: kit.scooterFrame(), style: 'city', plate: '34 VZR 76', screen: 0.3 });
      kit.carrier(c, 0.86, 0.62, 0.98);
      c.at(0, 0.87, 0.8, (d) => kit.deliveryBox(d));
    },
    (c) => kit.scooter(c, { frame: kit.scooterFrame(1.27, 0.215), style: 'retro', rim: 'disc', rimColor: '#c9ccce', seat: '#6b3f22', plate: '34 RTR 12' }),
    ...(['naked', 'sport', 'cruiser', 'enduro', 'classic'] as const).map((style): Draw => (c) => kit.motorcycle(c, { frame: kit.motorcycleFrame(style), style, plate: '34 MTR 55' })),
    ...(['city', 'road', 'mountain'] as const).map((style): Draw => (c) => kit.bicycle(c, { frame: kit.bicycleFrame(style), style })),
    (c) => kit.kickScooter(c),
  ], 6, 1.15, 2.4);
}

const LORRY = new kit.Lorry({ length: 7.6, width: 2.4, axles: [-2.55, 1.75], twin: [1, 2], wheel: { radius: 0.48, width: 0.25 }, cab: { length: 1.95, height: 2.75 }, frame: 1.05 });
const LORRY_HEAD: LampShape = { shape: [[0.72, 0.68], [0.7, 0.84], [1.08, 0.88], [1.2, 0.86], [1.2, 0.7], [1.0, 0.66]], round: 0.03, look: 'reflector', count: 2, indicator: 0.2 };
const LORRY_GRILLES: GrilleShape[] = [{ shape: [[0, 0.95], [0.8, 0.95], [0.74, 1.32], [0, 1.34]], look: 'slats', count: 5 }, { shape: [[0, 0.62], [0.6, 0.62], [0.6, 0.76], [0, 0.76]], look: 'cells', count: 9 }];

/** One lorry with every load. */
export function lorries(b: ModelBuilderApi): void {
  const { load } = LORRY, w = 2.4, l = load.length;
  const loads: Draw[] = [
    (c) => kit.cargoBox(c, [l, w, 2.35]),
    (c) => {
      kit.dropSides(c, [l, w, 0.5]);
      c.at({ y: 0.14 }, (d) => kit.crates(d, [l - 0.4, w - 0.2, 0.9]));
    },
    (c) => {
      kit.dropSides(c, [l, w, 0.5], '#4f5b45');
      c.at({ y: 0.58 }, (d) => kit.tarpaulin(d, [l, w, 1.6], '#3d5a3a'));
    },
    (c) => kit.tipper(c, [l, w, 0.95]), (c) => kit.tank(c, [l, w * 0.98, 1.7]), (c) => kit.garbageBody(c, [l, w, 2.0]), (c) => kit.mixerDrum(c, [l, w, 2.7]),
    (c) => {
      kit.dropSides(c, [l, w, 0.06]);
      c.at({ y: 0.14 }, (d) => kit.shippingContainer(d, 5.4));
    },
  ];
  rows(b, loads.map((draw, i): Draw => (c) => {
    kit.chassis(c, LORRY, { wheels: { rim: 'truck', rimSize: 0.6, color: '#c6c9cb' }, plate: '34 KMY 507' });
    kit.lorryCab(c, LORRY, { head: LORRY_HEAD, grilles: LORRY_GRILLES, skirt: ['plastic', '#2a2c2f', 0.66], plate: '34 KMY 507', deflector: i === 0 ? 0.62 : 0, visor: true });
    c.at({ y: LORRY.shape.frame, z: load.z }, draw);
  }), 4, 4.4, 10);
}

/** Articulated bus: two box bodies with open ends and bellows between them. */
export function longBus(b: ModelBuilderApi): void {
  const common = { width: 2.55, height: 3.02, sill: 0.3, wheel: { radius: 0.478, width: 0.275 }, tuck: 0.05, noseCorner: 0.34, shoulder: [0.2, 0.2, 0.16] as const };
  const front = new kit.BoxBody({ ...common, length: 10, axles: [-2.3, 3.3], noseBow: 0.2, nose: [[0.3, 0.06], [0.95, 0], [2.3, 0.13], [3.02, 0.3]], tail: [[0.3, 0], [3.02, 0]] });
  const back = new kit.BoxBody({ ...common, length: 7, axles: [0.6], twin: [2], nose: [[0.3, 0], [3.02, 0]], tail: [[0.3, 0.08], [0.6, 0], [3.02, 0.12]] });
  const look = { flush: true, glass: '#2c373d', roof: 'white' };
  const c = still(b);
  c.at({ z: -4.4 }, (d) => {
    kit.boxBody(d, front, { ...look, openTail: true, windows: [{ z: [-3, 4.4], y: [1.12, 2.5], panes: 5 }], doors: [{ name: 'door.1', z: [-4.4, -3.2], y: [0.36, 2.5], side: 'r', leaves: 2 }], screens: [front.screen('nose', 1.28, 1.16, 2.42, 0.14, 1.22)] });
    kit.ledSign(d, front, front.wall.nose(0, 2.6), 1.9, 0.26, '34 AVCILAR');
    kit.axleWheels(d, front, { rim: 'truck' });
    kit.busMirrors(d, front);
  });
  c.at({ z: 1.35 }, (d) => kit.bellows(d, 2.55, 3.02, 1.9));
  c.at({ z: 5.6 }, (d) => {
    kit.boxBody(d, back, { ...look, openNose: true, windows: [{ z: [-2.8, 2.9], y: [1.12, 2.5], panes: 4 }], screens: [back.screen('tail', 1.02, 1.62, 2.4, 0.12)] });
    kit.axleWheels(d, back, { rim: 'truck' });
    kit.roofUnit(d, back, 0.4, 2.4);
  });
}

/** Tractors and crawlers. */
export function machines(b: ModelBuilderApi): void {
  rows(b, [
    (c) => kit.tractor(c), (c) => kit.tractor(c, kit.tractorShape(1.05), { cab: true, roof: '#e9e6dc' }),
    (c) => {
      kit.crawlerTracks(c, 2.1, 0.5, 1.6, 0.32);
      c.mat('iron-black').box(1.0, 0.18, 1.2, { y: 0.36 });
      c.at({ ry: 0.25 }, (d) => {
        d.mat('paint').box(1.45, 0.62, 1.25, { y: 0.56, z: 0.5, round: 0.14 });
        kit.workCab(d, [-0.26, 0.58, -0.3], [0.86, 1.6, 0.95]);
        d.at({ x: 0.32, y: 0.75, z: -0.5 }, (e) => kit.diggerArm(e, 2.7, 0.75));
      });
    },
    (c) => {
      kit.crawlerTracks(c, 2.9, 0.85, 2.2, 0.45);
      c.mat('paint').box(1.1, 0.7, 1.6, { y: 0.7, z: -0.75, bevel: 0.06 }).box(1.4, 0.5, 1.1, { y: 0.7, z: 0.8, bevel: 0.05 });
      kit.workCab(c, [0, 1.15, 0.6], [1.25, 1.5, 1.25], '#d9a514');
      c.at({ z: -1.95 }, (d) => kit.dozerBlade(d, 2.7, 0.85));
    },
    (c) => {
      kit.tractor(c, kit.tractorShape(1), { roof: '#c8a21a' });
      c.at({ z: -2.25 }, (d) => kit.loaderBucket(d, 1.8, [1.5, 1.25]));
    },
  ], 5, 3.2, 5);
}

/** Rims, plates, lettering, badges, signs and beacons on a wall. */
export function parts(b: ModelBuilderApi): void {
  kit.RIM_STYLES.forEach((rim, i) => b.at({ x: ((i % 8) - 3.5) * -0.8, y: 0.36 + Math.floor(i / 8) * 0.8, ry: Math.PI / 2 }, (c) => kit.wheel(c, { radius: 0.34, width: 0.22 }, { rim, rimSize: 0.72 })));
  b.at({ x: 2.4, y: 1.75 }, (c) => kit.numberPlate(c, '34 ABC 123')).at({ x: 1.6, y: 1.75 }, (c) => kit.numberPlate(c, '34 TBK 58', { twoLines: true }));
  (['oval', 'shield', 'disc', 'wing', 'bars', 'diamond'] as const).forEach((shape, i) => b.at({ x: 0.9 - i * 0.35, y: 1.83 }, (c) => kit.badge(c, shape, 0.1)));
  b.at({ x: 3.6, y: 0.9 }, (c) => kit.halo(c));
  b.at({ x: -1.6, y: 1.7 }, (c) => kit.taxiSign(c)).at({ x: -2.3, y: 1.7 }, (c) => kit.beacon(c)).at({ x: -2.9, y: 1.7 }, (c) => kit.sirenBar(c, 0.8));
  b.mat('black').at({ y: 2.2 }, (c) => void kit.lettering(c, 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ', 0.14)).at({ y: 2.0 }, (c) => void kit.lettering(c, '0123456789 QWX-/+:', 0.14));
}

/** The whole kit. */
export default function catalogue(b: ModelBuilderApi): void {
  const groups: ReadonlyArray<readonly [Draw, number]> = [[parts, -13], [bikes, -9], [cars, 0], [bodies, 14], [machines, 23], [lorries, 36], [longBus, 0]];
  for (const [draw, z] of groups) b.at(draw === longBus ? { x: -13, z: 10 } : { z }, draw);
}
