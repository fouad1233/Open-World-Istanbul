import type { ModelBuilderApi } from '@contracts';
import { bodyPanels, Panels, type PanelPlan } from '../../src/kit/vehicle/body.ts';
import { bonnet, boot, doors } from '../../src/kit/vehicle/doors.ts';
import { lettering, numberPlate } from '../../src/kit/vehicle/lettering.ts';
import { CarBody } from '../../src/kit/vehicle/shape.ts';
import { saloonShape } from '../../src/kit/vehicle/styles.ts';
import { RIM_STYLES, wheel, wheels } from '../../src/kit/vehicle/wheels.ts';

export function shell(b: ModelBuilderApi): void {
  const car = new CarBody(saloonShape({ length: 4.53, width: 1.79, height: 1.5, wheelbase: 2.64, frontOverhang: 0.87, wheel: { radius: 0.32, width: 0.205 } }));
  const s = car.shape;
  const plan: PanelPlan = {
    doors: [s.frontAxle + 0.5, 0.2, 1.05], rear: 'boot', bonnetWidth: 0.72, bootWidth: 0.6, bootSill: 0.62, doorLean: -0.3, glassEnd: [1.3, 0.7], glassBand: [0.06, 0.88], frame: 'paint', pillar: 'black', glassTrim: null,
    cladding: ['plastic', 0], archTrim: ['plastic', 0], roof: 'paint', trim: '#55524e', pillars: [0.085, 0.16], frameless: false,
  };
  const p = new Panels(b, car, plan);
  bodyPanels(b, p);
  doors(b, p);
  bonnet(b, p);
  boot(b, p);
  wheels(b, s, { rim: 'cover' });
}

export function rims(b: ModelBuilderApi): void {
  RIM_STYLES.forEach((rim, i) => b.at({ x: (i % 5) * -0.8, y: 0.34 + Math.floor(i / 5) * 0.8, ry: Math.PI / 2 }, (c) => wheel(c, { radius: 0.34, width: 0.22 }, { rim, rimSize: 0.72 })));
  b.at({ x: -0.6, y: 2.5 }, (c) => numberPlate(c, '34 ABC 123')).at({ x: -1.4, y: 2.5 }, (c) => numberPlate(c, '34 TBK 58', { twoLines: true }));
  b.mat('black').at({ x: -1.6, y: 3.05 }, (c) => lettering(c, 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ', 0.09)).at({ x: -1.6, y: 2.85 }, (c) => lettering(c, '0123456789 QWX-/+:', 0.09));
}
