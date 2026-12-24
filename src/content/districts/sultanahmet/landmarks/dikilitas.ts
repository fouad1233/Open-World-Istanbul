import type { LandmarkBuilder, ModelBuilderApi, Vec3 } from '@contracts';
import { row } from './parts/row.ts';

/**
 * Obelisk of Theodosius: red Aswan granite of 18.5 m, cut off below, on four bronze cubes over a marble pedestal of the year 390;
 * 25.6 m with its base. Origin: axis of the shaft. −Z looks along the Hippodrome to the north-east.
 */
const FEET = 6.3, UNDER = 6.92, SHAFT = 18.5, HALF = 1.17, TIP = 1.8, SLENDER = 0.72;
const CARVED = '#8f6a5d';

/** One column of signs per face between two fine lines, the falcon and the ring of the king on top. */
function hieroglyphs(b: ModelBuilderApi): void {
  const top = SHAFT - TIP - 0.5, at = (y: number): number => 1 - ((1 - SLENDER) * y) / (SHAFT - TIP);
  for (const s of [1, -1]) b.quad([s * 0.52 * at(0) + 0.025, 0.5, -0.02], [s * 0.52 * at(0) - 0.025, 0.5, -0.02], [s * 0.52 * at(top) - 0.025, top, -0.02], [s * 0.52 * at(top) + 0.025, top, -0.02]);
  let y = 0.8;
  while (y < top - 1.7) {
    const k = at(y), kind = Math.floor(b.random(0, 8)), step = b.random(0.62, 1.02);
    b.at({ y, s: k }, () => {
      if (kind === 0) b.at({ y: 0.28, rx: Math.PI / 2 }, () => b.torus(0.24, 0.045, { segments: 12 })).box(0.6, 0.07, 0.04, { y: 0 });
      else if (kind === 1) b.repeat(3, [0, 0.17, 0], () => b.box(0.74, 0.06, 0.04, { y: 0.25 }));
      else if (kind === 2) b.box(0.1, 0.62, 0.04, { x: -0.24 }).box(0.46, 0.13, 0.04, { x: 0.04, y: 0.44 }).box(0.12, 0.42, 0.04, { x: 0.22 });
      else if (kind === 3) b.at({ x: 0.06, y: 0.28, rz: 0.5 }, () => b.box(0.62, 0.17, 0.05)).box(0.07, 0.3, 0.04, { x: 0.1 }).box(0.15, 0.14, 0.05, { x: 0.33, y: 0.55 });
      else if (kind === 4) b.box(0.6, 0.08, 0.04).box(0.08, 0.5, 0.04, { x: -0.26 }).box(0.08, 0.5, 0.04, { x: 0.26 }).box(0.6, 0.08, 0.04, { y: 0.46 });
      else if (kind === 5) { row(b, 4, 0.16, () => b.box(0.08, 0.5, 0.04)); b.box(0.66, 0.08, 0.04, { y: 0.54 }); }
      else if (kind === 6) b.at({ x: -0.18, y: 0.3 }, () => b.box(0.2, 0.2, 0.05, { ry: 0 })).box(0.2, 0.2, 0.05, { x: 0.18, y: 0.3 }).box(0.62, 0.1, 0.04, { y: 0.06 });
      else b.box(0.08, 0.66, 0.04).box(0.34, 0.09, 0.04, { y: 0.4 }).torus(0.1, 0.03, { y: 0.7, segments: 8 });
    });
    y += step;
  }
  b.at({ y: top - 1.45, s: at(top) }, () => b.box(0.8, 0.08, 0.04).box(0.8, 0.08, 0.04, { y: 1.4 }).box(0.07, 1.4, 0.04, { x: 0.37 }).box(0.07, 1.4, 0.04, { x: -0.37 }).box(0.34, 0.5, 0.05, { x: -0.04, y: 0.25 }).box(0.2, 0.22, 0.05, { x: 0.1, y: 0.75 }).box(0.12, 0.3, 0.05, { x: -0.16, y: 0.75 }));
}

function shaft(b: ModelBuilderApi): void {
  const h = SHAFT - TIP;
  b.mat('terrazzo', '#c79f90').box(HALF * 2, h, HALF * 2, { taper: SLENDER, bevel: 0.03 });
  b.at({ y: h, ry: Math.PI / 4 }, () => b.cylinder(HALF * SLENDER * Math.SQRT2, TIP, { top: 0.03, segments: 4, flat: true }));
  if (b.detail) b.mat('terrazzo', CARVED).ring(4, HALF, () => b.at({ rx: Math.atan((HALF * (1 - SLENDER)) / h) }, () => hieroglyphs(b)));
}

/** A person of the relief: robe and head, half sunk into the stone. */
const figure = (b: ModelBuilderApi, x: number, y: number, s: number): void => void b.at({ x, y, s }, () => b.cylinder(0.13, 0.5, { top: 0.09, segments: 6 }).sphere(0.085, { y: 0.49, segments: 6 }));

/** The emperor with his family and guards in the box, two rows of courtiers behind a rail, dancers and an organ below. */
function court(b: ModelBuilderApi): void {
  row(b, 9, 0.32, () => figure(b, 0, 0.18, 0.95));
  b.box(2.86, 0.14, 0.1, { y: 0.98, z: -0.03 });
  row(b, 14, 0.2, () => b.box(0.05, 0.22, 0.07, { y: 0.76, z: -0.03 }));
  for (const s of [1, -1]) b.at({ x: s * 1.06 }, () => { for (const y of [1.16, 1.86]) row(b, 3, 0.27, () => figure(b, 0, y, 1)); });
  for (const s of [1, -1]) b.box(0.1, 1.3, 0.14, { x: s * 0.6, y: 1.12, z: -0.03 });
  b.box(1.36, 0.16, 0.16, { y: 2.4, z: -0.03 });
  row(b, 3, 0.36, () => figure(b, 0, 1.2, 1.55));
}

/** The lower block: inscription on two faces, the raising of the obelisk and the chariot race on the others. */
function plinth(b: ModelBuilderApi, side: number): void {
  if (side % 2) for (let row = 0; row < 5; row++) { let x = -1.45; while (x < 1.4) { const w = b.random(0.05, 0.12); b.box(w, 0.17, 0.03, { x: x + w / 2, y: 0.4 + row * 0.29 }); x += w + 0.06; } }
  else {
    b.box(3.2, 0.07, 0.07, { y: 1.02 });
    for (const y of [0.28, 1.14]) row(b, 5, 0.62, (i) => { b.box(0.36, 0.14, 0.09, { y: y + 0.24 }).box(0.05, 0.25, 0.06, { x: -0.13, y }).box(0.05, 0.25, 0.06, { x: 0.13, y }).box(0.09, 0.2, 0.07, { x: 0.2, y: y + 0.32 }); if (i % 2) figure(b, -0.05, y + 0.3, 0.6); });
  }
  b.box(3.5, 0.08, 0.06, { y: 0.14 }).box(3.5, 0.08, 0.06, { y: 1.96 });
}

export default {
  build(b) {
    b.mat('marble-grey').box(6.4, 0.3, 6.4, { bevel: 0.04 }).box(5.2, 0.4, 5.2, { y: 0.3, bevel: 0.05 }).box(4.5, 0.35, 4.5, { y: 0.7, bevel: 0.05 });
    b.mat('marble', '#d8cfbd').box(3.8, 2.15, 3.8, { y: 1.05, bevel: 0.07 }).box(3.4, 0.35, 3.4, { y: 3.2, taper: 0.95 }).box(3.1, 2.75, 3.1, { y: 3.55, bevel: 0.05 });
    if (b.detail) {
      b.mat('marble', '#c4b9a4').ring(4, 1.9, (_, i) => b.at(0, 1.05, 0, () => plinth(b, i))).ring(4, 1.55, () => b.at(0, 3.55, 0, () => court(b)));
      // Red granite blocks repair the corners of the lower plinth.
      b.mat('terrazzo', '#a77463').mirrorX(() => b.box(0.62, 1.1, 0.62, { x: 1.62, y: 1.05, z: 1.62, bevel: 0.03 }).box(0.62, 1.1, 0.62, { x: 1.62, y: 1.05, z: -1.62, bevel: 0.03 }));
      const c = 4.6, fence: Vec3[] = [[c, 0.2, c], [c, 0.2, -c], [-c, 0.2, -c], [-c, 0.2, c]];
      b.mat('iron-black').balustrade(fence, { style: 'bars', h: 0.95, closed: true });
    }
    b.mat('limestone', '#bdb29b').ring(4, 4.6, () => b.box(9.6, 0.24, 0.4));
    b.mat('brass', '#6f6145').ring(4, 0, () => b.box(0.55, UNDER - FEET, 0.55, { x: 0.8, y: FEET, z: -0.8 }));
    b.at(0, UNDER, 0, () => shaft(b));
    b.collideBox(5.2, 0.7, 5.2).collideBox(3.9, 5.6, 3.9, { y: 0.7 }).collideBox(2.2, SHAFT, 2.2, { y: UNDER });
    for (const s of [1, -1]) b.collideBox(9.6, 1.2, 0.25, { z: s * 4.6 }).collideBox(0.25, 1.2, 9.6, { x: s * 4.6 });
    for (const [i, [x, z]] of ([[4, 4], [-4, 4], [4, -4], [-4, -4]] as const).entries()) {
      b.light([x, 0.4, z], { color: '#ffd7a0', intensity: 380, range: 32, when: 'night', direction: [-x * 0.12, 1, -z * 0.12], angle: 0.5 });
      b.anchor(`photo.${i + 1}`, [x * 3.4, 0, z * 3.4], Math.atan2(x, z));
    }
  },
} satisfies LandmarkBuilder;
