/** Armoured four-by-four of the special unit: small thick windows, guards over the glass, ram bar, side steps, spare on the tail. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { carDef, onRoof, roofRack, sirenBar, suvShape, wallText, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const SIZE = { radius: 0.43, width: 0.31 };
const LENGTH = 4.95, WIDTH = 2.06;
const shape = suvShape({ length: LENGTH, width: WIDTH, height: 2.02, wheelbase: 2.85, frontOverhang: 0.95, clearance: 0.36, wheel: SIZE }, {
  noseBow: 0.08, noseCorner: 0.14, tailBow: 0.03, tailCorner: 0.09, tuck: 0.03, archGap: 0.07, flare: [0.045, 0.045], crown: 0.82, shoulder: [0.03, 0.035, 0.025],
  cabin: { screenBow: [0.1, 0.06], screenCorner: [0.1, 0.08], bulge: [0.008, 0.012, 0.012], shoulder: [0.05, 0.035, 0.035], roofDrop: 0.03 },
});

const plate = (seed: number): string => `34 A ${9100 + (Math.abs(seed * 13) % 800)}`;
const STEEL = '#262a30';

/** Tube bumper with a skid plate and two lamps behind guards. */
function ramBar(b: ModelBuilderApi): void {
  const z = -LENGTH / 2 - 0.07, o = { segments: b.detail ? 8 : 4 };
  b.mat('metal-painted', STEEL).ao(0.9);
  b.box(WIDTH * 0.9, 0.17, 0.14, { y: 0.55, z: z + 0.09, bevel: b.detail ? 0.03 : 0 });
  if (b.lod === 2) return;
  b.tube([[-0.82, 0.66, z + 0.04], [-0.62, 0.7, z - 0.03], [0.62, 0.7, z - 0.03], [0.82, 0.66, z + 0.04]], 0.037, o);
  b.tube([[-0.5, 0.62, z], [-0.46, 1.04, z + 0.02], [-0.36, 1.1, z + 0.02], [0.36, 1.1, z + 0.02], [0.46, 1.04, z + 0.02], [0.5, 0.62, z]], 0.034, o);
  if (!b.detail) return;
  for (const x of [-0.24, 0, 0.24]) b.tube([[x, 0.68, z - 0.02], [x, 1.09, z + 0.02]], 0.018, { segments: 6 });
  b.mirrorX((c) => c.mat('metal-painted', STEEL).tube([[0.62, 0.7, z - 0.03], [0.82, 0.95, z + 0.1], [0.82, 0.95, z + 0.28]], 0.026, { segments: 6 })
    .mat('steel').cylinder(0.045, 0.07, { x: 0.55, y: 0.43, z: z + 0.08, segments: 8 }));
  b.mat('metal-plate').at({ y: 0.45, z: z + 0.14, rx: -0.5 }, (c) => c.box(1.2, 0.02, 0.3));
}

/** Steel bars in front of the windscreen, carried by the bonnet edge and the roof. */
function screenGuard(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { cowl, header } = p.car.shape.cabin, y0 = p.car.deck.height(0, cowl) + 0.06, y1 = p.car.roof.height(0, header) - 0.02;
  const at = (x: number, t: number): Vec3 => [x, y0 + (y1 - y0) * t, cowl - 0.09 + (header - cowl) * t];
  b.mat('metal-painted', STEEL).ao(1);
  for (let i = -3; i <= 3; i++) b.tube([at(i * 0.22, 0), at(i * 0.215, 1)], 0.009, { segments: 4 });
  for (const t of [0.04, 0.5, 0.96]) b.tube([at(-0.7, t), at(0.7, t)], 0.014, { segments: 5 });
}

/** Side steps under the doors and the breathing pipe up the right pillar. */
function sides(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const x = WIDTH / 2 + 0.03;
  b.mirrorX((c) => {
    c.mat('metal-painted', STEEL).ao(0.9).tube([[x - 0.2, 0.43, -0.98], [x, 0.4, -0.9], [x, 0.4, 0.78], [x - 0.2, 0.43, 0.86]], 0.042, { segments: b.detail ? 8 : 4 });
    if (b.detail) c.mat('metal-plate').box(0.17, 0.018, 1.45, { x: x - 0.07, y: 0.43, z: -0.06 });
  });
  const { cowl, header } = p.car.shape.cabin, top = p.car.roof.height(0.6, header + 0.1) + 0.02;
  b.mat('plastic', '#101215').tube([[x - 0.1, 1.05, cowl - 0.4], [x - 0.04, 1.18, cowl - 0.1], [x - 0.12, 1.42, cowl + 0.08], [x - 0.24, top, header + 0.14]], 0.055, { segments: b.detail ? 8 : 4, elbow: 0.08 });
  if (b.detail) b.box(0.13, 0.15, 0.17, { x: x - 0.25, y: top - 0.05, z: header + 0.12, bevel: 0.04 });
}

const spec: CarSpec = {
  shape,
  panels: { rear: 'hatch', frame: 'black', glassBand: [0.2, 0.8], pillars: [0.15, 0.24], archTrim: ['black', 0.1], cladding: ['black', 0.16], trim: '#2c2e33', bootSill: 0.82 },
  wheels: { rim: 'cover', rimSize: 0.6, color: '#2a2d31' },
  head: [{ shape: [[0.56, 0.9], [0.56, 1.02], [0.94, 1.03], [0.98, 0.99], [0.94, 0.9]], round: 0.02, look: 'plain', strip: 'none', indicator: 0.14, frame: 'black' }],
  tail: [{ shape: [[0.9, 0.95], [0.9, 1.24], [1.05, 1.24], [1.05, 0.95]], round: 0.02, look: 'slats', count: 3, indicator: 0 }],
  grilles: [{ shape: [[0, 0.82], [0.46, 0.82], [0.46, 1.04], [0, 1.04]], look: 'vertical', count: 5, frame: 'black', barTint: '#101113' }],
  seams: { front: null, rear: null },
  mirror: 'van', mirrorPaint: 'black', handle: 'flap', aerial: null, exhaust: null,
  plates: { front: 0.56, rear: 0.68 },
  cabin: { look: { dash: '#1f2023', seat: '#24262a', style: 'race' } },
  extra: (b, p) => {
    ramBar(b);
    screenGuard(b, p);
    sides(b, p);
    onRoof(b, p, 0, 0.62, (c) => roofRack(c, 1.45, 1.75), -0.02);
    onRoof(b, p, 0, -0.45, (c) => sirenBar(c, 1.3, ['led-blue', 'led-red']), -0.004);
    if (!b.detail) return;
    // Two round lamps in each housing.
    for (const a of [0.66, 0.84]) for (const x of [-a, a]) {
      const [u, v] = p.car.wall.nose(Math.abs(x), 0.96);
      const [px, py, pz] = p.car.wall.at(u, v);
      b.mat('headlight', '#eef3f8').at({ x: Math.sign(x) * Math.abs(px), y: py, z: pz - 0.012, rx: -Math.PI / 2 }, (c) => c.cylinder(0.052, 0.014, { segments: 12 }));
    }
    // Search lamp, hatch and two whip aerials.
    onRoof(b, p, 0, 0.55, (c) => c.mat('metal-painted', STEEL).cylinder(0.3, 0.09, { y: 0.02, segments: 20 }).mat('black').torus(0.3, 0.018, { y: 0.11 }), -0.02);
    onRoof(b, p, 0.5, -0.12, (c) => c.mat('black').cylinder(0.05, 0.09, { segments: 8 }).mat('headlight', '#eef2f6').sphere(0.085, { y: 0.07 }), -0.02);
    b.mat('black').mirrorX((c) => c.tube([[0.8, 2.0, 1.85], [0.82, 2.38, 2.02]], 0.006, { segments: 4 }));
  },
  bootExtra: (b) => {
    if (b.lod === 2) return;
    // A spare seen only from behind: tyre and dished rim as one turned body.
    b.at({ x: 0.08, y: 1.14, z: LENGTH / 2, rx: Math.PI / 2 }, (c) => c.mat('rubber', '#17181a').ao(0.9).lathe([[0.26, 0.02], [0.37, 0], [0.43, 0.06], [0.43, 0.24], [0.37, 0.3], [0.27, 0.29]], { segments: b.detail ? 24 : 10, caps: false })
      .mat('metal-painted', '#2a2d31').lathe([[0.27, 0.29], [0.24, 0.24], [0.1, 0.25], [0.08, 0.32], [0, 0.32]], { segments: b.detail ? 18 : 8, caps: false }));
    b.mat('black').box(0.36, 0.36, 0.12, { x: 0.08, y: 0.96, z: LENGTH / 2 + 0.01 });
  },
  decor: (b, p, side) => {
    wallText(b, p, p.car.wall.side(-0.35, 0.97), 'POLİS', 0.2, 'white', { side, weight: 0.2 });
    wallText(b, p, p.car.wall.side(-0.35, 0.76), 'ÖZEL HAREKAT', 0.085, 'white', { side });
  },
};

export default carDef(manifest, spec, {
  drive: 'all', sound: { engine: 'diesel', horn: 'truck', siren: 'police' },
  physics: { mass: 4200, power: 180, topSpeedKmh: 140, grip: 0.95, drift: 0.1, suspension: { hz: 1.45, damping: 0.45, travel: 0.22 } }, plateOf: plate,
});
