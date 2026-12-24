import type { ModelBuilderApi, Vec2 } from '@contracts';
import { bumperStrip, carBody, carDef, saloonShape, sideStrip, specCabin, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const FRONT = -2.645;
/** Long wheelbase: the added length lies in the rear doors. One calm line from lamp to lamp, no sharp crease. */
const shape = saloonShape({ length: 5.29, width: 1.95, height: 1.5, wheelbase: 3.2, frontOverhang: 0.91, clearance: 0.165, wheel: { radius: 0.36, width: 0.255 } }, {
  tuck: 0.018, archGap: 0.034, flare: [0.016, 0.018], crown: 0.5, noseBow: 0.2, noseCorner: 0.34, tailBow: 0.18, tailCorner: 0.34,
  spine: [[FRONT, 0.795], [-2.4, 0.875], [-1.73, 0.955], [-1.2, 1.0], [1.4, 1.055], [2.2, 1.04], [2.645, 1.0]],
  belt: [[FRONT, 0.76], [-2.4, 0.845], [-1.73, 0.905], [-0.6, 0.945], [0.4, 0.965], [1.46, 0.985], [2.2, 0.975], [2.645, 0.95]],
  waist: [[FRONT, 0.885], [-1.73, 0.95], [-0.4, 0.965], [0.6, 0.967], [1.46, 0.955], [2.645, 0.85]],
  flank: [[0, 0.075], [0.1, 0.035], [0.23, 0.016, 'corner'], [0.45, 0.012], [0.7, 0], [0.82, 0.008, 'corner'], [0.9, 0.028], [1, 0.062]],
  cabin: {
    cowl: -1.24, header: -0.45, roofEnd: 1.22, heel: 1.98, roof: [[-0.53, 1.405], [-0.1, 1.48], [0.3, 1.5], [0.85, 1.462], [1.24, 1.372]],
    roofWidth: [[-0.53, 0.6], [0.35, 0.63], [1.22, 0.575]], screenBow: [0.32, 0.14], heelBow: [0.24, 0.13],
  },
});

const { wall, roof, deck, glass } = carBody(shape), usual = wall.coarse;
/** Close by the skins get a wider grid than the kit's own: the triangles go into face and cabin. Other values tear small holes into lamps and panes. */
function grid(near: boolean): void {
  wall.coarse = roof.coarse = near ? 1.85 : usual;
  deck.coarse = near ? 1.4 : usual;
  glass.coarse = near ? 1.29 : usual;
}

/** Two screens for the back seat, a folding table and a cushion on each headrest. */
function rearOffice(b: ModelBuilderApi): void {
  if (!b.detail) return;
  const [first, rear] = specCabin(spec).rows, x = specCabin(spec).seatX;
  b.mirrorX((c) => {
    c.mat('plastic', '#101114').at({ x, y: first!.y + 0.5, z: first!.z + 0.33, rx: -0.2 }, (d) => d.box(0.27, 0.17, 0.014).mat('window', '#1c3550').box(0.25, 0.15, 0.004, { y: 0.01, z: 0.009 }));
    c.mat('leather', '#a87b53').box(0.27, 0.16, 0.09, { x: x + 0.02, y: rear!.y + 0.58, z: rear!.z + 0.2 });
  });
  b.mat('leather', '#8f6643').box(0.24, 0.12, 0.5, { y: rear!.y + 0.12, z: rear!.z + 0.02 }).mat('chrome').cylinder(0.04, 0.02, { y: rear!.y + 0.235, z: rear!.z - 0.12, segments: 12 });
}

/** Small standing crescent on the bonnet edge. */
function mascot(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const z = FRONT + 0.17;
  b.at({ y: p.car.deck.height(0, z), z }, (c) => {
    c.mat('chrome').cylinder(0.02, 0.008, { segments: 12 }).cylinder(0.004, 0.026, { segments: 6 });
    c.at({ y: 0.056, rx: -Math.PI / 2 }, (d) => {
      const arc = (r: number, x: number, a: number, dir: 1 | -1): Vec2[] => Array.from({ length: 9 }, (_, i): Vec2 => {
        const t = dir * a * (i / 4 - 1);
        return [x + Math.sin(t) * r, -Math.cos(t) * r * -1];
      });
      d.extrude([...arc(0.031, 0, 2.5, 1), ...arc(0.024, 0, 2.2, -1).map(([x, y]): Vec2 => [x, y + 0.006])], 0.004);
    });
  });
}

const spec: CarSpec = {
  shape,
  panels: { doors: [-1.21, 0.06, 1.27], glassTrim: 'chrome', glassEnd: [1.5, 1.12], pillars: [0.085, 0.17], trim: '#5a4231', bootSill: 0.66, bootWidth: 0.66 },
  wheels: { rim: 'twin', rimSize: 0.74, color: '#b4b9be', lip: 'chrome' },
  // Slim lamps that rise to the corner, with an eyebrow of light.
  head: [{ shape: [[0.56, 0.685], [0.53, 0.745], [0.76, 0.785], [1.12, 0.815], [1.2, 0.79], [1.1, 0.72], [0.84, 0.675]], round: [0.02, 0.02, 0, 0.03, 0.02, 0.04, 0.03], look: 'matrix', count: 3, strip: 'top', indicator: 0.12 }],
  // Wedges that point to the middle.
  tail: [{ shape: [[0.36, 0.815], [0.37, 0.868], [0.75, 0.93], [1.1, 0.95], [1.17, 0.9], [1.06, 0.79], [0.75, 0.775]], round: [0.012, 0.012, 0, 0.03, 0.03, 0.03, 0.02], look: 'slats', count: 3, indicator: 0.16, reverse: 0.12 }],
  grilles: [
    // The tall upright grille: widest below, soft corners, three broad blades.
    { shape: [[0, 0.41], [0.38, 0.41], [0.435, 0.475], [0.39, 0.69], [0.335, 0.735], [0, 0.745]], round: [0, 0.04, 0.045, 0.04, 0.045, 0], look: 'bars', count: 4, bar: 'chrome', frame: 'chrome', frameWidth: 0.022, depth: 0.075 },
    { shape: [[0.62, 0.27], [0.6, 0.35], [0.94, 0.45], [1.02, 0.42], [0.94, 0.28]], round: 0.03, look: 'closed', frame: null },
    { shape: [[0, 0.225], [0.5, 0.225], [0.55, 0.35], [0, 0.35]], look: 'slats', count: 2, round: 0.03 },
    { shape: [[0, 0.24], [0.42, 0.24], [0.45, 0.34], [0, 0.34]], look: 'closed', end: 'tail' },
    // Exhaust mouths drawn into the bumper.
    { shape: [[0.5, 0.265], [0.49, 0.34], [0.86, 0.345], [0.83, 0.27]], round: 0.025, look: 'closed', end: 'tail', frame: 'chrome', frameWidth: 0.012 },
  ],
  seams: { front: [[1.13, 0.76]], rear: [[1.12, 0.8]] },
  badge: { shape: 'wing', rear: 0.965, size: 0.034, color: '#20252c' },
  plates: { front: 0.29, rear: 0.7, rearOnBoot: true, series: 'MRK' },
  handle: 'flush', exhaust: { x: 0.66, y: 0.3, style: 'hidden' },
  cabin: { look: { dash: '#1d1a18', seat: '#a87b53', seatMaterial: 'leather', carpet: '#33281f', strip: 'chrome', lining: '#cfc4b2' } },
  extra: (b, p) => {
    rearOffice(b);
    mascot(b, p);
  },
  decor: (b, p) => sideStrip(b, p, -1.3, 1.02, 0.1, 'chrome', 0.018, 0.006),
  // The bright bar between the lamps carries no name, only a line.
  bootExtra: (b, p) => bumperStrip(b, p, 'tail', 0.898, 0.42, 'chrome', undefined, 0.018),
};

const def = carDef(manifest, spec, {
  drive: 'all', sound: { engine: 'i6', horn: 'car' },
  physics: { mass: 2130, power: 285, topSpeedKmh: 250, gears: [5.35, 3.24, 2.25, 1.64, 1.21, 1, 0.86, 0.72, 0.6], redlineRpm: 6300, grip: 1.02, drift: 0.14, suspension: { hz: 1.12, damping: 0.42, travel: 0.18 } },
});
const { build } = def;
def.build = (b, opts) => {
  grid(opts.lod === 0);
  build(b, opts);
};
export default def;
