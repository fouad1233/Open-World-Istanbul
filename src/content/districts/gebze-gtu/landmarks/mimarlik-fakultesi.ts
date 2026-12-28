import type { LandmarkBuilder, Vec2 } from '@contracts';
import { body } from './parts/body.ts';
import { bays, fields, over, plain, punched, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import type { Skin } from './parts/front.ts';
import { hut, lantern } from './parts/roof.ts';
import { BLACK, DARK_RED, WHITE } from './parts/skins.ts';

/**
 * Faculty of Architecture, block N of 2015: white walls placed between the roots of old cedars, wooden sun fins on the studio, a court towards
 * Mimarlık Sokağı behind which the orange hall shines through. Origin: middle of the footprint; -Z looks south-west. Plan: OpenStreetMap; the idea
 * after the text of the architects, the faces after the official campus map and the neighbouring blocks (no photograph found).
 */
const PLAN: readonly Vec2[] = [[30.5, 9.4], [22.8, 9.4], [22.8, 14.7], [-8.1, 14.7], [-8.1, 8.3], [-30.5, 8.3], [-30.5, -14.7], [1.2, -14.7], [1.2, -1.5], [17.4, -1.5], [17.4, -13.7], [30.5, -13.8]];
const WOOD: Skin = ['wood-light', '#9b6a42'], ORANGE = '#c8753a';
const white = plain(WHITE);
const ribbon: Dress = punched({ wall: WHITE, size: [2.6, 1.6], sill: 1, every: 3.3, margin: 0.6, glazing: { grid: [3, 1], frame: BLACK } });
/** Dark red field between two windows, one on every floor and never above each other. */
const accents: Dress = over(ribbon, (f) => {
  const n = Math.max(1, Math.round((f.w - 1.2) / 3.3)), step = (f.w - 1.2) / n;
  if (f.b.lod < 2 && f.w > 6) f.levels.slice(0, -1).forEach((y, k) => f.skin(DARK_RED).block(0.6 + step * ((k * 2 + 1) % n) - 0.35, y + 0.9, 0.6 + step * ((k * 2 + 1) % n) + 0.35, y + 2.7, 0.06));
});
const studio: Dress = over(
  bays({ wall: WHITE, every: 4.8, pier: 0, from: 0.5, to: 9.6, margin: 1.2, slab: 0.5, slabs: BLACK, deep: 0.5, glazing: { grid: [4, 2], frame: BLACK } }),
  (f) => {
    // Fins only before the two upper floors.
    const n = f.b.lod === 0 ? Math.round((f.w - 2.4) / 0.55) : f.b.lod === 1 ? 16 : 0;
    for (let i = 0; i < n; i++) {
      const u = 1.2 + ((f.w - 2.4) * (i + 0.5)) / n;
      f.skin(WOOD).block(u - 0.06, 3.7, u + 0.06, 9.8, 0.42, 0.06, false);
    }
  },
);
/** Glass of the inner street with the orange wall behind it. */
const hall: Dress = over(bays({ wall: WHITE, every: 4, pier: 0.2, piers: BLACK, from: 0.15, to: 9.4, margin: 0.4, slab: 0.35, slabs: BLACK, deep: 0.35, glazing: { grid: [3, 3], frame: BLACK, tint: ORANGE } }), (f) => {
  f.skin(['metal-painted', ORANGE]).block(f.w / 2 - 3, 2.9, f.w / 2 + 3, 3.15, 2.2);
  doorway(f, { w: 3.6, h: 2.6, d: 0.1, steps: 1, name: 'MİMARLIK FAKÜLTESİ', letters: [0.5, 9.85, 0.04], main: true });
});

export default {
  build(b) {
    const roof = body(b, {
      plan: PLAN, storeys: [3.6, 3.2, 3.2], parapet: 0.8, wall: white, coping: WHITE, sides: { front: ribbon, back: accents, left: accents, right: accents },
      edges: { 6: studio, 7: fields([0, accents], [3, plain(DARK_RED)]), 8: hall, 9: ribbon, 10: over(accents, (f) => f.skin(DARK_RED).block(0, 0, 0.5, f.h, 0.2)) },
    });
    lantern(b, 18, 3.4, 0.8, 0.8, { x: 5, z: 5, y: roof }, true);
    hut(b, 5, 2.4, 5, { x: -14, z: -4, y: roof });
    hut(b, 4, 2.4, 4, { x: 24, z: -2, y: roof });
    // The learning tree of the court: a trunk of steel tubes that open like branches.
    if (b.lod < 2) b.at(9, 0, -8, () => {
      b.mat('steel', '#8a8f92');
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, [c, s] = [Math.cos(a), Math.sin(a)];
        b.tube([[c * 0.18, 0, s * 0.18], [c * 0.22, 2.2, s * 0.22], [c * 1.1, 4, s * 1.1], [c * 2.3, 5.2, s * 2.3]], 0.055, { segments: 6, elbow: 0.6 });
        if (b.detail) for (const k of [-0.35, 0.35]) b.tube([[c * 1.1, 4, s * 1.1], [Math.cos(a + k) * 1.9, 5.6, Math.sin(a + k) * 1.9]], 0.035, { segments: 5 });
      }
      b.collideCylinder(0.3, 2.5);
      b.mat('wood-deck').lathe([[1.3, 0], [1.3, 0.45], [0.8, 0.45], [0.8, 0]], { segments: 20 });
      b.anchor('sit.1', [0, 0.45, -1.05], 0).anchor('sit.2', [0.91, 0.45, 0.52], -2.09);
    });
  },
} satisfies LandmarkBuilder;
