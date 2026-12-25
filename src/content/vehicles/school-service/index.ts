/** White school service van: passenger glass all round, yellow "school vehicle" boards and a stop sign that can swing out. */
import type { ModelBuilderApi, VehicleDef, VehicleManifest, Vec3 } from '@contracts';
import { carDef, lettering, onRoof, onSurface, seam, vanShape, wallText, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const shape = vanShape({ length: 5.65, width: 2.0, height: 2.4, wheelbase: 3.4, frontOverhang: 0.97, wheel: { radius: 0.35, width: 0.225 } });

const SCHOOL = 'OKUL TAŞITI', YELLOW = '#f6c618';

/** Yellow board with black capitals, facing -Z, origin in the middle of its lower edge. */
function board(b: ModelBuilderApi, text: string, w: number, h: number): void {
  b.mat('plastic', YELLOW).ao(1).box(w, h, 0.025, { bevel: b.detail ? 0.008 : 0 });
  if (b.detail) b.at({ y: h * 0.2, z: -0.0145 }, (c) => lettering(c.mat('black'), text, h * 0.6, { align: 'centre', weight: 0.18 }));
}

/** Octagonal stop sign folded against the left flank; the node turns about its front edge. */
function stopSign(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const z = -0.6, y = 1.08, r = 0.23, [u, v] = p.car.wall.side(z, y), x = -p.car.wall.at(u, v)[0] - 0.035;
  const octagon = (c: ModelBuilderApi, size: number, thick: number, lift: number): void => void c.at({ x: x - lift, y, z, rz: Math.PI / 2 }, (d) => d.at({ ry: Math.PI / 8 }, (e) => e.cylinder(size, thick, { segments: 8 })));
  const pivot: Vec3 = [x, y, z - r];
  const draw = (c: ModelBuilderApi): void => {
    octagon(c.mat('plastic', '#f4f4f2').ao(1), r, 0.012, 0);
    octagon(c.mat('plastic', '#c3121c'), r * 0.9, 0.006, 0.012);
    if (c.detail) c.at({ x: x - 0.0195, y: y - 0.055, z, ry: Math.PI / 2 }, (d) => lettering(d.mat('plastic', '#f4f4f2'), 'DUR', 0.11, { align: 'centre', weight: 0.2 }));
  };
  if (b.detail) b.node('stop-sign', pivot, (c) => c.at(-pivot[0], -pivot[1], -pivot[2], draw));
  else draw(b);
}

const spec: CarSpec = {
  shape,
  doors: 1,
  panels: { rear: 'hatch', bootSill: 0.52, bootWidth: 0.82, glassBand: [0.05, 0.8], glassEnd: [2.62, 2.6], glassSplits: [1.1, 1.85], doorLean: 0.02, pillars: [0.1, 0.13], archTrim: ['black', 0.05], cladding: ['black', 0.17], trim: '#2a2c2f' },
  wheels: { rim: 'steel', rimSize: 0.62, color: '#c4c7ca' },
  head: [{ shape: [[0.6, 0.68], [0.6, 0.86], [0.8, 0.93], [1.04, 0.98], [1.15, 0.95], [1.07, 0.76], [0.9, 0.67]], round: 0.03, look: 'projector', count: 2, indicator: 0.2, bowl: 'chrome' }],
  tail: [{ shape: [[0.86, 0.72], [0.86, 1.05], [1.02, 1.05], [1.02, 0.72]], round: 0.025, look: 'slats', count: 3, indicator: 0 }],
  grilles: [
    { shape: [[0, 0.68], [0.54, 0.68], [0.54, 0.84], [0, 0.86]], look: 'slats', count: 4 },
    { shape: [[0, 0.36], [0.62, 0.36], [0.7, 0.5], [0, 0.52]], look: 'slats', count: 3 },
  ],
  badge: { shape: 'bars', front: 0.77, rear: 0.96, size: 0.05 },
  mirror: 'van', mirrorPaint: 'black', aerial: null,
  plates: { front: 0.58, rear: 0.72, rearOnBoot: true, series: 'S' },
  exhaust: { x: -0.62, y: 0.3, r: 0.028 },
  cabin: { rows: 3, look: { dash: '#3a3b3d', seat: '#2d4270', style: 'modern' } },
  extra: (b, p) => {
    const { wall } = p.car;
    // Illuminated sign on the roof, readable from both sides.
    onRoof(b, p, 0, -1.0, (c) => {
      for (const ry of [0, Math.PI]) c.at({ ry }, (d) => d.at({ y: 0.05, z: -0.02 }, (e) => board(e, SCHOOL, 1.05, 0.17)));
    }, -0.02);
    onSurface(b, wall, ...wall.tail(0, 0.95), (c) => c.at({ y: -0.09, z: -0.012 }, (d) => board(d, SCHOOL, 1.15, 0.18)), 0.004);
    // Red stop lamp the driver lights while children get off.
    onSurface(b, wall, ...wall.tail(0.62, 2.3), (c) => {
      c.mat('black').ao(1).box(0.3, 0.14, 0.03, { y: -0.07 });
      if (c.detail) c.at({ y: -0.04, z: -0.0165 }, (d) => lettering(d.mat('led-red'), 'DUR', 0.08, { align: 'centre', weight: 0.2 }));
    }, 0.02);
    // Sliding door on the kerb side.
    seam(b, wall, [[0.05, 1.05], [0.05, 0.42], [1.1, 0.42], [1.1, 1.05]].map(([z, y]) => wall.side(z!, y!)));
    stopSign(b, p);
  },
  decor: (b, p, side) => {
    wallText(b, p, p.car.wall.side(0.72, 0.86), SCHOOL, 0.15, `plastic#1b1d20`, { side, weight: 0.19 });
  },
};

export default carDef(manifest, spec, { drive: 'rear', sound: { engine: 'diesel', horn: 'melody' } });
