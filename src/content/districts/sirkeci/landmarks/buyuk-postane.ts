import type { LandmarkBuilder } from '@contracts';
import { facade, leadDome } from '@kit/ottoman/index.ts';
import { onWalls, type Pt } from './parts/outline.ts';

/**
 * Grand Post Office (Vedat Tek, 1909), first national style: cut stone, four storeys, a monumental entrance between two domed
 * towers with tile panels. Plan is the map footprint (w331666330), -Z looks south-west on to Büyük Postane Caddesi.
 */
const PLAN: readonly Pt[] = [[47.68, -14.11], [25.06, -14.97], [25.35, -18.65], [20.8, -23.2], [16.12, -23.6], [-13.7, -23.3], [-21.4, -21.47], [-23.06, -16.16], [-46.21, -14.52], [-45.44, 18.53], [-37.1, 20.62], [12.08, 19.72], [11.89, 21.5], [35.63, 21.59], [35.85, 16.14], [40.72, 15.38], [41.01, 8.76], [48.63, 8.25]];
const H = 18.2, STONE = '#d9ceb6';

export default {
  build(b) {
    onWalls(b, PLAN, (e) => {
      const n = Math.max(1, Math.round(e.len / 3.9));
      facade(b, {
        length: e.len, h: H, thickness: 0.8, stone: 'limestone-smooth', tint: STONE, collide: false,
        rows: e.len < 2.6 ? [] : [
          { kind: 'grille', w: 2, h: 3, y: 1.2, count: n },
          { kind: 'tall', w: 1.5, h: 2.8, y: 6, count: n, simple: true },
          { kind: 'tall', w: 1.5, h: 2.6, y: 10.2, count: n, simple: true },
          { kind: 'lattice', w: 1.4, h: 2.2, y: 14.3, count: n, simple: true },
        ],
      });
      b.mat('granite', '#9d978c').box(e.len + 0.1, 1, 0.3, { z: -0.05, skip: 'k' });
      if (b.lod < 2) {
        b.mat('limestone-pale').box(e.len + 0.4, 0.35, 0.5, { y: 5.1, z: -0.05 });
        b.box(e.len + 0.4, 0.25, 0.4, { y: 13.5, z: -0.02 });
      }
      b.mat('limestone-pale').box(e.len + 0.8, 0.7, 1, { y: H - 0.2, z: -0.1 });
      b.box(e.len, 0.9, 0.35, { y: H + 0.5, z: 0.15 });
    });
    b.mat('lead').extrude(PLAN as [number, number][], 0.3, { y: H - 0.1 });
    b.collideBox(93, H, 34, { x: 1, z: 2 });
    b.collideBox(30, H, 6, { x: 1, z: -20 });

    // Entrance: two towers, the great arch between them, the name above.
    for (const x of [-10.6, 13]) b.at({ x, z: -23.6 }, () => {
      b.mat('limestone-smooth', '#e2d8c2').box(7.4, 24, 3.2, { z: -0.6 });
      b.mat('granite', '#9d978c').box(7.6, 1.2, 3.4, { z: -0.6 });
      for (const y of [3, 8.6]) b.mat('glass-dark').box(2.4, 3.6, 0.12, { y, z: -2.22 });
      b.mat('limestone-pale').box(5, 3, 0.12, { y: 14.7, z: -2.2 });
      b.mat('tile-white', '#2c6272').box(4.2, 2.2, 0.14, { y: 15.1, z: -2.24 });
      b.mat('limestone-pale').box(2.6, 0.9, 0.16, { y: 15.75, z: -2.25 });
      b.mat('glass-dark').box(3.4, 2.8, 0.12, { y: 19.4, z: -2.22 });
      b.mat('limestone-pale').box(8.4, 0.8, 4.2, { y: 23.4, z: -0.6 });
      b.cylinder(2.5, 1.4, { y: 24.2, z: -0.6, segments: 12 });
      b.at(0, 25.6, -0.6, () => leadDome(b, { r: 2.6, rise: 2.4 }));
      b.mat('gold').cylinder(0.08, 1.4, { y: 28, z: -0.6, segments: 5 });
    });
    b.at({ x: 1.2, z: -24.4 }, () => {
      b.mat('limestone-smooth', '#e2d8c2').arch(16.2, 12.4, 2.2, { shape: 'pointed', pier: 3.6, top: 3.2 });
      b.mat('glass-dark').box(9.4, 12, 0.15, { z: 0.8 });
      b.mat('limestone-pale').box(16.4, 5.2, 2, { y: 15.4 });
      b.mat('tile-white', '#2c6272').box(13, 1, 0.14, { y: 16.2, z: -1.05 });
      b.box(1.6, 1.6, 0.14, { y: 13, x: -6.2, z: -1.15 }).box(1.6, 1.6, 0.14, { y: 13, x: 6.2, z: -1.15 });
      b.mat('limestone-pale').box(17, 0.8, 3, { y: 20.4 });
      if (b.lod < 2) {
        for (const x of [-6.3, -4.9, 4.9, 6.3]) b.mat('marble').cylinder(0.42, 9, { x, y: 1, z: -1.5, segments: 10 });
        for (let i = 0; i < 5; i++) b.mat('granite', '#9d978c').box(14 - i * 0.4, 0.17, 2.4 - i * 0.4, { y: i * 0.17, z: -1.6 + i * 0.2 });
        b.sign('BÜYÜK POSTANE', 9, 1.1, { y: 18.2, z: -1.1, background: '#e2d8c2', color: '#3a2c1c' });
        for (const x of [-2.6, 0, 2.6]) b.mat('wood-dark', '#4a2f1c').box(2.2, 4, 0.2, { x, z: 0.7 });
      }
    });
    b.light([1, 6, -28], { color: '#ffd9a0', intensity: 130, range: 18, when: 'night' });
    b.anchor('photo.1', [0, 0, -40], Math.PI).anchor('sit.1', [-6, 0.45, -26.5], 0).anchor('door.main', [1.2, 0, -26.5]);
  },
} satisfies LandmarkBuilder;
