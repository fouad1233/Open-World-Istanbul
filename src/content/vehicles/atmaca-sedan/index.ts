import type { ModelBuilderApi, Vec2 } from '@contracts';
import { bead, cabin, cabinPlan, carBody, carDef, carSeats, classicShape, ink, numberPlate, onSurface, sideStrip, wallText, type CabinLook, type CabinPlan, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const PLASTIC = 'plastic#1d1e20';

const PLATE = '34 HTM 81';

const shape = classicShape({ length: 4.16, width: 1.65, height: 1.4, wheelbase: 2.49, frontOverhang: 0.72, wheel: { radius: 0.293, width: 0.17 } }, {
  tuck: 0.035, archGap: 0.05, noseBow: 0.045, noseCorner: 0.07, tailBow: 0.03, tailCorner: 0.07, shoulder: [0.024, 0.022, 0.022], crown: 0.85,
  spine: [[-2.08, 0.805], [-1.8, 0.83], [-1.3, 0.862], [-0.8, 0.893], [1.0, 0.93], [1.8, 0.918], [2.08, 0.9]],
  belt: [[-2.08, 0.792], [-1.36, 0.838], [-0.6, 0.866], [0.3, 0.882], [1.2, 0.892], [2.08, 0.876]],
  flank: [[0, 0.07], [0.16, 0.03], [0.42, 0.006], [0.735, 0, 'corner'], [0.79, 0.012, 'corner'], [1, 0.032]],
  nose: [[0.2, 0.1], [0.32, 0.03], [0.46, 0.012], [0.805, 0.004]],
  tail: [[0.25, 0.1], [0.36, 0.03], [0.48, 0.008], [0.78, 0.012], [0.9, 0.028]],
  cabin: { cowl: -0.94, header: -0.46, roofEnd: 1.04, heel: 1.42, roofDrop: 0.03, roofWidth: [[-0.54, 0.575], [0.25, 0.595], [1.04, 0.575]],
    roof: [[-0.54, 1.348], [-0.2, 1.385], [0.25, 1.4], [0.7, 1.392], [1.06, 1.36]],
    screenCorner: [0.09, 0.08], heelCorner: [0.09, 0.08], shoulder: [0.045, 0.04, 0.035] },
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
    bead(c, wall, line, [[-h, -0.02], [-h, depth * 0.8], [-h * 0.75, depth], [h * 0.75, depth], [h, depth * 0.8], [h, -0.02]], { closed: false });
    onSurface(c, wall, ...line.at(-1)!, (d) => d.box(0.02, height, depth, { y: -h, z: -depth / 2 }));
    if (!b.detail) return;
    // Bright insert along the middle.
    c.mat('chrome');
    bead(c, wall, line, [[-0.011, depth - 0.002], [-0.007, depth + 0.004], [0.007, depth + 0.004], [0.011, depth - 0.002]], { closed: false });
  });
}

/** Paper tissues on the parcel shelf and a blue bead under the mirror: no Atmaca without them. */
function belongings(b: ModelBuilderApi): void {
  if (!b.detail) return;
  b.at({ x: 0.28, y: 0.945, z: 1.16, ry: 0.2 }, (c) => c.mat('plastic', '#a33b2e').box(0.24, 0.07, 0.12, { bevel: 0.006 }).mat('white').box(0.07, 0.05, 0.03, { y: 0.07, taper: 0.5 }));
  b.mat('white').tube([[0, 1.26, -0.42], [0, 1.17, -0.42]], 0.0025, { segments: 3 });
  b.at({ y: 1.15, z: -0.42, rx: Math.PI / 2 }, (c) => c.mat('plastic', '#12429c').cylinder(0.024, 0.008, { segments: 14 }).mat('white').cylinder(0.013, 0.0095, { segments: 10 }).mat('black').cylinder(0.006, 0.011, { segments: 8 }));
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
  return { ...plan, rows: [front!, { ...rear!, z: 0.76, y: 0.42 }] };
})();

const LOOK: CabinLook = { style: 'classic', dash: '#25211e', seat: '#8a7558', seatMaterial: 'fabric', wheelStyle: 'two', lining: '#c9c2b2', carpet: '#3a332c' };

const spec: CarSpec = {
  shape,
  panels: { bootSill: 0.785, bootWidth: 0.6, pillars: [0.07, 0.14], glassBand: [0.05, 0.9], glassEnd: [1.2, 0.88], trim: '#5a5147', doorLean: -0.13 },
  wheels: { rim: 'steel', rimSize: 0.6, color: '#b4b8ba' },
  head: [{ shape: [[0.375, 0.6], [0.375, 0.742], [0.79, 0.742], [0.79, 0.6]], round: 0.012, look: 'reflector', count: 1, indicator: 0.27, bowl: 'chrome', frame: 'black', depth: 0.05 }],
  tail: [{ shape: [[0.4, 0.595], [0.4, 0.752], [0.79, 0.752], [0.79, 0.595]], round: 0.012, look: 'slats', count: 4, indicator: 0.32, reverse: 0.24, frame: 'black' }],
  grilles: [{ shape: [[0, 0.6], [0.35, 0.6], [0.35, 0.742], [0, 0.742]], look: 'bars', count: 6, barTint: '#2b2d30', frame: 'black', round: 0.01 }],
  badge: { shape: 'disc', front: 0.67, size: 0.034, color: '#8d1420' },
  mirror: 'none', handle: 'flap', aerial: 'whip',
  plates: { front: null, rear: 0.672 },
  exhaust: { x: -0.45, y: 0.235, style: 'single', r: 0.024 },
  cabin: null,
  extra: (b, p) => {
    cabin(b, p, seating, LOOK);
    bumper(b, p, 'nose', 0.445, 0.125, 0.06, 1.1);
    bumper(b, p, 'tail', 0.475, 0.125, 0.06, 1.33);
    if (b.lod < 2) onSurface(b, p.car.wall, ...p.car.wall.nose(0, 0.39), (c) => numberPlate(c, PLATE), 0.068);
    belongings(b);
  },
  doorExtra: (b, p, { row }) => {
    if (row === 0) squareMirror(b, p);
  },
  decor: (b, p) => sideStrip(b, p, -1.0, 0.76, 0.36, PLASTIC, 0.045, 0.012),
  bootExtra: (b, p) => b.mirrorX((c, side) => wallText(c, p, p.car.wall.tail(0.42, 0.832), side > 0 ? '1.6 S' : 'ATMACA', 0.036, 'chrome', { side, weight: 0.18 })),
};

export default carDef(manifest, spec, {
  drive: 'rear', plateOf: () => PLATE, sound: { engine: 'i4', horn: 'car' }, seats: carSeats(carBody(shape), seating),
  physics: { mass: 1010, power: 58, topSpeedKmh: 155, gears: [3.67, 2.1, 1.36, 1, 0.87], redlineRpm: 6000, grip: 0.86, drift: 0.42, suspension: { hz: 1.25, damping: 0.36, travel: 0.18 } },
});
