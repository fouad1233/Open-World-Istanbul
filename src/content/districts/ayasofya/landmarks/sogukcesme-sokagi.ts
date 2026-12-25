import type { LandmarkBuilder } from '@contracts';
import { gardenWall, street, timberHouse, type TimberHouseOptions } from '@kit/houses/index.ts';
import { wallFountain } from '@kit/ottoman/index.ts';

/**
 * Soğukçeşme street: the row of timber houses that leans against the wall of Topkapı Palace, rebuilt and painted in the 1980s.
 * Origin: on the kerb in the middle of the row; −Z looks across the street to Hagia Sophia, +X runs downhill to Gülhane.
 * Plots measured on the map; y = 0 lies 38 m above the sea, at the lower end.
 */
const PLOTS: ReadonlyArray<{ x: number; w: number; d: number; z: number } & Pick<TimberHouseOptions, 'floors' | 'color' | 'overhang' | 'attic' | 'shutters' | 'trim'>> = [
  { x: -39.5, w: 8, d: 8.6, z: -3.7, floors: 2, color: '#e7b9ae', overhang: 'full' },
  { x: -31.3, w: 6.6, d: 8.2, z: -3.4, floors: 3, color: '#f0dfa6', overhang: 'bay' },
  { x: -16.7, w: 8.4, d: 8.6, z: -4.8, floors: 3, color: '#f3efe4', overhang: 'bay', attic: true, trim: '#8fa7a2' },
  { x: -8, w: 8.3, d: 9.4, z: -4, floors: 3, color: '#a9c4cf', overhang: 'side', shutters: true },
  { x: 1.2, w: 7.4, d: 9.6, z: -3.2, floors: 3, color: '#e9c98d', overhang: 'full' },
  { x: 8.7, w: 7.4, d: 9.8, z: -3, floors: 3, color: '#c98a76', overhang: 'bay', trim: '#f4ead8' },
  { x: 18.6, w: 10.8, d: 9.6, z: -4.9, floors: 3, color: '#b9cfb0', overhang: 'bay', attic: true },
  { x: 29.4, w: 5.9, d: 8.6, z: -4.4, floors: 2, color: '#f2e7cf', overhang: 'full', shutters: true },
  { x: 35.4, w: 5.8, d: 8.8, z: -3.4, floors: 2, color: '#d9a3a3', overhang: 'side' },
  { x: 43.1, w: 8.2, d: 9.6, z: -2.8, floors: 3, color: '#9fb8c9', overhang: 'bay' },
  { x: 54, w: 8.4, d: 9.6, z: -4.6, floors: 3, color: '#f0d59a', overhang: 'full', attic: true },
  { x: 62.6, w: 8.2, d: 9.6, z: -4.2, floors: 3, color: '#efe9dc', overhang: 'bay', trim: '#a8584a' },
  { x: 71, w: 7.6, d: 9.2, z: -3.4, floors: 3, color: '#b98b8f', overhang: 'side', shutters: true },
];
/** Height of the street above y = 0. */
const SLOPE: ReadonlyArray<readonly [number, number]> = [[-45, 7.8], [-20, 7.6], [-10, 7.1], [0, 6.5], [10, 5.8], [20, 5.1], [30, 4.3], [50, 2.3], [70, 0.2], [80, -0.4]];
const kerb = (x: number): number => {
  const i = Math.max(1, SLOPE.findIndex(([q]) => q >= x)), [x0, y0] = SLOPE[i - 1]!, [x1, y1] = SLOPE[i]!;
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
};

export default {
  build(b) {
    street(b, () => PLOTS.forEach((p, i) => {
      const y = kerb(p.x + p.w * 0.2), tall = (p.floors ?? 3) * 3.1;
      b.at({ x: p.x, y, z: p.z }, () => {
        b.mat('ashlar-rough', '#b7aa92').box(p.w + 0.04, 3, p.d + 0.04, { y: -2.98, skip: 'b' });
        if (b.lod === 2) return void b.mat('wood-painted', p.color).box(p.w, tall, p.d, { skip: 'b' }).mat('roof-tile').at({ y: tall }, () => b.roof('hip', p.w, p.d, 2.9, { overhang: 0.6 }));
        timberHouse(b, { ...p, base: i % 3 ? 'plaster' : 'stone', wear: 0.06, seed: 40 + i, lamp: i % 2 === 0, anchor: `door.${i}` });
      });
    }));
    if (b.lod === 2) return;
    // Garden walls in the gaps, and the cold fountain that gave the street its name.
    for (const [x, w] of [[-24.5, 6.6], [25.2, 2.2], [48.3, 2.2]] as const) b.at(x, kerb(x) - 0.2, -6.6, () => gardenWall(b, { length: w, style: 'iron' }));
    b.at(-24.5, kerb(-24.5) - 0.1, -6.9, () => wallFountain(b, { tiles: false }));
    b.anchor('photo.1', [-24, kerb(-24), -12.6], -2.1);
  },
} satisfies LandmarkBuilder;
