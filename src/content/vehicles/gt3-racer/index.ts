import type { ModelBuilderApi, Vec2 } from '@contracts';
import { carBody, carDef, coupeShape, diffuser, ink, rearWing, rollCage, skin, splitter, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import { clipRect } from '@kit/vehicle/region.ts';
import { banner, divePlanes, label, lidNumber, patch, startNumber } from './decals.ts';
import manifest from './vehicle.json' with { type: 'json' };

const RED = 'metal-painted#d3121b', NAVY = 'metal-painted#131a2e', NUMBER = '61';

/** Front-engined GT: the driver sits just ahead of the rear axle behind an endless bonnet. */
const shape = coupeShape({ length: 4.75, width: 2.05, height: 1.24, wheelbase: 2.64, frontOverhang: 0.98, wheel: { radius: 0.343, width: 0.3 }, clearance: 0.1 }, {
  rearWheel: { radius: 0.355, width: 0.32 }, tuck: 0.012, archGap: 0.03, flare: [0.055, 0.065],
  spine: [[-2.375, 0.655], [-2.12, 0.755], [-1.395, 0.86], [-0.75, 0.905], [1.2, 0.98], [2.0, 0.965], [2.375, 0.93]],
  belt: [[-2.375, 0.62], [-2.1, 0.73], [-1.395, 0.875], [-0.55, 0.835], [0.4, 0.87], [1.245, 0.985], [1.9, 0.945], [2.375, 0.89]],
  waist: [[-2.375, 0.9], [-1.395, 0.978], [-0.45, 0.965], [0.4, 0.955], [1.245, 0.968], [2.375, 0.92]],
  flank: [[0, 0.02], [0.12, 0.012, 'corner'], [0.3, 0.018], [0.62, 0.016, 'corner'], [0.8, 0.012], [1, 0.07]],
  nose: [[0.1, 0.02], [0.2, 0], [0.34, 0.015], [0.5, 0.02], [0.655, 0.09]],
  tail: [[0.2, 0.16], [0.36, 0.05, 'corner'], [0.6, 0.02], [0.8, 0.03], [0.93, 0]],
  noseBow: 0.3, noseCorner: 0.28, tailBow: 0.14, tailCorner: 0.2, crown: 0.35,
  cabin: {
    cowl: -0.705, header: 0.04, roofEnd: 0.76, heel: 1.78, roof: [[-0.04, 1.165], [0.32, 1.24], [0.78, 1.185]], roofWidth: [[-0.04, 0.545], [0.35, 0.57], [0.76, 0.485]],
    seat: 0.03, screenBow: [0.34, 0.14], heelBow: [0.2, 0.1],
  },
});

/** Hot air leaves the bonnet through two louvred openings. */
function bonnetVents(b: ModelBuilderApi, p: Panels): void {
  const { deck } = p.car;
  b.mirrorX((c) => {
    skin(c.mat('black').ao(0.6), deck, [[0.2, -1.52], [0.52, -1.48], [0.56, -1.1], [0.24, -1.06]], { offset: 0.007, step: 0.2 });
    c.mat('carbon').ao(1);
    for (let i = 0; i < 5; i++) {
      const z = -1.47 + i * 0.086;
      skin(c, deck, [[0.2, z], [0.53, z + 0.02], [0.535, z + 0.055], [0.205, z + 0.035]], { offset: (_, v) => 0.011 + Math.max(0, v - z) * 0.16, step: 0.2 });
    }
  });
}

/** Side-exit exhaust under the door. */
function sidePipes(b: ModelBuilderApi): void {
  if (!b.detail) return;
  b.mirrorX((c) => {
    for (const z of [0.44, 0.56]) c.at({ x: 0.9, y: 0.135, z, rz: -Math.PI / 2 }, (d) => d.mat('steel').lathe([[0.042, 0], [0.042, 0.075], [0.036, 0.075], [0.034, 0]], { segments: 12, caps: false }).mat('black').cylinder(0.034, 0.03, { segments: 12 }));
  });
}

/** A slightly wider grid on the big panels pays for the livery. */
const own = carBody(shape);
for (const surface of [own.wall, own.glass, own.roof]) surface.coarse = 1.4;

const spec: CarSpec = {
  shape,
  doors: 1,
  panels: { rear: 'hatch', doors: [-0.58, 0.62], bonnetWidth: 0.7, bootWidth: 0.6, bootSill: 0.84, doorLean: -0.1, glassEnd: [1.22, 0.86], pillars: [0.07, 0.15], cladding: ['carbon', 0.13], trim: '#1a1b1d', frameless: true, frame: 'black', glassBand: [0.05, 0.92] },
  wheels: { rim: 'race', rimSize: 0.7, color: '#26282c', calliper: '#d3121b' },
  head: [{ shape: [[0.62, 0.52], [0.63, 0.61], [0.86, 0.69], [1.1, 0.745], [1.16, 0.7], [1.04, 0.6], [0.8, 0.52]], round: 0.025, look: 'projector', count: 2, strip: 'top', depth: 0.05, bowl: 'dark' }],
  tail: [{ shape: [[0.42, 0.75], [0.42, 0.815], [0.84, 0.83], [1.05, 0.81], [1.0, 0.75]], round: 0.015, look: 'bar', strip: 'frame', indicator: 0.18, reverse: 0.12, depth: 0.03 }],
  grilles: [
    { shape: [[0, 0.3], [0.52, 0.3], [0.5, 0.42], [0.4, 0.59], [0, 0.615]], round: 0.04, look: 'vertical', count: 15, frame: 'chrome', depth: 0.09 },
    { shape: [[0, 0.135], [0.5, 0.135], [0.46, 0.255], [0, 0.255]], look: 'mesh', count: 7, depth: 0.07 },
    { shape: [[0.6, 0.15], [0.6, 0.4], [0.86, 0.44], [0.98, 0.4], [0.96, 0.17]], look: 'mesh', count: 9, frame: 'black', depth: 0.09 },
    { shape: [[0, 0.24], [0.74, 0.24], [0.86, 0.45], [0, 0.45]], look: 'mesh', count: 12, end: 'tail', depth: 0.06 },
  ],
  scoops: [{ outline: [[-1.0, 0.42], [-0.98, 0.7], [-0.72, 0.68], [-0.8, 0.4]], depth: 0.09, opens: 'rear' }],
  badge: { shape: 'bars', front: 0.635, size: 0.026, color: '#131a2e' },
  mirror: 'sport', handle: 'flush', aerial: null, wipers: 1,
  plates: { front: null, rear: 0.56 },
  exhaust: null,
  cabin: { rows: 1, kind: 'sport', look: { dash: '#141517', seat: '#1b1c20', seatMaterial: 'fabric', wheelStyle: 'race', strip: 'carbon', lining: '#26272a', handbrake: false } },
  decor: (b, p, side) => {
    patch(b, p, [[-0.75, 0.2], [0.1, 0.2], [0.72, 0.8], [0.1, 0.8]], NAVY);
    patch(b, p, [[0.16, 0.2], [0.36, 0.2], [0.94, 0.8], [0.76, 0.8]], RED);
    patch(b, p, [[1.66, 0.4], [2.1, 0.4], [2.1, 0.7], [1.86, 0.84], [1.62, 0.84]], RED);
    startNumber(b, p, NUMBER, [0.02, 0.56], 0.21, side);
    if (p.zone === 0) label(b, p, [-0.36, 0.32], 'MERKUR', 0.075, 'white', side);
    if (p.zone === 'body') label(b, p, [1.86, 0.6], 'LODOS', 0.06, 'white', side);
  },
  extra: (b, p) => {
    splitter(b, p, 0.09);
    diffuser(b, p, 1.35, 7);
    divePlanes(b, p, [[0.74, 0.46, 1.24, 0.56, 0.075], [0.8, 0.31, 1.3, 0.4, 0.085]]);
    banner(b, p, 'MERKUR', NAVY, 'white');
    rollCage(b, p, '#d3121b');
    lidNumber(b, p, 'roof', 0.4, NUMBER, 0.2);
    sidePipes(b);
  },
  bonnetExtra: (b, p) => {
    b.mirrorX((c) => {
      for (const [x0, x1, material] of [[0.24, 0.34, RED], [0.37, 0.4, NAVY]] as const) skin(ink(c, material).ao(1), p.car.deck, clipRect(p.bonnetLoop(), x0, x1, -9, 9), { offset: 0.003 });
    });
    bonnetVents(b, p);
    lidNumber(b, p, 'deck', -1.83, NUMBER, 0.17);
  },
  bootExtra: (b, p) => rearWing(b, p, 2.06, 1.86, { height: 0.27, chord: 0.3, double: true }),
};

export default carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'v8', horn: 'car' },
  physics: { mass: 1285, power: 405, topSpeedKmh: 288, redlineRpm: 7800, gears: [2.9, 2.1, 1.65, 1.35, 1.12, 0.95], grip: 1.55, drift: 0.16, downforce: 1900, suspension: { hz: 2.6, damping: 0.6, travel: 0.09 } },
});
