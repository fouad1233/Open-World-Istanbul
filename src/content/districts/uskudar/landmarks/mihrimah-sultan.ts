import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { IMPERIAL_MOSQUES, imperialMosque } from '@kit/ottoman/index.ts';
import { ablutionFountain, column } from '@kit/ottoman/index.ts';

/** Terrace height above the square; the mosque kit stands its floor on it. */
const TERRACE = 3;

/**
 * Mihrimah Sultan (İskele) Camii, Sinan, 1548. Origin in the middle of the map footprint at the foot of the terrace,
 * −Z looks to the landing stage (319°). Three semi-domes, two minarets, the double portico and the broad roof that
 * reaches out over the ablution fountain. Plan measured from the map footprint (48 × 45 m).
 */
export default {
  build(b) {
    b.at(1.5, 0, 11, () => imperialMosque(b, { ...IMPERIAL_MOSQUES.mihrimahUskudar, hall: { width: 29, depth: 21 }, platform: TERRACE }));
    terrace(b);
    canopy(b);
    b.anchor('photo.1', [-14, 0, -36], Math.PI + 0.35);
  },
} satisfies LandmarkBuilder;

/** The raised forecourt over the square, with its arched niches and the two flights of steps. */
function terrace(b: ModelBuilderApi): void {
  b.mat('limestone').box(46, TERRACE + 2.5, 15.5, { y: -2.5, z: -7.6, bevel: 0.08 });
  b.mat('marble-grey').box(46.6, 0.25, 16, { y: TERRACE, z: -7.6 });
  b.collideBox(46, TERRACE + 0.25, 15.5, { z: -7.6 });
  if (b.lod === 2) return;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) b.mat('marble').at(s * (8.5 + i * 3.6), 0.2, -15.45, () => b.arch(1.9, 2.3, 0.2, { shape: 'pointed', pier: 0.3, top: 0.35 }));
    b.mat('marble-grey').solid(() => b.at(s * 6.6, 0, -18.2, () => b.stairs(2.4, TERRACE / 15, 0.19, 15)));
    b.mat('limestone').box(22.6, 0.9, 0.35, { x: s * 11.9, y: TERRACE + 0.25, z: -15.2 });
  }
}

/** The fountain house in front: marble columns and a wide, low lead roof. */
function canopy(b: ModelBuilderApi): void {
  const w = 12.6, d = 8.4, z = -19.6, floor = TERRACE + 0.25, h = 4.4;
  b.mat('limestone').box(w, TERRACE + 2.75, d, { y: -2.5, z });
  b.collideBox(w, floor, d, { z });
  if (b.lod < 2) {
    for (const x of [-5.6, -2.1, 2.1, 5.6]) for (const dz of [-3.7, 3.7]) b.at(x, floor, z + dz, () => column(b, { h, r: 0.22 }));
    b.at(0, floor, z, () => ablutionFountain(b, { r: 2.4, sides: 8 }));
  }
  b.mat('wood-dark').box(w + 1.4, 0.35, d + 1.4, { y: floor + h, z });
  b.mat('lead').at(0, floor + h + 0.35, z, () => b.roof('hip', w + 1.6, d + 1.6, 1.7, { overhang: 0.7 }));
}
