import type { LandmarkBuilder, Vec2 } from '@contracts';
import { FACADES, chamferPlan, tower } from '@kit/towers/index.ts';

/**
 * The tower the city calls "Gökkafes", the cage in the sky: hotel and flats above the stadium valley, 154 m. Origin: middle of the plot, on the level of the
 * lower street. -Z = the hill (north-west). Outline of the base from the map, the tower from its silhouette.
 */
const BASE: readonly Vec2[] = [[-35.8, -28.1], [-45.4, 2.6], [-45.9, 21.1], [-36, 22.2], [-36.4, 28.1], [37.7, 27.3], [46.1, 27.8], [40.5, 17.3], [36.5, 6.8], [34.1, -6.8], [31.3, -25.8]];

export default {
  build(b) {
    b.mat('granite', '#a89f92').extrude([...BASE], 24, { y: -10 }).collideBox(76, 24, 52, { y: -10 });
    if (b.lod < 2) b.mat('curtain-wall', '#7f98a2').extrude(BASE.map(([x, z]) => [x * 1.006, z * 1.006] as const), 8, { y: 4.5, caps: 'none' }).mat('granite', '#c9c0b0').extrude(BASE.map(([x, z]) => [x * 1.012, z * 1.012] as const), 0.8, { y: 13.4 });
    b.at(0, 14, 0, () => {
      const facade = { ...FACADES.grid, glass: '#3d5563', uprights: { every: 3, w: 0.9, d: 0.35, mat: 'granite', tint: '#cbbfae' }, belts: { h: 0.9, d: 0.3, mat: 'granite', tint: '#cbbfae' } } as const;
      tower(b, { plan: chamferPlan(46, 30, 7), floors: 35, floorHeight: 3.45, facade, setbacks: [{ at: 0.82, inset: 3 }, { at: 0.92, inset: 3 }], lobby: false, crown: { kind: 'lantern', h: 9, glow: '#ffe0a8' }, mechanical: [0.5] });
    });
  },
} satisfies LandmarkBuilder;
