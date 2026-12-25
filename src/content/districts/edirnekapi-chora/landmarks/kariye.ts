/** Chora church (Kariye Camii): brick naos with a ribbed dome on a tall drum, two narthexes, the side chapel on the south, one minaret. −Z = west, apses east. */
import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { leadDome, minaret } from '@kit/ottoman/index.ts';

const BRICK = '#b97f68', STONE = '#d8cdb8';

function body(b: ModelBuilderApi, x: number, z: number, w: number, h: number, d: number): void {
  b.mat('limestone', BRICK).box(w, h, d, { x, z, skip: 'b' });
  b.mat('limestone', STONE);
  if (b.lod < 2) for (const y of [h * 0.36, h * 0.68, h - 0.35]) b.box(w + 0.16, 0.35, d + 0.16, { x, y, z });
  b.mat('limestone', '#8e7d72').box(w - 0.6, 0.45, d - 0.6, { x, y: h, z, taper: [0.9, 0.9] });
  b.collideBox(w, h, d, { x, z });
}

/** Windows round a drum, then the lead dome. */
function drum(b: ModelBuilderApi, x: number, y: number, z: number, r: number, h: number): void {
  b.at(x, y, z, () => {
    b.mat('limestone', BRICK).cylinder(r, h, { segments: 12 });
    if (b.lod < 2) for (let i = 0; i < 12; i++) b.at({ x: 0, y: 0, z: 0, ry: (i * Math.PI) / 6 }, () => b.mat('iron-black').box(r * 0.22, h * 0.62, 0.12, { y: h * 0.2, z: -r }));
    b.at(0, h, 0, () => leadDome(b, { r: r + 0.2, rise: r * 0.7 }));
  });
}

function windows(b: ModelBuilderApi, n: number, from: number, step: number, x: number, y: number, along: 'x' | 'z'): void {
  if (b.lod === 2) return;
  b.mat('iron-black');
  for (let i = 0; i < n; i++) b.box(along === 'x' ? 0.9 : 0.14, 1.9, along === 'x' ? 0.14 : 0.9, along === 'x' ? { x: from + i * step, y, z: x } : { x, y, z: from + i * step });
}

export default {
  build(b) {
    body(b, 0, 4, 16, 12, 17);
    drum(b, 0, 12, 4, 4.4, 4.2);
    body(b, 1, -7, 22, 8.5, 5);
    drum(b, 7, 8.5, -7, 2.2, 2.4);
    drum(b, -5, 8.5, -7, 2.2, 2.4);
    body(b, 1, -12, 24, 6.5, 5);
    body(b, -11, 3, 6, 9, 25);
    drum(b, -11, 9, 3, 2.6, 2.8);
    body(b, 10.5, 4, 5, 9.5, 17);
    for (const [x, r] of [[0, 3.6], [-11, 2.6], [6, 1.8]] as const) {
      b.mat('limestone', BRICK).cylinder(r, x === 0 ? 9 : 6.5, { x, z: x === -11 ? 15.5 : 12.5, segments: 8 });
      b.at(x, x === 0 ? 9 : 6.5, x === -11 ? 15.5 : 12.5, () => leadDome(b, { r: r + 0.1, rise: r * 0.5 }));
    }
    windows(b, 7, -9, 3.2, -14.55, 2.2, 'x');
    windows(b, 7, -7, 3.3, -14.1, 3.4, 'z');
    windows(b, 4, -2, 3.6, 13.1, 4.6, 'z');
    windows(b, 3, -4, 4, -4.6, 8.6, 'x');
    b.mat('iron-black', '#5a3b26').box(2.2, 3.4, 0.2, { x: 1, z: -14.55 });
    b.at(-13, 0, -12, () => minaret(b, { height: 29, balconies: 1 }));
    b.anchor('door.main', [1, 0, -15.5], 0).anchor('photo.1', [-24, 0, -26], -2.4);
  },
} satisfies LandmarkBuilder;
