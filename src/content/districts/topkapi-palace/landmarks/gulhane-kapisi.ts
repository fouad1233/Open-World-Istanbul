import type { LandmarkBuilder } from '@contracts';
import { rectPlan } from '@kit/houses/index.ts';
import { archRing } from '@kit/ottoman/index.ts';
import { crestRow, entablature, TOPKAPI } from '@kit/palace/index.ts';
import { passage } from './parts/passage.ts';

const W = 11.4, D = 14, H = 13.3, OPEN = 4;

/**
 * Street gate of Gülhane Park: a battlemented block with one tall arch in the palace wall. It wraps the two wall ends of the map, which leave
 * only a slit of a metre between them. Origin = middle of the passage, -Z looks to the street with the tram. Size follows the wall of the map.
 */
export default {
  build(b) {
    const side = (W - OPEN) / 2, trim = TOPKAPI.trim;
    b.mat('limestone', '#b9ae9a').arch(OPEN, 6.4, D, { shape: 'pointed', pier: side, top: H - 6.4 });
    for (const s of [1, -1]) b.collideBox(side, H, D, { x: s * (OPEN + side) / 2 });
    b.at(0, H - 0.4, 0, () => entablature(b, { plan: rectPlan(W, D), h: 0.4, kind: 'course', stone: trim }));
    b.mat('lead').box(W - 0.6, 0.1, D - 0.6, { y: H, skip: 'b' });
    if (b.lod === 2) return void b.mat('limestone', '#c4bcab').box(W, 1.1, D, { y: H, skip: 'b' });
    b.at(0, H, 0, () => crestRow(b, { plan: rectPlan(W, D), h: 1.3, step: 1.6, t: 0.6, stone: { mat: 'limestone', tint: '#c4bcab' } }));
    for (const ry of [0, Math.PI]) b.at({ ry }, () => archRing(b, OPEN, 2.9, 3.5, 0.55, -D / 2 - 0.05, 15, ['#e4ddcd', '#9b7f6c']));
    b.sign('GÜLHANE PARKI', 4.6, 0.7, { y: 8.1, z: -D / 2 - 0.08, color: '#efe3bd', background: '#28443a' });
    b.light([0, 5, -D / 2 - 1], { color: '#ffcf90', intensity: 160, range: 14, when: 'night' });
    b.anchor('photo.1', [3, 0, -D / 2 - 9], Math.PI);
  },
  live: (ctx, site) => passage(ctx, site, {
    outside: [0, 0, -D / 2 - 1.4], inside: [0, 0, D / 2 + 1.4],
    enter: { tr: "Gülhane'ye gir", en: 'Enter Gülhane Park' }, leave: { tr: 'Caddeye çık', en: 'Go out to the street' },
  }),
} satisfies LandmarkBuilder;
