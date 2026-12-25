/** Articulated rapid-transit bus: two box bodies with bellows between them, three axles, four doors. */
import type { ColliderShape, ModelBuilderApi, SeatDef, VehicleDef, VehicleManifest, WheelDef } from '@contracts';
import {
  bellows, BoxBody, boxBody, boxColliders, busCabin, busMirrors, busSeat, busSeats, carPhysics, decal, grille, grilleLoop, headlamps, ledSign, plateNumber, plateOn, roofUnit, taillamps, wheelPair,
  wipersOn, wrapLoop, type BusCabin, type BusRow, type GrilleShape, type LampShape,
} from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Centres of the two halves and of the joint, in metres from the middle of the vehicle. */
const FRONT_Z = -4.4, REAR_Z = 5.95, JOINT_Z = 1.55;
const WIDTH = 2.55, HEIGHT = 3.15, FLOOR = 0.36, HIGH = 0.72;
const WHEEL = { radius: 0.478, width: 0.275 };

const shared = { width: WIDTH, height: HEIGHT, sill: 0.3, wheel: WHEEL, tuck: 0.05, archGap: 0.07, shoulder: [0.18, 0.2, 0.14] as const };
const front = new BoxBody({
  ...shared, length: 10.7, axles: [-2.65, 3.3], twin: [1, 2],
  nose: [[0.3, 0.14], [0.55, 0.03], [0.9, 0], [1.15, 0.04], [2.3, 0.3], [2.85, 0.46], [3.15, 0.68]], noseBow: 0.34, noseCorner: 0.42,
  tail: [[0.3, 0], [3.15, 0]], tailBow: 0, tailCorner: 0.06,
});
const rear = new BoxBody({
  ...shared, length: 7.6, axles: [1.25], twin: [2],
  nose: [[0.3, 0], [3.15, 0]], noseBow: 0, noseCorner: 0.06,
  tail: [[0.3, 0.1], [0.65, 0], [1.6, 0.02], [2.6, 0.12], [3.15, 0.3]], tailBow: 0.08, tailCorner: 0.28,
});

const HEAD: LampShape = { shape: [[0.62, 0.7], [0.66, 0.8], [1.2, 0.95], [1.38, 0.98], [1.36, 0.86], [1.1, 0.74]], round: 0.02, look: 'projector', count: 2, strip: 'top', indicator: 0.2 };
const TAIL: LampShape = { shape: [[1.02, 0.8], [1.02, 1.75], [1.16, 1.75], [1.16, 0.8]], round: 0.03, look: 'rings', count: 1, indicator: 0 };
const BUMPER: GrilleShape = { shape: [[0, 0.4], [0.7, 0.4], [0.76, 0.54], [0, 0.56]], look: 'slats', count: 3 };
const ENGINE: GrilleShape = { shape: [[0, 0.56], [0.8, 0.56], [0.8, 1.25], [0, 1.25]], look: 'slats', count: 8, end: 'tail', depth: 0.04 };

const TEAL = '#0f8b92', RED = '#d81e3c';
const CLOTH = '#1f6f78', SHELL = '#565b63';
const row = (z: number, floor: number, left: 0 | 1 | 2 = 2, right: 0 | 1 | 2 = 2): BusRow => ({ z, floor, left, right });
const frontCabin: BusCabin = {
  floor: [[-5.1, FLOOR]], driver: [-0.72, 1.14, -3.9], poles: [-2.9, -1.5, 0.1, 1.5, 4.3],
  rows: [row(-1.7, FLOOR, 2, 0), row(-0.85, FLOOR, 2, 0), row(1.2, FLOOR), row(2.1, FLOOR), row(3.0, FLOOR, 1, 1), row(3.9, FLOOR, 1, 1)],
  seat: CLOTH, seatShell: SHELL,
};
const REAR_ROWS = [row(-3.0, FLOOR, 2, 0), row(-0.45, FLOOR, 2, 0), row(1.2, HIGH), row(2.0, HIGH, 2, 0), row(2.8, HIGH, 2, 0)];
/** Only for the seat list: the rear half has no driver. */
const rearCabin: BusCabin = { floor: [[-3.75, FLOOR], [0.55, HIGH]], driver: [0, 0, 0], rows: REAR_ROWS };

const ROUTES = [['34G', 'SÖĞÜTLÜÇEŞME'], ['34', 'ZİNCİRLİKUYU'], ['34BZ', 'BEYLİKDÜZÜ'], ['34A', 'CEVİZLİBAĞ'], ['34AS', 'AVCILAR']] as const;

const FRONT_STRIPES = [[-5.05, -4.6], [-2.02, 0.2], [1.66, 2.68], [3.92, 5.34]] as const;
const REAR_STRIPES = [[-3.76, -2.05], [-0.55, 0.62], [3.32, 3.55]] as const;

/** Coloured sweep along both flanks of one half: points are `[z, y]` in the frame of that half. */
function stripe(b: ModelBuilderApi, box: BoxBody, tint: string, points: ReadonlyArray<readonly [number, number]>): void {
  // The thin red lines vanish at a distance.
  if (b.lod > 0) {
    // Further away the teal sweep is one flat board per stretch and the thin red line is gone.
    const [z0, z1] = [points[0]![0], points[points.length - 1]![0]];
    if (tint === TEAL) b.mirrorX((c) => c.mat('metal-painted', tint).box(0.01, 0.3, z1 - z0, { x: WIDTH / 2 + 0.004, y: 0.7, z: (z0 + z1) / 2 }));
    return;
  }
  b.mirrorX((c) => decal(c, box, points.map(([z, y]) => box.wall.side(z, y)), 'metal-painted', tint, 0.004));
}

function frontHalf(b: ModelBuilderApi, route: string, stop: string): void {
  const { wall } = front;
  boxBody(b, front, {
    windows: [
      { z: [-3.55, 5.27], y: [1.15, 2.6], panes: 6, side: 'l', round: 0.1 }, { z: [-4.75, -3.72], y: [1.15, 2.6], side: 'l', round: 0.1 },
      { z: [-2.95, 0.1], y: [1.15, 2.6], panes: 2, side: 'r', round: 0.1 }, { z: [1.75, 5.27], y: [1.15, 2.6], panes: 3, side: 'r', round: 0.1 },
    ],
    doors: [{ name: 'door.1', z: [-4.55, -3.3], y: [0.34, 2.6], side: 'r', leaves: 2 }, { name: 'door.2', z: [0.28, 1.58], y: [0.34, 2.6], side: 'r', leaves: 2 }],
    screens: [front.screen('nose', 1.3, 1.14, 2.68, 0.2, 1.2)],
    openings: [wrapLoop(front, 'nose', HEAD.shape, HEAD.round), grilleLoop(front, BUMPER)],
    skirt: ['plastic', '#25272a', 0.5], flush: true, glass: '#24343b', openTail: true,
  });
  headlamps(b, front, HEAD);
  grille(b, front, BUMPER);
  busCabin(b, front, frontCabin);
  busMirrors(b, front, 2.72, 0.66);
  wipersOn(b, wall, 1.2, 0.95);
  // Battery and cooling housings behind a raised cowl: the roofline of the fleet.
  roofUnit(b, front, -2.3, 2.6, 1.9, 0.24, '#c9ced2');
  roofUnit(b, front, 1.4, 3.4, 1.8, 0.2, '#2c3034');
  // The stripes stop short of the wheel arches.
  for (const [z0, z1] of FRONT_STRIPES) {
    stripe(b, front, TEAL, [[z0, 0.68], [z0, 0.98], [z1, 1.0], [z1, 0.7]]);
    stripe(b, front, RED, [[z0, 0.58], [z0, 0.68], [z1, 0.7], [z1, 0.6]]);
  }
  ledSign(b, front, wall.nose(0, 2.9), 1.7, 0.24, `${route} ${stop}`);
  ledSign(b, front, wall.side(-2.45, 2.44), 0.9, 0.2, `${route} ${stop}`);
  plateOn(b, front, 'nose', 0.45, plateNumber(b, { series: 'HO' }));
}

/** The kit's cabin always brings a driver's place, so the rear half furnishes itself. */
function trailerCabin(b: ModelBuilderApi): void {
  if (!b.detail) return;
  const half = WIDTH / 2 - 0.09;
  b.mat('rubber', '#4a4d52').ao(0.7).box(half * 2, 0.02, 4.3, { y: FLOOR - 0.02, z: -1.6 }).box(half * 2, 0.02, 3.09, { y: HIGH - 0.02, z: 2.095 }).box(half * 2, HIGH - FLOOR, 0.02, { y: FLOOR, z: 0.55 });
  b.mirrorX((c) => c.mat('lamp', '#f4f1e6').ao(1).box(0.12, 0.012, 6, { x: half * 0.52, y: HEIGHT - 0.19, skip: 't' }));
  for (const r of REAR_ROWS) {
    for (const x of [...(r.left ? [-half + 0.25] : []), ...(r.left === 2 ? [-half + 0.7] : []), ...(r.right ? [half - 0.25] : []), ...(r.right === 2 ? [half - 0.7] : [])]) b.at({ x, y: r.floor, z: r.z }, (c) => busSeat(c, CLOTH, SHELL));
  }
  b.mat('metal-painted', '#d8b21a').ao(1);
  b.mirrorX((c) => {
    for (const z of [-2.4, -0.9, 0.3]) c.cylinder(0.017, HEIGHT - 0.17 - FLOOR, { x: 0.42, y: FLOOR, z, segments: 6 });
    c.tube([[0.42, HEIGHT - 0.42, -2.4], [0.42, HEIGHT - 0.42, 0.3]], 0.015, { segments: 5 });
  });
}

function rearHalf(b: ModelBuilderApi, route: string): void {
  const { wall } = rear;
  boxBody(b, rear, {
    windows: [
      { z: [-3.7, 3.45], y: [1.15, 2.6], panes: 5, side: 'l', round: 0.1 },
      { z: [-3.7, -2.1], y: [1.15, 2.6], side: 'r', round: 0.1 }, { z: [-0.5, 1.8], y: [1.15, 2.6], panes: 2, side: 'r', round: 0.1 },
    ],
    doors: [{ name: 'door.3', z: [-1.95, -0.65], y: [0.34, 2.6], side: 'r', leaves: 2 }, { name: 'door.4', z: [2.0, 3.25], y: [0.72, 2.6], side: 'r', leaves: 2 }],
    screens: [rear.screen('tail', 0.95, 1.6, 2.6, 0.14)],
    openings: [wrapLoop(rear, 'tail', TAIL.shape, TAIL.round), grilleLoop(rear, ENGINE)],
    skirt: ['plastic', '#25272a', 0.5], flush: true, glass: '#24343b', openNose: true,
  });
  taillamps(b, rear, TAIL, 'body');
  grille(b, rear, ENGINE);
  trailerCabin(b);
  roofUnit(b, rear, -1.4, 2.8, 1.85, 0.22, '#c9ced2');
  roofUnit(b, rear, 2.0, 2.2, 1.7, 0.18, '#2c3034');
  for (const [z0, z1] of REAR_STRIPES) {
    stripe(b, rear, TEAL, [[z0, 0.74], [z0, 1.04], [z1, 1.06], [z1, 0.76]]);
    stripe(b, rear, RED, [[z0, 0.64], [z0, 0.74], [z1, 0.76], [z1, 0.66]]);
  }
  ledSign(b, rear, wall.tail(0, 2.82), 0.66, 0.24, route);
  plateOn(b, rear, 'tail', 1.4, plateNumber(b, { series: 'HO' }));
}

/** A few boxes: two halves with their window bands, the joint, the roof housings and the wheels. */
function distant(b: ModelBuilderApi): void {
  for (const [z, length] of [[FRONT_Z, 10.7], [REAR_Z, 7.6]] as const) {
    b.mat('paint').box(WIDTH, HEIGHT - 0.34, length, { y: 0.34, z });
    b.mat('window', '#10151a').box(WIDTH + 0.02, 1.45, length - 0.3, { y: 1.15, z, skip: 'tb' });
    b.mat('plastic', '#2c3034').box(1.8, 0.21, length * 0.65, { y: HEIGHT, z, skip: 'b' });
  }
  // Wind screen and rear window, so that it has a face.
  b.mat('window', '#10151a').box(WIDTH - 0.25, 1.55, 0.02, { y: 1.15, z: -9.755 }).box(WIDTH - 0.6, 1, 0.02, { y: 1.6, z: 9.755 });
  b.mat('rubber', '#2b2c2f').box(WIDTH - 0.12, HEIGHT - 0.4, 1.3, { y: 0.34, z: JOINT_Z, skip: 'nb' });
  for (const z of [FRONT_Z - 2.65, FRONT_Z + 3.3, REAR_Z + 1.25]) b.mirrorX((c) => c.mat('rubber').at({ x: front.tyreX - 0.27, y: WHEEL.radius, z, rz: -Math.PI / 2 }, (d) => d.cylinder(WHEEL.radius, 0.3, { segments: 8 })));
}

function bus(b: ModelBuilderApi, seed: number): void {
  const [route, stop] = ROUTES[Math.abs(seed) % ROUTES.length]!;
  if (b.lod === 2) {
    distant(b);
    return;
  }
  b.at({ z: FRONT_Z }, (c) => frontHalf(c, route, stop));
  b.at({ z: REAR_Z }, (c) => rearHalf(c, route));
  wheelPair(b, 'wheel.f', front.tyreX, FRONT_Z - 2.65, WHEEL, LOOK);
  wheelPair(b, 'wheel.2', front.tyreX, FRONT_Z + 3.3, WHEEL, LOOK, true);
  wheelPair(b, 'wheel.r', rear.tyreX, REAR_Z + 1.25, WHEEL, LOOK, true);
  const joint = (c: ModelBuilderApi): void => {
    bellows(c, WIDTH, HEIGHT - 0.02, 1.24, 0.34);
    // Turntable floor between the two halves.
    if (c.detail) c.mat('rubber', '#3a3c40').ao(0.7).cylinder(0.95, 0.02, { y: FLOOR - 0.02, segments: 20 });
  };
  if (b.detail) b.node('articulation', [0, 0, JOINT_Z], joint);
  else b.at({ z: JOINT_Z }, joint);
}

const LOOK = { rim: 'truck', rimSize: 0.6, color: '#b9bdc1' } as const;

/** Wheels in the order of the axles: front (steered), middle, rear. Both rear axles push, or the tyres spin on a steep street. */
function wheelDefs(): WheelDef[] {
  return ([['f', front, FRONT_Z - 2.65, 1], ['2', front, FRONT_Z + 3.3, 2], ['r', rear, REAR_Z + 1.25, 2]] as const).flatMap(([name, box, z, tyres]) =>
    (['l', 'r'] as const).map((side): WheelDef => ({
      node: `wheel.${name}${side}`, position: [(side === 'l' ? -1 : 1) * (box.tyreX - (WHEEL.width * tyres) / 2), WHEEL.radius, z], radius: WHEEL.radius, width: WHEEL.width * tyres,
      steer: name === 'f', drive: name !== 'f', handbrake: name !== 'f',
    })));
}

function seats(): SeatDef[] {
  const move = (list: SeatDef[], z: number): SeatDef[] => list.map((s) => ({ ...s, position: [s.position[0], s.position[1], s.position[2] + z], entry: [s.entry[0], s.entry[1], s.entry[2] + z] }));
  const ahead = move(busSeats(front, frontCabin, 'door.1.a', -3.9, 18), FRONT_Z);
  const behind = move(busSeats(rear, rearCabin, 'door.3.a', -1.3, 12).slice(1), REAR_Z);
  return [...ahead, ...behind.map((s) => ({ ...s, id: `rear-${s.id}` }))];
}

function colliders(): ColliderShape[] {
  const move = (box: BoxBody, z: number): ColliderShape[] => boxColliders(box).map((c) => (c.shape === 'hull' ? { ...c, points: c.points.map((v, i) => (i % 3 === 2 ? v + z : v)) } : c));
  return [...move(front, FRONT_Z), ...move(rear, REAR_Z)];
}

const m = manifest as unknown as VehicleManifest;
const def: VehicleDef = {
  ...m,
  physics: carPhysics('bus', { ...m.dimensions, wheelbaseMid: 0 }, { mass: 18500, power: 260, maxSteerDeg: 48 }),
  wheels: wheelDefs(),
  seats: seats(),
  sound: { engine: 'bus', horn: 'bus' },
  colliders: colliders(),
  build: (b, { seed }) => bus(b, seed),
};

export default def;
