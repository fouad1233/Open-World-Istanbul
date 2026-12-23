import { carDef, chinLip, diffuser, louvres, rearWing, splitter, supercarShape, type CarSpec } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const shape = supercarShape({ length: 4.52, width: 1.98, height: 1.17, wheelbase: 2.66, frontOverhang: 1.0, wheel: { radius: 0.342, width: 0.25 } }, { rearWheel: { radius: 0.355, width: 0.325 } });

const spec: CarSpec = {
  shape,
  doors: 1,
  engine: 'rear',
  panels: { rear: 'engine', bonnetWidth: 0.62, bootWidth: 0.66, bootSill: 0.673, frameless: true, pillar: 'black', cladding: ['carbon', 0.13], trim: '#1c1d20', glassEnd: [0.42, 0.1], pillars: [0.075, 0.14] },
  wheels: { rim: 'split', rimSize: 0.77, color: '#3a3d42', calliper: '#e0b012' },
  head: [{ shape: [[0.5, 0.505], [0.58, 0.545], [0.98, 0.625], [1.14, 0.655], [1.12, 0.615], [0.86, 0.535]], round: 0.012, look: 'led', strip: 'both', depth: 0.04 }],
  tail: [{ shape: [[0.26, 0.695], [0.26, 0.755], [0.86, 0.775], [1.04, 0.755], [0.98, 0.69], [0.8, 0.68]], round: 0.012, look: 'bar', strip: 'frame', indicator: 0.16, depth: 0.03 }],
  grilles: [
    { shape: [[0.34, 0.17], [0.3, 0.25], [0.5, 0.35], [0.88, 0.4], [0.94, 0.3], [0.8, 0.18]], look: 'mesh', count: 12, depth: 0.09 },
    { shape: [[0, 0.16], [0.24, 0.16], [0.2, 0.235], [0, 0.235]], look: 'open', depth: 0.06 },
    { shape: [[0, 0.52], [0.78, 0.52], [0.86, 0.66], [0, 0.665]], look: 'mesh', count: 16, end: 'tail', depth: 0.07 },
    { shape: [[0, 0.25], [0.66, 0.25], [0.8, 0.45], [0, 0.45]], look: 'closed', end: 'tail' },
  ],
  scoops: [{ outline: [[0.64, 0.4], [0.7, 0.68], [0.96, 0.74], [0.92, 0.42]], depth: 0.1 }],
  badge: { shape: 'diamond', front: 0.4, size: 0.034 },
  mirror: 'sport', handle: 'flush', aerial: null, wipers: 1,
  plates: { front: 0.27, rear: 0.33 },
  exhaust: { x: 0.42, y: 0.37, style: 'twin', r: 0.042 },
  cabin: { rows: 1, kind: 'sport', look: { dash: '#1b1c1f', seat: '#7d1420', seatMaterial: 'leather', wheelStyle: 'race', strip: 'carbon', lining: '#26272a', handbrake: false } },
  extra: (b, p) => {
    splitter(b, p, 0.05);
    chinLip(b, p, 'carbon', 0.012, 0.02);
    diffuser(b, p, 1.15, 6);
    louvres(b, p, 5, 0.4);
  },
  bootExtra: (b, p) => rearWing(b, p, 1.92, 1.5, { height: 0.16, chord: 0.22, strut: 'below' }),
};

export default carDef(manifest, spec, { drive: 'all', sound: { engine: 'v10', horn: 'car' }, physics: { power: 455 } });
