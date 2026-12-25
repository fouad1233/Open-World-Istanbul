import type { ModelBuilderApi, VehicleDef } from '@contracts';
import { policeHelicopter, strut, UTILITY_HELICOPTER_SEATS } from '@kit/aircraft/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** What the police add to the kit machine: belly lettering, loudspeakers, rails to rope down from. */
function extras(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  // Read from the street: the belly says who is up there.
  b.at({ y: 0.485, z: -0.55, rx: -Math.PI / 2 }, (c) => c.sign('155 POLİS', 1.3, 0.34, { y: -0.17, background: '#f1f0ea', color: '#1d3f86', glow: 0 }));
  // Loudspeakers on the left skid.
  b.mat('metal-painted', '#2f3338').box(0.34, 0.1, 0.16, { x: -1.02, y: 0.27, z: -0.7, bevel: 0.02 });
  for (const x of [-1.11, -0.93]) b.at({ x, y: 0.22, z: -0.82, rx: -Math.PI / 2 }, (c) => {
    c.mat('metal-painted', '#4a4f55').cylinder(0.04, 0.16, { y: -0.04, top: 0.11, segments: 8, caps: false });
    c.mat('black').cylinder(0.06, 0.02, { y: 0.02, segments: 8 });
  });
  // Bar of each side that a team ropes down from.
  b.mirrorX((c) => {
    c.mat('metal-painted', '#2f3338');
    strut(c, [0.55, 2.14, -1.1], [1.2, 2.2, -1.1], 0.045, 0.045, { segments: 4 });
    strut(c, [0.55, 2.14, 0.1], [1.2, 2.2, 0.1], 0.045, 0.045, { segments: 6 });
    strut(c, [1.2, 2.2, -1.14], [1.2, 2.2, 0.14], 0.055, 0.055, { segments: 8 });
  });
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
  physics: { type: 'helicopter', mass: 2050, lift: 1.65, topSpeedKmh: 250, agility: 1.1 },
  wheels: [],
  seats: UTILITY_HELICOPTER_SEATS,
  sound: { engine: 'rotor', horn: 'none', siren: 'police' },
  colliders: [
    { shape: 'box', center: [0, 1.39, -1.3], halfExtents: [0.9, 0.87, 1.8] },
    { shape: 'box', center: [0, 2.42, 0.8], halfExtents: [0.5, 0.32, 1.6] },
    { shape: 'box', center: [0, 1.75, 3.9], halfExtents: [0.22, 0.3, 2.6] },
    { shape: 'box', center: [0, 1.95, 6.8], halfExtents: [0.06, 1.0, 0.55] },
    { shape: 'box', center: [1.085, 0.24, -0.7], halfExtents: [0.06, 0.24, 1.75] },
    { shape: 'box', center: [-1.085, 0.24, -0.7], halfExtents: [0.06, 0.24, 1.75] },
  ],
  build: (b) => {
    // The door badge would push the machine over the triangle budget; the word says it.
    if (b.lod === 2) return distant(b, '#f1f0ea', '#1d3f86');
    policeHelicopter(b, { sign: undefined });
    extras(b);
  },
};

export default def;
