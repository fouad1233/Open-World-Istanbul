import { carDef, onRoof, seam, sideStrip, taxiSign, vanShape, wallText, type CarSpec } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const LINES = ['TAKSİM - KADIKÖY', 'BEŞİKTAŞ - TAKSİM', 'BOSTANCI - TAKSİM', 'KADIKÖY - BOSTANCI', 'TARLABAŞI - AKSARAY'];
const line = (seed: number): string => LINES[Math.abs(seed) % LINES.length]!;

const shape = vanShape({ length: 5.65, width: 2.0, height: 2.4, wheelbase: 3.4, frontOverhang: 0.97, wheel: { radius: 0.35, width: 0.225 } });

const spec = (seed: number): CarSpec => ({
  shape,
  doors: 1,
  panels: { rear: 'hatch', bootSill: 0.52, bootWidth: 0.82, glassBand: [0.05, 0.8], glassEnd: [2.62, 2.6], glassSplits: [1.1, 1.85], doorLean: 0.02, pillars: [0.1, 0.13], archTrim: ['black', 0.05], cladding: ['black', 0.17], trim: '#6a675f' },
  wheels: { rim: 'steel', rimSize: 0.62, color: '#c4c7ca' },
  head: [{ shape: [[0.6, 0.68], [0.6, 0.86], [0.8, 0.93], [1.04, 0.98], [1.15, 0.95], [1.07, 0.76], [0.9, 0.67]], round: 0.03, look: 'reflector', count: 2, indicator: 0.2, bowl: 'chrome' }],
  tail: [{ shape: [[0.86, 0.72], [0.86, 1.05], [1.02, 1.05], [1.02, 0.72]], round: 0.025, look: 'slats', count: 3, indicator: 0 }],
  grilles: [
    { shape: [[0, 0.68], [0.54, 0.68], [0.54, 0.84], [0, 0.86]], look: 'bars', count: 4, barTint: '#2a2c2f' },
    { shape: [[0, 0.36], [0.62, 0.36], [0.7, 0.5], [0, 0.52]], look: 'slats', count: 3 },
  ],
  badge: { shape: 'bars', front: 0.77, rear: 0.96, size: 0.05 },
  mirror: 'van', mirrorPaint: 'black', aerial: null,
  plates: { front: 0.56, rear: 0.7, rearOnBoot: true, series: 'M' },
  exhaust: { x: -0.62, y: 0.3, r: 0.028 },
  cabin: { rows: 4, look: { dash: '#3a3b3d', seat: '#4b3a34', style: 'modern' } },
  extra: (b, p) => {
    const { wall } = p.car;
    onRoof(b, p, 0, -1.02, (c) => taxiSign(c, 'DOLMUŞ', '#f5b400', 0.8), -0.03);
    // Sliding door on the kerb side.
    seam(b, wall, [[0.05, 1.05], [0.05, 0.42], [1.1, 0.42], [1.1, 1.05]].map(([z, y]) => wall.side(z!, y!)));
  },
  decor: (b, p, side) => {
    sideStrip(b, p, -1.35, 1.1, 0.42, 'black', 0.05, 0.012);
    // Between the front door and the tail; the longest route fills it.
    wallText(b, p, p.car.wall.side(0.86, 0.84), line(seed), 0.1, 'black', { side });
  },
});

export default carDef(manifest, spec(1), { drive: 'front', sound: { engine: 'diesel', horn: 'melody' }, livery: (_, seed) => spec(seed) });
