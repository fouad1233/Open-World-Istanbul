import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { drawProp } from '@kit/props/index.ts';

/** The pavilions of Büyük Çamlıca hill: a large eight-sided kiosk with wide lead eaves, two open gazebos, tulip beds and a
 *  balustrade over the view. Origin: middle of the large kiosk; −Z looks west over the city. Shape from memory of the municipal kiosks. */
const EIGHT = { segments: 8 } as const;

function kiosk(b: ModelBuilderApi, r: number, closed: boolean): void {
  b.mat('limestone', '#d9cfb8').cylinder(r + 0.5, 0.6, EIGHT);
  b.collideCylinder(r + 0.5, 0.6);
  const posts = 8;
  if (b.lod < 2) b.mat('wood-painted', '#efe8da').ring(posts, r, (c) => c.box(0.22, 3.6, 0.22, { y: 0.6 }));
  if (closed) {
    b.mat('plaster', '#e7c9a0').cylinder(r * 0.62, 3.6, { ...EIGHT, y: 0.6 });
    b.collideCylinder(r * 0.62, 4);
    if (b.detail) b.ring(posts, r * 0.62 * 0.92, (c) => { c.mat('wood-dark').box(1.05, 2.3, 0.08, { y: 1.3, z: 0.03 }); c.mat('glass-lit').box(0.85, 2.05, 0.08, { y: 1.42, z: 0.07 }); }, { start: Math.PI / 8 });
  }
  b.mat('wood-dark').cylinder(r + 1.3, 0.3, { ...EIGHT, y: 4.2 });
  b.mat('lead').lathe([[r + 1.5, 4.5], [r * 0.85, 5.2], [r * 0.45, 6.4], [r * 0.18, 7.2], [0, 7.5]], EIGHT);
  b.mat('gold').cone(0.14, 1.1, { y: 7.4 });
}

export default {
  build(b) {
    kiosk(b, 5.5, true);
    for (const s of [-1, 1]) b.at({ x: s * 17, z: 4, s: 0.6 }, (c) => kiosk(c, 4.5, false));
    b.mat('paving-slab', '#cfc6b4').box(46, 0.25, 24, { y: -0.15, z: -5 });
    if (b.lod === 2) return;
    b.mat('marble').balustrade([[-23, 0.1, -10], [-23, 0.1, -16.5], [23, 0.1, -16.5], [23, 0.1, -10]], { h: 1.05, step: 0.4, post: 4 });
    if (!b.detail) return;
    const colours = ['#d4303f', '#f0c93c', '#e27ab0', '#7d4bb3'];
    for (let bed = 0; bed < 4; bed++) {
      const x = -13.5 + bed * 9;
      b.mat('grass').box(6, 0.35, 2.2, { x, z: -13.8 });
      for (let i = 0; i < 24; i++) b.mat('plastic', colours[bed]!).sphere(0.13, { x: x - 2.7 + (i % 12) * 0.49, y: 0.55, z: -14.3 + Math.floor(i / 12) * 1, segments: 5 });
    }
    for (const x of [-18, -9, 9, 18]) drawProp(b, 'bench-iron', { x, y: 0.1, z: -11, ry: 0 });
    b.anchor('photo.1', [0, 0.1, -15.4], 0);
    for (const [i, x] of [-18, -9, 9, 18].entries()) b.anchor(`sit.${i + 1}`, [x, 0.55, -11], 0);
  },
} satisfies LandmarkBuilder;
