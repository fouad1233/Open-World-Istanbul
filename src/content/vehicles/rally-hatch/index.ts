import type { ModelBuilderApi } from '@contracts';
import { carBody, carDef, diffuser, hatchShape, onRoof, rollCage, slab, splitter, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import { banner, divePlanes, label, lidNumber, patch, startNumber } from './decals.ts';
import manifest from './vehicle.json' with { type: 'json' };

const RED = 'metal-painted#d5131d', INK = 'metal-painted#16181b', NUMBER = '18';
const FA = -1.3125, RA = 1.3175;

/** Short three-door hatch on tall gravel tyres, with square boxes over the wheels. */
const shape = hatchShape({ length: 4.225, width: 1.875, height: 1.4, wheelbase: 2.63, frontOverhang: 0.8, wheel: { radius: 0.335, width: 0.215 }, clearance: 0.19 }, {
  tuck: 0.018, archGap: 0.04, flare: [0.012, 0.012],
  waist: [[-2.1125, 0.79], [FA, 0.86], [0, 0.872], [RA, 0.86], [2.1125, 0.79]],
  flank: [[0, 0.02], [0.13, 0, 'corner'], [0.3, 0.016], [0.6, 0.01, 'corner'], [0.72, 0, 'corner'], [0.88, 0.025], [1, 0.06]],
  flankSculpt: (z, y) => [FA, RA].reduce((sum, axle) => sum + 0.068 * edge((0.53 - Math.abs(z - axle)) / 0.1) * edge((0.86 - y) / 0.09), 0),
  cabin: { roof: [[-0.42, 1.34], [0.05, 1.4], [0.8, 1.345], [1.4, 1.235]], roofEnd: 1.38, shoulder: [0.06, 0.05, 0.04] },
});

function edge(t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
}

/** Air for the crew: a wide scoop at the front edge of the roof. */
function roofScoop(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  onRoof(b, p, 0, 0.12, (c) => {
    slab(ink(c), [[-0.2, -0.01], [-0.17, 0.085], [-0.05, 0.1], [0.34, 0.015], [0.34, -0.01]], 0.42, 0.012);
    c.mat('black').ao(0.6).box(0.36, 0.062, 0.02, { y: 0.012, z: -0.195 });
    c.mat('paint').ao(1).box(0.014, 0.066, 0.03, { y: 0.01, z: -0.2 });
  });
}
const ink = (b: ModelBuilderApi): ModelBuilderApi => b.mat('paint').ao(1);

/** Night-stage lamps on the bonnet: four bowls in one shell. */
function lampPod(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const z = -1.86, y = p.car.deck.height(0, z);
  b.at({ y: y - 0.015, z }, (c) => {
    c.mat('metal-painted', '#16181b').ao(1);
    slab(c, [[-0.09, 0.0], [-0.1, 0.17], [-0.05, 0.19], [0.06, 0.16], [0.24, 0.03], [0.24, 0.0]], 0.9, 0.02);
    [-0.33, -0.11, 0.11, 0.33].forEach((x) => c.at({ x, y: 0.096, z: -0.095, rx: -Math.PI / 2 }, (d) => {
      d.mat('chrome').lathe([[0.09, -0.02], [0.09, 0.022], [0.08, 0.026]], { segments: b.detail ? 16 : 6, caps: false });
      d.mat('headlight', '#fff3d6').lathe([[0.08, 0.02], [0.045, 0.03], [0, 0.034]], { segments: b.detail ? 16 : 6, caps: false });
      if (b.detail) d.mat('black').box(0.155, 0.006, 0.01, { y: 0.032 }).box(0.01, 0.006, 0.155, { y: 0.032 });
    }));
  });
}

/** Two storeys of wing between tall end plates, above the tailgate. */
function bigWing(b: ModelBuilderApi, p: Panels): void {
  const roof = p.car.roof.height(0, shape.cabin.roofEnd - 0.05), z = shape.cabin.roofEnd - 0.04;
  const blade = (y: number, dz: number, chord: number, tilt: number, mat: string): void => void b.at({ y, z: z + dz, rx: -tilt }, (c) => {
    c.mat(...(mat.split('#').map((s, i) => (i ? `#${s}` : s)) as [string, string?])).ao(1);
    slab(c, b.lod === 2 ? [[0, -0.02], [chord, 0.02], [chord, 0.03], [0, 0.02]] : [[0, 0], [0.03, -0.02], [chord * 0.4, -0.025], [chord, 0.02], [chord, 0.03], [chord * 0.4, 0.012], [0.03, 0.018]], 1.5);
  });
  blade(roof + 0.0, 0.04, 0.4, 0.1, 'paint');
  blade(roof + 0.17, 0.12, 0.3, 0.2, 'metal-painted#d5131d');
  if (b.lod === 2) return;
  b.mirrorX((c) => {
    c.at({ x: 0.755 }, (d) => slab(d.mat('carbon').ao(1), [[z - 0.02, roof - 0.14], [z + 0.42, roof - 0.14], [z + 0.48, roof + 0.05], [z + 0.46, roof + 0.29], [z + 0.2, roof + 0.29], [z, roof + 0.1]], 0.016));
    if (b.detail) c.at({ x: 0.26 }, (d) => slab(d, [[z - 0.06, roof - 0.05], [z + 0.02, roof - 0.05], [z + 0.3, roof + 0.02], [z + 0.34, roof + 0.2], [z + 0.2, roof + 0.18]], 0.012));
  });
}

/** Long red flaps that keep the stones on the road, and the tow hooks. */
function gravelGear(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  b.mirrorX((c) => {
    for (const [axle, arch] of [[FA, p.car.arch[0]], [RA, p.car.arch[1]]] as const) c.mat('rubber', '#c4121b').ao(1).at({ x: 0.79, y: 0.055, z: axle + arch + 0.025, rx: -0.06 }, (d) => d.box(0.27, 0.3, 0.01));
  });
  if (!b.detail) return;
  const { wall } = p.car, front = wall.at(...wall.front(0.5, 0.3))[2], rear = wall.at(...wall.rear(0.5, 0.3))[2];
  for (const [x, z] of [[0.5, front - 0.01], [-0.5, rear + 0.01]] as const) b.at({ x, y: 0.27, z, ry: Math.PI / 2 }, (c) => c.mat('metal-painted', '#d5131d').ao(1).torus(0.034, 0.009));
}

/** A slightly wider grid on the big panels pays for the livery. */
const own = carBody(shape);
for (const surface of [own.wall, own.glass, own.roof]) surface.coarse = 1.4;
own.deck.coarse = 1.15;

const spec: CarSpec = {
  shape,
  doors: 1,
  panels: { rear: 'hatch', doorLean: -0.12, glassEnd: [1.2, 0.86], cladding: ['carbon', 0.12], trim: '#1d1e21', bootSill: 0.62 },
  wheels: { rim: 'race', rimSize: 0.63, color: '#f0f1f2', calliper: '#d5131d' },
  head: [{ shape: [[0.5, 0.64], [0.52, 0.7], [0.84, 0.765], [1.06, 0.805], [1.06, 0.7], [0.84, 0.63]], round: 0.02, look: 'projector', count: 2, strip: 'top', indicator: 0.16 }],
  tail: [{ shape: [[0.42, 0.76], [0.42, 0.86], [0.76, 0.89], [1.02, 0.87], [0.98, 0.74], [0.76, 0.74]], round: 0.025, look: 'led', strip: 'frame', indicator: 0.2, reverse: 0.18 }],
  grilles: [
    { shape: [[0, 0.28], [0.44, 0.28], [0.62, 0.4], [0.56, 0.56], [0, 0.57]], round: 0.03, look: 'cells', count: 8, frame: 'black', depth: 0.09 },
    { shape: [[0.72, 0.34], [0.72, 0.54], [0.9, 0.58], [0.94, 0.36]], look: 'mesh', count: 6, depth: 0.07 },
    { shape: [[0, 0.32], [0.62, 0.32], [0.74, 0.5], [0, 0.5]], look: 'mesh', count: 10, end: 'tail', depth: 0.05 },
  ],
  badge: { shape: 'diamond', front: 0.62, rear: 0.85, size: 0.034, color: '#d5131d' },
  mirror: 'modern', handle: 'flush', aerial: 'whip', wipers: 2,
  plates: { front: null, rear: 0.66, rearOnBoot: true },
  exhaust: { x: 0, y: 0.35, style: 'single', r: 0.05 },
  cabin: { rows: 1, kind: 'sport', look: { dash: '#17181a', seat: '#b0141c', seatMaterial: 'fabric', wheelStyle: 'race', strip: 'carbon', lining: '#2a2b2e' } },
  decor: (b, p, side) => {
    // Black rear half that breaks into red blades towards the front.
    patch(b, p, [[0.5, 0.3], [2.0, 0.3], [2.0, 0.72], [1.6, 0.9], [1.0, 0.9]], INK);
    patch(b, p, [[0.2, 0.3], [0.42, 0.3], [0.92, 0.9], [0.7, 0.9]], RED);
    patch(b, p, [[-0.02, 0.3], [0.08, 0.3], [0.58, 0.9], [0.48, 0.9]], RED);
    patch(b, p, [[-0.86, 0.3], [-0.1, 0.3], [-0.02, 0.4], [-0.86, 0.4]], INK);
    startNumber(b, p, NUMBER, [-0.32, 0.65], 0.2, side);
    if (p.zone === 0) label(b, p, [-0.5, 0.35], 'TOYAMA', 0.06, 'white', side);
    if (p.zone === 'body') label(b, p, [1.86, 0.6], 'ŞİLE', 0.07, 'white', side);
  },
  extra: (b, p) => {
    splitter(b, p, 0.05);
    diffuser(b, p, 1.05, 5);
    divePlanes(b, p, [[0.9, 0.47, 1.08, 0.53, 0.07], [0.9, 0.35, 1.08, 0.4, 0.07]]);
    banner(b, p, 'YILDIZ', INK, 'white', 0.82);
    rollCage(b, p, '#eceef0');
    roofScoop(b, p);
    lidNumber(b, p, 'roof', 0.86, NUMBER, 0.2);
    gravelGear(b, p);
    if (!b.detail) {
      lampPod(b, p);
      bigWing(b, p);
    }
  },
  bonnetExtra: lampPod,
  bootExtra: (b, p) => {
    if (b.detail) bigWing(b, p);
  },
};

export default carDef(manifest, spec, {
  drive: 'all', sound: { engine: 'i3', horn: 'car' },
  physics: { mass: 1260, power: 285, topSpeedKmh: 205, redlineRpm: 8000, gears: [3.2, 2.2, 1.65, 1.3, 1.05], maxSteerDeg: 42, grip: 1.25, drift: 0.62, downforce: 600, suspension: { hz: 1.75, damping: 0.5, travel: 0.27 } },
});
