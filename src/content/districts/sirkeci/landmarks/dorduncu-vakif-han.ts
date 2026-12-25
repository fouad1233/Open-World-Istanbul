import type { LandmarkBuilder } from '@contracts';
import { facade, leadDome } from '@kit/ottoman/index.ts';
import { onWalls, type Pt } from './parts/outline.ts';

/**
 * Fourth Vakıf Han (Kemalettin Bey, 1911-1926), today a hotel: seven storeys of stone round a trapezoid block with a
 * rounded corner, domed turrets on the corners. Plan is the map footprint (w528081227), -Z looks north-east.
 */
const PLAN: readonly Pt[] = [[-29.06, 23.73], [19.66, 23.9], [19.9, -31.33], [18.52, -33.89], [16.4, -36.15], [13.21, -36.42], [8.8, -34.8], [4.88, -32.01], [-28.94, 7.8]];
const H = 23;
const TURRETS: readonly Pt[] = [[13.6, -33.6], [17.6, 21.6], [-26.8, 21.4], [-26.8, 8.8]];

export default {
  build(b) {
    onWalls(b, PLAN, (e) => {
      const n = Math.max(1, Math.round(e.len / 3.6));
      facade(b, {
        length: e.len, h: H, thickness: 0.8, stone: 'limestone-smooth', tint: '#cdbc9c', collide: false,
        rows: e.len < 3 ? [] : [
          { kind: 'glass', w: 2.4, h: 3.6, y: 0.6, count: n, simple: true },
          { kind: 'tall', w: 1.4, h: 2.3, y: 5.6, count: n, simple: true },
          { kind: 'tall', w: 1.4, h: 2.3, y: 9.1, count: n, simple: true },
          { kind: 'tall', w: 1.4, h: 2.3, y: 12.6, count: n, simple: true },
          { kind: 'tall', w: 1.4, h: 2.3, y: 16.1, count: n, simple: true },
          { kind: 'lattice', w: 1.4, h: 2.1, y: 19.8, count: n, simple: true },
        ],
      });
      b.mat('granite', '#8f887c').box(e.len + 0.1, 0.6, 0.3, { z: -0.05, skip: 'k' });
      if (b.lod < 2) {
        b.mat('limestone-pale').box(e.len + 0.5, 0.45, 0.7, { y: 4.7, z: -0.15 });
        b.box(e.len + 0.3, 0.3, 0.5, { y: 18.9, z: -0.05 });
      }
      b.mat('limestone-pale').box(e.len + 1, 0.6, 1.4, { y: H - 0.2, z: -0.25 });
    });
    b.mat('lead').extrude(PLAN as [number, number][], 0.4, { y: H });
    for (const [x, z] of TURRETS) b.at({ x, z }, () => {
      b.mat('limestone-smooth', '#d6c6a8').cylinder(3.1, 4.4, { y: H, segments: 8 });
      b.mat('limestone-pale').cylinder(3.45, 0.5, { y: H + 4.2, segments: 8 });
      if (b.detail) b.ring(8, 3.05, (c) => c.mat('glass-dark').box(1, 2.2, 0.12, { y: H + 1.2 }));
      b.at(0, H + 4.7, 0, () => leadDome(b, { r: 3, rise: 3.1 }));
      b.mat('gold').cylinder(0.09, 1.6, { y: H + 7.7, segments: 5 });
    });
    b.collideBox(46, H, 32, { x: -4.5, z: 8 });
    b.collideBox(18, H, 24, { x: 9, z: -20 });
    b.light([12, 4, -40], { color: '#ffd9a0', intensity: 90, range: 14, when: 'night' });
    b.anchor('photo.1', [30, 0, -55], -Math.PI * 0.8);
  },
} satisfies LandmarkBuilder;
