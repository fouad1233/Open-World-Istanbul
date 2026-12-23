import type { LandmarkBuilder } from '@contracts';
import { edges } from '@kit/houses/index.ts';
import { alem, Parts, polygonOutline } from '@kit/ottoman/index.ts';
import { entablature, paintedEaves, palaceFront, TOPKAPI } from '@kit/palace/index.ts';

const BASE = 8.2, ROOM = 5.6, R = 6;

/**
 * Procession Pavilion (1819): twelve-sided room on a corner tower of the palace wall, from which the sultan watched parades and the Sublime Porte
 * across the street. Origin = middle of the map outline, -Z looks to the street. Heights estimated from photographs.
 */
export default {
  build(b) {
    const parts = new Parts(), plan = polygonOutline(12, R);
    b.at(1, 0, -0.4, () => {
      b.mat('ashlar-rough', '#c2b8a2').extrude(plan, BASE, { caps: 'none' }).collideCylinder(R, BASE + ROOM);
      b.at(0, BASE - 0.5, 0, () => entablature(b, { plan, h: 0.6, kind: 'course', out: 0.4, stone: TOPKAPI.trim }));
    });
    parts.at(b, { x: 1, y: BASE, z: -0.4 }, () => {
      for (const e of edges(plan)) parts.at(b, { x: e.x, z: e.z, ry: e.ry }, () => palaceFront(b, { w: e.length, bays: 1, stone: { ...TOPKAPI, wall: { mat: 'plaster', tint: '#e9dcc0' } }, courses: false, storeys: [{ h: ROOM, sill: 0.9, course: 0.5, between: 'pilaster', order: 'tuscan', window: { kind: 'arched', w: 1.7, h: 3.6 } }] }, parts));
      b.at(0, ROOM, 0, () => {
        paintedEaves(b, { plan, out: 1.5, rise: 0.9, inner: 0.8 });
        // Fluted lead tent with an onion tip.
        b.mat('lead').lathe([[5.6, 0.7], [5.2, 1.5], [3.4, 2.6], [1.8, 3.5], [1.1, 4.3], [1.25, 4.8], [0.9, 5.4], [0.2, 6]], { segments: 12, flat: true, caps: false });
        if (b.lod < 2) b.at(0, 5.9, 0, () => alem(b, 1.6));
      });
    });
    // Rooms behind on the wall and the ramp from the park.
    b.mat('ashlar-rough', '#c2b8a2').box(13, BASE, 8, { x: -2, z: 6.6, skip: 'b' }).collideBox(13, BASE + 4, 8, { x: -2, z: 6.6 }).mat('plaster', '#e9dcc0').box(12, 4, 7, { x: -2, y: BASE, z: 6.6, skip: 'b' });
    b.mat('lead').at(-2, BASE + 4, 6.6, () => b.roof('hip', 12, 7, 2, { overhang: 0.8 }));
    b.light([4, 0.5, -12], { color: '#ffd9a3', intensity: 420, range: 26, when: 'night', direction: [-0.2, 0.8, 0.55], angle: 0.7 });
    b.anchor('photo.1', [6, 0, -16], Math.PI);
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
