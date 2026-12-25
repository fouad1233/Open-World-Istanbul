import type { LandmarkBuilder } from '@contracts';

/**
 * The cemetery slope between the mosque and Pierre Loti: leaning Ottoman gravestones and cypresses, set on the ground
 * of the map. HEIGHTS are metres above the sea from `atlas ground`, rows south to north (41.0498 + 0.0004), columns
 * west to east (28.93290 + 0.00016). Origin at 41.0506, 28.93338, y = BASE.
 */
const BASE = 7;
const HEIGHTS = [
    [41.2, 41.0, 39.1, 35.5, 30.1, 23.3, 13.7, 10.7, 7.7],
    [48.8, 45.9, 41.6, 35.9, 29.1, 21.8, 12.1, 11.3, 6.8],
    [51.6, 46.5, 40.4, 33.7, 26.7, 19.7, 12.4, 8.6, 5.2],
    [49.1, 42.7, 36.0, 29.3, 22.7, 14.9, 7.2, 6.7, 5.6],
    [42.8, 36.1, 29.8, 24.2, 19.4, 13.8, 8.4, 7.8, 6.0],
];
const STEP_X = 13.44, STEP_Z = 44.4, WEST = -40.3, SOUTH = 88.8;

function ground(x: number, z: number): number {
  const c = Math.min(7.999, Math.max(0, (x - WEST) / STEP_X)), r = Math.min(3.999, Math.max(0, (SOUTH - z) / STEP_Z));
  const i = Math.floor(c), j = Math.floor(r), u = c - i, v = r - j;
  const at = (dj: number, di: number): number => HEIGHTS[j + dj]![i + di]!;
  return at(0, 0) * (1 - u) * (1 - v) + at(0, 1) * u * (1 - v) + at(1, 0) * (1 - u) * v + at(1, 1) * u * v - BASE;
}

export default {
  build(b) {
    // Graves in loose rows along the contour; the same seeds at every level of detail keep them in place.
    const stones = b.lod === 0 ? 600 : b.lod === 1 ? 240 : 0;
    for (let n = 0; n < stones; n++) {
      const x = -40 + ((n * 0.618034) % 1) * 54 + b.random(), z = -86 + ((n * 0.754877) % 1) * 172 + b.random();
      const y = ground(x, z) - 0.35, h = 0.9 + b.random() * 0.8, turn = -1.4 + b.random() * 0.7, kind = b.random();
      // Stones and trunks start at y = 0 and are buried: nothing floats where the height table and the ground differ.
      b.at({ x, z, ry: turn }, () => {
        b.mat('marble', kind < 0.5 ? '#d9d5c8' : '#b9b5a8').box(0.34, y + h, 0.12, { skip: 'b' });
        if (b.lod === 0 && kind < 0.55) b.cylinder(0.13, 0.24, { top: 0.19, y: y + h, segments: 7 });
        if (b.lod === 0 && kind > 0.85) b.box(0.5, y + 0.35, 1.7, { z: 0.9, skip: 'b' });
      });
    }
    const trees = b.lod === 2 ? 40 : 80;
    for (let n = 0; n < trees; n++) {
      const x = -38 + ((n * 0.381966 + 0.13) % 1) * 52, z = -84 + ((n * 0.5698402 + 0.4) % 1) * 168;
      const y = ground(x, z), h = 9 + (n % 5);
      b.mat('wood-dark').box(0.3, y + 0.4, 0.3, { x, z, skip: 'b' });
      b.mat('paint', n % 3 ? '#27402c' : '#31492f').cylinder(1.1 + (n % 4) * 0.15, h, { top: 0.05, x, y, z, segments: b.lod === 2 ? 4 : 7 });
    }
  },
} satisfies LandmarkBuilder;
