import type { ModelBuilderApi } from '@contracts';
import { car, type CarSpec } from '../../src/kit/vehicle/car.ts';
import { lettering, numberPlate } from '../../src/kit/vehicle/lettering.ts';
import { saloonShape } from '../../src/kit/vehicle/styles.ts';
import { RIM_STYLES, wheel } from '../../src/kit/vehicle/wheels.ts';

const spec: CarSpec = {
  shape: saloonShape({ length: 4.53, width: 1.79, height: 1.5, wheelbase: 2.64, frontOverhang: 0.87, wheel: { radius: 0.32, width: 0.205 } }),
  wheels: { rim: 'cover' },
  head: [{ shape: [[0.5, 0.62], [0.52, 0.685], [0.8, 0.725], [1.08, 0.765], [1.14, 0.75], [0.98, 0.66], [0.78, 0.615]], look: 'projector', strip: 'bottom', indicator: 0.16 }],
  tail: [{ shape: [[0.36, 0.83], [0.36, 0.95], [0.72, 0.965], [1.0, 0.97], [1.06, 0.93], [0.88, 0.8], [0.66, 0.79]], look: 'slats', indicator: 0.2, reverse: 0.18 }],
  grilles: [
    { shape: [[0, 0.63], [0.46, 0.63], [0.47, 0.695], [0.44, 0.715], [0, 0.715]], look: 'bars', count: 4, bar: 'chrome', frame: 'chrome' },
    { shape: [[0, 0.26], [0.42, 0.26], [0.52, 0.33], [0.46, 0.38], [0, 0.38]], look: 'mesh', count: 14 },
    { shape: [[0.68, 0.3], [0.86, 0.32], [0.9, 0.4], [0.7, 0.4]], look: 'closed' },
  ],
  seams: { front: [[1.1, 0.68]], rear: [[1.0, 0.8]] },
  badge: { shape: 'oval', front: 0.672, rear: 0.9 },
  plates: { front: 0.44, rear: 0.74, rearOnBoot: true },
  exhaust: { x: -0.52, y: 0.28 },
};

export function saloon(b: ModelBuilderApi): void {
  car(b, spec);
}

export function rims(b: ModelBuilderApi): void {
  RIM_STYLES.forEach((rim, i) => b.at({ x: (i % 5) * -0.8, y: 0.34 + Math.floor(i / 5) * 0.8, ry: Math.PI / 2 }, (c) => wheel(c, { radius: 0.34, width: 0.22 }, { rim, rimSize: 0.72 })));
  b.at({ x: -0.6, y: 2.5 }, (c) => numberPlate(c, '34 ABC 123')).at({ x: -1.4, y: 2.5 }, (c) => numberPlate(c, '34 TBK 58', { twoLines: true }));
  b.mat('black').at({ x: -1.6, y: 3.05 }, (c) => lettering(c, 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ', 0.09)).at({ x: -1.6, y: 2.85 }, (c) => lettering(c, '0123456789 QWX-/+:', 0.09));
}
