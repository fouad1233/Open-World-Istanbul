import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { imperialMosque } from '@kit/ottoman/index.ts';
import { column, leadDome, sebil } from '@kit/ottoman/index.ts';

/**
 * Yeni Valide Camii, 1708–1710, for Gülnuş Emetullah Sultan. Origin in the middle of the map footprint (57 × 30 m),
 * −Z looks 315°. Two minarets with two balconies each, an arcaded courtyard, and by the square the sultan's open tomb:
 * a dome that is only an iron cage, so that rain falls on the grave.
 */
export default {
  build(b) {
    b.at(0, 0, 15, () => imperialMosque(b, {
      dome: { diameter: 10.5, height: 22, windows: 16 }, hall: { width: 23, depth: 21 },
      semiDomes: { front: 1, left: 1, back: 1, right: 1 }, cornerDomes: true, towers: { r: 1, rise: 0.5 },
      court: { depth: 24, width: 27, bays: [7, 6] },
      minarets: [{ at: 'front', side: 'both', height: 36, radius: 1.05, balconies: 2, style: 'classical' }],
      platform: 1.2,
    }));
    b.at(19.5, 0, -19, () => openTomb(b));
    b.at(19, 0, -8, () => sebil(b, { r: 2.6, h: 5 }));
  },
} satisfies LandmarkBuilder;

function openTomb(b: ModelBuilderApi): void {
  const r = 3.6, h = 4.6;
  b.mat('marble').cylinder(r + 0.5, 1.1, { segments: 8 });
  b.collideCylinder(r + 0.3, h);
  if (b.lod < 2) b.ring(8, r, (c) => c.at(0, 1.1, 0, () => column(c, { h, r: 0.24 })));
  b.mat('marble').torus(r, 0.28, { y: 1.1 + h + 0.2, segments: 8 });
  const top = 1.1 + h + 0.3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, at = (t: number): [number, number, number] => [Math.cos(a) * r * Math.cos(t), top + r * 0.8 * Math.sin(t), Math.sin(a) * r * Math.cos(t)];
    b.mat('iron-black').tube([at(0), at(0.45), at(0.9), at(1.3), at(1.57)], 0.09);
  }
  if (b.lod < 2) b.mat('iron-black').torus(r * 0.62, 0.06, { y: top + r * 0.8 * 0.78 }).torus(r * 0.92, 0.06, { y: top + r * 0.8 * 0.39 });
  b.mat('gold').sphere(0.25, { y: top + r * 0.8 });
  if (b.detail) b.mat('marble').box(1.2, 0.8, 2.6, { y: 1.1, bevel: 0.1 });
  b.at(0, 0, 0, () => { if (b.lod === 2) leadDome(b, { r: 1, rise: 0.8, alem: 0 }); });
}
