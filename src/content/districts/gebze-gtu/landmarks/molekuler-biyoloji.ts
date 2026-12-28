import type { LandmarkBuilder } from '@contracts';
import { body, rect } from './parts/body.ts';
import { bays, fields, over, plain, punched, type Dress } from './parts/dress.ts';
import { columns, doorway } from './parts/entrance.ts';
import { hut, plant, solar } from './parts/roof.ts';
import { DARK_RED, RUST, WHITE, WHITE_METAL } from './parts/skins.ts';

/**
 * Molecular Biology and Genetics: white walls with brown fields, paired windows, a dark red frame over a porch on white columns, a rust-coloured
 * stair tower. Origin: middle of the footprint; -Z looks north. Plan: OpenStreetMap, projections under 1.5 m simplified; faces after the drone
 * survey of Sefercik et al. (2021).
 */
const GLASS = { grid: [2, 2], frame: WHITE_METAL, tint: '#38464a' } as const;
const windows: Dress = punched({ wall: WHITE, size: [1.3, 1.7], sill: 0.95, every: 4.6, group: 2, gap: 0.35, margin: 0.6, glazing: GLASS });
/** Upright dark glass between brown and white fields. */
const upright: Dress = bays({ wall: WHITE, every: 3.4, pier: 1.5, piers: ['plaster', '#8d5647'], from: 0.6, to: 10.6, slab: 0.9, slabs: ['metal-painted', '#343b40'], deep: 0.35, glazing: { grid: [2, 2] } });
const porch: Dress = over(bays({ wall: WHITE, every: 3.6, pier: 0, from: 0.15, to: 7.2, deep: 2.6, slab: 0.3, slabs: DARK_RED, glazing: { grid: [3, 3] } }), (f) => {
  f.skin(DARK_RED).block(-0.3, 7.2, f.w + 0.3, 12, 1);
  f.b.mat('window', '#38464a');
  f.rect(1, 8.4, f.w - 1, 10.6, 1.03);
  if (f.b.lod < 2) f.skin(WHITE_METAL).frame(1, 8.4, f.w - 1, 10.6, 0.2, 1.12, 1);
  columns(f, [0.5, f.w * 0.27, f.w / 2, f.w * 0.73, f.w - 0.5], 7.2, { d: 0.45, size: 0.7, round: true, skin: WHITE });
  doorway(f, { w: 5, h: 2.8, d: -2.5, main: true });
});

export default {
  build(b) {
    const roof = body(b, {
      plan: rect(0, 0, 48.4, 48), courts: [rect(3, 3, 12, 14)], storeys: [3.7, 3.6, 3.6], parapet: 1, wall: plain(WHITE), coping: WHITE,
      sides: { front: fields([13, windows], [15, porch], [7, upright], [0, windows]), left: fields([14, windows], [12, upright], [4, plain(RUST)], [0, windows]), right: fields([9, windows], [28, upright], [0, windows]), back: fields([9, windows], [22, upright], [0, windows]) },
      court: windows,
    });
    body(b, { plan: rect(-24, 6, 3, 4), storeys: [13.4], parapet: 0.4, wall: plain(RUST), coping: RUST, short: 1 });
    for (const [x, z, w, d] of [[-14, -14, 16, 14], [12, -14, 18, 12], [-14, 12, 14, 16], [17, 8, 8, 24]] as const) solar(b, w, d, { x, y: roof, z });
    hut(b, 6, 2.6, 6, { x: -5, z: 18, y: roof });
    plant(b, { x: 0, z: -18, y: roof }, 8, 1);
  },
} satisfies LandmarkBuilder;
