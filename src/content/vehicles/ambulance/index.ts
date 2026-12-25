/**
 * Ambulance on a high-roofed van: yellow flank, red stripes, blue light bar and strobes, and a patient compartment with
 * stretcher, attendant seat, cabinets and monitor behind the partition. The tailgate is the loading door.
 */
import type { ModelBuilderApi, SeatDef, VehicleDef } from '@contracts';
import { carDef, carSeat, lettering, onRoof, onSurface, sideStrip, sirenBar, vanShape, wallText, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const YELLOW = '#ffc400', RED = '#c9171f';
const LENGTH = 5.9, WIDTH = 2.02;
const shape = vanShape({ length: LENGTH, width: WIDTH, height: 2.62, wheelbase: 3.55, frontOverhang: 0.98, wheel: { radius: 0.35, width: 0.225 } });
const FLOOR = 0.62;

const plate = (seed: number): string => `34 ASH ${112 + (Math.abs(seed * 11) % 80)}`;

/** Wheeled stretcher with mattress, pillow and belts, head towards the cab. */
function stretcher(b: ModelBuilderApi): void {
  const x = -0.3, z = 1.45, top = 1.0;
  b.mat('steel').ao(0.9);
  for (const side of [-0.27, 0.27]) {
    b.tube([[x + side, top, z - 0.92], [x + side, top, z + 0.92]], 0.022, { segments: 6 });
    for (const [a, c] of [[-0.7, 0.55], [0.7, -0.55]] as const) b.tube([[x + side, top - 0.02, z + a], [x + side, FLOOR + 0.12, z + c]], 0.018, { segments: 5 });
  }
  for (const a of [-0.6, 0.6]) b.mat('rubber').at({ x, y: FLOOR + 0.02, z: z + a, rz: Math.PI / 2 }, (c) => c.cylinder(0.07, 0.62, { y: -0.31, segments: 8 }));
  b.mat('fabric', '#e8641c').box(0.55, 0.09, 1.72, { x, y: top, z, bevel: 0.035 });
  b.mat('fabric', '#f4f5f2').box(0.4, 0.1, 0.34, { x, y: top + 0.08, z: z - 0.64, bevel: 0.045 });
  b.mat('fabric', '#2f6fb3').box(0.57, 0.06, 0.85, { x, y: top + 0.06, z: z + 0.3, bevel: 0.025 });
  b.mat('black');
  for (const a of [-0.05, 0.5]) b.box(0.59, 0.012, 0.07, { x, y: top + 0.117, z: z + a });
}

/** Partition, stretcher, cabinets, bench seat, oxygen, drip and monitor. */
function compartment(b: ModelBuilderApi): void {
  if (!b.detail) return;
  const half = WIDTH / 2 - 0.16;
  b.mat('plastic', '#dfe3e4').ao(0.8).box(half * 2, 0.95, 0.04, { y: FLOOR - 0.2, z: -0.22 });
  b.mirrorX((c) => c.box(0.34, 1.05, 0.04, { x: half - 0.17, y: FLOOR + 0.75, z: -0.22 }));
  b.mat('plastic', '#9aa3a8').ao(0.6).box(half * 2, 0.04, 2.95, { y: FLOOR - 0.04, z: 1.35 });
  stretcher(b);
  // Cabinets along the right wall, above and below a worktop.
  b.mat('plastic', '#eceeed').ao(0.8).box(0.26, 0.42, 2.0, { x: half - 0.13, y: FLOOR, z: 1.1, bevel: 0.02 }).box(0.24, 0.36, 2.1, { x: half - 0.1, y: 1.84, z: 1.15, bevel: 0.02 });
  b.mat('plastic', '#3d7fc0');
  for (let i = 0; i < 4; i++) b.box(0.012, 0.28, 0.46, { x: half - 0.225, y: 1.88, z: 0.37 + i * 0.52 });
  b.mat('plastic', '#e8641c').box(0.18, 0.24, 0.32, { x: half - 0.14, y: FLOOR + 0.43, z: 0.45, bevel: 0.025 });
  b.mat('led-amber').box(0.004, 0.11, 0.17, { x: half - 0.232, y: FLOOR + 0.52, z: 0.45 });
  // Oxygen bottles, drip rail and bag.
  for (const z of [2.3, 2.47]) b.mat('metal-painted', '#2c8a4b').cylinder(0.065, 0.7, { x: half - 0.1, y: FLOOR + 0.45, z, segments: 10 }).mat('steel').cylinder(0.022, 0.09, { x: half - 0.1, y: FLOOR + 1.15, z, segments: 6 });
  b.mat('steel').tube([[-0.15, 2.3, 0.2], [-0.15, 2.3, 2.3]], 0.014, { segments: 5 }).tube([[-0.15, 2.3, 0.7], [-0.15, 2.05, 0.7]], 0.004, { segments: 3 });
  b.mat('glass-lit', '#e8f0f4').box(0.1, 0.18, 0.03, { x: -0.15, y: 1.88, z: 0.7, bevel: 0.012 });
  b.mat('glass-lit', '#f4f6f8').box(0.5, 0.02, 1.4, { y: 2.38, z: 1.2 });
  // Attendant seat beside the stretcher.
  b.at(0.42, 1.0, 1.25, (c) => carSeat(c.mat('fabric', '#2d4d6e').ao(0.9), 'chair', 0.36));
  b.at(0.42, 1.0, 2.0, (c) => carSeat(c.mat('fabric', '#2d4d6e').ao(0.9), 'chair', 0.36));
}

/** Lettering lying on the bonnet, mirrored so that it reads in the mirror of the car ahead. */
function bonnetText(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const z = -2.42, deck = p.car.deck, slope = Math.atan2(deck.height(0, z + 0.1) - deck.height(0, z - 0.1), 0.2);
  b.at({ y: deck.height(0, z) + 0.014, z, rx: -slope }, (c) => c.at({ z: -0.08, rx: Math.PI / 2, s: [-1, 1, 1] }, (d) => lettering(d.mat('metal-painted', RED), 'AMBULANS', 0.16, { align: 'centre', weight: 0.2 })));
}

/** Lettering above the belt, where the wall of the kit ends and the skin belongs to the greenhouse: on a flank at (z, y) or on the tail at y. */
function highText(b: ModelBuilderApi, p: Panels, at: { z: number } | 'tail', y: number, text: string, height: number, side = 1): void {
  if (!b.detail) return;
  const s = p.car.glass, length = s.plan.length;
  let x = 0, z = 0, best = Infinity;
  for (let i = 0; i <= 160; i++) for (let k = 0; k <= 60; k++) {
    const [px, py, pz] = s.at((length * i) / 160, k / 60);
    // How far the point is from the middle of the word, whose ends must also clear the skin.
    const off = at === 'tail' ? Math.abs(py - y - height / 2) + (Math.abs(px) < 0.45 ? 0 : 9) - pz * 0.01 : Math.hypot(py - y - height / 2, pz - at.z) + (Math.abs(px) > 0.5 ? 0 : 9);
    if (off < best) [best, x, z] = [off, Math.abs(px), pz];
  }
  const draw = (c: ModelBuilderApi): void => void lettering(c.mat('plastic', RED), text, height, { align: 'centre', weight: 0.21 });
  // Letters face -Z by themselves; turned to the back or to a side.
  if (at === 'tail') b.at({ y, z: z + 0.03, ry: Math.PI }, draw);
  else b.at({ x: side * (x + 0.022), y, z: at.z, ry: -side * (Math.PI / 2) }, draw);
}

/** A heartbeat line on the sliding door, the sign of the service: no protected emblem. Flat strokes just off the flank. */
function pulse(b: ModelBuilderApi, p: Panels, z: number, y: number): void {
  if (!b.detail) return;
  const [u, v] = p.car.wall.side(z, y), [x] = p.car.wall.at(u, v);
  const line: readonly [number, number][] = [[-0.34, 0], [-0.14, 0], [-0.08, 0.14], [0.01, -0.13], [0.08, 0.07], [0.13, 0], [0.34, 0]];
  b.mat('plastic', RED);
  line.slice(1).forEach(([z1, y1], i) => {
    const [z0, y0] = line[i]!, dz = z1 - z0, dy = y1 - y0;
    b.at({ x: x + 0.02, y: y + (y0 + y1) / 2, z: z + (z0 + z1) / 2, rx: -Math.atan2(dy, dz) }, (c) => c.box(0.008, 0.026, Math.hypot(dz, dy) + 0.012, { y: -0.013 }));
  });
}

const spec: CarSpec = {
  shape,
  doors: 1,
  panels: { rear: 'hatch', bootSill: 0.66, bootWidth: 0.8, glassBand: [0.08, 0.72], glassEnd: [1.2, 1.16], glassSplits: [0.62], doorLean: 0.02, pillars: [0.1, 0.13], archTrim: ['black', 0.05], cladding: ['black', 0.14], trim: '#cfd3d4' },
  wheels: { rim: 'cover', rimSize: 0.62, color: '#c4c7ca' },
  head: [{ shape: [[0.56, 0.74], [0.58, 0.9], [0.86, 0.99], [1.12, 1.03], [1.15, 0.94], [0.98, 0.76]], round: 0.03, look: 'reflector', count: 2, indicator: 0.2 }],
  tail: [{ shape: [[0.9, 1.2], [0.9, 1.5], [1.05, 1.5], [1.05, 1.2]], round: 0.02, look: 'plain', indicator: 0 }],
  grilles: [
    { shape: [[0, 0.75], [0.44, 0.75], [0.47, 0.92], [0, 0.94]], look: 'slats', count: 3 },
    { shape: [[0, 0.36], [0.62, 0.36], [0.7, 0.52], [0, 0.54]], look: 'slats', count: 3 },
  ],
  mirror: 'van', mirrorPaint: 'black', aerial: null,
  plates: { front: 0.6, rear: 0.78, rearOnBoot: true },
  exhaust: { x: -0.62, y: 0.3, r: 0.028 },
  cabin: { rows: 1, look: { dash: '#35373a', seat: '#2d4d6e' } },
  extra: (b, p) => {
    compartment(b);
    for (const side of [1, -1]) highText(b, p, { z: 2.1 }, 1.72, 'AMBULANS', 0.2, side);
    onRoof(b, p, 0, -1.0, (c) => sirenBar(c, 1.45, ['led-blue', 'led-blue']), -0.03);
    onRoof(b, p, 0, 0.7, (c) => c.mat('plastic', '#e4e6e5').box(1.1, 0.14, 1.2, { y: -0.02, bevel: 0.05 }), -0.02);
    // Strobes at the upper corners of the tail and in the grille.
    b.mirrorX((c) => c.mat('led-blue').box(0.2, 0.07, 0.04, { x: 0.62, y: 2.43, z: LENGTH / 2 - 0.085 }));
    // Tail lamps and rear indicators in upright housings at the corners.
    if (b.lod < 2) b.mirrorX((c) => {
      const [u, v] = p.car.wall.tail(0.9, 1.0);
      onSurface(c, p.car.wall, u, v, (d) => d.mat('taillight', '#c4150e').box(0.11, 0.24, 0.025, { z: -0.008 }).mat('indicator', '#d9812a').box(0.11, 0.09, 0.025, { y: -0.1, z: -0.008 }), 0.004);
    });
    if (!b.detail) return;
    b.mirrorX((c) => {
      const [u, v] = p.car.wall.nose(0.2, 0.66);
      onSurface(c, p.car.wall, u, v, (d) => d.mat('led-blue').box(0.1, 0.03, 0.012, { z: -0.004 }), 0.004);
    });
  },
  bonnetExtra: bonnetText,
  bootExtra: (b, p) => {
    if (!b.detail) return;
    highText(b, p, 'tail', 2.36, 'AMBULANS', 0.11);
    const rear = (y: number, text: string, height: number, tint: string): void => {
      const [u, v] = p.car.wall.tail(0, y);
      onSurface(b, p.car.wall, u, v, (c) => lettering(c.mat('metal-painted', tint), text, height, { align: 'centre', weight: 0.2 }), 0.008);
    };
    rear(0.94, 'ACİL 112', 0.11, '#1d3f7a');
  },
  decor: (b, p, side) => {
    sideStrip(b, p, -1.46, 1.2, 0.9, `plastic${YELLOW}`, 0.4, 0.004);
    sideStrip(b, p, 2.06, 2.88, 0.9, `plastic${YELLOW}`, 0.4, 0.004);
    sideStrip(b, p, -1.86, 2.86, 1.14, `plastic${RED}`, 0.07, 0.004);
    wallText(b, p, p.car.wall.side(-0.72, 0.86), '112', 0.2, `plastic${RED}`, { side, weight: 0.22 });
    pulse(b, p, 0.55, 0.9);
  },
};

const seat = (id: string, x: number, y: number, z: number): SeatDef => ({ id, role: 'passenger', position: [x, y, z], entry: [0, 0, LENGTH / 2 + 0.6], door: 'boot', pose: 'sit-ride' });
const base: VehicleDef & { seats: readonly SeatDef[] } = carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'diesel', horn: 'car', siren: 'ambulance' }, physics: { mass: 3300, power: 120, topSpeedKmh: 160, grip: 0.9 }, plateOf: plate,
});

base.seats = [...base.seats, seat('attendant', 0.42, 1.0, 1.25), seat('rear.r', 0.42, 1.0, 2.0)];

export default base;
