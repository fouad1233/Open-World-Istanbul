import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { imperialMosque } from '@kit/ottoman/index.ts';
import { chimney, courtyardWall, littleDome, portico } from '@kit/ottoman/index.ts';

/**
 * Şemsi Paşa Külliyesi, Sinan, 1580: the little mosque right on the water ("birds do not perch on it"), turned
 * towards Mecca, and the L-shaped madrasa (now a library) around its yard. Origin in the middle of the mosque,
 * −Z = north, so the model axes are the map's. Plan from the map footprints.
 */
export default {
  build(b) {
    b.at({ ry: Math.PI / 4 }, () => {
      imperialMosque(b, {
        dome: { diameter: 8.4, height: 15.2, windows: 12 }, hall: { width: 11.6, depth: 11.6, wall: 9.4 }, tympanum: [3, 1],
        portico: { bays: 3, depth: 3.2, columnH: 3.4 },
        minarets: [{ at: 'front', side: 'right', height: 24, radius: 0.85, balconies: 1, style: 'classical' }],
        platform: 0.5,
      });
      // the tomb of the pasha leans against the mosque on the water side
      b.mat('limestone').box(4.6, 5, 7, { x: 8, z: 0.5, bevel: 0.05 });
      b.mat('lead').at(8, 5, 0.5, () => b.roof('hip', 4.8, 7.2, 1.4, { overhang: 0.35 }));
      b.collideBox(4.6, 5, 7, { x: 8, z: 0.5 });
    });
    // west wing looks east into the yard, south wing looks north
    b.at(-24, 0, 5.7, () => b.at({ ry: -Math.PI / 2 }, () => wing(b, 32, 7.6)));
    b.at(-10.5, 0, 17, () => wing(b, 19, 9));
    b.at(-11, 0, -11.5, () => courtyardWall(b, { length: 16, h: 2.6, windows: 5 }));
    b.anchor('sit.1', [-4, 0.45, -12], 0).anchor('sit.2', [2, 0.45, -13], 0).anchor('photo.1', [6, 0, -18], Math.PI * 0.8);
  },
} satisfies LandmarkBuilder;

/** A range of cells with a domed arcade in front (−Z), `length` along X. */
function wing(b: ModelBuilderApi, length: number, depth: number): void {
  const front = 3, cells = depth - front, h = 4.2, n = Math.max(2, Math.round(length / 3.8)), bay = length / n;
  b.mat('limestone').box(length, h, cells, { z: depth / 2 - cells / 2, bevel: 0.05 });
  b.collideBox(length, h, cells, { z: depth / 2 - cells / 2 });
  b.mat('marble-grey').box(length + 0.3, 0.22, cells + 0.3, { y: h, z: depth / 2 - cells / 2 });
  b.at(0, 0, -depth / 2, () => portico(b, { bays: n, bay, depth: front, columnH: 2.7, top: h, sides: false }));
  if (b.lod === 2) { b.mat('lead').at(0, h + 0.2, depth / 2 - cells / 2, () => b.roof('hip', length, cells, 1.2, { overhang: 0.2 })); return; }
  for (let i = 0; i < n; i++) {
    const x = -length / 2 + bay * (i + 0.5);
    b.at(x, h + 0.2, depth / 2 - cells / 2, () => littleDome(b, Math.min(bay, cells) * 0.4));
    if (i % 2 === 0) b.at(x + bay / 2, h, depth / 2 - 0.6, () => chimney(b, { h: 1.8, r: 0.25 }));
    if (b.detail) b.mat('iron-black').box(1.1, 1.3, 0.12, { x, y: 1.1, z: depth / 2 + 0.02 }).mat('marble').box(1.4, 0.2, 0.2, { x, y: 2.45, z: depth / 2 + 0.05 });
  }
}
