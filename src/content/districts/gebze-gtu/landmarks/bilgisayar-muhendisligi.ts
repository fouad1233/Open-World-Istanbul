import type { LandmarkBuilder } from '@contracts';
import { body, rect } from './parts/body.ts';
import { bays, fields, over, plain, punched, type Dress } from './parts/dress.ts';
import { columns, doorway } from './parts/entrance.ts';
import { hut, plant } from './parts/roof.ts';
import { DARK_RED, IVORY, RUST, WHITE, WHITE_METAL } from './parts/skins.ts';

/**
 * Computer Engineering, 2007: ivory panels with dark red lines, windows in pairs, a dark red box on white columns over the entrance, rust-coloured
 * stair towers on both flanks. Origin: middle of the footprint; -Z looks east. Plan: OpenStreetMap; faces after photographs of the department.
 */
const GLASS = { grid: [1, 2], frame: WHITE_METAL, tint: '#3e5753' } as const;
const windows: Dress = punched({ wall: IVORY, size: [1.35, 1.65], sill: 1, every: 5, group: 2, gap: 0.3, margin: 0.7, bands: DARK_RED, plinth: [0.5, DARK_RED], glazing: GLASS });
const four: Dress = punched({ wall: IVORY, size: [1.2, 1.65], sill: 1, every: 6.6, group: 4, gap: 0.3, margin: 0.4, bands: DARK_RED, plinth: [0.5, DARK_RED], glazing: GLASS });
/** Upright white fins with a strip of dark glass between each two of them, beside the stair tower. */
const fins: Dress = bays({ wall: IVORY, every: 1.75, pier: 0.7, piers: WHITE, deep: 0.9, from: 0.3, to: 11.2, slab: 0.4, slabs: DARK_RED, glazing: { grid: [1, 2], tint: '#33413f' } });

const porch: Dress = over(
  bays({ wall: IVORY, every: 3.5, pier: 0, from: 0.15, to: 7.1, deep: 2.8, slab: 0.3, slabs: DARK_RED, glazing: { grid: [2, 3], tint: '#3f6660' } }),
  (f) => {
    f.skin(DARK_RED).block(-0.4, 7.1, f.w + 0.4, 12.2, 1.1);
    for (let i = 0; i < 5; i++) {
      const u = f.w / 2 + (i - 2) * 3.3;
      f.b.mat('window', '#3e5753');
      f.rect(u - 0.75, 8.5, u + 0.75, 10.1, 1.13);
      if (f.b.lod < 2) f.skin(WHITE_METAL).frame(u - 0.75, 8.5, u + 0.75, 10.1, 0.32, 1.3, 1.1);
    }
    columns(f, [0.4, 1, 2, 3, 4].map((k, i) => (i === 0 ? 0.6 : (f.w / 4) * k - (i === 4 ? 0.6 : 0))), 7.1, { d: 0.5, size: 0.75, round: true, skin: WHITE });
    doorway(f, { w: 6, h: 2.9, d: -2.7, name: 'BİLGİSAYAR MÜHENDİSLİĞİ', letters: [0.5, 11, 1.12], ink: WHITE_METAL, main: true });
  },
);

export default {
  build(b) {
    const roof = body(b, {
      plan: rect(-0.1, 0, 44.7, 45.1), courts: [rect(0, 0, 10.5, 20)], storeys: [3.7, 3.7, 3.7], parapet: 1.1, wall: plain(IVORY),
      sides: {
        front: fields([14, windows], [17, porch], [0, four]), back: windows,
        right: fields([15.5, windows], [5.6, fins], [4, plain(RUST)], [5.6, fins], [0, windows]),
        left: fields([14.7, windows], [5.6, fins], [4, plain(RUST)], [5.6, fins], [0, windows]),
      },
      court: punched({ wall: IVORY, size: [1.6, 1.6], sill: 1, every: 3.4, glazing: GLASS }),
    });
    // Stair towers: higher than the roof, three slits in front.
    for (const s of [-1, 1]) {
      const slits: Dress = (f) => {
        f.skin(RUST).rect(0, 0, f.w, f.h);
        if (b.lod < 2) for (const y of [2.6, 6.3, 10]) {
          f.b.mat('window', '#3e5753');
          f.rect(f.w / 2 - 0.35, y, f.w / 2 + 0.35, y + 1.2, 0.02);
          f.skin(WHITE_METAL).frame(f.w / 2 - 0.35, y, f.w / 2 + 0.35, y + 1.2, 0.14, 0.05);
        }
      };
      body(b, { plan: rect(s * 22.6, 0.2, 3.4, 4), storeys: [13.2], parapet: 0.3, wall: plain(RUST), coping: RUST, short: 1, sides: { [s > 0 ? 'right' : 'left']: slits } });
    }
    hut(b, 9, 2.2, 6, { x: 4, z: -15, y: roof });
    hut(b, 5, 2.6, 5, { x: -10, z: 13, y: roof });
    plant(b, { x: 8, z: 15, y: roof }, 8, 0);
    b.mat('metal-painted', '#d8d8d4').cylinder(0.05, 6, { x: 21.6, y: 13.1, z: 0.2, segments: 6 });
  },
} satisfies LandmarkBuilder;
