import type { LandmarkBuilder, Vec2 } from '@contracts';
import { body } from './parts/body.ts';
import { glaze, over, plain, punched, WHITE_FRAME, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import { acUnit } from './parts/outside.ts';
import { GREY_PLASTER, PALE, WHITE } from './parts/skins.ts';

/**
 * Architecture, block M: two white storeys behind cedars, over the door tall windows between grey fins. Origin: middle of the footprint; -Z looks
 * north-east to the car park and the road. Plan: OpenStreetMap; the front after a film of the owner of the game (December 2026, seen between trees).
 */
const PLAN: readonly Vec2[] = [[-16.2, -10.6], [16.2, -10.6], [16.2, 0.3], [8.7, 0.3], [8.7, 10.6], [-9.6, 10.6], [-9.6, 0.6], [-16.2, 0.6]];
const rooms: Dress = punched({ wall: WHITE, size: [1.9, 1.5], sill: 0.95, every: 3.5, margin: 0.7, glazing: { grid: [3, 1], frame: WHITE_FRAME, tint: '#55666f' } });
/** Middle of the front: grey fins between upright windows above a white band, the door under it. */
const front: Dress = (f) => {
  const [a, c] = [f.w / 2 - 6.6, f.w / 2 + 6.6];
  rooms(f.part(0, a)), rooms(f.part(c, f.w));
  const m = f.part(a, c), n = 8, step = m.w / n;
  m.skin(WHITE).rect(0, 0, m.w, m.h);
  glaze(m, 0.2, 0.15, m.w - 0.2, 2.75, -0.02, { grid: [9, 1], frame: WHITE_FRAME, tint: '#46565f' });
  glaze(m, 0.2, 4.05, m.w - 0.2, 6.3, -0.02, { grid: [16, 1], frame: WHITE_FRAME, bar: 0.07, tint: '#5a6c76' });
  if (m.b.lod < 2) for (let i = 0; i <= n; i++) m.skin(GREY_PLASTER).block(Math.max(0, step * i - 0.24), 3.95, Math.min(m.w, step * i + 0.24), 6.5, 0.32, 0);
  m.skin(WHITE).block(0, 3.05, m.w, 3.85, 1.5);
  doorway(m, { w: 2.6, h: 2.4, d: 0.12, steps: 1, name: 'MİMARLIK M BLOK', letters: [0.34, 3.28, 1.53], main: true });
};

export default {
  build(b) {
    body(b, { plan: PLAN, storeys: [3.55, 3.3], parapet: 0.75, wall: rooms, coping: PALE, sides: { front } });
    if (b.detail) for (const y of [2.1, 2.95]) acUnit(b, { x: -14.6, y, z: -10.6 });
    if (b.detail) for (const x of [-11.5, 12.4]) acUnit(b, { x, y: 3.45, z: -10.6 });
  },
} satisfies LandmarkBuilder;
