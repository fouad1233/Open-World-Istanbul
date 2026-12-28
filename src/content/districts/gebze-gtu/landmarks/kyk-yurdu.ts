import type { LandmarkBuilder } from '@contracts';
import { body, rect } from './parts/body.ts';
import { DARK_FRAME, fields, over, punched, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import type { Skin } from './parts/front.ts';
import { WHITE, WHITE_METAL, YELLOW } from './parts/skins.ts';

/**
 * Nilüfer Hatun dormitory: two L-shaped houses of four storeys in pale yellow and white under low grey hipped roofs, between them two halls with a
 * barrel roof (reception, refectory). Origin: middle of the whole site; -Z looks to the campus. Plan: OpenStreetMap; faces after photographs.
 */
const ROOF: Skin = ['metal-painted', '#8f959a'], GREY: Skin = ['plaster', '#a4a6a5'];
const room = (wall: Skin): Dress => punched({ wall, size: [1.05, 1.55], sill: 0.95, every: 3.2, group: 2, gap: 0.35, margin: 0.1, bands: ['plaster', '#b9b8b2'], plinth: [0.9, GREY], glazing: { grid: [1, 2], frame: WHITE_METAL, tint: '#3a4650' } });
const rooms = [room(YELLOW), room(WHITE)] as const, far = room(['plaster', '#e3d9b8']);
/** Fields of yellow and white in turn; one mean colour on the horizon. */
const striped: Dress = (f) => {
  if (f.b.lod === 2) return far(f);
  const n = Math.max(1, Math.round(f.w / 6.6));
  fields(...Array.from({ length: n }, (_, i) => [0, rooms[i % 2]!] as const))(f);
};
const low: Dress = punched({ wall: YELLOW, size: [1.9, 1.7], sill: 0.8, every: 3.4, margin: 0.8, plinth: [0.6, GREY], glazing: { grid: [2, 1], frame: DARK_FRAME } });
const high: Dress = punched({ wall: WHITE, size: [1.3, 1.5], sill: 0.9, every: 3.4, margin: 0.8, glazing: { grid: [2, 1], frame: DARK_FRAME } });

export default {
  build(b) {
    for (const s of [-1, 1]) for (const [x, z, w, d] of [[83, 2, 20.4, 68], [43.2, 25.4, 59.4, 20.9]] as const) {
      const top = body(b, { plan: rect(s * x, z, w, d), storeys: [3.2, 3.05, 3.05, 3.05], parapet: 0, wall: striped, short: 1, roof: ROOF });
      b.mat(...ROOF).roof('hip', w, d, 2.5, { x: s * x, y: top, z, overhang: 0.7, thickness: 0.18 });
    }
    for (const [x, z, w, d, name] of [[-31.3, -22.3, 40.6, 27.1, 'NİLÜFER HATUN KIZ ÖĞRENCİ YURDU'], [29.4, -20.5, 39, 25.2, undefined]] as const) {
      body(b, { plan: rect(x, z, w, d), storeys: [3.6], parapet: 0, wall: low, roof: ROOF, sides: name ? { front: over(low, (f) => {
        f.skin(['plaster', '#6b5c50']).block(f.w / 2 - 4.2, 0, f.w / 2 + 4.2, 4.4, 2.2);
        doorway(f, { w: 4, h: 2.7, d: 2.25, steps: 2, name, letters: [0.34, 3.75, 2.24], ink: WHITE_METAL, main: true });
      }) } : {} });
      const top = body(b, { plan: rect(x, z, w, d), y: 3.6, storeys: [3.4], parapet: 0, wall: high, roof: ROOF });
      b.mat(...ROOF).roof('hip', w, d, 2, { x, y: top, z, overhang: 0.7, thickness: 0.18 });
      const n = b.lod === 2 ? 5 : 11, arc = Array.from({ length: n + 1 }, (_, i, a = (Math.PI * i) / n) => [Math.cos(a) * 7, 1.4 + Math.sin(a) * 2.6] as const);
      b.at(x, top, z, () => b.mat('metal-painted', '#a3a9ad').loft([{ z: -d / 2 + 1.5, outline: [[-7, 0], [7, 0], ...arc] }, { z: d / 2 - 1.5, outline: [[-7, 0], [7, 0], ...arc] }], { capStart: true, capEnd: true, smooth: false }));
    }
    if (b.detail) for (const [x, z] of [[-6, 2], [6, 6], [-40, 3], [42, 3]] as const) gazebo(b, x, z);
  },
} satisfies LandmarkBuilder;

/** Wooden summer house with eight posts, as they stand on the lawns. */
function gazebo(b: Parameters<LandmarkBuilder['build']>[0], x: number, z: number): void {
  b.at(x, 0, z, () => {
    b.mat('wood-light', '#8a5a33').cylinder(2.1, 0.18, { segments: 8, flat: true }).cylinder(2.5, 0.2, { y: 2.6, segments: 8, flat: true, caps: false });
    b.ring(8, 1.95, (r, i) => {
      r.box(0.13, 2.5, 0.13, { y: 0.15 });
      if (i % 4) r.box(1.4, 0.08, 0.06, { y: 0.9, x: 0.75 }).box(1.4, 0.5, 0.04, { y: 0.3, x: 0.75 });
    });
    b.mat('roof-tile-old', '#5f3f35').cone(2.8, 1.1, { y: 2.7, segments: 8, flat: true }).cone(0.8, 0.55, { y: 3.75, segments: 8, flat: true });
    b.collideCylinder(2, 1);
  });
}
