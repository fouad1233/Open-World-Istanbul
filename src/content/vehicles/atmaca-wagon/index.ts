import type { ModelBuilderApi } from '@contracts';
import { carDef, classicShape, cushion, numberPlate, onRoof, onSurface, roofRack, sideStrip, standingBumper, wallText, type CarSpec } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const PLASTIC = 'plastic#1d1e20';

const PLATE = '34 KRK 37';

const shape = classicShape({ length: 4.16, width: 1.65, height: 1.42, wheelbase: 2.49, frontOverhang: 0.72, wheel: { radius: 0.293, width: 0.17 } }, {
  tuck: 0.035, archGap: 0.05, noseBow: 0.045, noseCorner: 0.07, tailBow: 0.03, tailCorner: 0.08, shoulder: [0.024, 0.022, 0.022], crown: 0.85,
  spine: [[-2.08, 0.805], [-1.8, 0.83], [-1.3, 0.862], [-0.8, 0.893], [1.0, 0.905], [2.08, 0.9]],
  belt: [[-2.08, 0.792], [-1.36, 0.838], [-0.6, 0.866], [0.3, 0.882], [1.2, 0.888], [2.08, 0.888]],
  flank: [[0, 0.07], [0.16, 0.03], [0.42, 0.006], [0.735, 0, 'corner'], [0.79, 0.012, 'corner'], [1, 0.032]],
  nose: [[0.2, 0.1], [0.32, 0.03], [0.46, 0.012], [0.805, 0.004]],
  tail: [[0.25, 0.1], [0.36, 0.03], [0.48, 0.008], [0.9, 0.03]],
  cabin: {
    cowl: -0.94, header: -0.46, roofEnd: 1.72, heel: 2.01, roofDrop: 0.035, roofWidth: [[-0.54, 0.575], [0.6, 0.595], [1.72, 0.575]],
    roof: [[-0.54, 1.352], [-0.15, 1.395], [0.5, 1.42], [1.2, 1.415], [1.74, 1.385]],
    screenCorner: [0.09, 0.08], heelBow: [0.04, 0.04], heelCorner: [0.09, 0.08], shoulder: [0.045, 0.04, 0.035],
  },
});

/** Everything a family takes to the village for the holidays, tied down on the rack. y = 0 is the floor of the rack. */
function luggage(b: ModelBuilderApi): void {
  const suitcase = (x: number, y: number, z: number, w: number, h: number, d: number, tint: string, ry = 0): void => {
    b.at({ x, y, z, ry }, (c) => {
      c.mat('leather', tint).box(w, h, d, { bevel: b.detail ? 0.02 : 0 });
      if (b.detail) for (const s of [-1, 1]) c.mat('leather', '#2a1c12').box(0.03, h + 0.006, d + 0.006, { x: s * w * 0.3, y: -0.003 });
    });
  };
  suitcase(-0.22, 0, -0.42, 0.62, 0.2, 0.44, '#7a4a25', 0.05);
  suitcase(-0.2, 0.2, -0.42, 0.54, 0.16, 0.38, '#25402f', -0.08);
  suitcase(0.3, 0, -0.4, 0.34, 0.24, 0.5, '#5b1f20');
  // Blanket bundle: a soft block with its knot on top.
  b.at({ x: -0.18, z: 0.18 }, (c) => (b.detail ? cushion(c.mat('fabric', '#b0573f'), 0.62, 0.34, 0.6, 0.09) : c.mat('fabric', '#b0573f').box(0.56, 0.32, 0.54)));
  if (b.detail) b.mat('fabric', '#8f3f2d').box(0.2, 0.06, 0.08, { x: -0.18, y: 0.325, z: 0.18, ry: 0.6, bevel: 0.02 });
  // Rolled carpet along the right side.
  b.at({ x: 0.33, y: 0.11, z: 0.62, rx: -Math.PI / 2 }, (c) => c.mat('fabric', '#7d1d22').cylinder(0.105, 1.1, { segments: b.detail ? 12 : 6 }).mat('white', '#d9cdb0').cylinder(0.075, 1.112, { y: -0.006, segments: b.detail ? 8 : 6 }));
  if (b.detail) for (const z of [-0.42, 0.2]) b.mat('fabric', '#d8c8a0').tube([[-0.54, 0, z], [-0.5, z < 0 ? 0.37 : 0.3, z], [-0.1, z < 0 ? 0.38 : 0.36, z], [0.3, 0.27, z], [0.54, 0, z]], 0.007, { segments: 4 });
}

const spec = (loaded: boolean): CarSpec => ({
  shape,
  panels: { rear: 'hatch', bootSill: 0.55, bootWidth: 0.585, pillars: [0.07, 0.12], glassBand: [0.05, 0.9], glassEnd: [1.86, 1.62], doorLean: -0.1, trim: '#4c4a45' },
  wheels: { rim: 'steel', rimSize: 0.6, color: '#b4b8ba' },
  head: [{ shape: [[0.375, 0.6], [0.375, 0.742], [0.79, 0.742], [0.79, 0.6]], round: 0.012, look: 'reflector', count: 1, indicator: 0.27, bowl: 'chrome', frame: 'black', depth: 0.05 }],
  tail: [
    { shape: [[0.6, 0.6], [0.6, 0.76], [0.8, 0.76], [0.8, 0.6]], round: 0.012, look: 'slats', count: 3, frame: 'black' },
    { shape: [[0.6, 0.765], [0.6, 0.86], [0.8, 0.86], [0.8, 0.765]], round: 0.012, look: 'plain', indicator: 0.6, reverse: 0.4, frame: 'black' },
  ],
  grilles: [{ shape: [[0, 0.6], [0.35, 0.6], [0.35, 0.742], [0, 0.742]], look: 'bars', count: 4, barTint: '#2b2d30', frame: 'black', round: 0.01 }],
  badge: { shape: 'disc', front: 0.67, size: 0.034, color: '#8d1420' },
  mirror: 'square', mirrorPaint: 'black', handle: 'flap', aerial: 'whip',
  plates: { front: null, rear: 0.68, rearOnBoot: true },
  exhaust: { x: -0.45, y: 0.235, style: 'single', r: 0.024 },
  cabin: { look: { style: 'classic', dash: '#25211e', seat: '#5d6b63', seatMaterial: 'fabric', wheelStyle: 'two', lining: '#c9c2b2', carpet: '#3a332c' } },
  extra: (b, p) => {
    standingBumper(b, p, 'nose', 0.445, 1.1, { material: PLASTIC });
    standingBumper(b, p, 'tail', 0.475, 1.33, { material: PLASTIC });
    if (b.lod === 2) return;
    onSurface(b, p.car.wall, ...p.car.wall.nose(0, 0.39), (c) => numberPlate(c, PLATE), 0.068);
    onRoof(b, p, 0, 0.62, (c) => {
      c.mat('iron-black');
      for (const [x, z] of [[0.5, -0.55], [0.5, 0.55], [-0.5, -0.55], [-0.5, 0.55]] as const) c.box(0.04, 0.11, 0.06, { x, y: -0.035, z });
      roofRack(c, 1.1, 1.5);
      if (loaded) c.at({ y: 0.07 }, luggage);
    });
  },
  decor: (b, p) => sideStrip(b, p, -1.0, 0.76, 0.36, PLASTIC, 0.045, 0.012),
  bootExtra: (b, p) => b.mirrorX((c, side) => wallText(c, p, p.car.wall.tail(0.4, 0.84), side > 0 ? 'KERKENEZ' : 'TOFAN', 0.034, 'chrome', { side, weight: 0.18 })),
});

export default carDef(manifest, spec(false), {
  drive: 'rear', plateOf: () => PLATE, sound: { engine: 'i4', horn: 'car' }, livery: (livery) => spec(livery === 'bayram'),
  physics: { mass: 1060, power: 58, topSpeedKmh: 150, gears: [3.67, 2.1, 1.36, 1, 0.87], redlineRpm: 6000, grip: 0.85, drift: 0.4, suspension: { hz: 1.25, damping: 0.36, travel: 0.19 } },
});
