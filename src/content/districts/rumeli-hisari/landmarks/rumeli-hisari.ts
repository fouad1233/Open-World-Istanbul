import type { LandmarkBuilder, ModelBuilderApi, Vec3 } from '@contracts';
import { cannon, cannonballs, curtainWall, greatTower, wallGate, wallTower } from '@kit/fortress/index.ts';
import { flagPole } from '@kit/props/street/flags.ts';

/**
 * Rumeli Hisarı (1452): three great towers, the walls that climb the slope between them and the small towers on the way.
 * Origin: sea level, in the middle of the courtyard; the model is not turned (x east, z south), heights are metres above the sea.
 * Plan and ground heights are read from the outline r7318154 of the map; tower sizes from encyclopaedic sources.
 */
const SARICA: Vec3 = [-29, 42, -124.5], HALIL: Vec3 = [51, 4, -5.5], ZAGANOS: Vec3 = [-49.5, 49, 98.5];

/** Foot of the walls, anticlockwise on the map so that the outside lies on the right of the way: from Zağanos along the south side. */
const SOUTH_EAST: Vec3[] = [
  [-42, 46, 96], [-37, 45, 100], [-25, 41, 91], [-13, 37, 91], [-3, 33, 95], [8, 28, 99], [28, 18, 101], [47, 6, 106],
  [51, 5, 101], [49.5, 5, 86], [49.5, 5, 56],
];
/** After the sea gate, up past the shore tower to the northern tower. */
const EAST_NORTH: Vec3[] = [
  [49.5, 5, 44], [50, 5, 34], [49, 7, 27], [45.4, 9, 14], [50, 4, 2], [51, 4, -6], [45.8, 9, -14], [34, 14, -24], [28, 15, -27],
  [18, 20, -44], [24, 22, -91], [24, 22, -106], [13, 27, -108], [5, 30, -114], [-4, 34, -121], [-18, 38, -120.5], [-27, 41, -124],
];
const WEST: Vec3[] = [
  [-29, 40, -122], [-32, 39, -113], [-27, 36, -85], [-28, 34, -72], [-29, 31, -51], [-31, 30, -39], [-33.5, 29, -19], [-35, 29, -8],
  [-35, 30, 7], [-34, 32, 22], [-31, 36, 41], [-36, 40, 56], [-49, 48, 90],
];
/** Watch towers between the great ones: x, ground, z. */
const SMALL: Vec3[] = [[51, 5, 102], [52, 5, 68], [52, 5, 32], [34.5, 13, -24.5], [18.5, 23, -104], [-28.5, 34, -79], [-31, 30, -45], [-34, 29, -13], [-37, 31, 12], [-36, 39, 51]];

const STYLE = 'ottoman';
/** The great towers: foot, radius, height of the whole tower. */
const GREAT = [[SARICA, 11.9, 28], [HALIL, 11.6, 23], [ZAGANOS, 13.3, 23]] as const;
/** Ground in the middle of the courtyard. */
const COURT = 22;

/** Walls seen from afar: one block for every stretch, with a merlon here and there from middle distance. */
function farWall(b: ModelBuilderApi, path: readonly Vec3[]): void {
  b.mat('limestone', '#b9ad96');
  for (let i = 1; i < path.length; i++) {
    const [ax, ay, az] = path[i - 1]!, [cx, cy, cz] = path[i]!, length = Math.hypot(cx - ax, cz - az), ground = (ay + cy) / 2, foot = Math.min(ay, cy) - 3;
    if (b.lod === 2 && length < 7) continue;
    b.at({ x: (ax + cx) / 2, z: (az + cz) / 2, ry: Math.atan2(az - cz, cx - ax) }, () => {
      b.box(length + 1.5, ground + 11 - foot, 3.6, { y: foot, skip: 'b' });
      if (b.lod === 1) for (let k = 0; k < Math.floor(length / 5); k++) b.box(2.2, 1.6, 0.8, { x: -length / 2 + 3 + k * 5, y: ground + 11, z: 1.4, skip: 'b' });
    });
  }
}

/** Skyline of the fortress: walls, drums that step back and the small towers. */
function far(b: ModelBuilderApi): void {
  for (const path of [SOUTH_EAST, EAST_NORTH, WEST]) farWall(b, path);
  const segments = b.lod === 2 ? 14 : 24;
  for (const [[x, y, z], r, h] of GREAT) {
    const low = h * 0.75;
    b.mat('limestone', '#c0b49c').cylinder(r, low + 6, { x, y: y - 6, z, segments });
    b.cylinder(r * 0.63, h - low, { x, y: y + low, z, segments });
  }
  for (const [x, y, z] of SMALL) b.cylinder(4.5, 17, { x, y: y - 3, z, segments: b.lod === 2 ? 8 : 14 });
  // The flag over the northern tower is seen from across the strait.
  const [x, y, z] = SARICA;
  b.mat('metal-painted', '#dfe0dc').box(0.5, 11, 0.5, { x, y: y + 28, z });
  b.mat('plastic', '#c8102e').box(4.8, 3, 0.2, { x: x + 2.6, y: y + 35.8, z });
}

export default {
  build(b) {
    if (b.lod > 0) return far(b);
    for (const path of [SOUTH_EAST, EAST_NORTH, WEST]) curtainWall(b, { path, h: 11, thickness: 4, style: STYLE, worn: 0.06 });
    b.at({ x: SARICA[0], y: SARICA[1], z: SARICA[2] }, () => greatTower(b, { r: 11.9, h: 21, stages: [{ r: 7.6, h: 7 }], style: STYLE, footing: 9 }));
    b.at({ x: HALIL[0], y: HALIL[1], z: HALIL[2] }, () => greatTower(b, { sides: 12, r: 11.6, h: 17, stages: [{ r: 7.4, h: 6 }], style: STYLE, footing: 5 }));
    b.at({ x: ZAGANOS[0], y: ZAGANOS[1], z: ZAGANOS[2] }, () => greatTower(b, { r: 13.3, h: 17, stages: [{ r: 8.4, h: 6 }], style: STYLE, footing: 10 }));
    for (const [x, y, z] of SMALL) b.at({ x, y, z }, () => wallTower(b, { shape: 'round', w: 9, h: 13.5, style: STYLE, footing: 6 }));
    // The visitors' gate on the shore road, looking east.
    b.at({ x: 49.5, y: 5, z: 50, ry: -Math.PI / 2 }, () => wallGate(b, { towers: false, length: 12, w: 2.8, h: 3.8, wallH: 11, style: STYLE }));
    b.at({ x: SARICA[0], y: SARICA[1] + 26, z: SARICA[2] }, () => flagPole(b, { h: 11, flag: 3.4 }));

    // Stub of the minaret of the mosque that stood in the middle of the courtyard.
    b.at({ x: -2.5, z: -8 }, () => {
      b.mat('limestone', '#c9bfa8').cylinder(2, COURT + 4.5, { segments: 8 });
      b.mat('brick-old').cylinder(1.3, 7, { y: COURT + 4.5, segments: 12 });
      b.at({ y: COURT }, () => b.collideCylinder(2, 11));
    });
    // The great guns that closed the strait lie on a stone bed in front of the shore tower.
    b.mat('limestone', '#a79c87').box(5, 4.4, 22, { x: 58.5, z: 14, skip: 'b' });
    for (const z of [6, 12, 18]) b.at({ x: 58.5, y: 4.4, z, ry: -Math.PI / 2 }, () => cannon(b, { kind: 'bombard' }));
    b.at({ x: 58.5, y: 4.4, z: 23 }, () => cannonballs(b, { stone: true, r: 0.33 }));
    b.light([66, 8, -5], { color: '#ffc98a', intensity: 500, range: 45, when: 'night' });
    b.anchor('photo.1', [72, 4.5, 40], Math.PI / 4);
  },
} satisfies LandmarkBuilder;
