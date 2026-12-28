import type { LandmarkBuilder } from '@contracts';
import { body, rect } from './parts/body.ts';
import { glaze, over, plain, punched, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import { CREAM, TILE_ROOF, WHITE, WHITE_METAL } from './parts/skins.ts';

/**
 * Student refectory on Mimarlık Sokağı: two storeys in warm yellow under a red tiled roof, a round glazed bow at one end. Origin: middle of the
 * footprint; -Z looks south. Plan: OpenStreetMap; form and colours after the official campus map (no photograph found).
 */
const GLASS = { grid: [2, 2], frame: WHITE_METAL, tint: '#41525a' } as const, YELLOW = ['plaster', '#dcab58'] as const;
const rooms: Dress = punched({ wall: YELLOW, size: [1.7, 1.8], sill: 0.9, every: 3, margin: 0.5, surround: WHITE, glazing: GLASS });
const bow: Dress = (f) => {
  f.skin(YELLOW).rect(0, 0, f.w, 0.5).rect(0, 2.9, f.w, 3.9).rect(0, 6.2, f.w, f.h);
  for (const y of [0.5, 3.9]) glaze(f, 0, y, f.w, y + (y < 1 ? 2.4 : 2.3), -0.01, { grid: [2, 2], frame: WHITE_METAL, tint: '#41525a' });
};

export default {
  build(b) {
    const n = 10, r = 7.3, cx = -6.2, arc = Array.from({ length: n + 1 }, (_, i, a = -Math.PI / 2 + (i / n) * Math.PI) => [cx - r * Math.cos(a), r * Math.sin(a)] as const);
    const top = body(b, { plan: rect(3.65, 0, 19.7, 14.6), storeys: [3.4, 3.3], parapet: 0, roof: TILE_ROOF, wall: rooms, sides: { front: over(rooms, (f) => {
      f.skin(CREAM).block(f.w / 2 - 2.6, 2.95, f.w / 2 + 2.6, 3.2, 2);
      doorway(f, { w: 3.2, h: 2.5, d: 0.1, steps: 1, name: 'ÖĞRENCİ YEMEKHANESİ', letters: [0.36, 3.3, 0.06], main: true });
    }) } });
    body(b, { plan: [...arc].reverse(), storeys: [3.4, 3.3], parapet: 0, roof: TILE_ROOF, short: 0.1, wall: (f) => (f.w > 6 ? plain(YELLOW)(f) : bow(f)) });
    b.mat(...TILE_ROOF);
    b.roof('hip', 19.7, 14.6, 3, { x: 3.65, y: top, overhang: 0.7, thickness: 0.18 });
    b.cone(r + 0.8, 3, { x: cx, y: top, segments: 20 });
  },
} satisfies LandmarkBuilder;
