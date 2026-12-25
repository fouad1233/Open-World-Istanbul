/** Crawler dozer: tracks with turning sprockets and idlers, blade on push arms, hood, glazed cab and a ripper at the tail. */
import type { ModelBuilderApi, Vec3, VehicleDef, VehicleManifest, WheelDef } from '@contracts';
import { beacon, carPhysics, carSeat, cushion, crawlerTracks, dozerBlade, lettering, slab, workCab } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** z of the middle of the tracks; the blade sticks out in front of it. */
const Z = 0.3, TRACK = { length: 3.8, height: 1.0, width: 2.5, shoe: 0.5 }, AXLE = 1.4;
const BLADE = -2.55, FLOOR = 1.14, CAB: Vec3 = [0, FLOOR, 1.0];
const DARK = '#2a2d31', STEEL = '#54575c';

const WHEELS: ReadonlyArray<readonly [string, number, number]> = [['wheel.fl', -1, Z - AXLE], ['wheel.fr', 1, Z - AXLE], ['wheel.rl', -1, Z + AXLE], ['wheel.rr', 1, Z + AXLE]];
const HUB = TRACK.width / 2 - TRACK.shoe / 2;

/** Outer face of an idler or sprocket: rim, teeth and spoke holes, so that its turning shows. */
function sprocket(b: ModelBuilderApi, side: number, teeth: boolean): void {
  if (b.lod === 2) return;
  const seg = b.lod === 0 ? 24 : 10;
  b.at({ x: side * (TRACK.shoe / 2 + 0.02), rz: (-side * Math.PI) / 2 }, (c) => {
    c.mat('metal-painted', STEEL).ao(1).cylinder(0.33, 0.07, { segments: seg }).mat('steel').cylinder(0.12, 0.12, { segments: seg / 2 });
    if (!b.detail) return;
    c.mat('black').ring(5, 0.21, (d) => d.cylinder(0.055, 0.074, { segments: 10 }));
    c.mat('iron-black').ring(8, 0.13, (d) => d.cylinder(0.018, 0.1, { segments: 6 }));
    if (teeth) c.mat('metal-painted', STEEL).ring(17, 0.36, (d) => d.box(0.07, 0.05, 0.09));
    else c.mat('metal-painted', STEEL).torus(0.3, 0.025, { y: 0.07 });
  });
}

/** Hood with grille, louvres and exhaust stack, fenders over the tracks and the tank behind the cab. */
function hull(b: ModelBuilderApi): void {
  const near = b.detail, far = b.lod === 2;
  b.mat('metal-painted', DARK).ao(0.6).box(1.45, 0.55, 3.3, { y: 0.55, z: Z });
  b.mat('paint').ao(1);
  slab(b, [[-1.68, 1.05], [-1.68, 1.9], [-1.55, 2.04], [0.15, 2.16], [0.15, 1.05]], 1.2, 0.07);
  b.mirrorX((c) => c.mat('paint').box(0.54, 0.09, 2.9, { x: 1.0, y: 1.06, z: Z + 0.25, bevel: near ? 0.025 : 0 }).box(0.5, 0.42, 1.1, { x: 1.0, y: 1.15, z: 1.75, bevel: near ? 0.05 : 0 }));
  if (far) return;
  b.mat('black').box(0.98, 0.72, 0.03, { y: 1.15, z: -1.69 });
  b.mat('iron-black').cylinder(0.075, 0.75, { x: 0.34, y: 2.1, z: -0.35, segments: near ? 12 : 6 }).cylinder(0.11, 0.3, { x: 0.34, y: 2.2, z: -0.35, segments: near ? 12 : 6 });
  b.anchor('exhaust', [0.34, 2.9, -0.35]);
  if (!near) return;
  for (let i = 0; i < 8; i++) b.mat('iron-black').box(1.0, 0.025, 0.02, { y: 1.18 + i * 0.085, z: -1.71 });
  b.mat('steel').cylinder(0.05, 0.14, { x: -0.34, y: 2.1, z: -0.6, segments: 10 }).cylinder(0.085, 0.07, { x: -0.34, y: 2.22, z: -0.6, segments: 12 });
  b.mirrorX((c) => {
    for (let i = 0; i < 9; i++) c.mat('black').box(0.02, 0.5, 0.045, { x: 0.601, y: 1.35, z: -1.2 + i * 0.09 });
    c.mat('black').box(0.012, 0.03, 0.8, { x: 0.603, y: 1.22, z: -0.05 });
    c.mat('metal-plate').box(0.4, 0.015, 1.5, { x: 1.02, y: 1.155, z: 0.55 });
    c.mat('chrome').tube([[1.16, 1.15, 0.05], [1.16, 2.0, 0.12], [0.86, 2.3, 0.25]], 0.022, { segments: 8 });
    c.mat('iron-black').box(0.3, 0.05, 0.3, { x: 1.14, y: 0.78, z: 1.0 });
  });
  // Hydraulic hoses to the blade, filler caps, vents on the hood and bolt rows on the fenders.
  b.mirrorX((c) => {
    c.mat('black').tube([[0.4, 1.9, -1.2], [0.72, 1.75, -1.62], [0.85, 1.25, -1.75], [0.95, 0.8, -2.0]], 0.026, { segments: 8 }).tube([[0.48, 1.9, -1.1], [0.82, 1.7, -1.5], [0.98, 1.2, -1.65], [1.1, 0.75, -1.95]], 0.022, { segments: 8 });
    c.mat('steel').cylinder(0.07, 0.05, { x: 1.0, y: 1.57, z: 1.55, segments: 10 });
    for (let i = 0; i < 11; i++) c.mat('iron-black').cylinder(0.016, 0.02, { x: 1.25, y: 1.15, z: -0.85 + i * 0.27, segments: 6 });
    for (let i = 0; i < 6; i++) c.mat('black').at({ x: 0.28, y: 2.13, z: -1.1 + i * 0.1, rx: -0.07 }, (d) => d.box(0.3, 0.012, 0.045));
    for (let i = 0; i < 8; i++) c.mat('steel').cylinder(0.02, 0.03, { x: 1.27, y: 1.3, z: 1.28 + i * 0.13, segments: 8 });
    c.mat('black').box(0.16, 0.14, 0.09, { x: 0.45, y: 1.78, z: -1.69 }).mat('headlight', '#eef2f4').box(0.12, 0.1, 0.02, { x: 0.45, y: 1.8, z: -1.74 });
  });
  for (const side of [-1, 1]) b.at({ x: side * 0.615, y: 1.62, z: -0.2, ry: (-side * Math.PI) / 2 }, (c) => lettering(c.mat('plastic', DARK), 'D65', 0.22, { align: 'centre', weight: 0.2 }));
}

function cab(b: ModelBuilderApi): void {
  const [, y, z] = CAB, near = b.detail;
  workCab(b, CAB, [1.5, 1.75, 1.55], '#e8a30f');
  b.mat('metal-painted', DARK).ao(0.8).box(1.56, 0.08, 1.62, { y: y - 0.08, z });
  if (b.lod === 2) return;
  b.mat('leather', '#1c1c1e').ao(1).at(0, y + 0.55, z + 0.15, (c) => carSeat(c, 'bucket'));
  b.mat('black').box(0.4, 0.42, 0.4, { y, z: z + 0.15 });
  b.mat('plastic', '#2b2d30').box(0.9, 0.55, 0.25, { y, z: z - 0.62, bevel: near ? 0.05 : 0 });
  b.mat('led-amber').at({ x: 0.5, y: y + 1.8, z: z + 0.4 }, (c) => beacon(c, 'led-amber', 0.075));
  b.mirrorX((c) => {
    c.mat('black').box(0.17, 0.13, 0.1, { x: 0.55, y: y + 1.6, z: z - 0.82 }).mat('headlight', '#eef2f4').box(0.13, 0.09, 0.02, { x: 0.55, y: y + 1.62, z: z - 0.875 });
    c.mat('taillight', '#c4150e').box(0.14, 0.08, 0.03, { x: 0.55, y: y + 1.62, z: z + 0.83 });
  });
  if (!near) return;
  for (const x of [-0.42, -0.26, 0.26, 0.42]) b.mat('steel').tube([[x, y + 0.45, z - 0.3], [x, y + 0.85, z - 0.36]], 0.016, { segments: 6 }).mat('black').sphere(0.035, { x, y: y + 0.87, z: z - 0.36 });
}

function blade(b: ModelBuilderApi): void {
  b.at({ z: BLADE }, (c) => dozerBlade(c, 3.4, 1.22, 1.75));
  if (b.lod === 2) return;
  b.mirrorX((c) => c.mat('paint').box(0.14, 1.3, 0.2, { x: 1.63, y: 0.02, z: BLADE + 0.1 }));
  if (b.detail) b.mat('steel').mirrorX((c) => {
    for (let i = 0; i < 6; i++) c.cylinder(0.022, 0.03, { x: 0.14 + i * 0.29, y: 0.06, z: BLADE - 0.035, segments: 8 });
  });
}

/** Beam on two links with three curved tines. */
function ripper(b: ModelBuilderApi): void {
  b.mat('metal-painted', DARK).ao(1).box(1.9, 0.24, 0.24, { y: 0.72, z: 2.56 });
  for (const x of [-0.7, 0, 0.7]) b.at({ x }, (c) => slab(c, [[2.62, 0.96], [2.82, 0.96], [2.84, 0.55], [2.68, 0.22], [2.45, 0.14], [2.66, 0.42], [2.66, 0.72]], 0.09));
  if (b.lod === 2) return;
  b.mirrorX((c) => c.mat('iron-black').box(0.12, 0.14, 0.6, { x: 0.5, y: 0.7, z: 2.24 }).mat('chrome').tube([[0.3, 1.2, 2.05], [0.3, 0.92, 2.55]], 0.04, { segments: b.detail ? 9 : 5 }));
}

function draw(b: ModelBuilderApi): void {
  b.at({ z: Z }, (c) => crawlerTracks(c, TRACK.length, TRACK.height, TRACK.width, TRACK.shoe));
  for (const [name, side, z] of WHEELS) {
    if (b.detail) b.node(name, [side * HUB, TRACK.height / 2, z], (n) => sprocket(n, side, z > Z));
    else b.at(side * HUB, TRACK.height / 2, z, (c) => sprocket(c, side, z > Z));
  }
  hull(b);
  cab(b);
  if (b.detail) b.node('blade', [0, 0.32, BLADE + 1.85], (c) => c.at(0, -0.32, -BLADE - 1.85, blade));
  else blade(b);
  if (b.detail) b.node('ripper', [0, 0.75, 2.0], (c) => c.at(0, -0.75, -2.0, ripper));
  else ripper(b);
}

const m = manifest as VehicleManifest;
const wheels: WheelDef[] = WHEELS.map(([node, side, z]) => ({ node, position: [side * HUB, TRACK.height / 2, z], radius: TRACK.height / 2, width: TRACK.shoe, steer: false, drive: true, handbrake: true }));

const vehicle: VehicleDef = {
  ...m,
  physics: carPhysics('service', m.dimensions, { type: 'tracked', mass: 17000, power: 160, topSpeedKmh: 22, gears: [3, 1.8, 1], redlineRpm: 2200, brakeForce: 130000, grip: 1.0, drift: 0.05, suspension: { hz: 2.2, damping: 0.7, travel: 0.1 }, centreOfMass: [0, 0.9, Z] }),
  wheels,
  seats: [{ id: 'driver', role: 'driver', position: [0, FLOOR + 0.55, 1.15], entry: [-2.15, 0, 1.0], pose: 'sit-drive' }],
  sound: { engine: 'diesel', horn: 'truck' },
  colliders: [
    { shape: 'box', center: [0, 0.95, Z], halfExtents: [1.25, 0.65, 1.95] },
    { shape: 'box', center: [0, 2.2, 0.55], halfExtents: [0.8, 0.7, 1.4] },
    { shape: 'box', center: [0, 0.8, BLADE + 0.15], halfExtents: [1.7, 0.45, 0.14] },
  ],
  build: (b) => draw(b),
};

export default vehicle;
