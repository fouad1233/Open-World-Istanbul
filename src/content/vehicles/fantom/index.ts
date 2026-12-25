/** Palace on wheels: a temple front for a grille, a silver bonnet over dark flanks, and rear doors that open against the wind. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { carBody, carDef, onSurface, saloonShape, sideStrip, skin, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const FRONT = -2.88;
/** Height fraction of the flank where the second tone ends. */
const SPLIT = 0.8;
const shape = saloonShape({ length: 5.76, width: 2.02, height: 1.65, wheelbase: 3.55, frontOverhang: 0.88, clearance: 0.18, wheel: { radius: 0.405, width: 0.265 } }, {
  tuck: 0.02, archGap: 0.036, flare: [0.014, 0.014], crown: 0.62, noseBow: 0.09, noseCorner: 0.2, tailBow: 0.2, tailCorner: 0.36, shoulder: [0.05, 0.03, 0.06],
  spine: [[FRONT, 1.035], [-2.6, 1.065], [-2.0, 1.105], [-1.2, 1.145], [1.4, 1.15], [2.1, 1.09], [2.6, 0.99], [2.88, 0.9]],
  belt: [[FRONT, 0.985], [-2.6, 1.02], [-2.0, 1.055], [-0.6, 1.08], [0.6, 1.085], [1.55, 1.065], [2.2, 0.99], [2.88, 0.845]],
  waist: [[FRONT, 0.9], [-2.0, 0.98], [-0.4, 1.0], [0.8, 1.0], [1.6, 0.98], [2.88, 0.8]],
  flank: [[0, 0.07], [0.09, 0.03], [0.17, 0.012, 'corner'], [0.45, 0.006], [0.72, 0], [0.86, 0.01], [1, 0.045]],
  nose: [[0.2, 0.05], [0.32, 0.01], [0.5, 0], [0.9, 0.004], [1.035, 0.02]],
  tail: [[0.24, 0.12], [0.36, 0.035], [0.5, 0.01], [0.6, 0, 'corner'], [0.66, 0.02], [0.9, 0.09]],
  cabin: {
    cowl: -1.22, header: -0.5, roofEnd: 1.36, heel: 2.02, roof: [[-0.58, 1.545], [-0.1, 1.632], [0.35, 1.65], [0.95, 1.61], [1.38, 1.52]], roofDrop: 0.045,
    roofWidth: [[-0.58, 0.625], [0.3, 0.655], [1.36, 0.6]], seat: 0.02, screenBow: [0.24, 0.12], heelBow: [0.24, 0.14], heelCorner: [0.3, 0.22],
  },
});

const { wall, roof, deck, glass } = carBody(shape), usual = wall.coarse;
/** Close by the skins get a wider grid than the kit's own: the triangles go into face and cabin. Other values tear small holes into lamps and panes. */
function grid(near: boolean): void {
  wall.coarse = roof.coarse = near ? 2.4 : usual;
  deck.coarse = near ? 1.4 : usual;
  glass.coarse = near ? 1.5 : usual;
}

/** Hinge line of the rear doors: height as in the kit, z at their rear edge. */
const REAR_EDGE = 1.2;

/** The kit hangs every door at its front edge. Rear doors get a hinge at the back instead; a node turned upside down opens the other way round. */
function rearHinged(b: ModelBuilderApi): void {
  const node = b.node.bind(b);
  b.node = (name, pivot, fn) => {
    if (!name.startsWith('door.r')) return node(name, pivot, fn);
    const hinge: Vec3 = [pivot[0], pivot[1], REAR_EDGE];
    return b.at({ x: hinge[0], y: hinge[1], z: hinge[2], rx: Math.PI }, (c) => {
      node(name, [0, 0, 0], () => c.at({ rx: -Math.PI }, (d) => d.at(0, 0, pivot[2] - hinge[2], fn)));
    });
  };
}

/** Temple front: posts, lintel with a low gable, and a tulip in full bloom on top. */
function temple(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const d = b.detail, z = FRONT + 0.012;
  b.mat('chrome').ao(1).mirrorX((c) => c.box(0.05, 0.575, 0.075, { x: 0.375, y: 0.395, z, bevel: d ? 0.008 : 0 }));
  b.box(0.8, 0.045, 0.08, { y: 0.36, z, bevel: d ? 0.008 : 0 });
  b.at({ y: 0.94, z: z + 0.045, rx: Math.PI / 2 }, (c) => c.at({ y: -0.095 }, (e) => e.extrude([[-0.41, 0], [-0.41, -0.06], [0, -0.092], [0.41, -0.06], [0.41, 0]], 0.2)));
  if (!d) return;
  b.at({ y: 1.028, z: z + 0.02 }, (c) => {
    c.mat('chrome').lathe([[0.034, 0], [0.032, 0.008], [0.012, 0.014], [0.006, 0.03], [0.005, 0.07], [0.018, 0.082], [0.024, 0.1], [0.021, 0.118]], { segments: 12, caps: false });
    // Pointed petals leaning with the wind.
    c.ring(5, 0.012, (e) => e.at({ y: 0.1, rx: 0.22 }, (f) => f.cone(0.013, 0.05, { segments: 5 })));
    for (const s of [-1, 1]) c.at({ y: 0.03, rz: s * 0.7, rx: 0.5 }, (e) => e.cone(0.008, 0.06, { segments: 4 }));
  });
}

/** Chrome handles that meet at the middle pillar. */
function handle(b: ModelBuilderApi, p: Panels, row: number): void {
  const { wall } = p.car, z = p.plan.doors[1]! + (row === 0 ? -0.17 : 0.17), s = row === 0 ? 1 : -1;
  onSurface(b, wall, wall.side(z, 0.7)[0], wall.vEdge * 0.885, (c) => {
    c.mat('chrome').ao(1).box(0.25, 0.034, 0.012, { y: -0.017, z: -0.004, bevel: 0.004 });
    c.tube([[-0.105, 0, -0.008], [-0.09, 0.001, -0.034], [0, 0.002, -0.042], [0.09, 0.001, -0.034], [0.105, 0, -0.008]], 0.012, { segments: 8 });
    c.mat('black').box(0.02, 0.016, 0.004, { x: s * 0.118, y: -0.008, z: -0.012 });
  });
}

/** The kit leaves the second tone out on the horizon; the car would change its colour on the way. */
function farFlank(b: ModelBuilderApi, p: Panels): void {
  const { shape: s, arch } = p.car, v = (wall.vEdge * SPLIT) / 0.93, low = wall.side(0, s.wheel.radius + arch[0])[1], S = wall.plan.length;
  const u = (z: number): number => wall.side(z, 0.5)[0], [f, r] = [s.frontAxle, s.rearAxle], R = arch[0];
  b.mirrorX((c) => {
    c.mat('paint-2').ao(1);
    for (const [u0, u1, v0, v1] of [[0, S, low, v], [0, u(f - R), 0.02, low], [u(f + R), u(r - R), 0.02, low], [u(r + R), S, 0.02, low]] as const) skin(c, wall, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], { offset: 0.012 });
  });
}

/** Small lights in the roof lining: the night sky for those who sit in the back. */
function starryRoof(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { roof } = p.car, s = 0.0045;
  b.mat('led-white', '#e8f0ff').ao(1);
  for (let i = 0; i < 32; i++) {
    const x = b.random(-0.5, 0.5), z = b.random(-0.15, 1.2), y = roof.height(Math.abs(x), z) - 0.042;
    b.quad([x - s, y, z], [x, y, z - s], [x + s, y, z], [x, y, z + s]);
  }
}

const spec: CarSpec = {
  shape,
  panels: {
    doors: [-1.24, 0.14, REAR_EDGE + 0.03], cladding: ['paint-2', SPLIT], archTrim: ['paint-2', 0.024], glassTrim: 'chrome', glassEnd: [1.45, 1.17], doorLean: -0.18, pillars: [0.1, 0.36], bonnetWidth: 0.74, bootWidth: 0.6, bootSill: 0.62, trim: '#d9cfbd',
  },
  wheels: { rim: 'turbine', rimSize: 0.715, color: '#c3c7cb', lip: 'chrome' },
  head: [{ shape: [[0.5, 0.8], [0.5, 0.905], [0.84, 0.91], [0.87, 0.88], [0.84, 0.8]], round: 0.014, look: 'projector', count: 2, strip: 'frame', indicator: 0.12, frame: 'chrome' }],
  tail: [{ shape: [[0.66, 0.66], [0.655, 0.83], [0.8, 0.84], [0.815, 0.66]], round: 0.016, look: 'slats', count: 2, indicator: 0.3, reverse: 0.2, frame: 'chrome' }],
  grilles: [
    { shape: [[0, 0.4], [0.352, 0.4], [0.352, 0.945], [0, 0.945]], round: 0, look: 'vertical', count: 8, bar: 'chrome', depth: 0.05 },
    { shape: [[0, 0.225], [0.62, 0.225], [0.6, 0.31], [0, 0.31]], round: [0, 0.02, 0.02, 0], look: 'slats', count: 2, frame: 'chrome', frameWidth: 0.01 },
    { shape: [[0, 0.26], [0.7, 0.26], [0.74, 0.35], [0, 0.35]], look: 'closed', end: 'tail' },
  ],
  seams: { front: null, rear: [[0.93, 0.62]] },
  badge: { shape: 'oval', rear: 0.8, size: 0.032, color: '#2a1118' },
  // The front plate hangs below the grille, not in it.
  plates: { front: 0.265, rear: 0.52 },
  handle: 'none', mirrorPaint: 'paint-2', exhaust: { x: 0.5, y: 0.3, style: 'hidden' },
  cabin: { look: { dash: '#3a1820', seat: '#e4dac6', seatMaterial: 'leather', carpet: '#5a2430', strip: 'wood-dark', lining: '#16181f', wheelStyle: 'three' } },
  extra: (b, p) => {
    temple(b);
    if (b.lod === 2) farFlank(b, p);
    starryRoof(b, p);
  },
  doorExtra: (b, p, { row }) => handle(b, p, row),
  decor: (b, p) => {
    sideStrip(b, p, -2.55, 2.5, SPLIT + 0.004, 'gold', 0.007, 0.003);
    sideStrip(b, p, -1.42, 1.02, 0.09, 'chrome', 0.026, 0.008);
  },
  bonnetExtra: (b, p) => {
    if (!b.detail) return;
    // Polished spear along the middle of the bonnet.
    const { deck } = p.car, zs = Array.from({ length: 9 }, (_, i) => FRONT + 0.3 + i * 0.16);
    const line = (x: number, up: number): Vec3[] => zs.map((z): Vec3 => [x, deck.height(0, z) + up, z]);
    const [l, m, r] = [line(-0.012, 0), line(0, 0.007), line(0.012, 0)];
    b.mat('chrome').ao(1);
    for (let i = 0; i < 8; i++) b.quad(m[i]!, l[i]!, l[i + 1]!, m[i + 1]!).quad(r[i]!, m[i]!, m[i + 1]!, r[i + 1]!);
  },
};

const fantom = carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'v12', horn: 'car' },
  physics: { mass: 2620, power: 340, topSpeedKmh: 250, gears: [4.7, 3.14, 2.1, 1.67, 1.29, 1, 0.84, 0.67], redlineRpm: 5800, grip: 0.96, drift: 0.12, suspension: { hz: 1.0, damping: 0.44, travel: 0.2 } },
});
const { build } = fantom;
fantom.build = (b, opts) => {
  grid(opts.lod === 0);
  rearHinged(b);
  build(b, opts);
};
export default fantom;
