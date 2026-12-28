import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { body, rect } from './parts/body.ts';
import { bays, fields, over, punched, type Dress } from './parts/dress.ts';
import { columns, doorway } from './parts/entrance.ts';
import { RED_BRICK, TILE_ROOF, WHITE, WHITE_METAL } from './parts/skins.ts';

/**
 * Rectorate: the main house of the former agricultural school. Brick below, white plaster above, white windows, one long hipped roof with a gable
 * over the door. Origin: middle of the footprint; -Z looks south to the lawn with the cedars. Plan: OpenStreetMap; faces after photographs.
 */
const W = 75.4, [Z0, Z1] = [-10.8, 4.6], FLOOR = 3.7;
const GLASS = { grid: [2, 2], frame: WHITE_METAL, tint: '#3b4850' } as const;
const low: Dress = punched({ wall: RED_BRICK, size: [1.7, 1.6], sill: 1.05, every: 3.3, margin: 0.8, surround: WHITE, glazing: GLASS, plinth: [0.55, ['concrete', '#a9a59b']] });
const high: Dress = punched({ wall: WHITE, size: [1.7, 1.7], sill: 0.95, every: 3.3, margin: 0.8, glazing: GLASS });
const porch: Dress = over(bays({ wall: RED_BRICK, every: 3, pier: 0, from: 0.3, to: 3.2, deep: 2.4, slab: 0, margin: 0.5, glazing: { grid: [3, 2], frame: ['wood-painted', '#6d4a33'] } }), (f) => {
  columns(f, [0.4, f.w / 3, (f.w / 3) * 2, f.w - 0.4], 3.3, { d: -0.3, size: 0.55, skin: WHITE });
  doorway(f, { w: 3.6, h: 2.6, d: -2.3, steps: 2, main: true });
});

export default {
  build(b) {
    const plan = rect(0, (Z0 + Z1) / 2, W, Z1 - Z0), rear = rect(-1, 7.4, 20.5, 6.4), z = (Z0 + Z1) / 2;
    const none = { parapet: 0, roof: TILE_ROOF } as const;
    body(b, { ...none, plan, storeys: [FLOOR], wall: low, sides: { front: fields([0, low], [12, porch], [0, low]) } });
    body(b, { ...none, plan: rear, storeys: [FLOOR], wall: low });
    const top = body(b, { ...none, plan, y: FLOOR, storeys: [3.6], wall: high });
    body(b, { ...none, plan: rear, y: FLOOR, storeys: [3.6], wall: high });
    if (b.lod < 2) for (const s of [Z0 - 0.04, Z1 + 0.04]) b.mat(...WHITE).box(W + 0.1, 0.35, 0.12, { y: FLOOR - 0.17, z: s });
    b.mat(...TILE_ROOF);
    b.solid(() => {
      b.roof('hip', W, Z1 - Z0, 3.6, { y: top, z, overhang: 0.9, thickness: 0.22 });
      b.at({ x: -1, y: top, z: 6 }, () => b.roof('hip', 20.5, 15, 3.3, { overhang: 0.8, thickness: 0.22 }));
    });
    // Gable over the door, white with a round window; its two slopes run back into the long roof.
    const [low0, high0, meet] = [top - 0.05, top + 2.8, Z0 - 0.9 + 2.8 / 0.418], z0 = Z0 - 1.3;
    b.mat(...TILE_ROOF).tri([6.6, low0, z0], [0, high0, z0], [0, high0, meet]).tri([-6.6, low0, z0], [0, high0, meet], [0, high0, z0]);
    b.mat(...WHITE).tri([5.6, low0, z0 + 0.35], [-5.6, low0, z0 + 0.35], [0, high0 - 0.45, z0 + 0.35]);
    b.box(11.4, 0.3, 1, { y: low0 - 0.3, z: z0 + 0.8 });
    if (!b.detail) return;
    b.at({ y: top + 0.95, z: Z0 - 0.96, rx: Math.PI / 2 }, () => b.mat('window').cylinder(0.42, 0.04, { segments: 18, y: -0.02 }));
    b.at({ y: FLOOR - 0.06, z: Z0 - 0.12 }, () => b.mat('metal-painted', '#22314e').text('REKTÖRLÜK', 0.5, { depth: 0.05 }));
    for (const x of [-24, -9, 11, 26]) b.mat('plaster', '#d9d3c6').box(0.9, 1.6, 0.7, { x, y: top + 2.2, z: z + 1.6 });
    for (const x of [-7.4, 7.4]) flag(b, x, x < 0);
  },
} satisfies LandmarkBuilder;

/** Pole with the flag of the republic on one side, a white one on the other. */
function flag(b: ModelBuilderApi, x: number, white: boolean): void {
  b.at(x, 0, Z0 - 7, () => {
    b.mat('metal-painted', '#dcdcd8').cylinder(0.06, 9, { segments: 8, top: 0.04 });
    b.mat('fabric', white ? '#f0efe9' : '#c8102e').card(2.2, 1.45, { x: 1.15, y: 7.4, wave: 0.12 });
  });
}
