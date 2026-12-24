import type { ModelBuilderApi, Vec2 } from '@contracts';
import { carBody, carDef, chinLip, coupeShape, exhausts, onSurface, skin, tailSpoiler, type CarSpec, type LampShape, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Long bonnet, short boot, a nose that leans forward and hips over the rear wheels. */
const shape = coupeShape({ length: 4.79, width: 1.916, height: 1.38, wheelbase: 2.72, frontOverhang: 0.9, wheel: { radius: 0.343, width: 0.255 }, clearance: 0.14 }, {
  rearWheel: { radius: 0.351, width: 0.275 }, tuck: 0.02, archGap: 0.04, flare: [0.02, 0.03],
  spine: [[-2.395, 0.745], [-2.15, 0.84], [-1.495, 0.945], [-0.78, 1.0], [0.9, 1.03], [1.225, 1.045], [1.9, 1.035], [2.395, 1.015]],
  belt: [[-2.395, 0.735], [-2.15, 0.815], [-1.495, 0.905], [-0.4, 0.915], [0.4, 0.93], [0.95, 0.965], [1.3, 1.0], [2.395, 0.97]],
  waist: [[-2.395, 0.87], [-1.495, 0.935], [-0.2, 0.92], [0.5, 0.922], [1.225, 0.948], [2.395, 0.875]],
  flank: [[0, 0.07], [0.12, 0.02], [0.2, 0.012, 'corner'], [0.42, 0.035], [0.76, 0.004, 'corner'], [0.87, 0.024], [1, 0.055]],
  nose: [[0.16, 0.1], [0.24, 0.06], [0.42, 0.045], [0.6, 0.005], [0.68, 0, 'corner'], [0.745, 0.05]],
  tail: [[0.25, 0.14], [0.36, 0.04], [0.6, 0, 'corner'], [0.67, 0.045, 'corner'], [0.88, 0.06], [1.015, 0.03]],
  noseBow: 0.24, noseCorner: 0.24, tailBow: 0.16, tailCorner: 0.2, crown: 0.6, shoulder: [0.05, 0.03, 0.03],
  // Raised middle of the bonnet with a fold on each side.
  deckSculpt: (x, z) => 0.02 * Math.exp(-(((x - 0.42) / 0.08) ** 2)) * Math.exp(-(((z + 1.5) / 0.55) ** 4)),
  cabin: {
    cowl: -0.78, header: 0.03, roofEnd: 0.8, heel: 1.66, roof: [[-0.08, 1.315], [0.2, 1.37], [0.4, 1.38], [0.82, 1.335]], roofWidth: [[-0.08, 0.545], [0.4, 0.575], [0.8, 0.49]],
    screenBow: [0.28, 0.12], heelBow: [0.22, 0.12],
  },
});

/** Black film over the strip of metal between door and rear side window: the glass reads as one long line. */
function pillarFilm(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const loop = p.doorGlassLoop(), top = Math.max(...loop.map((q) => q[1])), last = (v: number): number => Math.max(...loop.filter((q) => Math.abs(q[1] - v) < 1e-3).map((q) => q[0]));
  const low = last(0), high = last(top);
  b.mirrorX((c) => skin(c.mat('black').ao(1), p.car.glass, [[low - 0.004, 0], [high - 0.004, top], [high + 0.045, top], [low + 0.045, 0]], { offset: 0.002 }));
}

/** The part of a right-hand outline between two distances from the middle. */
function band(loop: readonly Vec2[], x0: number, x1: number): Vec2[] {
  const cut = (line: readonly Vec2[], at: number, side: 1 | -1): Vec2[] => line.flatMap((q, i) => {
    const r = line[(i + 1) % line.length]!, a = (q[0] - at) * side, c = (r[0] - at) * side, t = a / (a - c);
    return [...(a >= 0 ? [q] : []), ...((a >= 0) !== (c >= 0) ? [[at, q[1] + (r[1] - q[1]) * t] as Vec2] : [])];
  });
  return cut(cut(loop, x0, 1), x1, -1);
}

/** Two broad stripes over bonnet, roof and boot. The kit's own lie too flat on this ridged bonnet. */
function stripes(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const { deck, roof } = p.car, opts = { offset: 0.005, step: 0.1 };
  const metal = p.zone === 'bonnet' ? [p.bonnetLoop()] : p.zone === 'boot' ? [p.bootDeckLoop()] : p.zone === 'all' ? [p.deckOutline(true), p.deckOutline(false)] : [];
  b.mat('metal-painted', '#121316').ao(1);
  for (const loop of metal) skin(b, deck, band(loop, 0.045, 0.28), opts);
  if (p.zone === 'all' || p.zone === 'body') skin(b, roof, band(p.roofRim(), 0.045, 0.28), opts);
}

/** Three upright lamps on each side of a black panel. */
const trio = [0, 1, 2].map((i): LampShape => {
  const a = 0.5 + i * 0.155;
  return { shape: [[a, 0.715], [a - 0.02, 0.9], [a + 0.105, 0.905], [a + 0.125, 0.72]], round: 0.012, look: 'plain', strip: 'frame', indicator: i === 2 ? 0.4 : 0, depth: 0.045, frame: 'black' };
});

/** Three slanted daytime strips beside the lens, and round fog lamps in the corners of the grille. */
function eyes(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { wall } = p.car;
  b.mirrorX((c) => {
    c.mat('headlight', '#f4f7ff').ao(1);
    for (let i = 0; i < 3; i++) {
      const a = 0.895 + i * 0.05;
      skin(c, wall, [wall.nose(a, 0.695), wall.nose(a + 0.028, 0.765), wall.nose(a + 0.046, 0.765), wall.nose(a + 0.018, 0.695)], { offset: 0.002 });
    }
    onSurface(c, wall, ...wall.nose(0.43, 0.575), (d) => d.at({ rx: -Math.PI / 2 }, (e) => {
      e.mat('chrome').lathe([[0.056, -0.03], [0.062, 0.004], [0.05, 0.006], [0.044, -0.01]], { segments: 20, caps: false });
      e.mat('headlight', '#e8eef6').lathe([[0.045, -0.008], [0.03, 0.002], [0, 0.005]], { segments: 16, caps: false });
    }), -0.012);
  });
}

/** Heat vents in the bonnet, outside the stripes. */
function vents(b: ModelBuilderApi, p: Panels): void {
  const { deck } = p.car;
  b.mirrorX((c) => {
    const field: Vec2[] = [[0.42, -1.42], [0.52, -1.36], [0.54, -1.02], [0.44, -1.06]];
    c.mat('black').ao(0.6);
    skin(c, deck, field, { offset: 0.003, step: 0.2 });
    if (!b.detail) return;
    c.mat('plastic', '#2b2d30').ao(1);
    for (let i = 0; i < 4; i++) {
      const z = -1.34 + i * 0.08, y = deck.height(0.48, z);
      c.quad([0.435, y + 0.004, z - 0.02], [0.435, y + 0.018, z + 0.03], [0.53, y + 0.016, z + 0.035], [0.53, y + 0.002, z - 0.015]);
    }
  });
}

const spec: CarSpec = {
  shape,
  doors: 1,
  panels: { rear: 'boot', bootWidth: 0.68, bootSill: 0.918, frameless: true, frame: 'black', doorLean: -0.05, doors: [-0.98, 0.42], glassEnd: [1.06, 0.62], pillars: [0.085, 0.2], cladding: ['black', 0.1], archTrim: ['black', 0.018], trim: '#232528' },
  wheels: { rim: 'split', rimSize: 0.75, color: '#2c2f33', calliper: '#c4161c' },
  head: [{ shape: [[0.6, 0.665], [0.585, 0.735], [0.84, 0.79], [1.12, 0.805], [1.1, 0.73], [0.9, 0.67]], round: 0.014, look: 'projector', count: 1, indicator: 0.5, depth: 0.05 }],
  tail: trio,
  grilles: [
    { shape: [[0, 0.46], [0.5, 0.46], [0.57, 0.57], [0.5, 0.69], [0, 0.7]], round: 0.02, look: 'cells', count: 11, depth: 0.09, frame: 'black' },
    { shape: [[0, 0.22], [0.56, 0.22], [0.62, 0.34], [0, 0.35]], look: 'mesh', count: 9, depth: 0.08 },
    { shape: [[0.72, 0.28], [0.72, 0.42], [0.9, 0.5], [0.96, 0.32]], look: 'open', depth: 0.05 },
    { shape: [[0, 0.715], [0.455, 0.715], [0.44, 0.9], [0, 0.9]], look: 'closed', end: 'tail', round: 0.008 },
    { shape: [[0, 0.25], [0.72, 0.25], [0.78, 0.42], [0, 0.42]], look: 'closed', end: 'tail' },
  ],
  badge: { shape: 'bars', front: 0.58, rear: 0.81, size: 0.05, color: '#d9dcde' },
  mirror: 'sport', mirrorPaint: 'black', handle: 'bar', aerial: null,
  plates: { front: 0.4, rear: 0.52 },
  exhaust: null,
  cabin: { rows: 1, kind: 'sport', look: { dash: '#1c1d20', seat: '#232428', seatMaterial: 'leather', wheelStyle: 'three', strip: 'steel', lining: '#2a2b2d' } },
  decor: stripes,
  extra: (b, p) => {
    chinLip(b, p, 'black', 0.035, 0.03);
    eyes(b, p);
    pillarFilm(b, p);
    b.at({ z: -0.06 }, (c) => exhausts(c, p, { x: 0.56, y: 0.32 }, 'twin', 0.048));
  },
  bonnetExtra: vents,
  bootExtra: (b, p) => tailSpoiler(b, p, 'boot', 1.5, 0.15, 0.055, 'black'),
};

// The strips and lamps of the face need triangles that the large plain surfaces can spare.
for (const [surface, coarse] of [[carBody(shape).wall, 1.35], [carBody(shape).glass, 1.2], [carBody(shape).deck, 1.5], [carBody(shape).roof, 1.3]] as const) surface.coarse = coarse;

export default carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'v8', horn: 'car' },
  physics: { mass: 1720, power: 300, topSpeedKmh: 262, redlineRpm: 7300, gears: [3.66, 2.43, 1.69, 1.32, 1, 0.65], grip: 1.15, drift: 0.5, downforce: 180, maxSteerDeg: 38 },
});
