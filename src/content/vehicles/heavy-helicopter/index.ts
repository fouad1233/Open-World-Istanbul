import type { ModelBuilderApi, Vec3, VehicleDef } from '@contracts';
import { searchLamp, strut, TANDEM_HELICOPTER_SEATS, TANDEM_HELICOPTER_WHEELS, tandemHelicopter, wheelDefs } from '@kit/aircraft/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Fire-fighting fit: water tank under the belly, the hose it drinks through and a lamp for the night. */
function extras(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.mat('metal-painted', '#c5341f').box(1.9, 0.3, 3.6, { y: 0.33, z: -0.9, round: 0.12 });
  if (b.detail) for (const z of [-2.3, -0.9, 0.5]) b.mat('metal-painted', '#24272a').box(1.94, 0.31, 0.08, { y: 0.325, z });
  // Hose from the tank along the left side, hooked up beside the ramp, with its strainer.
  const hose: Vec3[] = [[-0.9, 0.45, 0.6], [-1.75, 0.5, 1.0], [-2.02, 1.05, 1.6], [-2.05, 1.2, 3.0], [-1.85, 1.15, 4.4]];
  b.mat('rubber', '#2b2d30').tube(hose, 0.09, { segments: b.detail ? 7 : 5, elbow: 0.4 });
  b.at({ x: -1.85, y: 1.15, z: 4.55, rx: Math.PI / 2 }, (c) => c.mat('metal-painted', '#e2a52c').cylinder(0.17, 0.36, { y: -0.18, segments: 12 }));
  b.mat('steel');
  for (const [from, to] of [[[-1.3, 1.1, 1.6], [-2.02, 1.05, 1.6]], [[-1.3, 1.15, 3.0], [-2.05, 1.2, 3.0]], [[-1.25, 1.2, 4.4], [-1.85, 1.15, 4.4]]] as const) strut(b, [...from], [...to], 0.05, 0.05, { segments: 5 });
  // Bright band round the rear pylon so that the other aircraft see it in the smoke.
  searchLamp(b, [1.05, 0.86, -6.1], 0.19);
  strut(b.mat('metal-painted', '#2f3338'), [0.7, 0.9, -6.1], [1.05, 0.86, -6.1], 0.08, 0.05);
}

/** Far level: the kit machine costs far more than 600 triangles, so the silhouette is built here. */
function distant(b: ModelBuilderApi, stripe: string): void {
  b.mat('metal-painted', '#ecebe6').box(2.5, 2.4, 11.6, { y: 0.7, z: -1.9, bevel: 0.45 }).box(2.4, 1.6, 3.4, { y: 1.65, z: 5.5, bevel: 0.35 }).box(1.1, 0.9, 2.6, { y: 2.9, z: -5.3, bevel: 0.25 });
  b.mat('metal-painted', stripe).box(1.2, 2.2, 3.6, { y: 3.1, z: 5.6, bevel: 0.35 }).box(2.54, 0.3, 11.0, { y: 1.45, z: -1.9 });
  b.mat('glass').box(2.2, 0.8, 0.9, { y: 1.9, z: -7.4 });
  b.mat('metal-painted', '#2f3338');
  for (const x of [-1.5, 1.5]) for (const z of [-4.6, 3.6]) b.box(0.35, 0.7, 0.7, { x, z });
  for (const [y, z, turn] of [[4.25, -5.5, 0.35], [5.55, 5.9, 1.15]] as const) for (const k of [0, 1, 2]) b.box(17.4, 0.06, 0.55, { y, z, ry: turn + (k * Math.PI) / 3 });
}

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'helicopter', mass: 14000, lift: 1.4, topSpeedKmh: 295, agility: 0.5 },
  wheels: wheelDefs(TANDEM_HELICOPTER_WHEELS),
  seats: TANDEM_HELICOPTER_SEATS,
  sound: { engine: 'rotor', horn: 'none' },
  colliders: [
    { shape: 'box', center: [0, 1.92, -2.1], halfExtents: [1.3, 1.3, 5.9] },
    { shape: 'box', center: [0, 2.45, 5.5], halfExtents: [1.25, 0.85, 1.8] },
    { shape: 'box', center: [0, 4.2, 5.6], halfExtents: [0.65, 1.1, 2.4] },
    { shape: 'box', center: [0, 3.65, -5.3], halfExtents: [0.6, 0.45, 1.7] },
    { shape: 'box', center: [0, 0.6, 0], halfExtents: [1.9, 0.42, 4.4] },
  ],
  build: (b, { livery }) => {
    if (b.lod === 2) return distant(b, livery === 'cargo' ? '#e06a14' : '#c5341f');
    tandemHelicopter(b, livery === 'cargo' ? { text: 'KARTAL YÜK', stripe: 'metal-painted#e06a14' } : { text: 'ORMAN YANGIN' });
    extras(b);
  },
};

export default def;
