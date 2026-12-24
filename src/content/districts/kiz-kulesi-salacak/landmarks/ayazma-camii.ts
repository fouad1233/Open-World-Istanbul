import type { LandmarkBuilder, ModelBuilderApi, OpeningSpec } from '@contracts';
import { baroqueMosque, gate, portico } from '@kit/ottoman/index.ts';

const HALL = 20, FLOOR = 2.4, LODGE_H = 9.4, STONE = '#c3bfb4';

/**
 * Ayazma Mosque, 1758-61: a high cube on four great arches under one dome, heavy corner turrets, portico of three domes above a broad stair,
 * sultan's lodge on stone brackets to the left of the visitor, one minaret to the right. The origin is the middle of the dome, -Z looks away from Mecca (312 degrees).
 * Dome and length follow the outline of the map, heights are estimated from photographs against the width of the dome.
 */
export default {
  build(b) {
    baroqueMosque(b, {
      hall: { size: HALL, wall: 14.5 }, dome: { r: 7.7, height: 27.6, windows: 20, drum: 3.4 }, facade: 'arch', turrets: { r: 1.45, h: 5.2 },
      minarets: [{ side: 'left', at: 'hall', height: 39, radius: 1.05, balconies: 1, floors: [0.72], style: 'baroque', cap: 'limestone-pale' }],
      platform: FLOOR, stone: 'limestone-pale',
    });
    b.at(0, FLOOR, -HALL / 2 - 6.2, () => portico(b, { bays: 3, bay: 6.6, depth: 5.6 }));
    entrance(b);
    lodge(b);
    if (b.lod < 2) b.at(0, -0.15, -25, () => {
      gate(b, { style: 'baroque' });
      for (const s of [1, -1]) b.mat('ashlar-rough', '#a9a294').box(8.5, 3.6, 0.6, { x: s * 6.9, y: -1.2 }).mat('limestone-pale', STONE).box(8.6, 0.18, 0.8, { x: s * 6.9, y: 2.4 }).collideBox(8.5, 3.6, 0.6, { x: s * 6.9, y: -1.2 });
    });
  },
} satisfies LandmarkBuilder;

/** Terrace of the portico and the broad stair in front of it. */
function entrance(b: ModelBuilderApi): void {
  const z = -HALL / 2 - 6.6;
  b.mat('marble-grey').box(22, FLOOR, 5.4, { z: z + 2.6 }).collideBox(22, FLOOR, 5.4, { z: z + 2.6 });
  if (b.lod === 2) return;
  b.solid(() => void b.mat('marble', '#d5d1c7').at(0, 0, z - 4.7, () => b.stairs(11, FLOOR / 14, 0.335, 14, { solid: true })));
  for (const s of [1, -1]) {
    b.mat('limestone-pale', STONE).box(0.7, FLOOR + 0.5, 4.9, { x: s * 5.85, z: z - 2.3 }).collideBox(0.7, FLOOR + 0.5, 4.9, { x: s * 5.85, z: z - 2.3 });
    if (b.detail) b.anchor(`sit.${s > 0 ? 1 : 2}`, [s * 4.6, 0.35, z - 4.2], 0);
  }
}

/** Two-storey lodge at the left flank with its upper floor on brackets. */
function lodge(b: ModelBuilderApi): void {
  const w = 5.6, d = 13, x = HALL / 2 + w / 2 - 0.2, z = 2.5;
  const rows = (length: number, n: number): OpeningSpec[] => Array.from({ length: n }, (_, i): OpeningSpec[] => {
    const at = ((i + 0.5) * length) / n;
    return [{ x: at, y: 1.2, w: 1, h: 1.9, window: { grille: 'grid', surround: 0.12 } }, { x: at, y: 5.3, w: 1.15, h: 2.5, shape: 'round', window: { panes: [2, 4], surround: 0.14 } }];
  }).flat();
  b.at(x, 0, z, () => {
    b.collideBox(w, LODGE_H, d);
    b.mat('limestone-pale', STONE);
    if (b.lod === 2) b.box(w, LODGE_H, d);
    else {
      b.at({ x: w / 2, ry: -Math.PI / 2 }, () => void b.wall(d, LODGE_H, 0.7, rows(d, 5), { glass: 'glass-lit' }));
      b.at({ z: -d / 2 }, () => void b.wall(w, LODGE_H, 0.7, rows(w, 2), { glass: 'glass-lit' })).at({ z: d / 2, ry: Math.PI }, () => void b.wall(w, LODGE_H, 0.7, rows(w, 2), { glass: 'glass-lit' }));
      b.box(0.35, 0.4, d + 0.4, { x: w / 2 + 0.12, y: 4.3 }).box(0.45, 0.35, d + 0.5, { x: w / 2 + 0.1, y: LODGE_H - 0.35 });
      // Bay above the street on three brackets.
      b.at({ x: w / 2 + 0.6, y: 4.7 }, () => {
        b.box(1.3, 3.9, 4.6).mat('glass-lit').box(0.05, 2.3, 0.9, { x: 0.66, y: 0.8, z: -1.3 }).box(0.05, 2.3, 0.9, { x: 0.66, y: 0.8 }).box(0.05, 2.3, 0.9, { x: 0.66, y: 0.8, z: 1.3 });
        b.mat('limestone-pale', STONE).repeat(3, [0, 0, 1.9], () => void b.box(1.2, 0.9, 0.4, { y: -0.9, taper: 1 }));
        b.mat('lead').box(1.6, 0.2, 5, { y: 3.9 });
      });
    }
    b.mat('lead').roof('hip', d, w, 1.3, { y: LODGE_H, ry: Math.PI / 2, overhang: 0.25 });
  });
}
