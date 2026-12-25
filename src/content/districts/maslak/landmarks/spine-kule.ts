import type { LandmarkBuilder } from '@contracts';
import { FACADES, chamferPlan, mast, tower } from '@kit/towers/index.ts';

/** Spine Tower: 202 m, 47 storeys (CTBUH), dark glass with a bright vertical spine that runs past the roof.
 *  Origin: middle of the tower (map footprint w521778864, identification not verified), −Z north, front to the avenue. */
export default {
  build(b) {
    b.at({ ry: -Math.PI / 2 }, (c) => {
      const { roof, height } = tower(c, { plan: chamferPlan(34, 30, 7), floors: 46, floorHeight: 3.9, facade: { ...FACADES.unitised, glass: '#2f4a5c' }, mechanical: [0.35, 0.68], crown: { kind: 'slope', h: 8, glow: '#9fd4ff' }, lobby: { h: 9, name: 'SPINE' } });
      const top = Math.min(height + 8, 196);
      c.mat('metal-painted', '#cfd5d8').box(5, top, 2.4, { z: -15.6 });
      if (c.detail) for (let y = 12; y < top; y += 7.8) c.mat('iron-black').box(5.4, 0.35, 2.8, { y, z: -15.6 });
      c.mat('glass-lit').box(0.5, top - 9, 0.2, { y: 9, z: -16.9 });
      c.at(0, roof, 0, (d) => { mast(d, { h: 202 - roof }); });
    });
  },
} satisfies LandmarkBuilder;
