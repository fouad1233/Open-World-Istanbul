import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { type Deck, deckLine, gantry } from '@kit/bridges/index.ts';
import { TO_ASIA_LINE, TO_EUROPE_LINE } from './parts/axis.ts';

/**
 * Former toll plaza behind the Asian end of the bridge. The booths are gone; portals with antennas and cameras read the cars that drive to Asia.
 * Origin: sea level below the first portal; the model is not turned.
 */
const toAsia = deckLine(TO_ASIA_LINE, 17), toEurope = deckLine(TO_EUROPE_LINE, 13.4);
const FIRST = 353, LANES = [-6.3, -2.1, 2.1, 6.3];

export default {
  build(b) {
    if (b.lod === 2) {
      for (const s of [FIRST, FIRST + 14]) toAsia.inside(b, s, () => b.mat('steel', '#a4abaf').box(20, 1.1, 0.9, { y: 6.2 }).mirrorX(() => b.box(0.5, 7.3, 0.5, { x: 9.8 })));
      return;
    }
    gantry(b, toAsia, { s: FIRST, width: 19.6, signs: LANES.map((x) => ({ text: 'HGS', x, w: 2.4, h: 1.1, kind: 'motorway' as const })) });
    gantry(b, toAsia, { s: FIRST + 14, width: 19.6, signs: [] });
    for (const s of [FIRST, FIRST + 14]) readers(b, toAsia, s);
    gantry(b, toAsia, { s: FIRST - 130, width: 15.6, signs: [{ text: 'SERBEST GEÇİŞ', w: 6.4, h: 1.6 }, { text: '50', x: 5.4, kind: 'lane' }, { text: '50', x: -5.4, kind: 'lane' }] });
    gantry(b, toEurope, { s: 90, width: 15.2, signs: [{ text: 'KÖPRÜ  Avrupa', x: 3.4, w: 6 }, { text: 'Beşiktaş  Şişli', x: -3.4, w: 6 }] });
    controlHut(b);
  },
} satisfies LandmarkBuilder;

/** Antennas, cameras and flash lamps under a portal: one set for each lane. */
function readers(b: ModelBuilderApi, deck: Deck, s: number): void {
  if (!b.detail) return;
  b.instances(LANES.map((x) => { const p = deck.at(s, x, 6.05); return { x: p[0], y: p[1], z: p[2], ry: deck.yaw(s) + Math.PI }; }), () => {
    b.mat('plastic', '#e6e7e3').box(0.5, 0.1, 0.5, { y: -0.08, z: -0.4 });
    b.mat('metal-painted', '#3c4347').box(0.16, 0.16, 0.42, { x: 0.9, y: -0.2, z: -0.4 }).box(0.24, 0.2, 0.14, { x: -0.9, y: -0.2, z: -0.4 });
    b.mat('led-red').box(0.05, 0.05, 0.02, { x: 0.9, y: -0.14, z: -0.62 });
  });
}

/** Cabin of the system with its air conditioner and aerial, on the shoulder. */
function controlHut(b: ModelBuilderApi): void {
  toAsia.inside(b, FIRST + 7, () => {
    b.mat('concrete', '#b8b4aa').box(2.6, 0.3, 5, { x: 12.4, y: -0.25 });
    b.mat('metal-painted', '#d9dbd6').box(2.2, 2.5, 4.4, { x: 12.4, y: 0.05, bevel: 0.04 }).mat('metal-painted', '#5f6b71').box(2.4, 0.14, 4.6, { x: 12.4, y: 2.55 });
    b.box(0.05, 2, 0.9, { x: 11.28, y: 0.1, z: 1.2 });
    b.collideBox(2.2, 2.6, 4.4, { x: 12.4 });
    if (b.detail) b.at({ x: 12.4, y: 2.69 }, () => b.greeble('ac')).at({ x: 13.2, y: 2.69, z: 1.8 }, () => b.cylinder(0.03, 2.2, { segments: 6 }));
  });
}
