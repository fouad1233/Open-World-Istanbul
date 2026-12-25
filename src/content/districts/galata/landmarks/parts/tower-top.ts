import type { ModelBuilderApi } from '@contracts';
import { archFrame, type Surface, use } from '@kit/church/shapes.ts';

/** Room under the crown of Galata Tower: fourteen arches all round, the lift in the middle, two arches open to the gallery. */
const BAYS = 14, PI = Math.PI, W = 1.65, H = 3.35, SILL = 0.14;
/** Boards above the stone of the gallery. */
export const FLOOR = 0.05;
/** Bays without glass: towards the square and opposite. */
const OPEN = new Set([0, 7]);

export function topRoom(b: ModelBuilderApi, r: number, y: number, h: number, wall: Surface, trim: Surface): void {
  const piece = (2 * PI * r) / BAYS, inner = r - 0.5;
  b.ring(BAYS, r, (_, i) => {
    const open = OPEN.has(i), sill = open ? 0.01 : SILL;
    use(b, wall).wall(piece * 1.002, h, 0.5, [{ x: piece * 0.501, y: sill, w: W, h: H, shape: 'round' }], { y, radius: r, reveal: 0.35, glass: open ? 'none' : 'glass', frame: open ? 'none' : 'wood-dark' });
    // The inner face: a hollow wall round the room, plastered.
    const inside = (2 * PI * inner) / BAYS;
    b.at({ z: 0.5, ry: PI }, () => { b.mat('stucco-white', '#e4d9c0').wall(inside * 1.002, h, 0.12, [{ x: inside * 0.501, y: sill, w: W, h: H, shape: 'round' }], { y, radius: -inner, glass: 'none', frame: 'none' }); });
    use(b, trim);
    archFrame(b, W, H, 'round', 0.26, 0.07, 0, y + sill, -0.02);
  });
  b.at(0, y, 0, () => {
    b.mat('parquet', '#9a6a40').cylinder(r - 0.12, FLOOR, { segments: 42 });
    // Ceiling with beams that run to the middle.
    b.mat('wood-light', '#c39a68').cylinder(r - 0.12, 0.08, { y: h - 0.14, segments: 42 });
    b.mat('wood-dark', '#5f3f28').ring(BAYS, 0, () => b.box(0.14, 0.2, inner - 1.3, { y: h - 0.33, z: -(inner + 1.4) / 2, skip: 't' }), { start: PI / BAYS });
    lift(b, h);
    wings(b);
    // Benches along the wall between the arches, a telescope at either side.
    b.ring(6, inner - 0.42, () => { b.mat('wood-dark', '#6e4a2e').box(1.5, 0.07, 0.42, { y: 0.44, bevel: 0.012 }); for (const x of [-0.6, 0.6]) b.mat('iron-black').box(0.06, 0.44, 0.36, { x }); }, { start: (PI * 1.5) / 7, sweep: PI * 2 });
    for (const x of [-1, 1]) b.at({ x: x * 7.95, z: -1.6 * x, ry: x > 0 ? -PI / 2 : PI / 2 }, (c) => telescope(c));
    b.mat('lamp', '#ffdca4').ring(7, 4.3, () => b.sphere(0.11, { y: h - 0.62, segments: 10 }), { start: PI / 7 }).mat('brass').ring(7, 4.3, () => b.cylinder(0.012, 0.42, { y: h - 0.52, segments: 5 }), { start: PI / 7 });
    b.light([0, h - 1, -4], { color: '#ffd29a', intensity: 14, range: 9, when: 'night' }).light([0, h - 1, 4], { color: '#ffd29a', intensity: 14, range: 9, when: 'night' });
  });
}

/** Shaft in the middle with brass doors. */
function lift(b: ModelBuilderApi, h: number): void {
  b.mat('limestone', '#b9ab90').cylinder(1.35, h - 0.1, { segments: 8, start: PI / 8, flat: true, caps: false });
  b.at({ z: -1.27 }, () => {
    b.mat('marble', '#e2dac8').box(1.5, 2.5, 0.12, { z: -0.02 });
    b.mat('brass', '#d8c79a').box(0.56, 2.15, 0.04, { x: -0.29, y: 0.05, z: -0.09, bevel: 0.01 }).box(0.56, 2.15, 0.04, { x: 0.29, y: 0.05, z: -0.09, bevel: 0.01 });
    b.mat('iron-black').box(0.09, 0.16, 0.02, { x: 0.67, y: 1.05, z: -0.09 }).mat('led-green').box(0.03, 0.03, 0.02, { x: 0.67, y: 1.13, z: -0.1 });
    b.sign('ASANSÖR', 1.1, 0.22, { y: 2.36, z: -0.1, background: '#2a2f31', color: '#f0d9a4', glow: 0.5 });
  });
}

/** The wings of Hezarfen as people imagine them, hung under the ceiling on the far side. */
function wings(b: ModelBuilderApi): void {
  b.at({ y: 2.75, z: 3.5, rx: 0.12 }, () => {
    b.mat('wood-light', '#a9794a').box(0.09, 0.07, 1.5);
    for (const s of [-1, 1]) {
      b.mat('wood-light', '#a9794a').tube([[0, 0.04, -0.4], [s * 1.2, 0.2, -0.55], [s * 2.5, 0.02, -0.2]], 0.025, { segments: 6 });
      b.mat('canvas-awning', '#e6d6b2');
      for (let i = 0; i < 9; i++) { const x = s * (0.2 + i * 0.27), z = -0.42 - Math.sin((i / 9) * PI) * 0.1, l = 1.15 - i * 0.07; b.at({ x, y: 0.05 + Math.sin((i / 8) * PI) * 0.12, z, ry: s * i * -0.07 }, (c) => c.box(0.25, 0.012, l, { z: l / 2, taper: 0.9 })); }
    }
    b.mat('iron-black');
    for (const x of [-1.6, 1.6]) b.cylinder(0.006, 1.3, { x, y: 0.12, z: -0.3, segments: 4 });
  });
  b.at({ z: 3.5 }, () => { b.mat('wood-dark', '#5f3f28').box(0.9, 0.95, 0.06).mat('paper', '#efe4c8').box(0.76, 0.5, 0.02, { y: 0.38, z: -0.04 }); });
}

function telescope(b: ModelBuilderApi): void {
  b.mat('iron-black', '#2f3a40').cylinder(0.16, 0.04, { segments: 14 }).cylinder(0.045, 1.1, { segments: 10 });
  b.at({ y: 1.2, rx: -0.06 }, () => b.mat('steel').at({ rx: -PI / 2 }, (c) => c.cylinder(0.075, 0.5, { y: -0.2, segments: 14 })).mat('iron-black').box(0.2, 0.18, 0.2, { y: -0.12 }));
}

/** What stops the player: the wall between the arches, the shaft. The gallery outside has its own rail. */
export function solids(b: ModelBuilderApi, r: number, y: number): void {
  const piece = (2 * PI * r) / BAYS, side = (piece - W) / 2;
  b.ring(BAYS, r, (_, i) => {
    if (!OPEN.has(i)) return void b.collideBox(piece, 4.5, 0.5, { y, z: 0.25 });
    for (const s of [-1, 1]) b.collideBox(side, 4.5, 0.5, { x: s * (W + side) / 2, y, z: 0.25 });
  });
  b.collideCylinder(6.4, FLOOR, { y }).collideCylinder(1.4, 4.5, { y });
}
