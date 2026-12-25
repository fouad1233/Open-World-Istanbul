import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { carBody, carDef, chinLip, coupeShape, exhausts, lettering, onSurface, skin, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** One line from windscreen to tail, wings higher than the bonnet between them, wide haunches over the engine. */
const shape = coupeShape({ length: 4.52, width: 1.852, height: 1.3, wheelbase: 2.45, frontOverhang: 1.0, wheel: { radius: 0.34, width: 0.245 }, clearance: 0.12 }, {
  rearWheel: { radius: 0.358, width: 0.305 }, tuck: 0.012, archGap: 0.028, flare: [0.03, 0.04],
  spine: [[-2.26, 0.58], [-2.05, 0.665], [-1.7, 0.735], [-1.26, 0.795], [-0.7, 0.895], [0.6, 0.95], [1.19, 0.985], [1.65, 0.955], [2.0, 0.9], [2.26, 0.835]],
  belt: [[-2.26, 0.655], [-2.05, 0.755], [-1.7, 0.83], [-1.26, 0.855], [-0.6, 0.862], [0, 0.86], [0.6, 0.875], [1.19, 0.905], [1.8, 0.875], [2.26, 0.805]],
  waist: [[-2.26, 0.79], [-1.26, 0.893], [-0.3, 0.88], [0.4, 0.888], [1.19, 0.922], [2.26, 0.83]],
  flank: [[0, 0.08], [0.1, 0.035], [0.22, 0.025, 'corner'], [0.45, 0.022], [0.7, 0.002], [0.86, 0.022], [1, 0.07]],
  nose: [[0.13, 0.05], [0.22, 0.015], [0.34, 0], [0.46, 0.015], [0.54, 0.06], [0.6, 0.15]],
  tail: [[0.2, 0.17], [0.32, 0.05], [0.46, 0], [0.64, 0.005, 'corner'], [0.7, 0.035], [0.835, 0.05]],
  noseBow: 0.42, noseCorner: 0.42, tailBow: 0.24, tailCorner: 0.36, crown: 0.25, shoulder: [0.07, 0.045, 0.04],
  cabin: {
    cowl: -0.7, header: 0.02, roofEnd: 0.72, heel: 1.62, roof: [[-0.06, 1.225], [0.18, 1.288], [0.36, 1.3], [0.74, 1.258]], roofWidth: [[-0.06, 0.525], [0.35, 0.555], [0.72, 0.475]],
    screenBow: [0.34, 0.16], heelBow: [0.26, 0.12], screenCorner: [0.2, 0.14], heelCorner: [0.3, 0.18], bulge: [0.03, 0.045, 0.05], seat: 0.02,
  },
});

/** Black film over the strip of metal between door and rear side window: the glass reads as one long line. */
function pillarFilm(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const loop = p.doorGlassLoop(), top = Math.max(...loop.map((q) => q[1])), last = (v: number): number => Math.max(...loop.filter((q) => Math.abs(q[1] - v) < 1e-3).map((q) => q[0]));
  const low = last(0), high = last(top);
  b.mirrorX((c) => skin(c.mat('black').ao(1), p.car.glass, [[low - 0.004, 0], [high - 0.004, top], [high + 0.045, top], [low + 0.045, 0]], { offset: 0.002 }));
}

/** Cooling slats in the engine lid, between the rear window and the light bar. */
function engineGrille(b: ModelBuilderApi, p: Panels): void {
  const { deck } = p.car, field: Vec2[] = [[0, 1.7], [0.5, 1.66], [0.44, 1.92], [0, 1.95]];
  b.mirrorX((c) => {
    c.mat('black').ao(0.5);
    skin(c, deck, field, { offset: 0.003, step: 0.2 });
    if (!b.detail) return;
    c.mat('plastic', '#26282b').ao(1);
    for (let i = 0; i < 9; i++) {
      const x = 0.035 + i * 0.05, z0 = 1.71 - i * 0.002, z1 = 1.935 - i * 0.003, y0 = deck.height(x, z0), y1 = deck.height(x, z1);
      c.quad([x - 0.009, y0 + 0.012, z0], [x - 0.009, y1 + 0.012, z1], [x + 0.009, y1 + 0.012, z1], [x + 0.009, y0 + 0.012, z0]);
      c.quad([x + 0.009, y0 + 0.012, z0], [x + 0.009, y1 + 0.012, z1], [x + 0.009, y1, z1], [x + 0.009, y0, z0]);
      c.quad([x - 0.009, y0, z0], [x - 0.009, y1, z1], [x - 0.009, y1 + 0.012, z1], [x - 0.009, y0 + 0.012, z0]);
    }
  });
}

/** One lens with four small daytime lamps around it, and the indicator strip above the outer air intake. */
function dayLights(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { wall } = p.car;
  b.mirrorX((c) => {
    onSurface(c, wall, ...wall.nose(0.705, 0.592), (d) => d.at({ rx: -Math.PI / 2 }, (e) => {
      e.mat('chrome').ao(1).lathe([[0.054, -0.02], [0.057, 0.006], [0.05, 0.008], [0.044, -0.004]], { segments: 22, caps: false });
      e.mat('headlight', '#dfe9f4').lathe([[0.045, -0.004], [0.036, 0.008], [0.02, 0.014], [0, 0.016]], { segments: 18, caps: false });
    }), -0.022);
    c.mat('headlight', '#f4f7ff').ao(1);
    for (const [da, dy] of [[-0.056, 0.05], [0.056, 0.05], [-0.056, -0.05], [0.056, -0.05]] as const) {
      const a = 0.705 + da, y = 0.592 + dy;
      skin(c, wall, [wall.nose(a - 0.016, y - 0.011), wall.nose(a - 0.016, y + 0.011), wall.nose(a + 0.016, y + 0.011), wall.nose(a + 0.016, y - 0.011)], { offset: 0.001 });
    }
    c.mat('indicator', '#e08a2c');
    skin(c, wall, [wall.nose(0.52, 0.418), wall.nose(0.52, 0.432), wall.nose(0.84, 0.458), wall.nose(0.84, 0.444)], { offset: 0.003 });
  });
}

/** The coarse body of the middle distance swallows a lamp as thin as this one; a plain band stands clear of it. */
function farLightBar(b: ModelBuilderApi, p: Panels): void {
  const { wall } = p.car, at = (a: number, y: number): Vec3 => {
    const q = wall.at(...wall.tail(a, y));
    return [q[0] * 1.02, q[1], q[2] + 0.06];
  };
  b.mirrorX((c) => {
    c.mat('taillight', '#c8170d');
    for (const [a0, a1] of [[0, 0.2], [0.2, 0.4], [0.4, 0.6], [0.6, 0.78], [0.78, 0.92]] as const) c.quad(at(a1, 0.74), at(a0, 0.74), at(a0, 0.785), at(a1, 0.785));
  });
}

const spec: CarSpec = {
  shape,
  doors: 1,
  engine: 'rear',
  panels: { rear: 'boot', bonnetWidth: 0.62, bootWidth: 0.56, bootSill: 0.815, frameless: true, frame: 'black', doors: [-0.76, 0.5], doorLean: -0.05, glassEnd: [1.02, 0.6], pillars: [0.075, 0.2], cladding: ['black', 0.09], trim: '#24262a', glassTrim: 'black' },
  wheels: { rim: 'twin', rimSize: 0.77, color: '#b9bec3', calliper: '#c4161c' },
  head: [{ shape: Array.from({ length: 16 }, (_, i): Vec2 => [0.705 + Math.cos((i / 16) * Math.PI * 2) * 0.118, 0.592 + Math.sin((i / 16) * Math.PI * 2) * 0.108]), round: 0, look: 'led', indicator: 0, depth: 0.05, bowl: 'dark' }],
  tail: [{ shape: [[0, 0.742], [0, 0.772], [0.6, 0.778], [0.96, 0.795], [1.1, 0.775], [1.0, 0.735], [0.72, 0.725], [0.6, 0.742]], round: 0.01, look: 'bar', strip: 'frame', indicator: 0.12, depth: 0.03 }],
  grilles: [
    { shape: [[0.44, 0.19], [0.4, 0.3], [0.5, 0.37], [0.86, 0.4], [0.92, 0.3], [0.82, 0.2]], look: 'slats', count: 4, depth: 0.08 },
    { shape: [[0, 0.17], [0.34, 0.17], [0.31, 0.245], [0, 0.245]], look: 'mesh', count: 8, depth: 0.06 },
    { shape: [[0, 0.21], [0.8, 0.21], [0.86, 0.36], [0.7, 0.43], [0, 0.43]], look: 'closed', end: 'tail' },
  ],
  badge: { shape: 'shield', front: 0.565, size: 0.026, color: '#a3141c' },
  mirror: 'sport', handle: 'flush', aerial: null,
  plates: { front: 0.31, rear: 0.515 },
  exhaust: null,
  cabin: { rows: 1, kind: 'sport', look: { dash: '#1b1c1f', seat: '#6b2a1c', seatMaterial: 'leather', wheelStyle: 'three', strip: 'steel', lining: '#2a2b2e', handbrake: false } },
  extra: (b, p) => {
    chinLip(b, p, 'black', 0.02, 0.025);
    pillarFilm(b, p);
    dayLights(b, p);
    if (b.lod === 1) farLightBar(b, p);
    b.at({ z: -0.07 }, (c) => exhausts(c, p, { x: 0.42, y: 0.3 }, 'twin', 0.046));
    if (b.detail) b.at({ y: 0.65, z: p.car.tailAt(0.67) + 0.006, ry: Math.PI }, (c) => lettering(c.mat('black').ao(1), 'KARERA', 0.05, { align: 'centre' }));
  },
  bootExtra: engineGrille,
};
carBody(shape).glass.coarse = 1.2;

export default carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'i6', horn: 'car' },
  physics: { mass: 1515, power: 300, topSpeedKmh: 308, redlineRpm: 7500, gears: [4.89, 3.17, 2.15, 1.56, 1.18, 0.94, 0.76, 0.61], grip: 1.32, drift: 0.3, downforce: 420, centreOfMass: [0, 0.45, 0.22] },
});
