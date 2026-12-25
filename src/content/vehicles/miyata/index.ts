import type { ModelBuilderApi, Vec2 } from '@contracts';
import { cabinPlan, carBody, carDef, cushion, roadsterShape, skin, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Soft and small: every line is round, nose and tail droop, the doors sit low. */
const shape = roadsterShape({ length: 3.95, width: 1.675, height: 1.235, wheelbase: 2.265, frontOverhang: 0.8, wheel: { radius: 0.289, width: 0.19 }, clearance: 0.14 }, {
  tuck: 0.02, archGap: 0.035, flare: [0.022, 0.026],
  spine: [[-1.975, 0.555], [-1.78, 0.645], [-1.175, 0.765], [-0.62, 0.83], [0.75, 0.86], [1.09, 0.87], [1.55, 0.855], [1.975, 0.79]],
  belt: [[-1.975, 0.545], [-1.78, 0.64], [-1.175, 0.755], [-0.4, 0.772], [0.3, 0.775], [0.8, 0.8], [1.09, 0.818], [1.6, 0.8], [1.975, 0.745]],
  waist: [[-1.975, 0.7], [-1.175, 0.805], [-0.1, 0.795], [0.4, 0.798], [1.09, 0.822], [1.975, 0.71]],
  flank: [[0, 0.09], [0.12, 0.035], [0.3, 0.016], [0.55, 0], [0.78, 0.01], [0.9, 0.03], [1, 0.065]],
  nose: [[0.16, 0.06], [0.22, 0.02], [0.34, 0], [0.46, 0.02], [0.555, 0.1]],
  tail: [[0.2, 0.17], [0.32, 0.05], [0.48, 0], [0.62, 0.012], [0.79, 0.09]],
  noseBow: 0.34, noseCorner: 0.36, tailBow: 0.24, tailCorner: 0.34, crown: 0.4, shoulder: [0.075, 0.07, 0.07],
  cabin: { cowl: -0.64, header: -0.06, roofEnd: 0.5, heel: 0.82, screenBow: [0.26, 0.12], screenCorner: [0.16, 0.12], heelBow: [0.05, 0.05], heelCorner: [0.16, 0.12] },
});

/** The signature: two lamps that stand up out of the bonnet. */
function popUpLamps(b: ModelBuilderApi, p: Panels): void {
  const x = 0.5, z = -1.5, w = 0.25, d = 0.26, y0 = p.car.deck.height(x, z) - 0.03, h = 0.185;
  b.mirrorX((c) => {
    if (b.detail) {
      c.mat('black').ao(0.5);
      skin(c, p.car.deck, [[x - w / 2 - 0.012, z - 0.03], [x + w / 2 + 0.012, z - 0.03], [x + w / 2 + 0.012, z + d + 0.01], [x - w / 2 - 0.012, z + d + 0.01]], { offset: 0.003, step: 0.1 });
    }
    // Side view (z, y): upright face, lid that falls back to its hinge.
    const side: Vec2[] = [[z - 0.012, y0], [z, y0 + h * 0.86], [z + 0.035, y0 + h], [z + 0.12, y0 + h * 0.98], [z + d, y0 + 0.055], [z + d, y0]];
    c.mat('paint').ao(1).at({ x }, (e) => {
      const half = w / 2, soft = 0.016;
      const ring = (dx: number, inset: number): Array<[number, number, number]> => side.map(([sz, sy], i) => [dx, sy - (i > 0 && i < 5 ? inset : 0), sz + (i < 2 ? inset * 0.6 : 0)]);
      const rows = [ring(-half, soft), ring(-half + soft, 0), ring(half - soft, 0), ring(half, soft)], pos = rows.flat(2), idx: number[] = [], m = side.length;
      for (let i = 0; i < 3; i++) for (let k = 0; k < m - 1; k++) {
        const q = i * m + k;
        idx.push(q, q + 1, q + m + 1, q, q + m + 1, q + m);
      }
      e.mesh(pos, idx).polygon([...rows[3]!].reverse()).polygon(rows[0]!);
      if (b.lod > 0) {
        if (b.lod === 1) e.mat('headlight', '#e4ebf2').box(w * 0.7, h * 0.62, 0.01, { y: y0 + h * 0.14, z: z - 0.018 });
        return;
      }
      e.mat('black').box(w * 0.88, h * 0.8, 0.008, { y: y0 + h * 0.03, z: z - 0.008, bevel: 0.003 });
      e.at({ y: y0 + h * 0.44, z: z - 0.014, rx: -Math.PI / 2 }, (f) => {
        f.mat('chrome').lathe([[0.076, -0.004], [0.081, 0.006], [0.074, 0.01], [0.062, -0.004], [0.03, -0.012]], { segments: 26, caps: false });
        f.mat('headlight', '#e8eff6').lathe([[0.066, 0.0], [0.05, 0.009], [0.026, 0.014], [0, 0.016]], { segments: 22, caps: false });
      });
    });
    if (b.detail) c.anchor('lamp.popup', [x, y0 + h * 0.45, z - 0.05]);
  });
}

/** Folded soft top behind the seats, with its bows and studs. */
function softTop(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const y = p.car.deck.height(0, 0.9);
  b.mat('fabric', '#16171a').ao(0.9);
  for (const [z, w, h, d, up] of [[0.68, 1.14, 0.09, 0.2, -0.03], [0.8, 1.16, 0.08, 0.2, -0.008], [0.92, 1.08, 0.045, 0.14, -0.008]] as const) b.at({ y: y + up - 0.02, z, rx: 0.06 }, (c) => (b.detail ? cushion(c, w, h, d, 0.036) : c.box(w, h, d, { skip: 'b' })));
  if (!b.detail) return;
  b.mirrorX((c) => {
    c.mat('chrome').ao(1);
    for (const x of [0.2, 0.42]) c.cylinder(0.008, 0.006, { x, y: p.car.deck.height(x, 1.06) + 0.002, z: 1.06, segments: 8 });
    // Lining of the shoulder belts on the bulkhead.
    c.mat('black').box(0.05, 0.42, 0.012, { x: 0.17, y: 0.4, z: 0.565 });
  });
}

const spec: CarSpec = {
  shape,
  doors: 1,
  panels: { open: true, bonnetWidth: 0.36, bootWidth: 0.52, bootSill: 0.705, doors: [-0.7, 0.42], glassTrim: 'black', trim: '#1e1f21', pillars: [0.055, 0.1] },
  wheels: { rim: 'multi', rimSize: 0.66, color: '#c9cdd1' },
  head: [{ shape: [[0.5, 0.385], [0.48, 0.42], [0.52, 0.452], [0.74, 0.47], [0.8, 0.44], [0.76, 0.395]], round: 0.018, look: 'plain', strip: 'none', indicator: 0.6, depth: 0.025, bowl: 'chrome' }],
  tail: [{ shape: [[0.42, 0.575], [0.4, 0.63], [0.45, 0.69], [0.74, 0.69], [0.84, 0.65], [0.82, 0.59], [0.74, 0.565]], round: 0.035, look: 'rings', count: 2, indicator: 0.26, reverse: 0, depth: 0.03, bowl: 'chrome' }],
  grilles: [{ shape: [[0, 0.255], [0.26, 0.26], [0.38, 0.295], [0.42, 0.335], [0.36, 0.375], [0.2, 0.398], [0, 0.4]], round: 0.03, look: 'open', depth: 0.12 }],
  badge: { shape: 'wing', front: 0.485, size: 0.03, color: '#c9ccd0' },
  mirror: 'round', handle: 'chrome', aerial: null,
  plates: { front: 0.225, rear: 0.49 },
  exhaust: { x: 0.42, y: 0.235, style: 'single', r: 0.028 },
  cabin: { rows: 1, kind: 'sport', look: { style: 'classic', dash: '#1b1c1e', seat: '#1f2023', seatMaterial: 'fabric', wheelStyle: 'three', carpet: '#17181a' } },
  extra: (b, p) => {
    popUpLamps(b, p);
    softTop(b, p);
  },
};

const seat = cabinPlan(carBody(shape), 1, 'sport').rows[0]!;

export default carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'i4', horn: 'car' },
  physics: { mass: 990, power: 85, topSpeedKmh: 198, redlineRpm: 7200, gears: [3.14, 1.89, 1.33, 1, 0.81], grip: 1.05, drift: 0.45, maxSteerDeg: 38, centreOfMass: [0, 0.42, seat.z - 0.3] },
});
