/** Big high-roof panel van: a normal van body with the tall roof shell on top, sliding door and two rear doors. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import { carDef, onSurface, seam, sideStrip, vanShape, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Top of the high roof; the drawn body ends at the height of a low one. */
const TOP = 2.7;

const shape = vanShape({ length: 5.53, width: 2.06, height: 2.3, wheelbase: 3.3, frontOverhang: 1.02, wheel: { radius: 0.356, width: 0.235 }, clearance: 0.23 });

/** The high roof: it starts above the cab with a slope and ends over the rear doors. */
function highRoof(b: ModelBuilderApi, p: Panels): void {
  const { header, roofEnd } = p.car.shape.cabin, start = header + 0.02;
  // [z, half width at the foot, top]; a top of 0 closes the shell onto the roof.
  const rows: ReadonlyArray<readonly [number, number, number]> = [
    [start, 0.68, 0], [start + 0.2, 0.74, TOP - 0.2], [start + 0.48, 0.775, TOP - 0.04], [start + 1.0, 0.8, TOP],
    [1.2, 0.81, TOP + 0.01], [roofEnd - 0.35, 0.805, TOP - 0.01], [roofEnd - 0.04, 0.79, TOP - 0.07], [roofEnd + 0.01, 0.775, 0],
  ];
  const sections = (b.lod === 2 ? [rows[0]!, rows[2]!, rows[5]!, rows[7]!] : rows).map(([z, w, top]) => {
    const y = p.car.roof.height(w, z) - (top ? 0.08 : 0.03), high = top || p.car.roof.height(0, z) + 0.012, rise = Math.max(0.012, high - y);
    const outline: Vec2[] = [[0, y], [w, y], [w * 0.985, y + rise * 0.55], [w * 0.93, y + rise * 0.86], [w * 0.77, y + rise * 0.985], [0, y + rise]];
    return { z, outline };
  });
  b.mat('paint').ao(1).loft(sections, { mirror: true, between: 1, around: b.lod === 0 ? 2 : 1 });
  if (!b.detail) return;
  b.mirrorX((c) => {
    // Drip rail above the doors and the pressed ribs of the roof.
    c.mat('black').ao(0.7).box(0.014, 0.014, roofEnd - start - 1.1, { x: 0.808, y: 2.31, z: (roofEnd + start + 0.9) / 2 });
    for (const x of [0.2, 0.48]) c.mat('paint').ao(0.85).box(0.07, 0.02, 2.4, { x, y: TOP - 0.008, z: 0.95, skip: 'b' });
  });
  b.mat('plastic', '#d9dbda').ao(1).box(0.42, 0.06, 0.42, { y: TOP - 0.005, z: -0.1 });
}

function slidingDoor(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const { wall } = p.car, z0 = p.plan.doors[1]! + 0.06, z1 = z0 + 1.22;
  seam(b, wall, ([[z0, 2.02], [z0, 0.55], [z1, 0.55], [z1, 2.02], [z0, 2.02]] as Vec2[]).map(([z, y]) => wall.side(z, y)));
  sideStrip(b, p, z1 + 0.02, 2.5, 1.06, 'plastic#1d1e20', 0.035, 0.007);
  onSurface(b, wall, ...wall.side(z1 - 0.12, 0.98), (c) => c.mat('black').box(0.15, 0.05, 0.024, { y: -0.025, bevel: 0.007 }));
}

/** Split, hinges and handle of the two rear doors, step bumper and the lamp above them. */
function rearDoors(b: ModelBuilderApi, p: Panels): void {
  const { wall } = p.car;
  if (!b.detail) return;
  seam(b, wall, [0.6, 0.75, 0.9, 1.04].map((y) => wall.tail(0, y)), { closed: false });
  onSurface(b, wall, ...wall.tail(0.1, 0.92), (c) => c.mat('black').box(0.13, 0.045, 0.024, { y: -0.022, bevel: 0.007 }));
  b.mirrorX((c) => {
    for (const y of [0.68, 0.99]) onSurface(c, wall, ...wall.tail(0.68, y), (d) => d.mat('black').box(0.07, 0.11, 0.022, { y: -0.055 }));
  });
}

const spec: CarSpec = {
  shape,
  doors: 1,
  panels: { rear: 'hatch', blind: 'all', bootSill: 0.55, bootWidth: 0.76, glassBand: [0.05, 0.8], doorLean: 0.02, pillars: [0.1, 0.13], archTrim: ['black', 0.09], cladding: ['black', 0.2], trim: '#55585c' },
  wheels: { rim: 'steel', rimSize: 0.62, color: '#b9bdc0' },
  head: [{ shape: [[0.58, 0.72], [0.66, 0.9], [0.92, 1.0], [1.14, 1.02], [1.18, 0.92], [1.02, 0.76], [0.84, 0.7]], round: 0.03, look: 'reflector', count: 2, indicator: 0.2, bowl: 'chrome' }],
  tail: [{ shape: [[0.8, 0.62], [0.8, 1.02], [0.94, 1.02], [0.94, 0.62]], round: 0.025, look: 'slats', count: 3, indicator: 0.25, reverse: 0.2, frame: 'black' }],
  grilles: [
    { shape: [[0, 0.68], [0.46, 0.68], [0.55, 0.92], [0, 0.94]], look: 'slats', count: 4, barTint: '#34373b', frame: 'chrome', frameWidth: 0.018 },
    { shape: [[0, 0.38], [0.55, 0.38], [0.66, 0.56], [0, 0.57]], look: 'slats', count: 3 },
    { shape: [[0.74, 0.4], [0.94, 0.42], [0.96, 0.53], [0.76, 0.54]], look: 'closed' },
  ],
  seams: { front: [[1.14, 0.84]], rear: [[0.94, 0.62]] },
  badge: { shape: 'diamond', front: 0.99, rear: 0.97, size: 0.05, color: '#14396e' },
  mirror: 'van', mirrorPaint: 'black', aerial: 'whip',
  plates: { front: 0.52, rear: 0.74, rearOnBoot: true },
  exhaust: { x: -0.66, y: 0.29, r: 0.03 },
  cabin: { rows: 1, look: { dash: '#35373a', seat: '#2f3338' } },
  extra: (b, p) => {
    highRoof(b, p);
    slidingDoor(b, p);
    if (b.detail) b.mat('metal-painted', '#8a8d90').ao(0.6).box(1.75, 1.5, 0.025, { y: 0.5, z: p.plan.doors[1]! + 0.03 });
  },
  bootExtra: (b, p) => rearDoors(b, p),
  // Rubbing strip along doors and load box.
  decor: (b, p) => sideStrip(b, p, -1.35, 2.55, 0.74, 'plastic#1d1e20', 0.09, 0.012),
};

export default carDef(manifest, spec, { drive: 'rear', sound: { engine: 'diesel', horn: 'car' }, physics: { mass: 2200, power: 96, topSpeedKmh: 165 } });
