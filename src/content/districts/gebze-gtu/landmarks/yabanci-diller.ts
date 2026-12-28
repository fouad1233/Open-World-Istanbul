import type { LandmarkBuilder } from '@contracts';
import { body, rect } from './parts/body.ts';
import { bays, fields, glaze, over, plain, punched, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import { Front, type Skin } from './parts/front.ts';
import { plant } from './parts/roof.ts';
import { DARK_RED, WHITE, WHITE_METAL } from './parts/skins.ts';

/**
 * Department of Foreign Languages: two long wings with a hall between them and a round café at the end, two storeys, dark red fins between the
 * windows, brown gables. Origin: middle of the footprint; -Z looks to the stream. Plan: OpenStreetMap; faces after a drone photograph of the
 * university (today's colours; around 2010 the house was blue, orange and yellow).
 */
const SAND: Skin = ['plaster', '#cfc8b8'], BROWN: Skin = ['plaster', '#94705e'];
const windows: Dress = over(
  punched({ wall: SAND, size: [1.3, 1.75], sill: 0.85, every: 3.2, group: 2, gap: 0.12, margin: 0.4, glazing: { grid: [1, 2], frame: WHITE_METAL, tint: '#3a474d' } }),
  (f) => {
    const n = Math.max(1, Math.round((f.w - 0.8) / 3.2)), step = (f.w - 0.8) / n;
    if (f.b.lod < 2) for (let i = 0; i <= n; i++) f.skin(DARK_RED).block(0.4 + step * i - 0.09, 0.5, 0.4 + step * i + 0.09, 7, 0.22, 0, false);
  },
);
const gable: Dress = over(plain(BROWN), (f) => glaze(f, f.w / 2 - 0.6, 1, f.w / 2 + 0.6, 6.4, -0.05, { grid: [1, 4] }));
const hallFront: Dress = over(bays({ wall: BROWN, every: 3.2, pier: 0.25, piers: WHITE, from: 0.2, to: 6.4, margin: 0.6, slab: 0.5, slabs: DARK_RED, deep: 0.5, glazing: { grid: [2, 3] } }), (f) => {
  f.skin(DARK_RED).block(f.w / 2 - 3, 3.1, f.w / 2 + 3, 3.4, 2.4);
  doorway(f, { w: 3.6, h: 2.6, d: 0.1, steps: 1, name: 'YABANCI DİLLER', letters: [0.5, 6.7, 0.04], main: true });
});

/** Café drum: glass between round columns below, a ribbon above, the terrace on the roof behind a white parapet. */
function drum(f: Front): void {
  const { b } = f;
  f.skin(WHITE).rect(0, 0, f.w, 0.3).rect(0, 3.2, f.w, 4.3).rect(0, 6.3, f.w, f.h);
  glaze(f, 0, 0.3, f.w, 3.2, -0.01, { grid: [2, 1], tint: '#33434c' });
  glaze(f, 0, 4.3, f.w, 6.3, -0.01, { grid: [2, 1], tint: '#33434c' });
  if (b.lod < 2) f.skin(DARK_RED).block(0, 3.15, f.w, 3.4, 1.5);
}

export default {
  build(b) {
    const common = { storeys: [3.5, 3.4], parapet: 0.8, coping: WHITE, wall: plain(SAND) } as const, wing: Dress = fields([2.6, gable], [0, windows], [2.6, gable]);
    const roof = body(b, { ...common, plan: rect(9.7, -8.35, 32.2, 8.7), sides: { front: wing, back: wing, left: gable, right: gable } });
    body(b, { ...common, plan: rect(4.3, 16.9, 45.2, 7.8), sides: { front: wing, back: wing, left: gable, right: gable } });
    body(b, { ...common, plan: rect(4.6, 4.5, 11, 17), sides: { left: hallFront, right: windows } });
    // Half a circle of twelve facets towards the stream, closed by a straight back.
    const n = 12, r = 10.4, [cx, cz] = [-16.6, -10.6], arc = Array.from({ length: n + 1 }, (_, i, a = -Math.PI * 0.62 + (i / n) * Math.PI * 1.24) => [cx - r * Math.cos(a), cz + r * Math.sin(a)] as const);
    body(b, { ...common, plan: [...arc].reverse(), short: 0.1, wall: (f) => (f.w > 6 ? windows(f) : drum(f)), roof: ['wood-deck', '#a58a72'], parapet: 1 });
    body(b, { ...common, plan: rect(-8.6, -11, 6.4, 9), parapet: 2, wall: plain(DARK_RED), coping: DARK_RED });
    plant(b, { x: 14, z: -8, y: roof }, 6, 0);
  },
} satisfies LandmarkBuilder;
