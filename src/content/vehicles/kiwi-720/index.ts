import type { Vec2 } from '@contracts';
import { bead, carDef, chinLip, diffuser, supercarShape, tailSpoiler, type CarSpec } from '@kit/vehicle/index.ts';
import { slantedDoors } from './hinge.ts';
import manifest from './vehicle.json' with { type: 'json' };

const bump = (x: number, at: number, width: number): number => Math.exp(-(((x - at) / width) ** 2));
const ramp = (x: number, a: number, b: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A drop of water on four wheels: narrow canopy, deep channel along the doors, no sharp edge anywhere. */
const shape = supercarShape({ length: 4.543, width: 1.93, height: 1.196, wheelbase: 2.67, frontOverhang: 1.06, wheel: { radius: 0.328, width: 0.25 } }, {
  rearWheel: { radius: 0.346, width: 0.31 }, tuck: 0.028,
  spine: [[-2.272, 0.4], [-2.0, 0.51], [-1.21, 0.655], [-0.95, 0.71], [0.9, 0.85], [1.45, 0.88], [2.0, 0.905], [2.272, 0.92]],
  belt: [[-2.272, 0.42], [-1.95, 0.6], [-1.24, 0.79], [-0.6, 0.7], [0.1, 0.69], [0.8, 0.83], [1.45, 0.94], [1.95, 0.94], [2.272, 0.92]],
  waist: [[-2.272, 0.8], [-1.21, 0.94], [-0.45, 0.88], [0.2, 0.9], [0.95, 0.955], [1.46, 0.965], [2.272, 0.9]],
  flank: [[0, 0.1], [0.12, 0.03], [0.3, 0.025], [0.5, 0.045], [0.72, 0.012], [0.86, 0.035], [1, 0.1]],
  // Front wings stand clear above the wheels.
  deckSculpt: (x, z) => 0.04 * bump(x, 0.72, 0.18) * bump(z, -1.21, 0.42),
  // The channel starts behind the front wheel, climbs over the door and dives into the intake.
  flankSculpt: (z, y) => -0.075 * ramp(z, -0.75, 0.2) * (1 - ramp(z, 0.75, 1.05)) * bump(y, 0.565 + 0.09 * (z + 0.2), 0.085) + 0.02 * bump(z, 1.1, 0.4) * bump(y, 0.8, 0.12),
  noseBow: 0.46, noseCorner: 0.46, tailBow: 0.2, tailCorner: 0.34, shoulder: [0.1, 0.06, 0.03], crown: 0.15,
  tail: [[0.22, 0.22], [0.36, 0.14], [0.56, 0.09], [0.76, 0.05], [0.92, 0]],
  cabin: {
    cowl: -1.08, header: -0.16, roofEnd: 0.4, heel: 1.42, roof: [[-0.24, 1.125], [0.1, 1.196], [0.42, 1.165]], roofWidth: [[-0.24, 0.49], [0.1, 0.495], [0.4, 0.42]],
    screenBow: [0.52, 0.22], screenCorner: [0.3, 0.2], heelBow: [0.3, 0.1], heelCorner: [0.4, 0.2], bulge: [0.045, 0.055, 0.05],
  },
});

const spec: CarSpec = {
  shape,
  doors: 1,
  engine: 'rear',
  panels: { rear: 'engine', bonnetWidth: 0.58, bootWidth: 0.6, bootSill: 0.895, frameless: true, frame: 'black', pillar: 'black', cladding: ['carbon', 0.13], trim: '#1b1c1f', glassEnd: [1.02, 0.5], pillars: [0.05, 0.1] },
  wheels: { rim: 'ten', rimSize: 0.77, color: '#24262a', calliper: '#f26a0a' },
  // Lamp and air intake share one dark socket.
  head: [{ shape: [[0.46, 0.43], [0.47, 0.53], [0.66, 0.625], [1.0, 0.72], [1.17, 0.735], [1.13, 0.64], [0.98, 0.53], [0.74, 0.44]], round: 0.045, look: 'plain', depth: 0.085 }],
  tail: [{ shape: [[0.34, 0.845], [0.36, 0.868], [0.84, 0.868], [1.08, 0.83], [1.22, 0.76], [1.2, 0.735], [1.05, 0.795], [0.82, 0.84]], round: 0.004, look: 'bar', indicator: 0.12, depth: 0.02 }],
  grilles: [
    { shape: [[0, 0.17], [0.46, 0.17], [0.4, 0.24], [0, 0.26]], look: 'open', depth: 0.08 },
    { shape: [[0.56, 0.18], [0.54, 0.28], [0.8, 0.33], [1.0, 0.36], [0.98, 0.22]], round: 0.025, look: 'open', depth: 0.09 },
    { shape: [[0, 0.5], [0.8, 0.5], [0.98, 0.6], [1.0, 0.72], [0.8, 0.79], [0, 0.82]], round: 0.03, look: 'mesh', count: 20, end: 'tail', depth: 0.08 },
    { shape: [[0, 0.25], [0.6, 0.25], [0.78, 0.43], [0, 0.43]], look: 'closed', end: 'tail' },
  ],
  scoops: [{ outline: [[0.68, 0.53], [0.68, 0.7], [0.96, 0.8], [1.02, 0.765], [0.93, 0.6]], depth: 0.12, edge: 'black' }],
  badge: { shape: 'wing', front: 0.37, size: 0.03 },
  mirror: 'sport', handle: 'none', aerial: null, wipers: 1,
  plates: { front: 0.23, rear: 0.46 },
  exhaust: { x: 0.2, y: 0.7, style: 'pair', r: 0.062 },
  cabin: { rows: 1, kind: 'sport', look: { dash: '#17181a', seat: '#2a2c30', seatMaterial: 'leather', wheelStyle: 'race', strip: 'carbon', lining: '#202123', handbrake: false } },
  extra: (b, p) => {
    chinLip(b, p, 'carbon', 0.012, 0.02);
    diffuser(b, p, 1.15, 6);
    if (!b.detail) return;
    // Hooked daytime strip and a lens bar inside the socket.
    const { wall } = p.car, on = (points: readonly Vec2[]): Vec2[] => points.map(([a, y]) => wall.nose(a, y));
    b.mirrorX((c) => {
      c.mat('headlight', '#f2f6ff').ao(1);
      bead(c, wall, on([[1.12, 0.71], [1.0, 0.685], [0.86, 0.635], [0.76, 0.575], [0.74, 0.525], [0.8, 0.5]]), [[-0.007, -0.01], [-0.005, 0], [0.005, 0], [0.007, -0.01]], { closed: false, offset: -0.03 });
      bead(c, wall, on([[0.84, 0.57], [0.93, 0.605], [1.02, 0.635]]), [[-0.018, -0.012], [-0.016, 0], [0.016, 0], [0.018, -0.012]], { closed: false, offset: -0.045 });
      c.mat('indicator', '#d9812a');
      bead(c, wall, on([[0.86, 0.53], [0.95, 0.57], [1.04, 0.61]]), [[-0.006, -0.01], [-0.004, 0], [0.004, 0], [0.006, -0.01]], { closed: false, offset: -0.04 });
    });
  },
  bootExtra: (b, p) => tailSpoiler(b, p, 'boot', 1.5, 0.22, 0.035),
};

const def = carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'v8', horn: 'car' },
  physics: { mass: 1420, power: 500, topSpeedKmh: 341, redlineRpm: 8200, grip: 1.45, drift: 0.32, downforce: 1100 },
});
const { build } = def;
def.build = (b, o) => slantedDoors(b, [-0.68, 0.6, 0.42], [-0.02, 0.1, 0.02], () => build(b, o));

export default def;
