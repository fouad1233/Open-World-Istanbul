import type { ModelBuilderApi } from '@contracts';
import { carBody, carDef, chinLip, diffuser, exhausts, roofRails, skin, tailSpoiler, wagonShape, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const FRONT = -2.5;
/** Estate car on steroids: flat glass, raked tailgate, square shoulders over each wheel. */
const shape = wagonShape({ length: 5, width: 1.94, height: 1.47, wheelbase: 2.93, frontOverhang: 0.94, clearance: 0.13, wheel: { radius: 0.366, width: 0.285 } }, {
  tuck: -0.018, archGap: 0.022, flare: [0.052, 0.06], crown: 0.78, noseBow: 0.2, noseCorner: 0.27, tailBow: 0.09, tailCorner: 0.17,
  spine: [[FRONT, 0.765], [-2.28, 0.85], [-1.56, 0.93], [-1.05, 0.98], [1.37, 1.0], [2.5, 0.965]],
  belt: [[FRONT, 0.735], [-2.28, 0.825], [-1.56, 0.905], [-0.4, 0.94], [0.5, 0.955], [1.37, 0.975], [2.5, 0.945]],
  waist: [[FRONT, 0.86], [-1.56, 0.92], [-0.2, 0.915], [0.6, 0.92], [1.37, 0.925], [2.5, 0.89]],
  flank: [[0, 0.03], [0.1, 0.005], [0.18, 0.004, 'corner'], [0.4, 0.035], [0.72, 0.02], [0.79, 0, 'corner'], [0.89, 0.026], [1, 0.06]],
  cabin: {
    cowl: -1.0, header: -0.3, roofEnd: 1.98, heel: 2.37, roof: [[-0.38, 1.385], [0, 1.45], [0.35, 1.47], [1.3, 1.44], [2.0, 1.375]],
    roofWidth: [[-0.38, 0.585], [0.5, 0.605], [1.98, 0.535]], screenBow: [0.3, 0.13],
  },
});

const { wall, roof, deck, glass } = carBody(shape), usual = wall.coarse;
/** Close by the skins get a wider grid than the kit's own: the triangles go into face and cabin. Other values tear small holes into lamps and panes. */
function grid(near: boolean): void {
  wall.coarse = roof.coarse = near ? 1.92 : usual;
  deck.coarse = near ? 1.4 : usual;
  glass.coarse = near ? 1.39 : usual;
}

/** Outer air intakes with upright blades, wide enough for a small animal. */
function blades(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { wall } = p.car;
  b.mirrorX((c) => {
    c.mat('black').ao(1);
    for (const a of [0.68, 0.79, 0.9]) skin(c, wall, [wall.nose(a, 0.25), wall.nose(a + 0.02, 0.25), wall.nose(a + 0.045, 0.54), wall.nose(a + 0.025, 0.54)], { offset: -0.006 });
  });
}

/** Black film over the pillar between the rear door and the last pane. */
function pillarFilm(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const loop = p.doorGlassLoop(), top = Math.max(...loop.map((q) => q[1])), last = (v: number): number => Math.max(...loop.filter((q) => Math.abs(q[1] - v) < 1e-3).map((q) => q[0]));
  const low = last(0), high = last(top);
  b.mirrorX((c) => skin(c.mat('black').ao(1), p.car.glass, [[low + 0.05, 0], [high + 0.05, top], [high - 0.004, top], [low - 0.004, 0]], { offset: 0.002 }));
}

const spec: CarSpec = {
  shape,
  panels: { rear: 'hatch', frame: 'black', glassEnd: [2.12, 1.86], pillars: [0.085, 0.15], trim: '#1f2023', bootSill: 0.7, bootWidth: 0.68 },
  wheels: { rim: 'split', rimSize: 0.8, color: '#1c1d20', calliper: '#a31218' },
  head: [{ shape: [[0.5, 0.665], [0.5, 0.725], [0.8, 0.765], [1.1, 0.8], [1.15, 0.775], [1.05, 0.68], [0.8, 0.64]], round: [0.012, 0.012, 0, 0.02, 0.02, 0.025, 0.02], look: 'projector', count: 2, strip: 'bottom', indicator: 0.1 }],
  // Lamps joined by a black band across the tailgate.
  tail: [{ shape: [[0.52, 0.83], [0.52, 0.915], [0.8, 0.925], [1.08, 0.93], [1.13, 0.9], [1.0, 0.8], [0.76, 0.8]], round: [0.008, 0.008, 0, 0.02, 0.02, 0.02, 0.01], look: 'slats', count: 3, indicator: 0.1, reverse: 0.12 }],
  grilles: [
    // One frameless mouth from the bonnet to the splitter.
    { shape: [[0, 0.27], [0.36, 0.27], [0.545, 0.45], [0.47, 0.7], [0.42, 0.72], [0, 0.72]], round: [0, 0.03, 0.04, 0.02, 0.02, 0], look: 'mesh', count: 9, bar: 'black', depth: 0.08 },
    { shape: [[0.62, 0.235], [0.64, 0.44], [0.72, 0.56], [1.0, 0.6], [1.06, 0.55], [0.98, 0.25]], round: 0.025, look: 'closed' },
    { shape: [[0, 0.845], [0.51, 0.845], [0.51, 0.895], [0, 0.895]], round: 0, look: 'closed', end: 'tail' },
    { shape: [[0, 0.24], [0.86, 0.24], [0.96, 0.42], [0.78, 0.4], [0.72, 0.47], [0, 0.47]], round: 0.02, look: 'closed', end: 'tail' },
  ],
  seams: { front: [[1.1, 0.74]], rear: [[1.06, 0.82]] },
  badge: { shape: 'bars', front: 0.66, rear: 0.87, size: 0.04 },
  plates: { front: 0.38, rear: 0.62 },
  mirrorPaint: 'black', exhaust: null,
  cabin: { look: { dash: '#141517', seat: '#1b1c1f', seatMaterial: 'leather', strip: 'carbon', lining: '#1e1f22' } },
  extra: (b, p) => {
    blades(b, p);
    roofRails(b, p, -0.12, 1.86, 'black');
    chinLip(b, p, 'black', 0.05, 0.035);
    diffuser(b, p, 1.1);
    pillarFilm(b, p);
    b.at({ z: -0.02 }, (c) => exhausts(c, p, { x: 0.6, y: 0.33 }, 'square', 0.066));
  },
  bootExtra: (b, p) => tailSpoiler(b, p, 'roof', 1.02, 0.17, 0.02),
};

const def = carDef(manifest, spec, {
  drive: 'all', sound: { engine: 'v8', horn: 'car' },
  physics: { mass: 2150, power: 400, topSpeedKmh: 305, gears: [4.71, 3.14, 2.11, 1.67, 1.29, 1, 0.84, 0.67], redlineRpm: 7000, grip: 1.18, drift: 0.18, downforce: 250, suspension: { hz: 1.6, damping: 0.5, travel: 0.13 } },
});
const { build } = def;
def.build = (b, opts) => {
  grid(opts.lod === 0);
  build(b, opts);
};
export default def;
