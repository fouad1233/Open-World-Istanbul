/** Patrol saloon: white, dark blue flank band with "POLİS", red and blue light bar, strobes in the grille. */
import type { ModelBuilderApi } from '@contracts';
import { carDef, lettering, onRoof, onSurface, saloonShape, sideStrip, sirenBar, wallText, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const NAVY = '#12306e', BLUE = `metal-painted${NAVY}`, TEAL = 'metal-painted#1598c9', RED = 'metal-painted#c8202b';

const shape = saloonShape({ length: 4.65, width: 1.82, height: 1.46, wheelbase: 2.7, frontOverhang: 0.9, wheel: { radius: 0.32, width: 0.215 } });

const plate = (seed: number): string => `34 A ${1100 + (Math.abs(seed * 37) % 8800)}`;

/** Lettering lying on the bonnet, readable for somebody who stands in front of the car. */
function bonnetText(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const z = -1.42, y = p.car.deck.height(0, z), slope = Math.atan2(p.car.deck.height(0, z + 0.1) - p.car.deck.height(0, z - 0.1), 0.2);
  b.at({ y: y + 0.012, z, rx: -slope }, (c) => c.at({ z: -0.09, rx: Math.PI / 2 }, (d) => lettering(d.mat('metal-painted', NAVY), 'POLİS', 0.18, { align: 'centre', weight: 0.2 })));
}

const spec: CarSpec = {
  shape,
  wheels: { rim: 'cover', rimSize: 0.66, color: '#b9bec3' },
  head: [{ shape: [[0.42, 0.66], [0.46, 0.71], [0.8, 0.745], [1.08, 0.775], [1.14, 0.745], [0.98, 0.675], [0.7, 0.64]], round: 0.018, look: 'reflector', strip: 'top', indicator: 0.16 }],
  tail: [{ shape: [[0.5, 0.82], [0.5, 0.96], [0.9, 0.975], [1.1, 0.945], [1.06, 0.84], [0.8, 0.8]], round: 0.022, look: 'led', indicator: 0.2, reverse: 0.18 }],
  grilles: [
    { shape: [[0, 0.615], [0.36, 0.625], [0.4, 0.7], [0, 0.71]], look: 'slats', count: 2, barTint: '#2a2c2f', frame: 'chrome' },
    { shape: [[0, 0.27], [0.5, 0.27], [0.58, 0.45], [0, 0.45]], look: 'slats', count: 3 },
    { shape: [[0.68, 0.29], [0.92, 0.33], [0.94, 0.44], [0.72, 0.43]], look: 'closed' },
    { shape: [[0, 0.33], [0.5, 0.33], [0.6, 0.43], [0, 0.43]], look: 'closed', end: 'tail' },
  ],
  seams: { front: [[1.1, 0.68]], rear: [[1.02, 0.78]] },
  badge: { shape: 'oval', front: 0.665, size: 0.04, color: '#c9ced4' },
  plates: { front: 0.52, rear: 0.71, rearOnBoot: true },
  exhaust: { x: -0.52, y: 0.27, r: 0.028, style: 'hidden' },
  aerial: null,
  cabin: { look: { dash: '#242528', seat: '#33363c' } },
  decor: (b, p, side) => {
    // The band climbs a little towards the tail: three strips, the wide one carries the word.
    sideStrip(b, p, -1.02, 0.9, 0.585, BLUE, 0.215, 0.003);
    sideStrip(b, p, -1.02, 0.9, 0.45, TEAL, 0.04, 0.003);
    sideStrip(b, p, -1.95, 1.98, 0.735, RED, 0.028, 0.003);
    wallText(b, p, p.car.wall.side(-0.36, 0.59), 'POLİS', 0.155, 'white', { side, weight: 0.21 });
    wallText(b, p, p.car.wall.side(0.56, 0.59), '112', 0.085, 'white', { side });
  },
  extra: (b, p) => {
    onRoof(b, p, 0, 0.22, (c) => sirenBar(c, 1.24, ['led-blue', 'led-red']), -0.004);
    if (!b.detail) return;
    // Strobes behind the grille and a radio set on the dashboard.
    const [u, v] = p.car.wall.nose(0.2, 0.575);
    onSurface(b, p.car.wall, u, v, (c) => c.mat('led-blue').box(0.11, 0.028, 0.012, { z: -0.004 }), 0.004);
    const [u2, v2] = p.car.wall.nose(-0.2, 0.575);
    onSurface(b, p.car.wall, u2, v2, (c) => c.mat('led-red').box(0.11, 0.028, 0.012, { z: -0.004 }), 0.004);
    b.mat('black').at({ x: 0.05, y: 0.95, z: p.car.shape.cabin.cowl + 0.16 }, (c) => c.box(0.2, 0.09, 0.08, { bevel: 0.01 }).mat('led-amber').box(0.08, 0.02, 0.002, { y: 0.05, z: 0.041 }));
  },
  bonnetExtra: bonnetText,
  bootExtra: (b, p) => {
    if (!b.detail) return;
    const [u, v] = p.car.wall.tail(0, 0.855);
    onSurface(b, p.car.wall, u, v, (c) => lettering(c.mat('metal-painted', NAVY), 'POLİS', 0.085, { align: 'centre', weight: 0.2 }), 0.006);
  },
};

export default carDef(manifest, spec, {
  drive: 'front', sound: { engine: 'i4', horn: 'car', siren: 'police' }, physics: { power: 118, topSpeedKmh: 210, mass: 1450, grip: 1.05 }, plateOf: plate,
});
