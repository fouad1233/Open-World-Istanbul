import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { alem, leadDome, minaret } from '@kit/ottoman/index.ts';

/**
 * Zeyrek Mosque, the Pantokrator monastery (1118-1136): three churches side by side in banded Byzantine brick under lead domes,
 * narthex along the front, apses at the back. -Z looks west-north-west, the south church is at -X. 59 x 31 m (w137519649).
 */
const H = 11;

/** Banded wall body with two rows of arched windows on front and back. */
function body(b: ModelBuilderApi, w: number, h: number, d: number): void {
  b.mat('brick-byzantine').box(w, h, d);
  b.collideBox(w, h, d);
  b.mat('lead').roof('hip', w + 0.5, d + 0.5, 1.4, { y: h });
  if (b.lod === 2) return;
  if (b.detail) {
    b.mat('limestone');
    for (const y of [2.6, 5.4, 8.2]) if (y < h) b.box(w + 0.12, 0.28, d + 0.12, { y });
  }
  const n = Math.max(1, Math.floor(w / 3.4));
  for (let i = 0; i < n; i += 1) {
    const x = -w / 2 + (w / n) * (i + 0.5);
    for (const [y, tall] of [[1.4, 2.4], [6, 2.8]] as const) {
      for (const z of [-d / 2 - 0.08, d / 2 + 0.08]) {
        b.mat('glass-dark').box(1.3, tall, 0.14, { x, y, z });
        if (b.detail) b.mat('brick-old').box(1.6, 0.3, 0.24, { x, y: y + tall, z });
      }
    }
  }
}

/** Windowed drum with its lead dome. */
function cupola(b: ModelBuilderApi, x: number, y: number, z: number, r: number): void {
  b.at(x, y, z, () => {
    const h = r * 0.95;
    b.mat('brick-byzantine').cylinder(r, h + 1, { segments: 16 });
    if (b.lod < 2) {
      b.ring(12, r, (c) => c.mat('glass-dark').box(r * 0.28, h * 0.6, 0.12, { y: 1.2, z: -0.02 }));
    }
    b.at(0, h + 1, 0, () => {
      leadDome(b, { r: r * 1.06, rise: r * 0.72 });
      if (b.detail) b.at(0, r * 0.72 + 0.1, 0, () => alem(b, 1.4));
    });
  });
}

export default {
  build(b) {
    b.at({ x: -19, z: 1 }, () => body(b, 21, H + 1, 24));
    b.at({ x: -0.5, z: 0 }, () => body(b, 16, H - 0.5, 22));
    b.at({ x: 17, z: 1 }, () => body(b, 19, H, 23));
    b.at({ z: -13 }, () => body(b, 56, 7.5, 5));
    cupola(b, -19, H + 1.2, 0, 4.8);
    cupola(b, -0.5, H - 0.4, -4, 3.3);
    cupola(b, -0.5, H - 0.4, 5, 3.3);
    cupola(b, 17, H + 0.2, 0, 4.1);
    for (const [x, r] of [[-19, 4], [-0.5, 2.8], [17, 3.4]] as const) {
      b.mat('brick-byzantine').cylinder(r, 8, { x, z: 12, segments: 14 });
      b.mat('lead').dome(r + 0.2, { x, y: 8, z: 12, rise: r * 0.55 });
      if (b.detail) for (const s of [-0.6, 0, 0.6]) b.mat('glass-dark').box(0.9, 2.8, 0.2, { x: x + Math.sin(s) * r, y: 2.6, z: 12 + Math.cos(s) * r, ry: s });
    }
    b.at(-27.5, 0, -11, () => minaret(b, { height: 22, radius: 0.9, balconies: 1, style: 'brick' }));
    b.mat('wood-dark').box(2.6, 4, 0.3, { x: -6, z: -15.6 });
    b.anchor('door.main', [-6, 0, -16.5], 0).anchor('photo.1', [-6, 0, -40], Math.PI);
  },
} satisfies LandmarkBuilder;
