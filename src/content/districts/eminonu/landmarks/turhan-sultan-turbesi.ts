import type { LandmarkBuilder } from '@contracts';
import { courtyardWall, graveyard, littleDome, moulding, Parts, rectOutline, facade, tomb } from '@kit/ottoman/index.ts';

/**
 * Tomb of Turhan Hatice Sultan (1682), who finished the New Mosque; one of the largest tombs in the city, five sultans lie here.
 * Origin: middle of the plot; −Z = porch (north-west, towards the mosque). At −X the later annexe, Cedid Havatin. Sizes from the outline of the map, heights estimated from photographs.
 */
export default {
  build(b) {
    const parts = new Parts();
    parts.at(b, { x: 7, y: 0, z: 1 }, () => {
      b.mat('ashlar-rough').box(19, 1.4, 19, { y: -1, skip: 'b' });
      parts.at(b, { x: 0, y: 0.4, z: 0 }, () => tomb(b, { sides: 4, r: 7.8, h: 11.4 }, parts));
    });
    parts.at(b, { x: -14.5, z: -1.6 }, () => {
      const w = 16, d = 16, h = 7.4;
      b.mat('ashlar-rough').box(w + 0.6, 2, d + 0.6, { y: -1.7, skip: 'b' });
      for (const [k, x, z] of [[0, 0, -d / 2], [1, -w / 2, 0], [2, 0, d / 2], [3, w / 2, 0]] as const) parts.at(b, { x, z, ry: k * Math.PI / 2 }, () => facade(b, { length: 16, h, thickness: 0.7, collide: false, stone: 'brick-byzantine', rows: [{ kind: 'grille', w: 1.2, h: 2, y: 1.1, count: 4 }, { kind: 'lattice', w: 1.1, h: 1.5, y: 4.6, count: 4 }] }, parts));
      b.collideBox(w, h, d);
      b.mat('limestone');
      moulding(b, rectOutline(w, d), h - 0.4, 0.7);
      b.mat('lead').box(w - 0.2, 0.2, d - 0.2, { y: h - 0.05, skip: 'b' });
      for (const x of [-4, 4]) for (const z of [-4, 4]) b.at(x, h, z, () => littleDome(b, 3.2, { drum: 0.9 }));
    });
    if (b.lod < 2) parts.at(b, { x: -3, z: 12.4 }, () => { courtyardWall(b, { length: 9, h: 2.8 }, parts); parts.at(b, { x: 0, z: -2.6 }, () => graveyard(b, { width: 8, depth: 4, wall: false }, parts)); });
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
