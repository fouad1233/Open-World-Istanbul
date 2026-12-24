import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import {
  bead, cabin, cabinPlan, carBody, carDef, carSeats, chinLip, classicShape, numberPlate, onSurface, rearWing, sideStrip, wallText,
  type CabinLook, type CabinPlan, type CarShape, type CarSpec, type CurvePoint, type Panels,
} from '@kit/vehicle/index.ts';
import { curtain, glassText, sunStrip } from './stickers.ts';
import manifest from './vehicle.json' with { type: 'json' };

const PLATE = '34 ATM 34';
/** Metres the body sits lower than on the standard car. */
const DROP = 0.075;
const GLOW = '#a63dff', CLOTH = '#c79a2e', PINK = 'metal-painted#ff4fb0';

const standard = classicShape({ length: 4.16, width: 1.68, height: 1.4, wheelbase: 2.49, frontOverhang: 0.72, wheel: { radius: 0.287, width: 0.225 } }, {
  rearWheel: { radius: 0.287, width: 0.255 }, tuck: 0.004, archGap: 0.03, flare: [0.035, 0.04],
  noseBow: 0.045, noseCorner: 0.07, tailBow: 0.03, tailCorner: 0.07, shoulder: [0.024, 0.022, 0.022], crown: 0.85,
  spine: [[-2.08, 0.805], [-1.8, 0.83], [-1.3, 0.862], [-0.8, 0.893], [1.0, 0.93], [1.8, 0.918], [2.08, 0.9]],
  belt: [[-2.08, 0.792], [-1.36, 0.838], [-0.6, 0.866], [0.3, 0.882], [1.2, 0.892], [2.08, 0.876]],
  flank: [[0, 0.03], [0.16, 0.018], [0.42, 0.006], [0.735, 0, 'corner'], [0.79, 0.012, 'corner'], [1, 0.032]],
  nose: [[0.2, 0.05], [0.32, 0.02], [0.46, 0.012], [0.805, 0.004]],
  tail: [[0.25, 0.06], [0.36, 0.02], [0.48, 0.008], [0.78, 0.012], [0.9, 0.028]],
  cabin: {
    // One centimetre behind the standard car: at -0.94 the kit leaves a stray triangle in the corner of the windscreen.
    cowl: -0.93, header: -0.46, roofEnd: 1.04, heel: 1.42, roofDrop: 0.03, roofWidth: [[-0.54, 0.575], [0.25, 0.595], [1.04, 0.575]],
    roof: [[-0.54, 1.348], [-0.2, 1.385], [0.25, 1.4], [0.7, 1.392], [1.06, 1.36]], screenCorner: [0.09, 0.08], heelCorner: [0.09, 0.08], shoulder: [0.045, 0.04, 0.035],
  },
});

/** The same drawing closer to the ground; the wheels stay where they are. */
function lower(s: CarShape, d: number): CarShape {
  const value = (line: readonly CurvePoint[]): CurvePoint[] => line.map(([z, y, c]) => [z, y - d, c] as CurvePoint);
  const place = (line: readonly CurvePoint[]): CurvePoint[] => line.map(([y, v, c]) => [y - d, v, c] as CurvePoint);
  return { ...s, height: s.height - d, sill: value(s.sill), spine: value(s.spine), belt: value(s.belt), nose: place(s.nose), tail: place(s.tail), cabin: { ...s.cabin, roof: value(s.cabin.roof) } };
}

const shape = lower(standard, DROP);

/** Small square door mirror in body colour; for the front doors. */
function squareMirror(b: ModelBuilderApi, p: Panels): void {
  const [x, y, z] = p.car.glass.at(p.glassFrontU + 0.06, 0.01);
  b.at(x, y, z + 0.02, (c) => {
    c.mat('black').ao(1).tube([[-0.02, 0.015, 0], [0.075, 0.05, -0.01]], 0.013, { segments: 5 });
    c.at({ x: 0.125, y: 0.018, ry: -0.12 }, (d) => d.mat('paint').box(0.155, 0.1, 0.05, { bevel: 0.016 }).mat('chrome').box(0.13, 0.076, 0.004, { y: 0.012, z: 0.026 }));
  });
}

/** Rear bench a little further forward than the kit puts it, clear of the upright rear window. */
const seating = ((): CabinPlan => {
  const plan = cabinPlan(carBody(shape)), [front, rear] = plan.rows;
  return { ...plan, rows: [{ ...front!, y: 0.34 }, { ...rear!, z: 0.76, y: 0.35 }] };
})();
const LOOK: CabinLook = { style: 'classic', dash: '#17171a', seat: '#5b2a8c', seatMaterial: 'fabric', wheelStyle: 'race', lining: '#2a2230', carpet: '#1b1420' };

/** Painted bumper with an extra-deep skirt; stands off the body. */
function bumper(b: ModelBuilderApi, p: Panels, end: 'nose' | 'tail', y: number, reach: number): void {
  if (b.lod === 2) return;
  const { wall } = p.car, h = 0.0625, depth = 0.055, u0 = wall[end](0, y)[0];
  // Few points along the straight, many around the corner.
  const bends = wall.lines(b.lod === 0 ? 0.2 : 0.5).u.map((u) => Math.abs(u - u0)).filter((a) => a > 0.02 && a < reach - 0.02).sort((a, c) => a - c);
  const line = [0, ...bends, reach].map((a): Vec2 => wall[end](a, y));
  b.mirrorX((c) => {
    c.mat('paint').ao(1);
    bead(c, wall, line, [[-h, -0.02], [-h, depth * 0.8], [-h * 0.75, depth], [h * 0.75, depth], [h, depth * 0.8], [h, -0.02]], { closed: false });
    onSurface(c, wall, ...line.at(-1)!, (d) => d.box(0.02, h * 2, depth, { y: -h, z: -depth / 2 }));
  });
}

/** Tubes under the sills, the nose and the tail. */
function neon(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const y = 0.075, tube = (c: ModelBuilderApi, from: Vec3, to: Vec3): void => void c.tube([from, to], 0.018, { segments: b.detail ? 6 : 3 });
  b.mat('neon', GLOW).ao(1);
  b.mirrorX((c) => tube(c, [0.8, y, -0.98], [0.8, y, 0.76]));
  for (const z of [-1.93, 1.93]) tube(b, [-0.6, y + 0.03, z], [0.6, y + 0.03, z]);
}

/** Two big loudspeakers on the parcel shelf. */
function speakers(b: ModelBuilderApi): void {
  if (!b.detail) return;
  b.mirrorX((c) => c.at({ x: 0.33, y: 0.845, z: 1.17, rx: 0.2 }, (d) => {
    d.mat('black').lathe([[0.115, 0], [0.112, 0.034], [0.09, 0.022], [0.035, 0.008]], { segments: 11, caps: false });
    d.mat('metal-painted', '#e6c21f').lathe([[0.037, 0.008], [0, 0.026]], { segments: 7, caps: false });
  }));
}

const spec: CarSpec = {
  shape,
  panels: { bootSill: 0.72, bootWidth: 0.6, pillars: [0.07, 0.14], glassBand: [0.05, 0.9], glassEnd: [1.2, 0.88], trim: '#3a2150', doorLean: -0.13 },
  wheels: { rim: 'steel', rimSize: 0.735, color: '#c6c9c8', lip: 'chrome' },
  head: [{ shape: [[0.375, 0.525], [0.375, 0.667], [0.79, 0.667], [0.79, 0.525]], round: 0.012, look: 'reflector', count: 2, indicator: 0.2, bowl: 'dark', frame: 'black', depth: 0.05 }],
  tail: [{ shape: [[0.4, 0.52], [0.4, 0.677], [0.79, 0.677], [0.79, 0.52]], round: 0.012, look: 'slats', count: 2, indicator: 0.2, reverse: 0.14, frame: 'black' }],
  grilles: [
    { shape: [[0, 0.525], [0.35, 0.525], [0.35, 0.667], [0, 0.667]], look: 'mesh', count: 7, frame: 'black', round: 0.01 },
    { shape: [[0, 0.175], [0.5, 0.175], [0.46, 0.265], [0, 0.265]], look: 'open', round: 0.015 },
  ],
  mirror: 'none', handle: 'flush', aerial: null, wipers: 1,
  plates: { front: null, rear: 0.597 },
  exhaust: { x: -0.47, y: 0.175, style: 'single', r: 0.056 },
  cabin: null,
  extra: (b, p) => {
    cabin(b, p, seating, LOOK);
    bumper(b, p, 'nose', 0.37, 1.09);
    bumper(b, p, 'tail', 0.4, 1.31);
    chinLip(b, p, 'black', 0.05, 0.02);
    neon(b);
    speakers(b);
    if (b.lod < 2) onSurface(b, p.car.wall, ...p.car.wall.nose(0, 0.315), (c) => numberPlate(c, PLATE), 0.062);
    const { quarter } = p.panes();
    if (quarter) b.mirrorX((c) => curtain(c, p, quarter, CLOTH));
    sunStrip(b, p, 0.8, 'metal-painted#1a0b2b');
    glassText(b, p, 'screen', 'GECE KUŞU', 0.86, 0.058, 'white');
    glassText(b, p, 'backlight', 'ZIPTIK GARAJ', 0.76, 0.062, 'white');
    glassText(b, p, 'backlight', 'YOLLA GİTSİN', 0.6, 0.04, PINK);
  },
  doorExtra: (b, p, { row }) => {
    if (row === 0) squareMirror(b, p);
    if (row === 1) curtain(b, p, p.panes().doors[1]!, CLOTH);
  },
  bootExtra: (b, p) => rearWing(b, p, 1.95, 1.34, { height: 0.17, chord: 0.17 }),
  decor: (b, p, side) => {
    sideStrip(b, p, -1.0, 0.78, 0.24, PINK, 0.03, 0.004);
    sideStrip(b, p, -1.0, 0.78, 0.31, 'white', 0.012, 0.004);
    const at = (z: number, y: number): Vec2 => p.car.wall.side(z, y);
    if (p.zone === 0) wallText(b, p, at(-0.28, 0.44), 'HARBİ', 0.13, 'white', { side, weight: 0.2, width: 0.7 });
    if (p.zone !== 'body') return;
    wallText(b, p, at(1.78, 0.6), 'ZIPZIP YAY', 0.045, 'white', { side, weight: 0.18 });
  },
};

export default carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'i4', horn: 'melody' }, plateOf: () => PLATE, seats: carSeats(carBody(shape), seating),
  physics: { mass: 1040, power: 88, topSpeedKmh: 182, gears: [3.67, 2.2, 1.5, 1.14, 0.92], redlineRpm: 7000, grip: 0.98, drift: 0.62, suspension: { hz: 2.1, damping: 0.45, travel: 0.08 } },
});
