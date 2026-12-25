import type { ModelBuilderApi, VehicleDef } from '@contracts';
import { RESCUE_HELICOPTER_SEATS, rescueHelicopter, strut } from '@kit/aircraft/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Winch gear in use and the flotation bags of a machine that works over the sea. */
function extras(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  // Cable from the hoist down to the rescue strop, a padded ring.
  b.mat('steel').cylinder(0.008, 0.82, { x: 1.42, y: 1.2, z: -0.75, segments: 5 });
  b.at({ x: 1.42, y: 1.05, z: -0.75, rx: Math.PI / 2 }, (c) => c.mat('fabric', '#ee6a12').torus(0.17, 0.05, { segments: 8 }));
  b.mat('steel').box(0.05, 0.1, 0.05, { x: 1.42, y: 1.18, z: -0.75 });
  // Packed floats along both skids with their straps.
  b.mirrorX((c) => {
    for (const z of [-1.95, -0.7, 0.55]) {
      c.at({ x: 1.2, y: 0.14, z, rx: Math.PI / 2 }, (d) => d.mat('fabric', '#2a2c30').cylinder(0.11, 0.9, { y: -0.45, segments: 8 }));
      if (c.detail) for (const dz of [-0.28, 0.28]) c.at({ x: 1.2, y: 0.14, z: z + dz, rx: Math.PI / 2 }, (d) => d.mat('fabric', '#ee6a12').cylinder(0.115, 0.07, { y: -0.035, segments: 8, caps: false }));
    }
  });
  // Belly lettering and a basket stretcher rack under the tail boom root.
  b.at({ y: 0.535, z: -0.6, rx: -Math.PI / 2 }, (c) => c.sign('112', 1.1, 0.6, { y: -0.3, background: '#f4f2ea', color: '#c81f16', glow: 0 }));
  if (b.detail) strut(b.mat('metal-painted', '#2f3338'), [1.15, 2.6, -0.75], [1.42, 2.66, -0.75], 0.05, 0.05);
}

/** Far level: the kit machine costs far more than 600 triangles, so the silhouette is built here. */
function distant(b: ModelBuilderApi, paint: string, rear: string): void {
  b.at({ y: 1.4, z: -3.1, rx: Math.PI / 2 }, (c) => c.mat('metal-painted', paint).lathe([[0, 0], [0.75, 0.6], [0.95, 1.9], [0.6, 3.4], [0, 4.1]], { segments: 8 }));
  b.mat('metal-painted', rear).box(1.0, 0.7, 2.6, { y: 2.05, z: 0.5 });
  b.at({ y: 1.8, z: 0.8, rx: Math.PI / 2 }, (c) => c.cylinder(0.34, 5.8, { top: 0.13, segments: 6 }));
  b.box(0.1, 1.9, 0.8, { y: 1.3, z: 6.7 }).box(2.0, 0.06, 0.45, { y: 1.75, z: 5.3 });
  b.mat('glass').box(1.5, 0.6, 1.0, { y: 1.45, z: -2.1 });
  b.mat('metal-painted', '#2f3338').box(0.08, 0.1, 3.5, { x: 1.08, y: 0.1, z: -0.7 }).box(0.08, 0.1, 3.5, { x: -1.08, y: 0.1, z: -0.7 }).box(2.1, 0.55, 0.12, { y: 0.15, z: -1.4 }).box(2.1, 0.55, 0.12, { y: 0.15, z: 0.1 });
  b.box(0.16, 0.6, 0.16, { y: 2.4, z: -0.3 });
  for (const ry of [0.5, 0.5 + Math.PI / 2]) b.box(10.6, 0.04, 0.3, { y: 3.02, z: -0.3, ry });
}

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'helicopter', mass: 3600, lift: 1.55, topSpeedKmh: 260, agility: 0.85 },
  wheels: [],
  seats: RESCUE_HELICOPTER_SEATS,
  sound: { engine: 'rotor', horn: 'none', siren: 'ambulance' },
  colliders: [
    { shape: 'box', center: [0, 1.52, -1.15], halfExtents: [0.97, 0.97, 2.3] },
    { shape: 'box', center: [0, 2.62, 0.5], halfExtents: [0.7, 0.37, 1.9] },
    { shape: 'box', center: [0, 1.9, 3.8], halfExtents: [0.25, 0.3, 2.3] },
    { shape: 'box', center: [0, 2.4, 6.95], halfExtents: [0.18, 1.2, 0.7] },
    { shape: 'box', center: [1.2, 0.2, -0.7], halfExtents: [0.11, 0.2, 1.8] },
    { shape: 'box', center: [-1.2, 0.2, -0.7], halfExtents: [0.11, 0.2, 1.8] },
  ],
  build: (b, { livery }) => {
    const sea = livery === 'sea';
    if (b.lod === 2) return distant(b, sea ? '#d9281f' : '#f2bd14', sea ? '#f4f2ea' : '#c81f16');
    rescueHelicopter(b, {
      registration: 'TC-CAN', text: 'KURTARMA',
      base: sea ? 'metal-painted#d9281f' : 'metal-painted#f2bd14',
      stripe: sea ? 'metal-painted#f4f2ea' : 'metal-painted#c81f16',
      accent: sea ? 'metal-painted#f0b51e' : 'metal-painted#f4f2ea',
    });
    extras(b);
  },
};

export default def;
