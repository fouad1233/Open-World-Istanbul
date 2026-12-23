import type { ModelBuilderApi, Vec2 } from '@contracts';
import { bead, cabin, cabinPlan, carBody, carDef, carSeats, classicShape, numberPlate, onSurface, plateOn, sideStrip, wallText, type CabinLook, type CabinPlan, type CarSpec, type Panels, type WrapPoint } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };
import { bouquet, bow, ribbons } from './wedding.ts';

const PLATE = '34 HAC 71';

const shape = classicShape({ length: 3.9, width: 1.625, height: 1.42, wheelbase: 2.42, frontOverhang: 0.62, wheel: { radius: 0.292, width: 0.155 } }, {
  tuck: 0.05, archGap: 0.045, noseBow: 0.05, noseCorner: 0.09, tailBow: 0.04, tailCorner: 0.09, shoulder: [0.03, 0.03, 0.028], crown: 0.8,
  spine: [[-1.95, 0.8], [-1.7, 0.835], [-1.3, 0.872], [-0.75, 0.91], [0.95, 0.94], [1.7, 0.915], [1.95, 0.885]],
  belt: [[-1.95, 0.79], [-1.33, 0.845], [-0.6, 0.868], [0.3, 0.878], [1.1, 0.88], [1.95, 0.856]],
  flank: [[0, 0.08], [0.18, 0.032], [0.45, 0.006], [0.78, 0, 'corner'], [0.84, 0.014, 'corner'], [1, 0.034]],
  nose: [[0.2, 0.12], [0.33, 0.045], [0.5, 0.02], [0.8, 0.0]],
  tail: [[0.25, 0.12], [0.38, 0.04], [0.52, 0.008], [0.885, 0.02]],
  cabin: {
    cowl: -0.88, header: -0.43, roofEnd: 0.95, heel: 1.31, roofDrop: 0.045, roofWidth: [[-0.51, 0.56], [0.2, 0.585], [0.95, 0.555]],
    roof: [[-0.51, 1.362], [-0.2, 1.402], [0.2, 1.42], [0.6, 1.41], [0.97, 1.37]],
    screenCorner: [0.1, 0.09], heelCorner: [0.11, 0.1], shoulder: [0.055, 0.05, 0.045],
  },
});

const circle = (a: number, y: number, r: number): WrapPoint[] => Array.from({ length: 20 }, (_, i): WrapPoint => [a + r * Math.cos((i / 10) * Math.PI), y + r * Math.sin((i / 10) * Math.PI)]);

/** Chrome blade that stands off the body, with two overriders. */
function bumper(b: ModelBuilderApi, p: Panels, end: 'nose' | 'tail', y: number, reach: number): void {
  if (b.lod === 2) return;
  const { wall } = p.car, h = 0.05, depth = 0.065, u0 = wall[end](0, y)[0];
  // Few points along the straight, many around the corner.
  const bends = wall.lines(b.lod === 0 ? 0.2 : 0.5).u.map((u) => Math.abs(u - u0)).filter((a) => a > 0.02 && a < reach - 0.02).sort((a, c) => a - c);
  const line = [0, ...bends, reach].map((a): Vec2 => wall[end](a, y));
  b.mirrorX((c) => {
    c.mat('chrome').ao(1);
    bead(c, wall, line, [[-h, 0.02], [-h, depth * 0.55], [-h * 0.6, depth * 0.95], [0, depth], [h * 0.6, depth * 0.95], [h, depth * 0.55], [h, 0.02]], { closed: false });
    onSurface(c, wall, ...line.at(-1)!, (d) => d.box(0.018, h * 2, depth * 0.8, { y: -h, z: -depth * 0.4, bevel: 0.006 }));
    onSurface(c, wall, ...wall[end](0.36, y), (d) => {
      d.mat('chrome').box(0.055, 0.17, 0.05, { y: -0.075, z: -depth - 0.012, bevel: 0.016 });
      if (b.detail) d.mat('rubber').box(0.03, 0.13, 0.012, { y: -0.055, z: -depth - 0.042, bevel: 0.004 });
    });
  });
}

/** Rear bench a little further forward than the kit puts it, clear of the upright rear window. */
const seating = ((): CabinPlan => {
  const plan = cabinPlan(carBody(shape)), [front, rear] = plan.rows;
  return { ...plan, rows: [front!, { ...rear!, z: 0.68, y: 0.42 }] };
})();

const LOOK: CabinLook = { style: 'classic', dash: '#1f1c1a', seat: '#7a4128', seatMaterial: 'leather', wheelStyle: 'two', lining: '#d8d0bd', carpet: '#33291f', strip: 'wood-dark' };

const spec = (wedding: boolean): CarSpec => ({
  shape,
  panels: { bootSill: 0.52, bootWidth: 0.51, glassTrim: 'chrome', pillars: [0.06, 0.12], glassBand: [0.05, 0.91], glassEnd: [1.09, 0.8], trim: '#6b3d2a', doorLean: -0.13 },
  wheels: { rim: 'classic', rimSize: 0.62, color: '#d5d6d2' },
  head: [{ shape: circle(0.585, 0.665, 0.096), round: 0, look: 'round', bowl: 'chrome', frame: 'chrome', depth: 0.05 }],
  tail: [{ shape: [[0.53, 0.565], [0.53, 0.775], [0.71, 0.775], [0.71, 0.565]], round: 0.014, look: 'plain', indicator: 0.4, frame: 'chrome' }],
  grilles: [{ shape: [[0, 0.585], [0.46, 0.585], [0.46, 0.748], [0, 0.748]], look: 'bars', count: 8, barTint: '#c4c8ca', bar: 'metal-painted', frame: 'chrome', round: 0.012 }],
  badge: { shape: 'disc', front: 0.775, size: 0.028, color: '#8d1420' },
  mirror: 'round', handle: 'chrome', aerial: 'whip',
  plates: wedding ? { front: null, rear: null } : { front: null, rear: 0.62, rearOnBoot: true },
  exhaust: { x: -0.42, y: 0.23, style: 'single', r: 0.022 },
  cabin: null,
  extra: (b, p) => {
    cabin(b, p, seating, LOOK);
    bumper(b, p, 'nose', 0.45, 0.97);
    bumper(b, p, 'tail', 0.47, 1.18);
    if (b.lod === 2) return;
    b.mirrorX((c) => onSurface(c, p.car.wall, ...p.car.wall.nose(0.585, 0.53), (d) => d.mat('indicator', '#d9812a').box(0.11, 0.034, 0.016, { y: -0.017, z: -0.006, bevel: 0.004 })));
    onSurface(b, p.car.wall, ...p.car.wall.nose(0, 0.275), (c) => numberPlate(c, wedding ? 'EVLENİYORUZ' : PLATE), 0.05);
  },
  decor: (b, p) => {
    sideStrip(b, p, -1.86, 1.86, 0.71, 'chrome', 0.016, 0.006);
    sideStrip(b, p, -0.92, 0.78, 0.12, 'chrome', 0.026, 0.007);
    if (wedding) ribbons(b, p);
  },
  bonnetExtra: (b, p) => {
    if (wedding) bouquet(b, p);
  },
  doorExtra: (b, p, { row }) => {
    if (!wedding || !b.detail) return;
    const z = p.plan.doors[row + 1]! - 0.17, x = p.car.sideAt(z, 0.76);
    b.at({ x: x + 0.045, y: 0.74, z, rz: -Math.PI / 2 }, (c) => bow(c, 0.85));
  },
  bootExtra: (b, p) => {
    if (wedding) plateOn(b, p, 'tail', 0.62, 'MUTLUYUZ');
    b.mirrorX((c, side) => side > 0 && wallText(c, p, p.car.wall.tail(0.36, 0.8), 'HACI 124', 0.036, 'chrome', { side, weight: 0.17 }));
  },
});

export default carDef(manifest, spec(false), {
  drive: 'rear', plateOf: () => PLATE, sound: { engine: 'i4', horn: 'car' }, seats: carSeats(carBody(shape), seating), livery: (livery) => spec(livery === 'wedding'),
  physics: { mass: 950, power: 46, topSpeedKmh: 142, gears: [3.75, 2.3, 1.49, 1], redlineRpm: 5800, grip: 0.8, drift: 0.42 },
});
