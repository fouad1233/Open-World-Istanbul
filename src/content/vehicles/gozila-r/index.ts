import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { carBody, carDef, chinLip, coupeShape, exhausts, onSurface, skin, splitter, type CarSpec, type GrilleShape, type LampShape, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Square shoulders, upright glass and swollen arches over wide wheels. */
const shape = coupeShape({ length: 4.6, width: 1.785, height: 1.36, wheelbase: 2.665, frontOverhang: 0.93, wheel: { radius: 0.327, width: 0.245 }, clearance: 0.15 }, {
  tuck: 0.012, archGap: 0.03, flare: [0.042, 0.042],
  spine: [[-2.3, 0.725], [-2.1, 0.785], [-1.37, 0.885], [-0.74, 0.94], [1.0, 0.965], [1.295, 0.97], [2.0, 0.965], [2.3, 0.935]],
  belt: [[-2.3, 0.715], [-2.1, 0.77], [-1.37, 0.86], [-0.4, 0.872], [0.4, 0.888], [1.295, 0.925], [2.3, 0.9]],
  waist: [[-2.3, 0.81], [-1.37, 0.852], [0, 0.848], [1.295, 0.855], [2.3, 0.805]],
  flank: [[0, 0.03], [0.1, 0.004, 'corner'], [0.17, 0.02], [0.42, 0.016], [0.7, 0, 'corner'], [0.86, 0.022], [1, 0.05]],
  nose: [[0.15, 0.03], [0.24, 0], [0.5, 0, 'corner'], [0.555, 0.03, 'corner'], [0.725, 0.075]],
  tail: [[0.2, 0.08], [0.3, 0.015], [0.55, 0, 'corner'], [0.605, 0.035, 'corner'], [0.8, 0.045], [0.935, 0.03]],
  noseBow: 0.19, noseCorner: 0.18, tailBow: 0.12, tailCorner: 0.15, crown: 0.7, shoulder: [0.04, 0.035, 0.042],
  // Power bulge of the bonnet between two folds.
  deckSculpt: (x, z) => 0.016 * (1 / (1 + Math.exp((x - 0.4) / 0.025))) * Math.exp(-(((z + 1.2) / 0.62) ** 4)),
  cabin: {
    cowl: -0.76, header: 0.02, roofEnd: 0.9, heel: 1.5, roof: [[-0.06, 1.3], [0.25, 1.35], [0.5, 1.36], [0.9, 1.318]], roofWidth: [[-0.06, 0.54], [0.4, 0.57], [0.9, 0.515]],
    screenBow: [0.24, 0.11], heelBow: [0.16, 0.09], screenCorner: [0.14, 0.11], heelCorner: [0.18, 0.13], roofDrop: 0.04,
  },
});

/** Black film over the strip of metal between door and rear side window: the glass reads as one long line. */
function pillarFilm(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const loop = p.doorGlassLoop(), top = Math.max(...loop.map((q) => q[1])), last = (v: number): number => Math.max(...loop.filter((q) => Math.abs(q[1] - v) < 1e-3).map((q) => q[0]));
  const low = last(0), high = last(top);
  b.mirrorX((c) => skin(c.mat('black').ao(1), p.car.glass, [[low - 0.004, 0], [high - 0.004, top], [high + 0.045, top], [low + 0.045, 0]], { offset: 0.002 }));
}
/** Circle on nose or tail, for lamps. */
const disc = (a: number, y: number, r: number, n = 18): Vec2[] => Array.from({ length: n }, (_, i): Vec2 => [a + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r]);

/** The four afterburners: a large one outside, a smaller one inside with an amber heart. */
const BURNERS = [{ a: 0.665, y: 0.73, r: 0.093 }, { a: 0.445, y: 0.722, r: 0.074 }] as const;
const burners = BURNERS.map(({ a, y, r }): LampShape => ({ shape: disc(a, y, r), round: 0, look: 'plain', depth: 0.045, frame: 'black' }));

function burnerRings(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { wall } = p.car;
  b.mirrorX((c) => BURNERS.forEach(({ a, y, r }, i) => {
    onSurface(c, wall, ...wall.tail(a, y), (d) => d.at({ rx: -Math.PI / 2 }, (e) => {
      const at = r * 0.52;
      e.mat('chrome').lathe([[at + 0.006, -0.01], [at + 0.004, 0.006], [at - 0.004, 0.006], [at - 0.006, -0.01]], { segments: 22, caps: false });
      e.mat(i ? 'indicator' : 'taillight', i ? '#f08a20' : '#ff2a18').lathe([[at - 0.005, 0], [at * 0.5, 0.006], [0, 0.008]], { segments: 18, caps: false });
    }), 0.002);
  }));
}

/** Large mouth with the intercooler behind it, small indicators under the headlamps. */
function face(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { wall } = p.car, z = p.car.noseAt(0.32) + 0.085;
  b.mat('steel', '#aab0b6').ao(0.9).box(0.98, 0.2, 0.05, { y: 0.205, z });
  for (let i = 0; i < 7; i++) b.mat('steel', '#e3e6e9').box(0.96, 0.006, 0.012, { y: 0.215 + i * 0.027, z: z - 0.028 });
  b.mirrorX((c) => {
    c.mat('black').ao(0.8);
    skin(c, wall, [wall.nose(0.635, 0.447), wall.nose(0.63, 0.512), wall.nose(0.8, 0.52), wall.nose(0.8, 0.455)], { offset: 0.001 });
    c.mat('indicator', '#e58d2a').ao(1);
    skin(c, wall, [wall.nose(0.645, 0.456), wall.nose(0.64, 0.504), wall.nose(0.73, 0.508), wall.nose(0.735, 0.46)], { offset: 0.004 });
    c.mat('headlight', '#eef3f8');
    skin(c, wall, [wall.nose(0.738, 0.46), wall.nose(0.733, 0.508), wall.nose(0.79, 0.511), wall.nose(0.792, 0.463)], { offset: 0.004 });
  });
}

/** Two-storey wing: painted stands on the lid, a flat carbon blade with drooping ends above a fixed lower plane. */
function wing(b: ModelBuilderApi, p: Panels): void {
  const { deck } = p.car, z = 1.99, y0 = deck.height(0, 2.05), y = 1.2, half = 0.8, chord = 0.235;
  const section: Vec2[] = b.lod === 0 ? [[0, 0], [0.012, -0.012], [0.09, -0.02], [chord, 0.022], [chord, 0.034], [0.1, 0.012], [0.02, 0.012]] : [[0, 0], [0.09, -0.02], [chord, 0.03], [0.08, 0.012]];
  const xs = b.lod === 0 ? [0, 0.35, 0.66, 0.74, 0.785, half] : [0, 0.7, half], drop = (x: number): number => -0.055 * Math.max(0, (x - 0.62) / 0.18) ** 2, m = section.length;
  b.mirrorX((c) => {
    c.mat('paint').ao(1);
    const rows = xs.map((x) => section.map(([dz, dy]): Vec3 => [x, y + dy + drop(x), z + dz + Math.max(0, x - 0.7) * 0.25])), idx: number[] = [];
    for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < m; k++) {
      const q = i * m + k, r = i * m + ((k + 1) % m);
      idx.push(q, r + m, r, q, q + m, r + m);
    }
    c.mesh(rows.flat(2), idx).polygon(rows.at(-1)!);
    if (b.lod === 2) return;
    // Stand and the end plate that joins both planes.
    const stand = (x: number, w: number): void => {
      const low = deck.height(x, z + 0.1) - 0.012;
      c.at({ x }, (d) => d.box(w, y - low - 0.005, 0.15, { y: low, z: z + 0.1, bevel: b.detail ? 0.014 : 0 }));
    };
    stand(0.5, 0.05);
    c.mat('carbon').box(0.5, 0.014, 0.17, { x: 0.25, y: y0 + 0.095, z: z + 0.12 });
  });
}

const vent: GrilleShape = { shape: [[0.66, 0.235], [0.65, 0.385], [0.84, 0.4], [0.88, 0.27]], look: 'slats', count: 2, depth: 0.08 };

const spec: CarSpec = {
  shape,
  doors: 1,
  panels: { rear: 'boot', bonnetWidth: 0.68, bootWidth: 0.55, bootSill: 0.835, frameless: true, frame: 'black', doors: [-0.84, 0.46], doorLean: -0.06, glassEnd: [1.08, 0.8], pillars: [0.085, 0.17], archTrim: ['paint', 0.045], trim: '#26282b' },
  wheels: { rim: 'split', rimSize: 0.755, color: '#6e7378', calliper: '#b98a1c' },
  head: [{ shape: [[0.45, 0.578], [0.43, 0.69], [0.7, 0.722], [0.98, 0.74], [1.0, 0.62], [0.78, 0.575]], round: 0.014, look: 'projector', count: 2, indicator: 0.2, depth: 0.06, bowl: 'dark' }],
  tail: burners,
  grilles: [
    { shape: [[0, 0.6], [0.36, 0.6], [0.345, 0.68], [0, 0.692]], round: 0.012, look: 'slats', count: 3, depth: 0.07 },
    { shape: [[0, 0.185], [0.5, 0.185], [0.58, 0.29], [0.54, 0.43], [0, 0.435]], round: 0.025, look: 'open', depth: 0.14 },
    vent,
    { shape: [[0, 0.25], [0.62, 0.25], [0.66, 0.35], [0, 0.35]], look: 'closed', end: 'tail' },
  ],
  badge: { shape: 'bars', front: 0.645, rear: 0.78, size: 0.03, color: '#c4161c' },
  mirror: 'modern', handle: 'bar', aerial: null, wipers: 2,
  plates: { front: 0.485, rear: 0.475 },
  exhaust: null,
  cabin: { rows: 1, kind: 'sport', look: { style: 'modern', dash: '#1a1b1e', seat: '#2a2c31', seatMaterial: 'fabric', wheelStyle: 'three', strip: 'carbon', lining: '#2f3134' } },
  extra: (b, p) => {
    splitter(b, p, 0.045, 'black');
    chinLip(b, p, 'black', 0.018, 0.02);
    pillarFilm(b, p);
    burnerRings(b, p);
    face(b, p);
    b.at({ z: -0.02 }, (c) => exhausts(c, p, { x: -0.52, y: 0.27 }, 'single', 0.062));
    // Side skirts between the arches.
    if (b.lod < 2) b.mirrorX((c) => c.mat('paint').ao(0.9).box(0.05, 0.075, 1.86, { x: 0.838, y: 0.115, z: -0.03, bevel: b.detail ? 0.016 : 0 }));
  },
  bonnetExtra: (b, p) => {
    if (b.lod === 2) return;
    // Submerged duct on the right of the bonnet.
    const { deck } = p.car;
    b.mat('black').ao(0.5);
    skin(b, deck, [[0.16, -1.22], [0.2, -1.22], [0.29, -1.02], [0.07, -1.02]], { offset: 0.003, step: 0.1 });
  },
  bootExtra: wing,
};
for (const surface of [carBody(shape).glass, carBody(shape).roof]) surface.coarse = 1.25;

export default carDef(manifest, spec, {
  drive: 'all', sound: { engine: 'i6', horn: 'car' },
  physics: { mass: 1560, power: 260, topSpeedKmh: 272, redlineRpm: 8000, gears: [3.83, 2.36, 1.69, 1.31, 1, 0.79], grip: 1.26, drift: 0.3, downforce: 300 },
});
