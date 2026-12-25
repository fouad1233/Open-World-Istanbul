import type { LandmarkBuilder } from '@contracts';
import { FACADES, mast, rectPlan, roundedPlan, tower } from '@kit/towers/index.ts';

/** Sapphire: 238 m roof, mast to 261 m, double glass skin, a garden floor every nine storeys, viewing terrace on top.
 *  Origin: middle of the footprint (w673790538, 49 x 27 m, long side north–south), −Z north. Faces Büyükdere (east). */
export default {
  build(b) {
    b.at({ ry: -Math.PI / 2 }, (c) => {
      const { roof, height } = tower(c, {
        plan: roundedPlan(48, 28), floors: 54, floorHeight: 4.1, facade: { ...FACADES.double, glass: '#8fb0bf' }, sides: { back: FACADES.unitised },
        gardens: [{ at: 0.2, side: 'front' }, { at: 0.4, side: 'front' }, { at: 0.6, side: 'front' }, { at: 0.8, side: 'front' }],
        crown: { kind: 'slope', h: 9, glow: '#3f7fff' }, lobby: { h: 10 },
      });
      // The viewing terrace: a glass rail round a deck under the blades, and the mast behind it.
      c.mat('stucco-white', '#e8e9ea').box(24, 0.5, 14, { y: roof });
      c.balustrade([[-12, roof + 0.5, -7], [12, roof + 0.5, -7], [12, roof + 0.5, 7], [-12, roof + 0.5, 7]], { style: 'glass', closed: true });
      c.at(0, roof, 0, (d) => { mast(d, { h: 261 - roof, style: 'lattice' }); });
      c.sign('SEYİR TERASI', 14, 1.6, { y: height - 3, z: -14.4, background: '#123a7a', color: '#ffffff', glow: 1 });
    });
    place_annex(b);
  },
} satisfies LandmarkBuilder;

/** The low shopping floors towards the avenue. */
function place_annex(b: Parameters<LandmarkBuilder['build']>[0]): void {
  b.at({ x: 24, z: 0, ry: -Math.PI / 2 }, (c) => { tower(c, { plan: rectPlan(44, 16), floors: 3, floorHeight: 4.5, facade: 'unitised', lobby: false, crown: 'flat' }); });
  b.sign('SAFİR', 18, 3, { x: 32.3, y: 9, ry: -Math.PI / 2, background: '#0d2f66', color: '#dfefff', glow: 1 });
}
