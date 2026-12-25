/** Yedikule Fortress: the Golden Gate in the west wall of 439, closed to a pentagon by Mehmed II in 1458 with three great towers. Model axes = world axes; outline from the map. */
import type { LandmarkBuilder, Vec3 } from '@contracts';
import { curtainWall, goldenGate, greatTower, wallGate, wallTower } from '@kit/fortress/index.ts';
import { minaret } from '@kit/ottoman/index.ts';

const ring: Vec3[][] = [
  [[-68, 0, 100], [-39, 0, 91], [2, 0, 64], [47, 0, 56], [53, 0, 2], [68, 0, -34]],
  [[28, 0, -67], [4, 0, -102], [-32, 0, -87], [-81, 0, -83], [-107, 0, -131]],
  [[-107, 0, -131], [-53, 0, 26]],
];

export default {
  build(b) {
    for (const path of ring) curtainWall(b, { path, h: 12, thickness: 4, style: 'theodosian', decay: 0.15, ivy: 0.2, seed: 11 });
    // The entrance in the north-east wall.
    b.at({ x: 48, y: 0, z: -50.5, ry: -0.88 }, () => wallGate(b, { towers: false, length: 52, w: 3.6, h: 5, wallH: 11, style: 'theodosian', seed: 4 }));
    b.at({ x: -60.5, y: 0, z: 63, ry: 1.37 }, () => goldenGate(b, { blocked: true, decay: 0.15 }));
    b.at(68, 0, -34, () => greatTower(b, { sides: 12, r: 11, h: 20, roof: true, stages: [{ r: 8, h: 5 }] }));
    b.at(47, 0, 56, () => greatTower(b, { r: 11, h: 22 }));
    b.at(4, 0, -102, () => greatTower(b, { r: 10, h: 22 }));
    for (const [x, z] of [[-39, 91], [-81, -83], [-107, -131], [-53, 26]] as const) b.at(x, 0, z, () => wallTower(b, { shape: 'pentagon', w: 11, h: 18, decay: 0.25, footing: 2, seed: 9 }));
    // The minaret of the garrison mosque, all that is left of it in the yard.
    b.at(-8, 0, -12, () => minaret(b, { height: 17, balconies: 1 }));
    b.anchor('photo.1', [-95, 0, 70], -Math.PI / 2);
  },
} satisfies LandmarkBuilder;
