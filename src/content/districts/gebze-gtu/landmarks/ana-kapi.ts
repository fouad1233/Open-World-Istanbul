import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { body, rect } from './parts/body.ts';
import { glaze, over, plain, type Dress } from './parts/dress.ts';
import type { Skin } from './parts/front.ts';
import { BLACK, WHITE, WHITE_METAL } from './parts/skins.ts';

/**
 * Main gate on Bayramoğlu Caddesi: a white slab tower with a field of grey louvres, beside it a low white guard house that rises towards the street
 * with the name of the university, a canopy with turnstiles between them, a lane with a lift gate on either side. Origin: middle of the footprint;
 * -Z looks east to the street. Plan: OpenStreetMap; faces after a photograph of the university; the height of the tower is an estimate.
 */
const INK: Skin = ['metal-painted', '#2a3f8f'], SUN: Skin = ['plaster', '#d8c07a'], LOUVRE: Skin = ['metal-painted', '#8d949a'];
const TOWER = 13;

/** White wall with a sunk field of slats. */
const louvres = (margin: number, low: number, high: number): Dress => (f) => {
  f.skin(WHITE).rect(0, 0, margin, f.h).rect(f.w - margin, 0, f.w, f.h).rect(margin, 0, f.w - margin, low).rect(margin, high, f.w - margin, f.h);
  f.skin(['metal-painted', '#5e656b']).rect(margin, low, f.w - margin, high, f.b.lod === 2 ? 0 : -0.3);
  if (f.b.lod === 2) return;
  f.reveal(margin, low, f.w - margin, high, 0.3);
  f.skin(LOUVRE);
  const n = f.b.detail ? Math.round((high - low) / 0.3) : 0, step = (high - low) / Math.max(1, n);
  for (let i = 0; i < n; i++) {
    const y = low + step * i;
    f.b.quad(f.at(margin, y, -0.02), f.at(f.w - margin, y, -0.02), f.at(f.w - margin, y + step * 0.75, -0.24), f.at(margin, y + step * 0.75, -0.24));
  }
};
/** Long side towards the walk: ribbon window under a yellow sun roof, the name above it. */
const counter: Dress = over(plain(WHITE), (f) => {
  glaze(f, 1.6, 1.05, f.w - 1.4, 2.35, -0.06, { grid: [7, 1], frame: BLACK, tint: '#33404a' });
  f.skin(SUN).block(0.4, 2.55, f.w - 1, 3, 1.5);
  if (f.b.detail) f.stand(f.w * 0.55, 3.45, (b) => b.mat(...INK).text('GEBZE TEKNİK ÜNİVERSİTESİ', 0.5, { depth: 0.06 }), 0.01);
});

export default {
  build(b) {
    // Guard house: the roof climbs from 3.9 m at the back to 5.1 m at the street.
    const slope = (z: number): number => (z < 1.4 ? ((1.4 - z) / 13.1) * 1.2 : 0);
    b.warp((x, y, z) => [x, y > 3.4 ? y + slope(z) : y, z], () => {
      body(b, { plan: rect(-4.3, -5.15, 5.6, 13.1), storeys: [3.4], parapet: 0.5, coping: WHITE, wall: plain(WHITE), sides: { right: counter, left: counter, front: louvres(0.7, 0.5, 3.4) } });
    }, { step: 20 });
    body(b, { plan: rect(-4.4, 7.3, 3.7, 11.8), storeys: [3.1], parapet: 0.4, coping: WHITE, wall: over(plain(WHITE), (f) => f.w > 5 && glaze(f, 2, 1, f.w - 2, 2.2, -0.06, { grid: [6, 1], frame: BLACK })) });
    body(b, { plan: rect(6.2, 4.6, 4.6, 8.5), storeys: [TOWER - 0.4], parapet: 0.4, coping: WHITE, wall: plain(WHITE), sides: { front: louvres(1.25, 1.2, TOWER - 1.6), back: louvres(1.25, 1.2, TOWER - 1.6) } });
    // Canopy over the walk with four turnstiles.
    b.mat('metal-painted', '#aeb6bb').box(5.6, 0.5, 5.6, { x: 1.2, y: 3.1, z: 4.1 });
    b.solid(() => b.mat('paving-slab').box(6, 0.12, 14, { x: 1.2, z: 0 }));
    if (b.lod === 2) return;
    b.at(8.55, TOWER - 3.6, 4.6, () => b.at({ ry: -Math.PI / 2 }, () => b.detail && b.mat(...INK).text('GTÜ', 1.5, { depth: 0.12 })));
    b.at(6.2, TOWER - 1.35, 0.33, () => b.detail && b.mat(...INK).text('GTÜ', 0.95, { depth: 0.1 }));
    for (const x of [-0.6, 0.6, 1.8, 3]) {
      b.mat('steel').box(0.28, 1, 1.3, { x, y: 0.12, z: 4, bevel: 0.03 });
      b.collideBox(0.28, 1.1, 1.3, { x, z: 4 });
      if (b.detail) for (const a of [0, 1, 2]) b.tube([[x + 0.14, 0.9, 4], [x + 0.62, 0.9 + 0.22 * Math.sin(a * 2.1), 4 + 0.3 * Math.cos(a * 2.1)]], 0.02, { segments: 5 });
    }
    for (const s of [-1, 1]) arm(b, s * 9, 4, s);
    flags(b);
    b.light([1.2, 2.9, 2], { color: '#ffe9c4', intensity: 120, range: 14, when: 'night' }).light([6.2, 1, -3], { color: '#fff1da', intensity: 260, range: 20, when: 'night' });
  },
} satisfies LandmarkBuilder;

/** Lift gate: box and striped arm over the lane towards `side`. */
function arm(b: ModelBuilderApi, x: number, z: number, side: number): void {
  b.at(x, 0, z, () => {
    b.mat('metal-painted', '#d9772b').box(0.4, 1.05, 0.4, { bevel: 0.03 });
    b.collideBox(0.4, 1.05, 0.4);
    b.mat(...WHITE_METAL).box(5, 0.1, 0.05, { x: side * 2.6, y: 0.9, z: -0.24 });
    if (b.detail) for (let i = 0; i < 5; i++) b.mat('metal-painted', '#c0282c').box(0.5, 0.105, 0.055, { x: side * (0.6 + i), y: 0.898, z: -0.24 });
  });
}

function flags(b: ModelBuilderApi): void {
  const cloth = ['#c8102e', '#f1f0ea', '#1f3f8f'];
  cloth.forEach((tint, i) => b.at(-10.5 - i * 1.5, 0, -10.5, () => {
    b.mat('metal-painted', '#dcdcd8').cylinder(0.06, 8.5, { segments: 8, top: 0.04 });
    b.mat('fabric', tint).card(2, 1.35, { x: 1.05, y: 7, wave: 0.12 });
  }));
}
