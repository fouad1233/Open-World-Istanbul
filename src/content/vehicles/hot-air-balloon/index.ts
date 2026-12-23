import type { ModelBuilderApi, VehicleDef } from '@contracts';
import { BALLOON_SEATS, hidden, hotAirBalloon, type BalloonOptions } from '@kit/aircraft/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const LIVERIES: Record<string, BalloonOptions> = {
  // Sunrise over the fairy chimneys: every strip another colour.
  dawn: { colours: ['fabric#c8321f', 'fabric#ef7d1a', 'fabric#f7c32e', 'fabric#3f9b52', 'fabric#1f7fa6', 'fabric#6b3f9e'], belt: 'fabric#f3e9d2' },
  nazar: { colours: ['fabric#1d4fa0', 'fabric#f4f2ea', 'fabric#35a7d8', 'fabric#1d2a55'], belt: 'fabric#f4f2ea' },
  lale: { colours: ['fabric#b4162c', 'fabric#f3e9d2', 'fabric#d8455a', 'fabric#2f7d4a'], belt: 'fabric#f0a12c', pattern: 'stripes' },
};

/** Sandbags, the name of the tour company and the flame that roars while the balloon is flown. */
function extras(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  for (const s of [1, -1]) b.at({ z: s * 0.615, ry: s > 0 ? Math.PI : 0 }, (c) => c.sign('PERİBACASI BALON', 1.3, 0.24, { y: 0.56, background: '#7a1f1a', color: '#ffe9bd', glow: 0 }));
  for (const x of [-0.82, 0.82]) for (const z of [-0.3, 0.3]) {
    b.mat('fabric', '#cdb78a').box(0.16, 0.26, 0.2, { x, y: 0.42, z, round: 0.07 });
    b.mat('leather', '#5b3a22').box(0.025, 0.5, 0.025, { x: x * 0.95, y: 0.66, z });
  }
  // Fuel bottles of the burner, upright in the corners.
  if (b.detail) for (const x of [-0.56, 0.56]) b.mat('steel').cylinder(0.14, 0.82, { x, y: 0.12, z: 0.36, segments: 12 });
  // The burner valve is what the game turns; the tall flame hides inside it until the balloon flies.
  if (b.detail) b.node('rotor.main', [0, 2.75, 0], (c) => {
    c.mat('metal-painted', '#b4261c').torus(0.07, 0.018, { segments: 10 });
    hidden(c, 'rotor.main.blur', [0, 0, 0], (f) => f.mirrorX((g) => {
      g.mat('led-amber', '#ffb060').lathe([[0, 0], [0.13, 0.25], [0.19, 0.8], [0.13, 1.7], [0.05, 2.6], [0, 3.1]], { x: 0.2, segments: 10 });
      g.mat('led-blue', '#7fa0ff').lathe([[0, 0], [0.14, 0.2], [0.2, 0.45], [0, 0.9]], { x: 0.2, segments: 10 });
    }));
  });
}

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  // Flown with the helicopter controller: slow, soft and barely able to lean.
  physics: { type: 'helicopter', mass: 1300, lift: 1.12, topSpeedKmh: 45, agility: 0.4 },
  wheels: [],
  seats: BALLOON_SEATS,
  sound: { engine: 'none', horn: 'none' },
  colliders: [
    { shape: 'box', center: [0, 0.6, 0], halfExtents: [0.78, 0.6, 0.6] },
    { shape: 'box', center: [0, 15.6, 0], halfExtents: [5.2, 5.4, 5.2] },
  ],
  build: (b, { livery }) => {
    hotAirBalloon(b, { height: 22, ...(LIVERIES[livery ?? ''] ?? LIVERIES.dawn) });
    extras(b);
  },
};

export default def;
