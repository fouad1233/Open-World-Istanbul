import type { LandmarkBuilder } from '@contracts';
import { leadDome, minaret } from '@kit/ottoman/index.ts';
import { body, rect } from './parts/body.ts';
import { bays, over, plain, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import type { Skin } from './parts/front.ts';
import { BLACK } from './parts/skins.ts';

/**
 * Hünkâr Çeşmesi mosque: a grey hall of two storeys with ribbon windows, a small ribbed dome on an octagon and one slender minaret beside it.
 * Origin: middle of the footprint; -Z looks north-west, away from Mecca. Plan: OpenStreetMap; form after the official campus map (no photograph found).
 */
const GREY: Skin = ['plaster', '#9a9da0'];
const ribbon: Dress = bays({ wall: GREY, every: 6, pier: 0.7, margin: 1, from: 0.9, to: 6.7, slab: 1.5, slabs: GREY, deep: 0.18, glazing: { grid: [4, 1], frame: BLACK } });

export default {
  build(b) {
    const roof = body(b, {
      plan: rect(0, -0.4, 39.2, 14.8), storeys: [3.7, 3.6], parapet: 0.7, wall: plain(GREY), coping: ['concrete', '#b9babb'],
      sides: { left: ribbon, right: ribbon, back: ribbon, front: over(ribbon, (f) => {
        f.skin(['concrete', '#b9babb']).block(f.w / 2 - 3.6, 3.2, f.w / 2 + 3.6, 3.5, 3);
        for (const k of [-3.2, 3.2]) f.skin(['concrete', '#b9babb']).block(f.w / 2 + k - 0.18, 0, f.w / 2 + k + 0.18, 3.2, 2.8, 2.44, false);
        doorway(f, { w: 3.2, h: 2.6, d: 0.1, steps: 2, main: true });
      }) },
    });
    b.at(4, roof, 0, () => {
      b.mat(...GREY).cylinder(5, 1.7, { segments: 8, flat: true, start: Math.PI / 8 });
      if (b.lod < 2) b.ring(8, 4.62, () => b.mat('window').window(1.5, 0.9, { y: 0.45, glass: 'window', frame: BLACK[0], sill: false }));
      b.at(0, 1.7, 0, () => leadDome(b, { r: 4.5, rise: 3.7, alem: 1.2 }));
    });
    b.at(-4.6, roof - 0.2, 0.6, () => minaret(b, { height: 15.5, balconies: 1 }));
    if (b.detail) b.at(0, 0, -7.95, () => b.mat('metal-painted', '#2f3437').text('HÜNKÂR ÇEŞMESİ CAMİİ', 0.42, { y: 3.72, depth: 0.05 }));
  },
} satisfies LandmarkBuilder;
