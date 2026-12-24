/** Small delivery van: short nose, tall blind box, sliding door on the kerb side and three shop liveries. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import { carDef, lettering, letteringWidth, onSurface, seam, sideStrip, skin, vanShape, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const LIVERIES = ['plain', 'bakery', 'cargo', 'florist'] as const;
export type Livery = (typeof LIVERIES)[number];

const shape = vanShape(
  { length: 4.16, width: 1.76, height: 1.8, wheelbase: 2.49, frontOverhang: 0.87, wheel: { radius: 0.308, width: 0.195 }, clearance: 0.2 },
);

/** Black groove the sliding door runs in, and the outline of the door itself (right side only). */
function slidingDoor(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const { wall } = p.car, z0 = p.plan.doors[1]! + 0.05, z1 = z0 + 0.72;
  seam(b, wall, ([[z0, 1.6], [z0, 0.46], [z1, 0.46], [z1, 1.6], [z0, 1.6]] as Vec2[]).map(([z, y]) => wall.side(z, y)));
  sideStrip(b, p, z1 + 0.01, 1.9, 1.0, 'plastic#1d1e20', 0.028, 0.006);
  onSurface(b, wall, ...wall.side(z1 - 0.1, 0.95), (c) => c.mat('black').box(0.13, 0.04, 0.02, { y: -0.02, bevel: 0.006 }));
}

/** Two rear doors instead of one tailgate: the split between them and their handles. */
function rearDoors(b: ModelBuilderApi, p: Panels): void {
  const { wall } = p.car;
  if (!b.detail) return;
  seam(b, wall, [0.5, 0.7, 0.9, 1.05].map((y) => wall.tail(0, y)), { closed: false });
  onSurface(b, wall, ...wall.tail(0.09, 0.95), (c) => c.mat('black').box(0.1, 0.035, 0.02, { y: -0.018, bevel: 0.006 }));
}

/**
 * The blind side is two surfaces: the painted wall up to the window line and, above it, the sheet in place of the panes,
 * which belongs to the glasshouse.
 */
const faceAt = (p: Panels, z: number, y: number): Panels['car']['wall'] | Panels['car']['glass'] => (y < p.car.deck.height(p.car.shape.width / 2, z) ? p.car.wall : p.car.glass);

/**
 * A line of capitals on one flank, centred at (z, y). The letters lie in one plane, tilted like the sheet between their
 * foot and head, and are lifted until the bulge of the sheet no longer cuts them.
 */
function sideText(b: ModelBuilderApi, p: Panels, side: 1 | -1, text: string, z: number, y: number, h: number, color: string, weight: number): void {
  const x = (zz: number, yy: number): number => {
    const face = faceAt(p, zz, yy);
    return face.at(...face.side(zz, yy))[0];
  };
  const half = letteringWidth(text, h) / 2, foot = y - h / 2, lean = (x(z, foot) - x(z, foot + h)) / h;
  let out = 0;
  for (const dz of [-half, -half / 2, 0, half / 2, half]) for (const t of [0, 0.25, 0.5, 0.75, 1]) out = Math.max(out, x(z + dz, foot + h * t) + lean * h * t);
  b.at({ x: side * (out + 0.009), y: foot, z, ry: (-side * Math.PI) / 2 }, (c) => c.at({ rx: Math.atan(lean) }, (d) => lettering(d.mat('plastic', color).ao(1), text, h, { align: 'centre', weight })));
}

/** A flat round thing on the flank: petals, rings, dots. */
function dot(b: ModelBuilderApi, p: Panels, z: number, y: number, r: number, color: string, lift = 0.008, segments = 10): void {
  const face = faceAt(p, z, y);
  onSurface(b, face, ...face.side(z, y), (c) => c.at({ rx: -Math.PI / 2 }, (d) => d.mat('plastic', color).cylinder(r, 0.004, { segments })), lift);
}

function flower(b: ModelBuilderApi, p: Panels, z: number, y: number, r: number, color: string): void {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    dot(b, p, z + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.62, color, 0.007, 8);
  }
  dot(b, p, z, y, r * 0.6, '#f2b705', 0.011);
}

/** Pictures on a blind side; the caller mirrors them. */
function shopSide(b: ModelBuilderApi, p: Panels, livery: Livery): void {
  const band = (z0: number, z1: number, y0: number, y1: number, color: string, lift = 0.004): void => {
    const face = faceAt(p, z0, y0), loop = ([[z0, y0], [z1, y0], [z1, y1], [z0, y1]] as Vec2[]).map(([z, y]) => face.side(z, y));
    skin(b.mat('plastic', color).ao(1), face, loop, { offset: lift, step: 0.2 });
  };
  if (livery === 'bakery') {
    band(0.66, 1.74, 0.82, 0.93, '#c9761b');
    // A simit with its sesame at each end of the name.
    for (const z of [0.69, 1.73]) onSurface(b, p.car.glass, ...p.car.glass.side(z, 1.3), (c) => c.at({ rx: -Math.PI / 2 }, (d) => {
      d.mat('plastic', '#a95a17').torus(0.065, 0.026, { segments: 14 });
      if (d.detail) d.mat('plastic', '#f3dfae').ring(9, 0.065, (e) => e.box(0.008, 0.004, 0.016, { y: 0.048 }));
    }), 0.006);
  } else if (livery === 'cargo') {
    band(0.62, 1.98, 1.04, 1.1, '#e8720c');
    band(0.62, 1.98, 0.96, 1.015, '#16335c');
    // Speed lines in front of a little parcel with wings of tape.
    for (const [z, y, len] of [[0.68, 0.84, 0.24], [0.62, 0.77, 0.3], [0.7, 0.7, 0.2]] as const) band(z, z + len, y, y + 0.025, '#e8720c', 0.006);
    band(0.98, 1.2, 0.68, 0.87, '#b98a52', 0.006);
    band(1.07, 1.11, 0.68, 0.87, '#e8720c', 0.009);
  } else if (livery === 'florist') {
    sideStrip(b, p, 0.62, 1.95, 0.84, 'plastic#3d8a44', 0.022, 0.006);
    for (const [z, y, r, color] of [[0.72, 0.9, 0.055, '#e2558f'], [0.92, 0.98, 0.04, '#ffffff'], [1.06, 0.89, 0.05, '#d83a4a'], [1.82, 1.58, 0.045, '#e2558f'], [1.76, 0.95, 0.06, '#8d5ac0']] as const) flower(b, p, z, y, r, color);
    for (const [z, y] of [[0.82, 0.86], [1.0, 0.86], [1.68, 0.87], [1.88, 0.9]] as const) dot(b, p, z, y, 0.028, '#4e9a3f', 0.006, 6);
  }
}

/** The shop's name; written for each side on its own so that it reads from both. */
const NAMES: Record<Livery, ReadonlyArray<readonly [text: string, z: number, y: number, height: number, color: string]>> = {
  plain: [],
  bakery: [['MAHALLE', 1.2, 1.47, 0.12, '#7a3b12'], ['FIRINI', 1.2, 1.27, 0.19, '#b8440f'], ['SİMİT - EKMEK', 1.2, 0.875, 0.064, '#fff4dc']],
  cargo: [['UÇAN KOLİ', 1.25, 1.4, 0.15, '#16335c'], ['KARGO', 1.25, 1.21, 0.11, '#e8720c']],
  florist: [['PAPATYA', 1.24, 1.42, 0.16, '#2f6b35'], ['ÇİÇEKÇİLİK', 1.22, 1.21, 0.095, '#b0306a']],
};

function shopNames(b: ModelBuilderApi, p: Panels, livery: Livery, side: 1 | -1): void {
  for (const [text, z, y, h, color] of NAMES[livery]) sideText(b, p, side, text, z, y, h, color, h > 0.15 ? 0.2 : 0.17);
}

const spec = (livery: Livery): CarSpec => ({
  shape,
  doors: 1,
  panels: { rear: 'hatch', blind: 'all', bootSill: 0.5, bootWidth: 0.62, glassBand: [0.05, 0.85], doorLean: 0.02, pillars: [0.09, 0.12], archTrim: ['black', 0.07], cladding: ['black', 0.17], trim: '#55585c' },
  wheels: { rim: 'steel', rimSize: 0.64, color: '#c4c7ca' },
  head: [{ shape: [[0.56, 0.74], [0.58, 0.86], [0.82, 0.96], [1.0, 1.0], [1.05, 0.94], [0.92, 0.8], [0.76, 0.73]], round: 0.025, look: 'reflector', count: 2, indicator: 0.2, bowl: 'chrome' }],
  tail: [{ shape: [[0.65, 0.62], [0.65, 1.0], [0.79, 1.0], [0.79, 0.62]], round: 0.025, look: 'slats', count: 3, indicator: 0.25, reverse: 0.2, frame: 'black' }],
  grilles: [
    { shape: [[0, 0.73], [0.42, 0.73], [0.47, 0.85], [0, 0.87]], look: 'mesh', count: 7, frame: 'chrome' },
    { shape: [[0, 0.36], [0.46, 0.36], [0.58, 0.55], [0.44, 0.62], [0, 0.62]], look: 'cells', count: 6 },
    { shape: [[0.68, 0.38], [0.84, 0.4], [0.86, 0.5], [0.7, 0.5]], look: 'closed' },
  ],
  seams: { front: [[1.0, 0.8]], rear: [[0.79, 0.62]] },
  badge: { shape: 'diamond', front: 0.93, rear: 0.94, size: 0.045, color: '#14396e' },
  mirror: 'van', mirrorPaint: 'black', aerial: 'whip',
  plates: { front: 0.5, rear: 0.68, rearOnBoot: true },
  exhaust: { x: -0.55, y: 0.27, r: 0.026 },
  cabin: { rows: 1, look: { dash: '#35373a', seat: '#2f3338' } },
  extra: (b, p) => {
    slidingDoor(b, p);
    if (b.lod < 2) b.mirrorX((c) => shopSide(c, p, livery));
    if (b.lod === 0) for (const side of [1, -1] as const) shopNames(b, p, livery, side);
    // Bulkhead between the seats and the load.
    if (b.detail) b.mat('metal-painted', '#8a8d90').ao(0.6).box(1.5, 0.95, 0.025, { y: 0.45, z: p.plan.doors[1]! + 0.02 });
  },
  bootExtra: (b, p) => rearDoors(b, p),
});

const liveryOf = (name: string | undefined, seed: number): Livery => (LIVERIES as readonly string[]).includes(name ?? '') ? (name as Livery) : LIVERIES[Math.abs(seed) % LIVERIES.length]!;

export default carDef(manifest, spec('plain'), {
  drive: 'front', sound: { engine: 'diesel', horn: 'car' }, physics: { mass: 1280, power: 70, topSpeedKmh: 170 },
  livery: (name, seed) => spec(liveryOf(name, seed)),
});
