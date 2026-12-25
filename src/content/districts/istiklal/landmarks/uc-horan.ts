import type { LandmarkBuilder } from '@contracts';
import { archWindow, bellTower, cross, parishChurch, windowSet, archDoor } from '@kit/church/index.ts';
import { pediment, SURF, bays } from '@kit/church/shapes.ts';

/**
 * Surp Yerrortutyun (Holy Trinity, "Üç Horan"), the Armenian church of 1838 by Garabet Balyan, hidden behind the fish market.
 * Origin: middle of the map footprint, 46 x 31 m, nave with wider blocks at both ends; -Z looks to the gate on Sahne Sokak, the altar to the east.
 */
export default {
  build(b) {
    const wall = ['limestone', '#cfc0a2'] as const, trim = SURF.pale;
    parishChurch(b, { width: 15.8, depth: 43, h: 11, community: 'armenian', surface: [...wall] });
    for (const [z, d, w] of [[-18.2, 10.6, 29], [15.9, 12.4, 30]] as const) b.at(0, 0, z, () => {
      b.mat(...wall).box(w, 8.4, d, { skip: 'b' }).collideBox(w, 8.4, d);
      b.mat('lead').roof('hip', w, d, 1.9, { y: 8.4, overhang: 0.35 });
      if (b.lod === 2) return;
      b.mat('limestone-pale').box(w + 0.4, 0.35, d + 0.4, { y: 8.1 });
      for (const q of [1, -1]) b.at({ x: (q * w) / 2, ry: (-q * Math.PI) / 2 }, (c) => windowSet(c, { w: 1.3, h: 3.6, trim, bars: [2, 4] }, bays(d, 3).map((x) => ({ x, y: 2.4 }))));
    });
    // Front: portico of four columns, tall arched windows, bell tower over the entrance.
    b.at(0, 0, -23.5, () => {
      if (b.lod < 2) windowSet(b, { w: 1.4, h: 4, trim, bars: [2, 4] }, [-12, -9, 9, 12].map((x) => ({ x, y: 2.2 })));
      if (b.lod < 2) archDoor(b, 2.4, 4.6, { trim: SURF.marble }, 0, 0.5, -0.02);
      b.mat('marble').box(12, 0.5, 3, { z: -1.5, bevel: 0.03 }).collideBox(12, 0.5, 3, { z: -1.5 });
      for (const x of [-4.8, -2, 2, 4.8]) b.mat('marble').cylinder(0.4, 6, { x, y: 0.5, z: -2.5, top: 0.33, segments: 16 }).box(1, 0.35, 1, { x, y: 6.5, z: -2.5 });
      b.mat(...wall).box(11.6, 1.1, 3, { y: 6.85, z: -1.5 });
      b.mat('lead').at({ z: -1.5 }, () => b.roof('gable', 12, 3.2, 2.2, { y: 7.95 }));
      b.mat(...wall), pediment(b, 12, 2.2, 0, 7.95, -3.12);
      if (b.lod < 2) b.at(0, 8.3, -3.2, (c) => cross(c, 1.3, { style: 'armenian' }));
    });
    b.at(0, 0, -18.4, (c) => bellTower(c, { h: 27, w: 4.8, cap: 'lantern', cross: 'armenian', surface: [...wall], door: false, shaft: 16 }));
    if (b.lod < 2) b.at(0, 0, 21.9, () => b.at({ ry: Math.PI }, (c) => archWindow(c, { w: 1.4, h: 3.2, glass: 'stained-glass', trim }, 5, 3, 0)));
    b.light([0, 5, -30], { color: '#ffd9a0', intensity: 120, range: 16, when: 'night' });
  },
} satisfies LandmarkBuilder;
