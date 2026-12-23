import { carDef, hatchShape, onSurface, sideStrip, tailSpoiler, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import type { ModelBuilderApi } from '@contracts';
import manifest from './vehicle.json' with { type: 'json' };

/** Short rounded nose, soft swelling flanks, a roof that falls towards the tail. */
const shape = hatchShape({ length: 4.06, width: 1.73, height: 1.45, wheelbase: 2.59, frontOverhang: 0.82, wheel: { radius: 0.31, width: 0.195 } }, {
  noseBow: 0.32, noseCorner: 0.34, tailBow: 0.16, tailCorner: 0.24, flare: [0.036, 0.04], crown: 0.35,
  belt: [[-2.03, 0.68], [-1.78, 0.75], [-1.21, 0.84], [0.08, 0.905], [1.38, 1.005], [2.03, 0.93]],
  cabin: {
    cowl: -0.98, header: -0.24, roofEnd: 1.2, heel: 1.79,
    roof: [[-0.32, 1.365], [0, 1.435], [0.34, 1.45], [0.8, 1.42], [1.22, 1.34]],
  },
});

/** The rear door handle sits high in the pillar, beside the glass. */
function pillarHandles(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { wall } = p.car, [u] = wall.side(1.02, 0.7);
  b.mirrorX((c) => onSurface(c, wall, u, wall.vEdge * 0.98, (d) => d.mat('black').ao(0.8).box(0.05, 0.085, 0.012, { y: -0.05, z: -0.004, bevel: 0.005 })));
}

const spec: CarSpec = {
  shape,
  panels: { rear: 'hatch', cladding: ['black', 0.09], glassEnd: [1.32, 0.85], trim: '#3a3b3f' },
  wheels: { rim: 'cover', rimSize: 0.68 },
  handle: 'none',
  head: [{ shape: [[0.43, 0.65], [0.46, 0.72], [0.8, 0.775], [1.12, 0.815], [1.15, 0.73], [0.9, 0.645], [0.6, 0.625]], round: [0.02, 0.02, 0.03, 0.04, 0.06, 0.05, 0.02], look: 'projector', count: 1, strip: 'bottom', indicator: 0.12, frame: 'black' }],
  tail: [{ shape: [[0.56, 0.93], [0.66, 1.02], [0.98, 1.01], [1.04, 0.9], [0.86, 0.8], [0.72, 0.84]], round: 0.035, look: 'led', indicator: 0.24, frame: 'black' }],
  grilles: [
    // Black panel between the lamps with the big roundel in the middle.
    { shape: [[0, 0.625], [0.42, 0.632], [0.43, 0.715], [0, 0.73]], look: 'slats', count: 3, frame: 'chrome', barTint: '#24272b', round: 0.015 },
    { shape: [[0, 0.255], [0.46, 0.255], [0.55, 0.42], [0.34, 0.455], [0, 0.455]], look: 'cells', count: 8, round: 0.04 },
    { shape: [[0.7, 0.3], [0.87, 0.34], [0.92, 0.45], [0.76, 0.47]], look: 'closed', round: 0.04 },
    { shape: [[0, 0.3], [0.55, 0.3], [0.62, 0.45], [0, 0.45]], look: 'closed', end: 'tail' },
  ],
  seams: { front: [[1.1, 0.7]], rear: [[0.98, 0.76]] },
  badge: { shape: 'disc', front: 0.68, rear: 0.93, size: 0.058, color: '#1f6f78' },
  plates: { front: 0.525, rear: 0.66, rearOnBoot: true },
  exhaust: { x: 0.46, y: 0.27, r: 0.028 },
  aerial: 'whip',
  cabin: { look: { dash: '#202124', seat: '#34363c', strip: 'chrome', style: 'modern' } },
  extra: pillarHandles,
  doorExtra: (b, p, door) => {
    // Only the front doors show a handle.
    if (door.row !== 0) return;
    const { wall } = p.car, [u] = wall.side(p.plan.doors[1]! - 0.18, 0.7);
    onSurface(b, wall, u, wall.vEdge * 0.84, (c) => c.mat('paint').ao(1).box(0.16, 0.028, 0.026, { y: -0.014, z: -0.012, bevel: 0.008 }));
  },
  decor: (b, p) => sideStrip(b, p, -0.82, 0.86, 0.27, 'black', 0.055, 0.01),
  bootExtra: (b, p) => tailSpoiler(b, p, 'roof', 1.1, 0.17, 0.01),
};

export default carDef(manifest, spec, {
  drive: 'front', sound: { engine: 'i4', horn: 'car' },
  physics: { mass: 1100, power: 58, topSpeedKmh: 171 },
});
