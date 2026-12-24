/**
 * Armoured riot truck: one faceted body with sloped, meshed windscreen, ram blade, and two water cannons on the roof.
 * Nodes `turret` / `turret.rear` turn (y), their children `cannon` / `cannon.rear` elevate (x).
 */
import type { ModelBuilderApi, SeatDef, Vec3, VehicleDef, VehicleManifest } from '@contracts';
import { axleWheels, BoxBody, boxBody, boxColliders, boxWheels, carPhysics, carSeat, decal, driverPlace, onSurface, lettering, sirenBar, tailBar, numberPlate, wallText, wipersOn } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const BLUE = '#14418c', STEEL = '#2a2e34';
const LENGTH = 8.2, WIDTH = 2.5, HEIGHT = 3.05, FLOOR = 1.3;
const box = new BoxBody({
  length: LENGTH, width: WIDTH, height: HEIGHT, sill: 0.74, axles: [-2.6, 1.55, 2.95], wheel: { radius: 0.54, width: 0.33 }, archGap: 0.1, tuck: 0.02,
  nose: [[0.74, 0.14, 'corner'], [1.08, 0.0, 'corner'], [1.75, 0.04, 'corner'], [1.95, 0.24, 'corner'], [2.82, 0.66, 'corner'], [HEIGHT, 1.0]],
  tail: [[0.74, 0.14, 'corner'], [1.2, 0.0, 'corner'], [2.45, 0.02, 'corner'], [HEIGHT, 0.34]],
  noseBow: 0.14, noseCorner: 0.16, tailBow: 0.02, tailCorner: 0.1, roofRise: 0.05, shoulder: [0.22, 0.16, 0.14],
  flank: [[0, 0.04], [0.14, 0, 'corner'], [0.62, 0, 'corner'], [1, 0.13]],
});

/** A water monitor on a turning ring; `dir` -1 aims forwards, 1 backwards. */
function monitor(b: ModelBuilderApi, suffix: string, y: number, z: number, dir: 1 | -1): void {
  const seg = b.detail ? 18 : 8;
  // On the horizon a monitor is one block.
  if (b.lod === 2) return void b.mat('metal-painted', STEEL).box(0.6, 0.45, 0.8, { y, z: z + dir * 0.2 });
  b.mat('metal-painted', STEEL).ao(0.9).cylinder(0.44, 0.08, { y: y - 0.04, z, segments: seg });
  const turret = (t: ModelBuilderApi): void => {
    t.mat('paint').ao(1).lathe([[0.4, 0], [0.38, 0.14], [0.27, 0.28], [0, 0.31]], { segments: seg, caps: false });
    t.mat('metal-painted', STEEL).mirrorX((c) => c.box(0.07, 0.24, 0.24, { x: 0.15, y: 0.22, bevel: b.detail ? 0.02 : 0 }));
    const pivot: Vec3 = [0, 0.4, 0];
    const barrel = (c: ModelBuilderApi): void => {
      c.at({ rx: (dir * Math.PI) / 2 }, (d) => {
        d.mat('metal-painted', STEEL).cylinder(0.125, 0.34, { y: -0.17, segments: seg }).mat('paint').cylinder(0.085, 0.72, { y: 0.14, segments: seg });
        d.mat('steel').cylinder(0.1, 0.16, { y: 0.84, top: 0.125, segments: seg }).mat('black').cylinder(0.065, 0.01, { y: 0.996, segments: seg });
      });
      if (b.detail) c.mat('metal-painted', STEEL).tube([[0, 0, -dir * 0.14], [0, -0.14, -dir * 0.2], [0, -0.34, -dir * 0.12]], 0.05, { segments: 8 });
    };
    if (b.detail) t.node(`cannon${suffix}`, pivot, barrel);
    else t.at(...pivot, barrel);
  };
  if (b.detail) b.node(`turret${suffix}`, [0, y, z], turret);
  else b.at(0, y, z, turret);
}

/** Welded mesh over the windscreen, on stand-off bars. */
function screenGuard(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const at = (a: number, y: number): Vec3 => {
    const [u, v] = box.wall.nose(Math.abs(a), y), [x, py, z] = box.wall.at(u, v);
    return [Math.sign(a) * Math.abs(x), py + 0.03, z - 0.075];
  };
  b.mat('metal-painted', STEEL).ao(1);
  const across = [-1.05, -0.8, -0.4, 0, 0.4, 0.8, 1.05];
  for (const y of [2.02, 2.76]) b.tube(across.map((a) => at(a, y)), 0.022, { segments: b.detail ? 6 : 3 });
  const bars = b.detail ? 11 : 3;
  for (let i = 0; i <= bars; i++) {
    const a = -1.02 + (2.04 * i) / bars;
    b.tube([at(a, 2.02), at(a, 2.4), at(a, 2.76)], i % bars === 0 ? 0.022 : 0.008, { segments: 4 });
  }
  if (b.detail) b.tube(across.map((a) => at(a, 2.39)), 0.008, { segments: 4 });
}

/** Push blade in two angled halves with a toothed lower edge. */
function blade(b: ModelBuilderApi): void {
  const front = -LENGTH / 2;
  b.mirrorX((c) => c.at({ x: 0.66, z: front - 0.13, ry: -0.13 }, (d) => {
    d.mat('metal-painted', STEEL).ao(0.9).box(1.34, 0.5, 0.11, { y: 0.52, bevel: b.detail ? 0.03 : 0 });
    d.mat('metal-painted', '#d9a71c').box(1.34, 0.09, 0.14, { y: 0.45, bevel: b.detail ? 0.015 : 0 });
    if (b.detail) for (let i = 0; i < 5; i++) d.mat('black').box(0.12, 0.092, 0.005, { x: -0.52 + i * 0.26, y: 0.449, z: -0.071 });
  }));
  b.mat('iron-black').mirrorX((c) => c.box(0.14, 0.14, 0.5, { x: 0.62, y: 0.7, z: front + 0.14 }));
}

/** Lamps behind cages, hatches, hose boxes, grilles and the plate. */
function fittings(b: ModelBuilderApi, plate: string): void {
  const front = -LENGTH / 2, near = b.detail, half = WIDTH / 2;
  if (b.lod === 2) {
    for (const [x, material] of [[-0.45, 'led-blue'], [0.45, 'led-red']] as const) b.mat(material).box(0.5, 0.14, 0.2, { x, y: HEIGHT, z: -2.72 });
    return;
  }
  b.mirrorX((c) => {
    c.mat('black').ao(0.9).box(0.46, 0.24, 0.08, { x: 0.82, y: 1.26, z: front + 0.035 });
    c.mat('headlight', '#eef2f7').box(0.14, 0.14, 0.03, { x: 0.72, y: 1.31, z: front - 0.01, bevel: near ? 0.04 : 0 }).box(0.14, 0.14, 0.03, { x: 0.9, y: 1.31, z: front - 0.01, bevel: near ? 0.04 : 0 });
    c.mat('indicator', '#d9812a').box(0.07, 0.14, 0.03, { x: 1.02, y: 1.31, z: front - 0.008 });
    if (near) for (const y of [1.29, 1.37, 1.45]) c.mat('steel').box(0.46, 0.012, 0.012, { x: 0.82, y, z: front - 0.045 });
  });
  for (const [x, material] of [[-0.3, 'led-blue'], [0.3, 'led-red']] as const) b.mat(material).box(0.2, 0.07, 0.03, { x, y: 1.6, z: front + 0.035 });
  if (near) for (let i = 0; i < 4; i++) b.mat('black').box(0.86, 0.035, 0.03, { y: 1.18 + i * 0.075, z: front + 0.02 });
  if (b.lod < 2) b.at({ y: 0.92, z: front - 0.2 }, (c) => numberPlate(c, plate));
  onRoof(b, -2.72, (c) => sirenBar(c, 1.5, ['led-blue', 'led-red']));
  // Roof hatches, water filler, flood lamps and the rails beside them.
  for (const z of [-1.55, 0.9]) b.mat('metal-painted', STEEL).ao(0.9).cylinder(0.34, 0.09, { y: HEIGHT - 0.03, z, segments: near ? 18 : 8 });
  b.mat('steel').mirrorX((c) => {
    c.tube([[half - 0.36, HEIGHT - 0.02, -1.9], [half - 0.34, HEIGHT + 0.16, -1.75], [half - 0.34, HEIGHT + 0.16, 3.0], [half - 0.36, HEIGHT - 0.02, 3.15]], 0.022, { segments: near ? 6 : 3 });
    if (!near) return;
    for (const z of [-2.9, 3.35]) c.mat('black').box(0.22, 0.12, 0.14, { x: 0.82, y: HEIGHT - 0.01, z, bevel: 0.03 }).mat('glass-lit', '#e8eef4').box(0.18, 0.08, 0.012, { x: 0.82, y: HEIGHT + 0.01, z: z + Math.sign(z) * 0.072 });
    // Steps below the cab door and a ladder up the tail.
    for (const y of [0.55, 0.9]) c.mat('metal-plate').box(0.22, 0.035, 0.52, { x: half - 0.1, y, z: -1.62 });
  });
  if (!near) return;
  b.mat('steel');
  for (const x of [0.45, 0.82]) b.tube([[x, 0.9, LENGTH / 2 + 0.07], [x, 2.55, LENGTH / 2 + 0.07], [x, 3.12, LENGTH / 2 - 0.35]], 0.022, { segments: 6 });
  for (let y = 1.0; y < 2.6; y += 0.3) b.box(0.37, 0.025, 0.035, { x: 0.635, y, z: LENGTH / 2 + 0.07 });
}

function onRoof(b: ModelBuilderApi, z: number, fn: (b: ModelBuilderApi) => void): void {
  b.at(0, HEIGHT + 0.005, z, fn);
}

/** Cab inside: floor, desk, wheel and four seats. */
function interior(b: ModelBuilderApi): void {
  if (!b.detail) return;
  b.mat('rubber', '#303236').ao(0.6).box(WIDTH - 0.2, 0.04, 2.1, { y: FLOOR - 0.04, z: -2.35 });
  driverPlace(b, box, HIP, FLOOR, { partition: false, desk: 0.8 });
  for (const s of SEATS) b.at(s.position[0], s.position[1], s.position[2], (c) => carSeat(c.mat('fabric', '#25282d').ao(0.9), 'bucket'));
  b.mat('plastic', '#3a3d42').ao(0.7).box(WIDTH - 0.16, 1.7, 0.05, { y: FLOOR, z: -1.3 });
}

const HIP: Vec3 = [-0.62, 1.82, -2.65];
const seat = (id: string, x: number, z: number, door: 'door.fl' | 'door.fr'): SeatDef => ({
  id, role: id === 'driver' ? 'driver' : 'passenger', position: [x, HIP[1], z], entry: [Math.sign(x) * (WIDTH / 2 + 0.6), 0, -2.0], door, pose: id === 'driver' ? 'sit-drive' : 'sit-ride',
});
const SEATS: readonly SeatDef[] = [seat('driver', HIP[0], HIP[2], 'door.fl'), seat('front', -HIP[0], HIP[2], 'door.fr'), seat('rear.l', HIP[0], -1.7, 'door.fl'), seat('rear.r', -HIP[0], -1.7, 'door.fr')];

function draw(b: ModelBuilderApi, seed: number): void {
  const near = b.detail, door = [-2.02, -1.2] as const, plate = `34 A ${7000 + (Math.abs(seed * 7) % 900)}`;
  boxBody(b, box, {
    doors: [{ name: 'door.f', z: door, y: [1.3, 2.66], side: 'both', glassFrom: 2.05 }],
    windows: [{ z: [-3.0, -2.16], y: [2.02, 2.6], round: 0.04 }, ...(near ? [] : [{ z: [-1.95, -1.27] as const, y: [2.1, 2.55] as const }])],
    screens: [box.screen('nose', 1.0, 2.03, 2.75, 0.06)],
    skirt: ['metal-painted', BLUE, 1.5], archTrim: ['black', 0.09], lining: '#4a4d52', glass: '#26343c',
  });
  screenGuard(b);
  blade(b);
  fittings(b, plate);
  interior(b);
  wipersOn(b, box.wall, 2.0, 0.55);
  monitor(b, '', HEIGHT + 0.01, -0.45, -1);
  monitor(b, '.rear', HEIGHT + 0.01, 2.2, 1);
  axleWheels(b, box, { rim: 'truck', rimSize: 0.6, color: '#8d9298' });
  if (b.lod === 2) return;
  tailBar(b, WIDTH, 1.0, LENGTH / 2 + 0.01, plate);
  b.mirrorX((c, side) => {
    const band = (y0: number, y1: number, material: string, tint?: string): void => decal(c, box, [box.wall.side(-2.0 + 0.85, y0), box.wall.side(-2.0 + 0.85, y1), box.wall.side(3.95, y1), box.wall.side(3.95, y0)], material, tint, 0.006);
    band(1.54, 1.6, 'metal-painted', '#c3222c');
    band(1.64, 1.68, 'metal-painted', BLUE);
    wallText(c, box, box.wall.side(1.2, 1.88), 'POLİS', 0.56, `metal-painted${BLUE}`, { side, weight: 0.2 });
    wallText(c, box, box.wall.side(3.05, 2.1), 'TOMA', 0.22, 'black', { side });
    if (!near) return;
    // Lockers with handles in the blue skirt and nozzles that wash the flanks.
    for (const z of [-0.6, 0.35]) c.mat('black').box(0.012, 0.035, 0.2, { x: WIDTH / 2 + 0.008, y: 1.28, z });
    for (const z of [-1.05, 0.0, 0.8]) c.mat('black').box(0.008, 0.5, 0.012, { x: WIDTH / 2 + 0.004, y: 0.88, z });
    for (const z of [-0.9, 2.25, 3.75]) c.mat('steel').at({ x: WIDTH / 2 + 0.03, y: 0.82, z, rz: -1.9 }, (d) => d.cylinder(0.035, 0.11, { top: 0.05, segments: 8 }));
  });
  const [u, v] = box.wall.nose(0, 1.78);
  onSurface(b, box.wall, u, v, (c) => lettering(c.mat('metal-painted', BLUE).at({ z: -0.008 }, (d) => d), 'POLİS', 0.15, { align: 'centre', weight: 0.21 }), 0.006);
}

const m = manifest as VehicleManifest;
const vehicle: VehicleDef = {
  ...m,
  physics: carPhysics('truck', m.dimensions, { mass: 18000, power: 265, topSpeedKmh: 90, maxSteerDeg: 42, centreOfMass: [0, 1.1, 0] }),
  wheels: boxWheels(box, { steer: [0], drive: [1, 2] }),
  seats: SEATS,
  sound: { engine: 'truck', horn: 'truck', siren: 'police' },
  colliders: boxColliders(box),
  build: (b, o) => draw(b, o.seed),
};

export default vehicle;
