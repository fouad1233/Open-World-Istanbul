import type { ModelBuilderApi, Vec2 } from '@contracts';
import { bead, cabinPlan, carBody, carDef, carSeat, carSeats, diffuser, pod, rollCage, seam, skin, slab, splitter, steeringWheel, supercarShape, type CabinPlan, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import { banner, divePlanes, label, lidNumber, patch, startNumber } from './decals.ts';
import manifest from './vehicle.json' with { type: 'json' };

const RED = 'metal-painted#d20f1e', INK = 'metal-painted#14161a', NUMBER = '34';
const FA = -1.62, RA = 1.53;
const bump = (x: number, at: number, width: number): number => Math.exp(-(((x - at) / width) ** 2));

/** Closed prototype: tall wheel boxes, a low deck between them, and a narrow bubble for the crew. */
const shape = supercarShape({ length: 5.1, width: 2.0, height: 1.06, wheelbase: 3.15, frontOverhang: 0.93, wheel: { radius: 0.345, width: 0.31 }, clearance: 0.06 }, {
  rearWheel: { radius: 0.355, width: 0.35 }, tuck: 0.02, archGap: 0.028, flare: [0.012, 0.012],
  spine: [[-2.55, 0.33], [-2.3, 0.4], [FA, 0.5], [-1.1, 0.585], [-0.7, 0.62], [0.9, 0.79], [1.6, 0.76], [2.55, 0.7]],
  belt: [[-2.55, 0.35], [-2.2, 0.6], [FA, 0.775], [-1.05, 0.66], [-0.5, 0.55], [0.4, 0.6], [0.95, 0.76], [RA, 0.84], [2.1, 0.8], [2.55, 0.74]],
  waist: [[-2.55, 0.9], [FA, 0.985], [-0.85, 0.96], [0.2, 0.96], [RA, 0.985], [2.55, 0.965]],
  flank: [[0, 0.0], [0.1, 0.0, 'corner'], [0.2, 0.045], [0.55, 0.05], [0.8, 0.02], [1, 0.05]],
  nose: [[0.06, 0.02], [0.12, 0], [0.2, 0.03], [0.33, 0.12]],
  tail: [[0.12, 0.3], [0.3, 0.12], [0.52, 0.03, 'corner'], [0.7, 0]],
  noseBow: 0.34, noseCorner: 0.24, tailBow: 0.06, tailCorner: 0.12, shoulder: [0.07, 0.05, 0.02], crown: 0.1,
  // The wheel boxes stand above the deck like two long loaves.
  deckSculpt: (x, z) => 0.23 * bump(x, 0.62, 0.25) * bump(z, FA + 0.03, 0.58) + 0.05 * bump(x, 0.72, 0.24) * bump(z, RA + 0.1, 0.75),
  cabin: {
    cowl: -0.82, header: 0.0, roofEnd: 0.52, heel: 0.98, roof: [[-0.08, 0.985], [0.22, 1.045], [0.54, 1.03]], roofWidth: [[-0.08, 0.37], [0.25, 0.4], [0.52, 0.34]], roofDrop: 0.05,
    seat: 0.36, screenBow: [0.42, 0.22], screenCorner: [0.26, 0.18], heelBow: [0.05, 0.04], heelCorner: [0.14, 0.12], bulge: [0.03, 0.05, 0.02], shoulder: [0.09, 0.06, 0.05],
  },
});

/** Metal where other cars have a rear window, and the seams of the doors. */
function rearPanel(b: ModelBuilderApi, p: Panels): void {
  const { glass, wall } = p.car, end = glass.plan.length, from = glass.side(0.5, 0)[0];
  b.mirrorX((c) => {
    skin(c, glass, [[from, 0], [end, 0], [end, glass.vEdge], [from, glass.vEdge]], { offset: 0.004 });
    const at = (z: number, y: number): Vec2 => wall.side(z, y);
    seam(c, wall, [at(-0.66, 0.5), at(-0.68, 0.34), at(-0.62, 0.16), at(0.36, 0.16), at(0.44, 0.34), at(0.42, 0.55)], { closed: false });
  });
}

/** Air box on the roof that runs into the shark fin. */
function finAndIntake(b: ModelBuilderApi, p: Panels): void {
  const deck = (z: number): number => p.car.deck.height(0, z);
  if (b.lod < 2) {
    b.mat('paint').ao(1);
    rearPanel(b, p);
    slab(b, [[0.22, 1.02], [0.3, 1.115], [0.62, 1.1], [1.15, 0.84], [1.15, 0.7], [0.4, 0.9]], 0.24, 0.03);
    b.mat('black').ao(0.6).box(0.19, 0.06, 0.02, { y: 1.04, z: 0.245 });
  }
  b.mat('metal-painted', '#14161a').ao(1);
  slab(b, [[0.6, 0.98], [0.78, 1.09], [2.36, 1.075], [2.46, deck(2.4) + 0.12], [2.4, deck(2.4) - 0.02], [1.0, deck(1.0) - 0.03]], 0.018);
  b.mirrorX((c, side) => {
    if (b.detail) c.at({ x: 0.012, y: 0.955, z: 1.72, ry: -Math.PI / 2 }, (d) => d.at({ s: [side, 1, 1] }, (e) => e.mat('white').text('PORTO', 0.12, { depth: 0.004 })));
  });
}

/** Wing over the whole width between plates that grow out of the wheel boxes. */
function wing(b: ModelBuilderApi, p: Panels): void {
  const z = 2.22, y = 0.985, blade = (chord: number): Vec2[] => (b.lod === 2 ? [[0, -0.02], [chord, 0.03], [chord, 0.045], [0, 0.02]] : [[0, 0], [0.02, -0.02], [chord * 0.35, -0.035], [chord, 0.035], [chord, 0.045], [chord * 0.4, 0.005], [0.03, 0.02]]);
  b.mat('carbon').ao(1).at({ y, z, rx: -0.05 }, (c) => slab(c, blade(0.26), 1.86));
  if (b.lod === 2) return;
  b.at({ y: y + 0.055, z: z + 0.235, rx: -0.5 }, (c) => slab(c.mat('metal-painted', '#d20f1e'), blade(0.12), 1.86));
  const low = p.car.deck.height(0.9, 2.1) - 0.05;
  b.mirrorX((c) => {
    c.at({ x: 0.935 }, (d) => slab(d.mat('metal-painted', '#14161a'), [[1.92, low], [2.5, low], [2.6, low + 0.12], [2.62, 1.09], [2.3, 1.09], [2.1, 0.94]], 0.016));
    if (b.detail) c.at({ x: 0.2 }, (d) => slab(d.mat('carbon'), [[2.1, 0.7], [2.26, 0.7], [2.4, y - 0.015], [2.28, y - 0.02]], 0.014));
  });
}

/** Louvres that let the air out of the wheel boxes. */
function louvres(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { deck } = p.car;
  b.mirrorX((c) => {
    for (const [z0, n] of [[FA - 0.17, 5], [RA - 0.16, 5]] as const) for (let i = 0; i < n; i++) {
      const z = z0 + i * 0.075;
      skin(c.mat('black').ao(0.6), deck, [[0.6, z], [0.82, z], [0.82, z + 0.045], [0.6, z + 0.045]], { offset: 0.003 });
    }
  });
}

/** One person almost on the floor; the kit would put two below it. */
const seating = ((): CabinPlan => {
  const plan = cabinPlan(carBody(shape), 1, 'sport');
  return { ...plan, seatX: 0.16, rows: [{ ...plan.rows[0]!, y: 0.2, seats: 1 }] };
})();

/** Narrow interior: tub, dashboard, one shell and the wheel. The cabin of the kit is as wide as the car and would pierce the deck. */
function bubble(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { y, z } = seating.rows[0]!;
  b.mat('carbon').ao(0.6).box(1.04, 0.02, 1.5, { y: 0.1, z: z - 0.42 }).box(1.04, 0.72, 0.03, { y: 0.1, z: z + 0.36 });
  b.mirrorX((c) => c.box(0.02, 0.42, 1.2, { x: 0.53, y: 0.1, z: z - 0.3 }));
  b.mat('carbon').ao(0.9).at({ z: z - 0.62 }, (c) => slab(c, [[-0.2, 0.42], [-0.12, 0.555], [0.06, 0.57], [0.09, 0.52], [0.02, 0.42]], 0.96, 0.02));
  b.mat('led-blue').box(0.12, 0.05, 0.004, { x: -0.02, y: 0.515, z: z - 0.528 });
  b.mat('fabric', '#8f1420').ao(1);
  b.at({ x: -seating.seatX, y, z, s: [0.84, 0.92, 1] }, (c) => carSeat(c, 'sport', y - 0.1));
  // Beside the driver: the box with radio, fuse panel and drinking bottle.
  b.mat('carbon').box(0.26, 0.24, 0.5, { x: 0.24, y: 0.11, z: z - 0.05, bevel: 0.02 }).mat('metal-painted', '#e0b012').cylinder(0.04, 0.2, { x: 0.24, y: 0.34, z: z + 0.08, segments: 10 });
  b.mat('led-green').box(0.12, 0.05, 0.004, { x: 0.24, y: 0.24, z: z - 0.303 });
  steeringWheel(b, p, seating, 'race');
}

/** Four short bars of light above one another on a dark field: the face of the car. */
function lightBars(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const { wall } = p.car, line = (y: number): Vec2[] => [0.7, 0.78, 0.86, 0.94, 1.02].map((a, i) => wall.nose(a + (y - 0.4) * 0.25, y + i * 0.008));
  b.mirrorX((c) => {
    skin(c.mat('black').ao(1), wall, [wall.nose(0.66, 0.365), wall.nose(1.06, 0.4), wall.nose(1.12, 0.6), wall.nose(0.74, 0.545)], { offset: 0.004 });
    for (let i = 0; i < 4; i++) bead(c.mat('headlight', '#f2f6ff'), wall, line(0.39 + i * 0.043), [[-0.01, 0.004], [-0.007, 0.016], [0.007, 0.016], [0.01, 0.004]], { closed: false });
  });
}

const spec: CarSpec = {
  shape,
  // The lid-like doors of a prototype stay shut: only their seams are drawn.
  doors: 0,
  engine: 'rear',
  panels: {
    rear: 'fixed', bonnetWidth: 0.4, glassEnd: [0.46, 0.3], pillars: [0.05, 0.12], frame: 'black', pillar: 'black',
    cladding: ['carbon', 0.12], trim: '#17181a', glassBand: [0.05, 0.9],
  },
  wheels: { rim: 'race', rimSize: 0.7, color: '#1c1d20', calliper: '#e0b012' },
  head: [],
  tail: [{ shape: [[0, 0.6], [0, 0.63], [0.9, 0.65], [0.98, 0.69], [1.01, 0.69], [0.96, 0.62], [0.9, 0.6]], round: 0.006, look: 'bar', indicator: 0.14, depth: 0.02 }],
  grilles: [
    { shape: [[0, 0.115], [0.6, 0.115], [0.66, 0.2], [0, 0.235]], look: 'open', depth: 0.1 },
    { shape: [[0, 0.3], [0.82, 0.3], [0.88, 0.54], [0, 0.54]], look: 'mesh', count: 13, end: 'tail', depth: 0.07 },
  ],
  scoops: [{ outline: [[-1.18, 0.16], [-1.16, 0.54], [-0.8, 0.44], [-0.74, 0.18]], depth: 0.1, opens: 'rear' }],
  mirror: 'none', handle: 'none', aerial: null, wipers: 1,
  plates: { front: null, rear: 0.42 },
  exhaust: null,
  cabin: null,
  decor: (b, p, side) => {
    patch(b, p, [[-0.7, 0.13], [0.5, 0.13], [1.12, 0.74], [0.72, 0.62], [0.1, 0.5]], INK);
    patch(b, p, [[0.55, 0.13], [0.76, 0.13], [1.2, 0.56], [1.2, 0.76]], RED);
    patch(b, p, [[1.96, 0.26], [2.36, 0.34], [2.36, 0.68], [1.96, 0.76]], INK, 0.012);
    startNumber(b, p, NUMBER, [0.12, 0.33], 0.145, side);
    label(b, p, [-0.2, 0.3], 'PORTO', 0.06, 'white', side);
    label(b, p, [2.16, 0.56], '24 SAAT', 0.05, 'white', side);
  },
  extra: (b, p) => {
    bubble(b, p);
    lightBars(b, p);
    splitter(b, p, 0.05);
    diffuser(b, p, 1.5, 9);
    divePlanes(b, p, [[0.86, 0.26, 1.2, 0.34, 0.05]]);
    banner(b, p, 'PORTO', RED, 'white', 0.83);
    rollCage(b, p, '#2a2c30');
    finAndIntake(b, p);
    wing(b, p);
    louvres(b, p);
    mirrors(b);
  },
  bonnetExtra: (b, p) => lidNumber(b, p, 'deck', -1.62, NUMBER, 0.16),
};

/** Mirrors on thin stalks over the front wheel boxes. */
function mirrors(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.mirrorX((c) => {
    c.mat('carbon').ao(1).tube([[0.72, 0.68, -0.98], [0.76, 0.84, -0.94]], 0.012, { segments: 5 });
    c.at({ x: 0.77, y: 0.87, z: -0.94 }, (d) => {
      pod(d.mat('paint'), [{ at: -0.07, w: 0.08, h: 0.03 }, { at: -0.035, w: 0.18, h: 0.085, n: 4 }, { at: 0.03, w: 0.19, h: 0.095, n: 5 }], { segments: 14 });
      d.mat('chrome').box(0.165, 0.07, 0.003, { y: -0.035, z: 0.031 });
    });
  });
}

export default carDef(manifest, spec, {
  drive: 'all', sound: { engine: 'v8', horn: 'car' }, seats: carSeats(carBody(shape), seating, 1).slice(0, 1).map(({ door: _, ...seat }) => seat),
  physics: { mass: 1030, power: 500, topSpeedKmh: 338, redlineRpm: 8200, gears: [2.8, 2.05, 1.6, 1.3, 1.08, 0.92, 0.79], grip: 1.66, drift: 0.1, downforce: 3400, suspension: { hz: 2.7, damping: 0.6, travel: 0.085 } },
});
