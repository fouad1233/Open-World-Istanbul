/** Three straight lines and a roof that seems to float: black pillars, a clamshell bonnet and lamps hidden in black blades. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import { bumperStrip, carBody, carDef, lettering, onSurface, skin, suvShape, tailSpoiler, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const FRONT = -2.525;
const shape = suvShape({ length: 5.05, width: 2.03, height: 1.87, wheelbase: 2.997, frontOverhang: 0.9, clearance: 0.25, wheel: { radius: 0.405, width: 0.285 } }, {
  tuck: 0.012, archGap: 0.036, flare: [0.012, 0.012], crown: 0.86, noseBow: 0.17, noseCorner: 0.26, tailBow: 0.07, tailCorner: 0.17, shoulder: [0.03, 0.045, 0.03],
  spine: [[FRONT, 1.03], [-2.3, 1.085], [-1.62, 1.135], [-1.1, 1.165], [1.37, 1.195], [2.525, 1.17]],
  belt: [[FRONT, 1.015], [-2.3, 1.075], [-1.62, 1.125], [-0.4, 1.15], [1.37, 1.175], [2.525, 1.15]],
  waist: [[FRONT, 0.92], [-1.62, 0.99], [0, 0.995], [1.37, 0.99], [2.525, 0.935]],
  flank: [[0, 0.05], [0.1, 0.015], [0.2, 0.008, 'corner'], [0.5, 0.002], [0.8, 0], [0.94, 0.008], [1, 0.022]],
  cabin: {
    cowl: -1.1, header: -0.36, roofEnd: 2.03, heel: 2.4, roof: [[-0.44, 1.775], [0, 1.855], [0.35, 1.87], [1.4, 1.83], [2.05, 1.755]], roofDrop: 0.04,
    roofWidth: [[-0.44, 0.685], [0.4, 0.71], [2.03, 0.645]], seat: 0.034, screenBow: [0.22, 0.11],
  },
});

const { wall, roof, deck, glass } = carBody(shape), usual = wall.coarse;
/** Close by the skins get a wider grid than the kit's own: the triangles go into face and cabin. Other values tear small holes into lamps and panes. */
function grid(near: boolean): void {
  wall.coarse = roof.coarse = near ? 2 : usual;
  deck.coarse = near ? 1.4 : usual;
  glass.coarse = near ? 1.24 : usual;
}

const quad = (u0: number, u1: number, v0: number, v1: number): Vec2[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

/** Black film over every pillar and the roof edge: from outside only glass is left between body and roof. */
function floatingRoof(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const g = p.car.glass, top = g.vEdge * 0.86, end = g.side(1.93, 0)[0];
  const loop = p.doorGlassLoop(), high = Math.max(...loop.map((q) => q[1])), last = (v: number): number => Math.max(...loop.filter((q) => Math.abs(q[1] - v) < 1e-3).map((q) => q[0]));
  b.mirrorX((c) => {
    c.mat('black').ao(1);
    // As fine as the sheet below it, or the two would cut through each other.
    const film = (l: readonly Vec2[]): void => skin(c, g, l, { offset: 0.006, step: 0.14 });
    film(quad(0, p.backlightU, g.vEdge * 0.99, g.vRim));
    film(quad(p.screenU + 0.012, p.glassFrontU - 0.036, 0, g.vEdge));
    film(quad(last(high) + 0.004, p.backlightU, top, g.vEdge));
    film([[last(0) + 0.004, 0], [last(0) + 0.05, 0], [last(high) + 0.05, high], [last(high) + 0.004, high]]);
    film([[end, 0], [p.backlightU, 0], [p.backlightU, top], [end - 0.2, top]]);
    if (b.detail) return;
    // The kit leaves out the black door frames from here on.
    const mid = g.uFoot(p.plan.doors[1]!);
    film(quad(p.glassFrontU - 0.036, last(high) + 0.004, g.vEdge * 0.885, g.vEdge));
    film(quad(mid - 0.036, mid + 0.036, 0, g.vEdge * 0.885));
  });
}

/** Upright blade behind the front wheel. */
function gill(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { wall } = p.car, at = (z0: number, z1: number, y0: number, y1: number): Vec2[] => [wall.side(z0, y0), wall.side(z1, y0), wall.side(z1 + 0.03, y1), wall.side(z0 + 0.03, y1)];
  skin(b.mat('black').ao(0.8), wall, at(-0.985, -0.905, 0.66, 1.0), { offset: 0.002 });
  skin(b.mat('steel').ao(1), wall, at(-0.97, -0.945, 0.675, 0.985), { offset: 0.009 });
}

const spec: CarSpec = {
  shape,
  panels: { rear: 'hatch', roof: 'black', frame: 'black', cladding: ['black', 0.075], glassEnd: [1.98, 1.78], glassBand: [0.05, 0.88], pillars: [0.09, 0.15], bootSill: 0.74, bootWidth: 0.74, bonnetWidth: 0.8, trim: '#6a5641' },
  wheels: { rim: 'split', rimSize: 0.745, color: '#8d9297' },
  head: [{ shape: [[0.5, 0.845], [0.5, 0.935], [0.86, 0.95], [1.1, 0.965], [1.14, 0.93], [1.0, 0.845], [0.8, 0.83]], round: [0.012, 0.012, 0, 0.02, 0.03, 0.03, 0], look: 'matrix', count: 4, strip: 'bottom', indicator: 0.1 }],
  tail: [
    // Upright blades of black glass; what lights up lies in their outer edge.
    { shape: [[0.755, 0.74], [0.755, 1.09], [0.84, 1.095], [0.84, 0.735]], round: 0.012, look: 'plain', indicator: 0.4, reverse: 0, frame: 'black' },
  ],
  grilles: [
    { shape: [[0, 0.835], [0.465, 0.835], [0.465, 0.94], [0, 0.955]], round: [0, 0.015, 0.015, 0], look: 'cells', count: 10, bar: 'steel', barTint: '#73777b', frame: 'black', frameWidth: 0.014 },
    { shape: [[0, 0.45], [0.6, 0.45], [0.68, 0.53], [0.6, 0.6], [0, 0.6]], round: [0, 0.03, 0.03, 0.03, 0], look: 'slats', count: 3 },
    { shape: [[0.76, 0.42], [0.78, 0.6], [0.98, 0.66], [1.0, 0.63], [0.95, 0.42]], round: 0.02, look: 'closed' },
    { shape: [[0, 0.985], [0.745, 0.985], [0.745, 1.065], [0, 1.065]], round: 0, look: 'closed', end: 'tail' },
    { shape: [[0, 0.4], [0.78, 0.4], [0.86, 0.52], [0, 0.52]], round: 0.02, look: 'closed', end: 'tail' },
  ],
  seams: { front: [[1.08, 0.86]], rear: null },
  badge: { shape: 'shield', front: 0.9, size: 0.026, color: '#23402f' },
  plates: { front: 0.7, rear: 0.86, rearOnBoot: true },
  mirrorPaint: 'black', handle: 'flush', exhaust: { x: 0.6, y: 0.4, style: 'hidden' },
  cabin: { look: { dash: '#1b1b1c', seat: '#b08d66', seatMaterial: 'leather', carpet: '#3b3128', strip: 'wood-dark', lining: '#d2c9ba' } },
  extra: (b, p) => {
    floatingRoof(b, p);
    bumperStrip(b, p, 'nose', 0.385, 0.66, 'steel', undefined, 0.06);
  },
  doorExtra: (b, p, { row }) => {
    if (row === 0) gill(b, p);
  },
  bootExtra: (b, p) => {
    tailSpoiler(b, p, 'roof', 1.24, 0.1, 0.01, 'black');
    if (b.detail) onSurface(b, p.car.wall, ...p.car.wall.tail(0, 1.007), (c) => lettering(c.mat('steel'), 'LANDGRAF', 0.036, { align: 'centre', spacing: 0.85, weight: 0.17 }), 0.003);
  },
};

const def = carDef(manifest, spec, {
  drive: 'all', sound: { engine: 'v8', horn: 'car' },
  physics: { mass: 2520, power: 345, topSpeedKmh: 250, gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1, 0.82, 0.64], redlineRpm: 6300, grip: 0.98, drift: 0.16, suspension: { hz: 1.15, damping: 0.42, travel: 0.25 } },
});
const { build } = def;
def.build = (b, opts) => {
  grid(opts.lod === 0);
  build(b, opts);
};
export default def;
