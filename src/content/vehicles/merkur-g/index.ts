/** The box on wheels: flat panes, hinges on the outside, round lamps, pipes under the doors and the spare wheel on the tail. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import { carBody, carDef, numberPlate, onSurface, plateNumber, sideStrip, suvShape, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const FRONT = -2.25, BACK = 2.25, WIDTH = 1.78;
const SIZE = { radius: 0.4, width: 0.285 };
const shape = suvShape({ length: 4.5, width: WIDTH, height: 1.95, wheelbase: 2.89, frontOverhang: 0.735, clearance: 0.33, wheel: SIZE }, {
  tuck: -0.055, archGap: 0.055, flare: [0.012, 0.012], crown: 1, noseBow: 0.03, noseCorner: 0.09, tailBow: 0.02, tailCorner: 0.07, shoulder: [0.016, 0.02, 0.016],
  sill: [[FRONT, 0.46], [-1.95, 0.42], [-1.1, 0.4], [0.95, 0.4], [1.75, 0.46], [BACK, 0.5]],
  spine: [[FRONT, 1.1], [-2.0, 1.125], [-1.0, 1.15], [1.4, 1.17], [BACK, 1.17]],
  belt: [[FRONT, 1.09], [-2.0, 1.115], [-1.0, 1.14], [1.4, 1.16], [BACK, 1.16]],
  waist: [[FRONT, 0.85], [-1.6, 0.875], [0, 0.88], [1.5, 0.88], [BACK, 0.865]],
  flank: [[0, 0.03], [0.1, 0.004], [0.8, 0, 'corner'], [0.84, 0.008], [1, 0.012]],
  nose: [[0.46, 0.03], [0.6, 0], [1.02, 0], [1.1, 0.012]], tail: [[0.5, 0.02], [0.6, 0], [1.1, 0], [1.17, 0.004]],
  cabin: {
    cowl: -1.02, header: -0.7, roofEnd: 2.1, heel: 2.21, roof: [[-0.75, 1.93], [-0.3, 1.948], [0.6, 1.955], [1.6, 1.95], [2.14, 1.935]], roofDrop: 0.018,
    roofWidth: [[-0.75, 0.735], [0.6, 0.75], [2.1, 0.74]], seat: 0.035, screenBow: [0.035, 0.03], heelBow: [0.02, 0.02], screenCorner: [0.07, 0.06], heelCorner: [0.07, 0.06], bulge: [0.004, 0.006, 0.004], shoulder: [0.035, 0.035, 0.025],
  },
});

const { wall, roof, deck } = carBody(shape), usual = wall.coarse;
/** Close by the skins get a wider grid than the kit's own: the triangles go into face and cabin. Other values tear small holes into lamps and panes. */
function grid(near: boolean): void {
  wall.coarse = roof.coarse = near ? 2.92 : usual;
  deck.coarse = near ? 1.4 : usual;
}

/** Bumpers and wing flares are blocks set onto the body, as on the original jeep. */
function blocks(b: ModelBuilderApi): void {
  const d = b.detail, x = WIDTH / 2, s = shape;
  b.mat('paint').ao(1);
  b.box(1.74, 0.27, 0.24, { y: 0.44, z: FRONT - 0.045, bevel: d ? 0.035 : 0 }).box(1.7, 0.2, 0.16, { y: 0.47, z: BACK + 0.03, bevel: d ? 0.03 : 0 });
  if (b.lod === 2) return;
  // The kit hangs plates on the body; here they belong on the bumpers.
  const number = plateNumber(b);
  b.at({ y: 0.575, z: FRONT - 0.18 }, (c) => numberPlate(c, number)).at({ x: -0.56, y: 0.515, z: BACK + 0.126, ry: Math.PI }, (c) => numberPlate(c, number));
  b.mat('black').ao(0.8).box(0.98, 0.13, 0.02, { y: 0.5, z: FRONT - 0.163 }).box(1.3, 0.07, 0.2, { y: 0.4, z: FRONT - 0.02 });
  b.mirrorX((c) => {
    for (const z of [s.frontAxle, s.rearAxle]) {
      const R = SIZE.radius + 0.055, y0 = SIZE.radius;
      // Section of the flare as (inside radius, outside radius, reach).
      const arc = (r: number): Vec2[] => Array.from({ length: d ? 12 : 7 }, (_, i) => {
        const t = -0.12 + ((Math.PI + 0.24) * i) / (d ? 11 : 6);
        return [Math.cos(t) * r, -Math.sin(t) * r];
      });
      c.mat('paint').ao(1).at({ x: x - 0.02, y: y0, z, rz: -Math.PI / 2 }, (e) => e.at({ ry: Math.PI / 2 }, (f) => {
        f.extrude([...arc(R + 0.055), ...arc(R - 0.004).reverse()], 0.085);
      }));
    }
    // Wide sill plate with two exhaust mouths in front of the rear wheel.
    c.mat('black').ao(0.8).box(0.16, 0.07, 1.86, { x: x + 0.01, y: 0.37, z: -0.08, bevel: d ? 0.015 : 0 });
    if (!d) return;
    c.mat('metal-plate').ao(1).box(0.11, 0.008, 1.7, { x: x + 0.025, y: 0.438, z: -0.1 });
    for (const z of [0.62, 0.77]) c.at({ x: x + 0.03, y: 0.335, z, rz: -Math.PI / 2 }, (e) => {
      e.mat('chrome').ao(1).lathe([[0.04, -0.1], [0.043, 0.06], [0.036, 0.064], [0.033, 0.05]], { segments: 14, caps: false }).mat('black').ao(0.3).lathe([[0.033, 0.05], [0, 0.02]], { segments: 10, caps: false });
    });
    // Fog lamps, tow eyes.
    c.mat('chrome').ao(1).box(0.2, 0.11, 0.012, { x: 0.68, y: 0.53, z: FRONT - 0.165, bevel: 0.004 }).mat('headlight', '#eef3f8').box(0.17, 0.08, 0.008, { x: 0.68, y: 0.545, z: FRONT - 0.172 });
  });
}

/** Lamps standing on the front wings, and the door hinges nobody ever hid. */
function hardware(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { wall, deck } = p.car, z0 = FRONT + 0.3;
  b.mirrorX((c) => {
    c.at({ x: 0.76, y: deck.height(0.76, z0) - 0.004, z: z0 }, (d) => d.mat('black').box(0.085, 0.014, 0.2, { bevel: 0.004 }).mat('indicator', '#e08a2c').box(0.07, 0.042, 0.18, { y: 0.012, bevel: 0.016 }));
    for (const row of [0, 1]) for (const y of [0.62, 0.98]) {
      const z = p.plan.doors[row]!;
      onSurface(c, wall, ...wall.side(z, y), (d) => d.mat('paint').box(0.085, 0.05, 0.014, { y: -0.025, z: -0.004, bevel: 0.004 }).cylinder(0.012, 0.07, { y: -0.035, z: -0.016, segments: 8 }));
    }
  });
  // Guards over the headlamps' upper edge and a wash of black below the windscreen.
  b.mat('black').ao(0.8).box(1.32, 0.016, 0.09, { y: deck.height(0, -1.1) - 0.002, z: -1.08 });
}

/** Round headlamp with a ring of daylight cut in two by the lens. */
function eyes(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { wall } = p.car;
  b.mirrorX((c) => onSurface(c, wall, ...wall.nose(0.655, 0.925), (d) => d.at({ rx: -Math.PI / 2 }, (e) => {
    e.mat('chrome').ao(1).lathe([[0.118, 0], [0.121, 0.016], [0.112, 0.02], [0.106, 0.004]], { segments: 22, caps: false });
    e.mat('headlight', '#f6f9ff').lathe([[0.105, 0.006], [0.1, 0.014], [0.087, 0.014], [0.084, 0.006]], { segments: 22, caps: false });
    e.mat('black').ao(0.6).lathe([[0.084, 0.006], [0.05, 0.002]], { segments: 20, caps: false });
    e.mat('headlight', '#dfe9f4').ao(1).lathe([[0.052, 0.002], [0.046, 0.014], [0.028, 0.021], [0, 0.024]], { segments: 18, caps: false });
  })));
}

/** Spare wheel in its steel ring. */
function spare(b: ModelBuilderApi): void {
  b.at({ x: 0.02, y: 0.985, z: BACK }, (c) => {
    if (b.lod === 2) {
      c.mat('metal-painted', '#17181a').at({ rx: Math.PI / 2 }, (d) => d.cylinder(0.39, 0.24, { segments: 8 }));
      return;
    }
    c.at({ rx: Math.PI / 2 }, (d) => {
      d.mat('black').ao(0.8).cylinder(0.375, 0.2, { segments: 28 });
      d.mat('paint').ao(1).lathe([[0.392, 0.03], [0.396, 0.19], [0.375, 0.228], [0.34, 0.24], [0.325, 0.232], [0, 0.232]], { segments: b.detail ? 32 : 14, caps: false });
      if (b.detail) d.mat('chrome').lathe([[0.348, 0.238], [0.34, 0.245], [0.328, 0.236]], { segments: 32, caps: false });
    });
    if (b.detail) c.mat('chrome').at({ z: 0.24 }, (d) => d.box(0.02, 0.11, 0.01, { y: -0.055 }).box(0.075, 0.02, 0.01, { y: -0.01 }));
  });
}

const spec: CarSpec = {
  shape,
  panels: { rear: 'hatch', frame: 'paint', pillar: 'black', doors: [-0.93, 0.06, 0.92], doorLean: -0.02, glassEnd: [1.99, 1.99], glassBand: [0.08, 0.88], pillars: [0.09, 0.13], bootSill: 0.72, bootWidth: 0.74, bonnetWidth: 0.66, trim: '#232427' },
  wheels: { rim: 'twin', rimSize: 0.7, color: '#1d1f22', lip: 'chrome', calliper: '#a31218' },
  head: [{ shape: [[0.525, 0.8], [0.525, 1.05], [0.785, 1.05], [0.785, 0.8]], round: 0.125, look: 'plain', strip: 'none', indicator: 0, depth: 0.03 }],
  tail: [{ shape: [[0.7, 0.72], [0.7, 0.86], [0.92, 0.86], [0.92, 0.72]], round: 0.012, look: 'slats', count: 2, indicator: 0.3, reverse: 0.18, frame: 'black' }],
  grilles: [
    { shape: [[0, 0.77], [0.43, 0.77], [0.475, 0.83], [0.475, 1.02], [0.44, 1.05], [0, 1.05]], round: [0, 0.03, 0.03, 0.02, 0.02, 0], look: 'vertical', count: 6, bar: 'chrome', frame: 'black', frameWidth: 0.022, depth: 0.05 },
  ],
  seams: { front: null, rear: null },
  handle: 'flap', aerial: null, exhaust: null,
  plates: { front: null, rear: null },
  cabin: { look: { dash: '#151618', seat: '#5e1c1a', seatMaterial: 'leather', strip: 'carbon', lining: '#1f2023' } },
  extra: (b, p) => {
    blocks(b);
    hardware(b, p);
    eyes(b, p);
  },
  // Rubbing strip with a bright insert along the whole flank.
  decor: (b, p) => {
    sideStrip(b, p, -1.0, 0.85, 0.5, 'black', 0.075, 0.016);
    sideStrip(b, p, -1.0, 0.85, 0.5, 'chrome', 0.018, 0.021);
    sideStrip(b, p, 1.93, 2.18, 0.5, 'black', 0.075, 0.016);
  },
  bootExtra: (b) => spare(b),
};

const def = carDef(manifest, spec, {
  drive: 'all', sound: { engine: 'v8', horn: 'car' },
  physics: { mass: 2560, power: 385, topSpeedKmh: 220, gears: [5.35, 3.24, 2.25, 1.64, 1.21, 1, 0.86, 0.72, 0.6], redlineRpm: 6500, grip: 0.96, drift: 0.22, suspension: { hz: 1.4, damping: 0.42, travel: 0.25 } },
});
const { build } = def;
def.build = (b, opts) => {
  grid(opts.lod === 0);
  build(b, opts);
};
export default def;
