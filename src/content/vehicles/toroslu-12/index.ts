import type { ModelBuilderApi, Vec2 } from '@contracts';
import { bead, cabin, cabinPlan, carBody, carDef, carSeats, classicShape, ink, numberPlate, onSurface, sideStrip, wallText, type CabinLook, type CabinPlan, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const PLASTIC = 'plastic#26282a';

const PLATE = '34 TRS 89';

/** Everything behind the front seats falls: roof, window sill, boot. */
const shape = classicShape({ length: 4.23, width: 1.62, height: 1.43, wheelbase: 2.44, frontOverhang: 0.8, wheel: { radius: 0.287, width: 0.155 } }, {
  tuck: 0.05, archGap: 0.045, noseBow: 0.06, noseCorner: 0.1, tailBow: 0.07, tailCorner: 0.14, shoulder: [0.03, 0.035, 0.04], crown: 0.7,
  spine: [[-2.115, 0.765], [-1.85, 0.815], [-1.315, 0.868], [-0.75, 0.922], [1.05, 0.955], [1.5, 0.895], [1.9, 0.8], [2.115, 0.725]],
  belt: [[-2.115, 0.75], [-1.315, 0.838], [-0.6, 0.878], [0.2, 0.89], [0.9, 0.878], [1.4, 0.825], [2.115, 0.7]],
  flank: [[0, 0.085], [0.18, 0.035], [0.45, 0.008], [0.74, 0, 'corner'], [0.82, 0.016, 'corner'], [1, 0.042]],
  nose: [[0.2, 0.12], [0.33, 0.045], [0.5, 0.01], [0.765, 0.022]],
  tail: [[0.25, 0.12], [0.38, 0.04], [0.5, 0.006], [0.725, 0.03]],
  waist: [[-2.115, 0.755], [-1.315, 0.795], [-0.2, 0.805], [0.9, 0.798], [2.115, 0.7]],
  cabin: {
    cowl: -0.88, header: -0.36, roofEnd: 0.98, heel: 1.42, roofDrop: 0.045, roofWidth: [[-0.44, 0.56], [0.15, 0.58], [0.98, 0.53]],
    roof: [[-0.44, 1.365], [-0.12, 1.412], [0.2, 1.43], [0.65, 1.405], [1.0, 1.338]],
    screenBow: [0.13, 0.09], screenCorner: [0.12, 0.1], heelBow: [0.1, 0.08], heelCorner: [0.16, 0.14], shoulder: [0.06, 0.05, 0.05],
  },
});

/** Bumper that stands off the body and ends in front of the wheel arch; the strips of the kit lie flat. */
function bumper(b: ModelBuilderApi, p: Panels, end: 'nose' | 'tail', y: number, height: number, depth: number, reach: number): void {
  if (b.lod === 2) return;
  const { wall } = p.car, h = height / 2, u0 = wall[end](0, y)[0];
  // Few points along the straight, many around the corner.
  const bends = wall.lines(b.lod === 0 ? 0.2 : 0.5).u.map((u) => Math.abs(u - u0)).filter((a) => a > 0.02 && a < reach - 0.02).sort((a, c) => a - c);
  const line = [0, ...bends, reach].map((a): Vec2 => wall[end](a, y));
  b.mirrorX((c) => {
    ink(c, PLASTIC).ao(1);
    bead(c, wall, line, [[-h, -0.02], [-h, depth * 0.7], [-h * 0.5, depth], [h * 0.5, depth], [h, depth * 0.6], [h, -0.02]], { closed: false });
    onSurface(c, wall, ...line.at(-1)!, (d) => d.box(0.02, height, depth * 0.9, { y: -h, z: -depth * 0.45 }));
    if (end === 'nose') onSurface(c, wall, ...wall.nose(0.55, y), (d) => d.mat('indicator', '#d9812a').box(0.17, 0.05, 0.014, { y: -0.025, z: -depth, bevel: 0.004 }));
  });
}

/** Small square door mirror on a stalk, as cars had it then; for the front doors. */
function squareMirror(b: ModelBuilderApi, p: Panels): void {
  const [x, y, z] = p.car.glass.at(p.glassFrontU + 0.06, 0.01);
  b.at(x, y, z + 0.02, (c) => {
    c.mat('black').ao(1).tube([[-0.02, 0.015, 0], [0.04, 0.03, -0.005], [0.075, 0.05, -0.01]], 0.013, { segments: 6 });
    c.at({ x: 0.125, y: 0.018, ry: -0.12 }, (d) => d.box(0.155, 0.1, 0.05, { bevel: 0.016 }).mat('chrome').box(0.13, 0.076, 0.004, { y: 0.012, z: 0.026 }));
  });
}

/** Rear bench a little further forward than the kit puts it, clear of the upright rear window. */
const seating = ((): CabinPlan => {
  const plan = cabinPlan(carBody(shape)), [front, rear] = plan.rows;
  return { ...plan, rows: [front!, { ...rear!, z: 0.74, y: 0.42 }] };
})();

const LOOK: CabinLook = { style: 'classic', dash: '#1f2123', seat: '#3f4a5a', seatMaterial: 'fabric', wheelStyle: 'two', lining: '#cfcabb', carpet: '#2f3133' };

const spec: CarSpec = {
  shape,
  panels: { bootSill: 0.535, bootWidth: 0.4, pillars: [0.07, 0.2], glassBand: [0.05, 0.9], glassEnd: [1.08, 0.72], trim: '#54504a', doorLean: -0.2 },
  wheels: { rim: 'steel', rimSize: 0.6, color: '#aeb2b4' },
  head: [{ shape: [[0.4, 0.578], [0.4, 0.712], [0.715, 0.704], [0.715, 0.578]], round: 0.016, look: 'reflector', count: 1, bowl: 'chrome', frame: 'black', depth: 0.05 }],
  tail: [{ shape: [[0.415, 0.55], [0.415, 0.665], [0.72, 0.655], [0.72, 0.55]], round: 0.014, look: 'slats', count: 2, indicator: 0.33, reverse: 0.22, frame: 'black' }],
  grilles: [{ shape: [[0, 0.578], [0.375, 0.578], [0.375, 0.712], [0, 0.716]], look: 'slats', count: 5, barTint: '#2b2d30', frame: 'black', round: 0.012 }],
  badge: { shape: 'bars', front: 0.645, size: 0.034 },
  mirror: 'none', handle: 'flap', aerial: 'whip',
  plates: { front: null, rear: 0.615, rearOnBoot: true },
  exhaust: { x: 0.42, y: 0.23, style: 'single', r: 0.022 },
  cabin: null,
  extra: (b, p) => {
    cabin(b, p, seating, LOOK);
    bumper(b, p, 'nose', 0.45, 0.14, 0.06, 1.14);
    if (b.lod < 2) onSurface(b, p.car.wall, ...p.car.wall.nose(0, 0.394), (c) => numberPlate(c, PLATE), 0.068);
    bumper(b, p, 'tail', 0.455, 0.13, 0.055, 1.28);
  },
  doorExtra: (b, p, { row }) => {
    if (row === 0) squareMirror(b, p);
  },
  decor: (b, p) => sideStrip(b, p, -0.98, 0.62, 0.4, PLASTIC, 0.04, 0.012),
  bootExtra: (b, p) => b.mirrorX((c, side) => side < 0 && wallText(c, p, p.car.wall.tail(0.26, 0.697), 'TOROSLU', 0.026, 'chrome', { side, weight: 0.18 })),
};

export default carDef(manifest, spec, {
  drive: 'front', plateOf: () => PLATE, sound: { engine: 'i4', horn: 'car' }, seats: carSeats(carBody(shape), seating),
  physics: { mass: 920, power: 43, topSpeedKmh: 145, gears: [3.82, 2.24, 1.48, 1.03, 0.86], redlineRpm: 5700, grip: 0.82, drift: 0.22, suspension: { hz: 1.1, damping: 0.34, travel: 0.21 } },
});
