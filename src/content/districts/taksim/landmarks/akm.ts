import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { alongOutline, bayCentres, rect } from './parts/outline.ts';

/**
 * Atatürk Cultural Centre (Hayati Tabanlıoğlu 1969, new building Murat Tabanlıoğlu 2021): glass hall behind an aluminium veil, in it the red ceramic ball of the opera.
 * Origin: middle of the front wing on the level of its floor. -Z = the square (west). Plan from the map, heights from photographs of the old and new house.
 */
const ALU = '#c4c7c5', PANEL = '#cdccc5', RED = '#a80f18';
const X0 = -32.4, X1 = 31, FRONT = -10.8, OPEN = 4.6, TOP = 28.5, BACK = 12;
const BALL = { x: -3, r: 11.6, y: 3.4, z: 5 };
const MID = (X0 + X1) / 2, WIDE = X1 - X0, FLOOR = (TOP - OPEN) / 5;

/** Closed volume behind the hall: aluminium panels, upright joints, a few window slits. */
function volume(b: ModelBuilderApi, outline: readonly Vec2[], h: number, windows: readonly number[] = []): void {
  b.mat('metal-painted', PANEL).extrude([...outline], h + 3, { y: -3 });
  if (b.lod === 2) return;
  alongOutline(b, outline, (c, { length }) => {
    if (length < 6) return;
    c.mat('metal-painted', '#8f928e').box(length, 0.35, 0.25, { y: h - 0.2, z: -0.05, skip: 'k' });
    for (const y of windows) if (y + 2 < h) c.mat('curtain-wall', '#8ea3ad').box(length - 3, 1.9, 0.16, { y, z: -0.02, skip: 'k' });
    if (c.lod) return;
    const n = Math.round(length / 2.4);
    c.mat('metal-painted', '#a9aba6');
    for (const x of bayCentres(length, n)) c.box(0.1, h, 0.16, { x, y: 0, z: -0.05, skip: 'tbk' });
  });
}

/** The hall one sees from the square: five galleries, the ball, a light wall behind. */
function foyer(b: ModelBuilderApi): void {
  b.mat('terrazzo', '#d9d5cc').box(WIDE, 0.4, BACK - FRONT, { x: MID, y: -0.35, z: (BACK + FRONT) / 2 });
  b.mat('stucco-white', '#e9e2d3').box(WIDE - 0.6, TOP, 0.4, { x: MID, z: BACK - 0.2 });
  for (const x of [X0 + 0.3, X1 - 0.3]) b.box(0.6, TOP - OPEN, BACK - FRONT, { x, y: OPEN, z: (BACK + FRONT) / 2 });
  // Galleries end where the ball stands.
  for (let i = 0; i < 5; i++) {
    const y = OPEN + i * FLOOR, gap = i > 3 ? 0 : 13;
    for (const [x0, x1] of (gap ? [[X0 + 0.6, BALL.x - gap], [BALL.x + gap, X1 - 0.6]] : [[X0 + 0.6, X1 - 0.6]]) as Vec2[]) {
      b.mat('stucco-white', '#efeadf').box(x1 - x0, 0.45, BACK - FRONT - 1.2, { x: (x0 + x1) / 2, y: y - 0.45, z: (BACK + FRONT) / 2 + 0.4 });
      b.mat('glass-lit', '#ffd9a0').box(x1 - x0 - 1, 0.06, 0.5, { x: (x0 + x1) / 2, y: y - 0.53, z: FRONT + 5 }).box(x1 - x0 - 1, 0.06, 0.5, { x: (x0 + x1) / 2, y: y - 0.53, z: 4 });
    }
    b.mat('stucco-white', '#efeadf').box(WIDE - 1, 0.45, 2.4, { x: MID, y: y - 0.45, z: FRONT + 1.6 });
  }
  b.mat('tile-white', RED).sphere(BALL.r, { x: BALL.x, y: BALL.y, z: BALL.z, segments: 56 });
  b.mat('stucco-white', '#e9e2d3').cylinder(6.4, 4.4, { x: BALL.x, z: BALL.z, segments: 32 });
  b.collideCylinder(6.4, 4.4, { x: BALL.x, z: BALL.z }).collideBox(WIDE, TOP, 0.5, { x: MID, z: BACK });
}

/** Aluminium veil: uprights in front, broad belts at the floors, thin bars between; the squares of 1969. */
function veil(b: ModelBuilderApi): void {
  const n = 52, h = TOP - OPEN;
  b.mat('glass', '#a9bdc4').box(WIDE - 0.4, h, 0.06, { x: MID, y: OPEN, z: FRONT + 0.4, skip: 'tblrk' });
  b.mat('metal-painted', ALU);
  for (let i = 0; i <= n; i += b.lod ? 2 : 1) b.box(0.13, h, 0.42, { x: X0 + (i / n) * WIDE, y: OPEN, z: FRONT - 0.1, skip: 'tb' });
  for (let i = 0; i <= 5; i++) b.box(WIDE + 0.3, 0.34, 0.6, { x: MID, y: OPEN + i * FLOOR - 0.34, z: FRONT - 0.12 });
  if (b.detail) for (let i = 0; i < 15; i++) b.box(WIDE, 0.07, 0.26, { x: MID, y: OPEN + ((i % 3) + 1) * (FLOOR / 4) + Math.floor(i / 3) * FLOOR, z: FRONT - 0.05 });
  // Frame of the whole front.
  for (const x of [X0 - 0.2, X1 + 0.2]) b.box(0.7, TOP - OPEN + 1.4, 1.5, { x, y: OPEN - 0.5, z: FRONT + 0.2 });
  b.box(WIDE + 1.1, 1.3, 1.6, { x: MID, y: TOP, z: FRONT + 0.2 });
}

const HOUSE: readonly Vec2[] = rect(-32.4, BACK, 23.5, 84);

export default {
  build(b) {
    if (b.lod === 2) {
      b.mat('curtain-wall', '#a5b0b2').box(WIDE, TOP + 1.3, BACK - FRONT, { x: MID, z: (BACK + FRONT) / 2, skip: 'b' });
      b.at({ x: BALL.x, y: 15, z: FRONT - 0.1, rx: -Math.PI / 2 }, (c) => c.mat('tile-white', RED).cylinder(9.5, 0.2, { segments: 24 }));
    } else {
      foyer(b); veil(b);
      // Entrance level stands back behind columns.
      b.mat('glass', '#9fb2ba').box(WIDE - 2, OPEN - 0.4, 0.06, { x: MID, z: FRONT + 5 });
      b.mat('metal-painted', '#4a4f50');
      for (let i = 0; i <= 20; i++) b.box(0.1, OPEN - 0.4, 0.2, { x: X0 + 1 + (i / 20) * (WIDE - 2), z: FRONT + 5 });
      b.mat('concrete', '#d5d2ca');
      for (const x of bayCentres(WIDE, 8)) b.cylinder(0.42, OPEN, { x: x + MID, z: FRONT + 1.4, segments: 16 }).collideCylinder(0.42, OPEN, { x: x + MID, z: FRONT + 1.4 });
      b.mat('granite', '#aaa59b').box(WIDE + 3, 0.5, 6, { x: MID, y: -0.55, z: FRONT - 2 }).box(WIDE + 5, 2, 8, { x: MID, y: -2.2, z: FRONT - 2.4 });
      b.collideBox(WIDE + 3, 0.5, 6, { x: MID, y: -0.55, z: FRONT - 2 });
      // Roof restaurant behind the parapet.
      b.mat('roof-felt', '#8d8b85').box(WIDE, 0.3, BACK - FRONT, { x: MID, y: TOP, z: (BACK + FRONT) / 2 });
      b.mat('curtain-wall', '#9db0b8').box(38, 4, 13, { x: -6, y: TOP + 0.3, z: 4 }).mat('metal-painted', ALU).box(42, 0.4, 17, { x: -6, y: TOP + 4.3, z: 3 });
      b.sign('ATATÜRK KÜLTÜR MERKEZİ', 21, 1.15, { x: 15, y: TOP + 0.08, z: FRONT - 0.62, background: '#4a4f50', color: '#f4efe4', glow: 0.7 });
    }
    volume(b, HOUSE, 26, b.lod ? [] : [9, 15]);
    volume(b, rect(-42.4, 38.2, 33.5, 83.8), 18.5, [3, 8, 13]);
    volume(b, rect(-20, 50, 16, 78), 39);
    volume(b, rect(-32.4, 83.8, 23.5, 109.6), 20, [3, 8, 13]);
    // North wing along the culture street: theatre, library, cinema, shops below.
    volume(b, rect(40.5, 20.5, 77.4, 111.7), 16.5, [5.4, 10]);
    if (b.lod < 2) {
      b.at({ x: 40.4, z: 66, ry: Math.PI / 2 }, (c) => { c.mat('curtain-wall', '#b8a883').box(88, 3.9, 0.3, { z: -0.1 }).mat('metal-painted', '#7d1a1c').box(89, 0.4, 2.6, { y: 4.1, z: -1.2 }); });
      b.at({ x: -2, y: 39, z: 64 }, (c) => c.clutter(24, 18, { count: c.lod ? 3 : 9 }));
      b.at({ x: -4, y: 26, z: 32 }, (c) => c.clutter(44, 26, { count: c.lod ? 3 : 10 }));
    }
    b.collideBox(55.9, 26, 71.8, { x: -4.4, z: 48 }).collideBox(75.9, 18.5, 45.6, { x: -4.4, z: 61 }).collideBox(55.9, 20, 26, { x: -4.4, z: 96.7 }).collideBox(36.9, 16.5, 91.2, { x: 59, z: 66 });
    for (const [x, y] of [[-11, 22], [11, 21], [-10, 8], [10, 7]] as const) b.light([BALL.x + x, y, FRONT + 1.6], { color: '#ffb39c', intensity: 260, range: 24, when: 'night' });
    for (const x of [-24, 20]) for (const y of [8, 19]) b.light([x, y, -2], { color: '#ffd9a6', intensity: 300, range: 22, when: 'night' });
    b.anchor('door.main', [MID, 0, FRONT + 3], 0).anchor('photo.1', [-3, 0, FRONT - 26], Math.PI);
    for (let i = 0; i < 4; i++) b.anchor(`sit.${i + 1}`, [-18 + i * 9, -0.05, FRONT - 4.8], 0);
  },
} satisfies LandmarkBuilder;
