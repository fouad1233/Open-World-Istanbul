import type { LandmarkBuilder } from '@contracts';
import { FACADES, roundedPlan, tower } from '@kit/towers/index.ts';
import { offset, place } from './parts/place.ts';

/** The restored liqueur factory of 1930 (cream render, long strip windows, a glazed round stair drum) with the tall glass tower
 *  behind it. Origin between the two, −Z north. Footprints from the map (w728793802 factory, w728793800 tower). */
const O = [41.0653, 29.0005] as const;

export default {
  build(b) {
    place(b, O, 41.065083, 29.000914, 0, (c) => { tower(c, { plan: roundedPlan(41, 41), floors: 40, floorHeight: 3.85, facade: { ...FACADES.unitised, glass: '#35607e' }, mechanical: [0.55], crown: { kind: 'blades', h: 9, glow: '#9fd4ff' } }); });
    const f = offset(O, 41.06552, 29.00045);
    b.at({ x: f.x, z: f.z }, (c) => {
      c.mat('plaster', '#e8ddc2').box(72, 12, 22, { x: -6 });
      c.mat('stucco-white', '#f1ecdd').box(73, 0.6, 23, { x: -6, y: 12 }).box(20, 4, 16, { x: -28, y: 12.6 });
      c.mat('granite', '#8a847a').box(72.4, 1, 22.4, { x: -6 });
      for (const z of [-11.05, 11.05]) for (const y of [2, 5.6, 9.2]) c.mat('curtain-wall', '#6d8490').box(68, 1.9, 0.12, { x: -6, y, z });
      if (c.detail) for (let x = -40; x <= 28; x += 3.4) for (const z of [-11.18, 11.18]) c.mat('iron-black').box(0.1, 10, 0.08, { x, y: 1.6, z });
      // The round stair tower with its ribbon of glass.
      c.mat('plaster', '#e8ddc2').cylinder(7, 16, { x: 33, z: -5, segments: 24 });
      c.mat('curtain-wall', '#7d99a5').cylinder(7.1, 12, { x: 33, y: 2.6, z: -5, segments: 24 });
      c.mat('stucco-white', '#f1ecdd').cylinder(7.5, 0.6, { x: 33, y: 16, z: -5, segments: 24 });
      c.sign('MECİDİYEKÖY LİKÖR FABRİKASI', 30, 1.6, { x: -6, y: 12.7, z: -11.6, background: '#e8ddc2', color: '#5a2d22', glow: 0.5 });
      c.collideBox(72, 12, 22, { x: -6 }).collideCylinder(7, 16, { x: 33, z: -5 });
      c.light([-6, 4, -14], { color: '#ffd2a0', intensity: 90, range: 24, when: 'night' });
      c.anchor('photo.1', [-6, 0, -30], Math.PI);
    });
  },
} satisfies LandmarkBuilder;
