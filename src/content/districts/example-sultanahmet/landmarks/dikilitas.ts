import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/**
 * Obelisk of Theodosius: Egyptian granite of 18.5 m, cut off below, on four bronze cubes over a marble pedestal of the
 * year 390. 25.6 m with its base. −Z looks along the Hippodrome to the north-east.
 */
const FOOT = 19.8, UNDER = 7.1;

/** Signs in one column on each face; close enough for a passer-by, not for an Egyptologist. */
function hieroglyphs(b: ModelBuilderApi): void {
  for (let y = 0.7; y < 15.2; y += 0.95) {
    const w = 0.5 * (1 - y / 45), kind = Math.floor(b.random(0, 5));
    b.at(0, y, 0, () => {
      if (kind === 0) b.cylinder(0.26 * (1 - y / 45), 0.03, { segments: 12 });
      else if (kind === 1) b.box(w * 1.5, 0.12, 0.04).box(w * 1.5, 0.12, 0.04, { y: 0.24 });
      else if (kind === 2) b.box(0.14, 0.62, 0.04, { x: -0.22 }).box(w * 0.9, 0.16, 0.04, { x: 0.08, y: 0.4 });
      else if (kind === 3) b.at({ y: 0.3, rz: 0.6 }, () => b.box(w * 1.3, 0.14, 0.04)).box(0.16, 0.26, 0.04, { x: 0.24 });
      else b.box(w, 0.5, 0.04).box(0.16, 0.16, 0.05, { x: 0.36, y: 0.5 });
    });
  }
}

function shaft(b: ModelBuilderApi): void {
  const h = 18.5, r = 1.15;
  b.mat('granite', '#b98d7c').box(r * 2, h - 1.7, r * 2, { taper: 0.72, bevel: 0.03 }).at({ y: h - 1.7, ry: Math.PI / 4 }, () => b.cylinder(r * 0.72 * Math.SQRT2, 1.7, { top: 0.03, segments: 4, flat: true }));
  if (b.detail) b.mat('granite', '#8f6a5c').ring(4, 0, () => b.at({ z: -r - 0.005, rx: Math.atan((r * 0.28) / (h - 1.7)) }, () => hieroglyphs(b)));
}

export default {
  build(b) {
    b.mat('marble-grey').box(5.4, 0.55, 5.4, { bevel: 0.05 }).box(4.7, 0.5, 4.7, { y: 0.55, bevel: 0.05 });
    b.mat('marble').box(3.9, 2.1, 3.9, { y: 1.05, bevel: 0.06 }).box(4.1, 0.25, 4.1, { y: 3.15, bevel: 0.05 }).box(3.1, 2.9, 3.1, { y: 3.4, bevel: 0.05 });
    if (b.detail) {
      // The emperor and his court in their box, two rows of heads and the rail below, on all four sides.
      b.mat('marble', '#cfc6b6').ring(4, 1.55, () => {
        b.repeat(2, [0, 1.15, 0], (_, row) => b.repeat(9, [0.31, 0, 0], () => b.at(-1.24, 3.75 + row * 0.02, -0.02, () => b.cylinder(0.1, 0.52, { segments: 6 }).sphere(0.1, { y: 0.52, segments: 6 }))));
        b.box(2.9, 0.12, 0.12, { y: 4.45 }).box(2.9, 0.1, 0.1, { y: 5.7 });
      });
      b.mat('iron-black').balustrade([[4.6, 0, 4.6], [4.6, 0, -4.6], [-4.6, 0, -4.6], [-4.6, 0, 4.6]], { style: 'bars', h: 1, closed: true });
    }
    b.mat('brass', '#7d6a48').mirrorX(() => b.box(0.55, 0.62, 0.55, { x: 0.78, y: 6.3, z: 0.78 }).box(0.55, 0.62, 0.55, { x: 0.78, y: 6.3, z: -0.78 }));
    b.at(0, UNDER - 0.18, 0, () => shaft(b));
    b.collideBox(5.4, 1.05, 5.4).collideBox(3.9, 5.3, 3.9, { y: 1.05 }).collideBox(2.2, FOOT - 1.2, 2.2, { y: 6.3 });
    for (const [i, [x, z]] of ([[4, 4], [-4, 4], [4, -4], [-4, -4]] as const).entries()) b.light([x, 0.4, z], { color: '#ffd7a0', intensity: 380, range: 32, when: 'night', direction: [-x * 0.12, 1, -z * 0.12], angle: 0.5 }).anchor(`photo.${i + 1}`, [x * 3.4, 0, z * 3.4], Math.atan2(x, z));
  },
} satisfies LandmarkBuilder;
