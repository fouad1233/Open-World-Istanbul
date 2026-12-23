import type { ModelBuilderApi } from '@contracts';
import { handrail, seatRow, type Hole, type Names } from '@kit/rail/index.ts';
import { carriage, FLOOR, H, WINDOW_Y } from './shell.ts';

type B = ModelBuilderApi;

/** `n` equal windows, `w` wide, spread evenly with `pitch` around the middle. */
const row = (n: number, pitch: number, w: number, y: readonly [number, number] = WINDOW_Y, round = 0.12): Hole[] =>
  Array.from({ length: n }, (_, i) => {
    const z = (i - (n - 1) / 2) * pitch;
    return { u: [z - w / 2, z + w / 2], y, round };
  });

/** Trunks, suitcases and sacks of post between the two loading doors. */
function luggage(b: B): void {
  b.anchor('seat.driver', [0.5, FLOOR, -H + 1.4]);
  if (!b.detail) return;
  for (const z of [-6.6, -5.2, -0.9, 0.5, 5.3, 6.7]) for (const s of [1, -1]) {
    let y = FLOOR;
    for (let i = 0; i < 3 && b.random() > i * 0.25; i++) {
      const w = b.random(0.5, 0.75), h = b.random(0.24, 0.4), d = b.random(0.75, 1.05), x = s * 0.92;
      b.mat('wood-dark', ['#7a4a28', '#4a2c1c', '#8c6a3f', '#2f4034'][Math.floor(b.random(0, 4))]!).box(w, h, d, { x, y, z, bevel: 0.035 });
      b.mat('brass').box(w + 0.012, 0.03, 0.05, { x, y: y + h * 0.5, z: z - d * 0.3 }).box(w + 0.012, 0.03, 0.05, { x, y: y + h * 0.5, z: z + d * 0.3 });
      y += h;
    }
  }
  for (const z of [-4, 4]) b.mat('fabric', '#8b7a55').at({ x: -0.8, y: FLOOR, z }, (m) => m.lathe([[0, 0], [0.3, 0.06], [0.34, 0.35], [0.14, 0.7], [0.07, 0.78], [0.12, 0.86]], { segments: 12 }));
}

/** Tables for two on both sides, chairs face to face, a lamp with a pink shade at every window. */
function dining(b: B, names: Names): void {
  for (let i = 0; i < 6; i++) for (const s of [1, -1]) {
    const z = (i - 2.5) * 2.55, x = s * 0.9;
    for (const [dz, ry] of [[-0.72, Math.PI], [0.72, 0]] as const) b.at({ x, y: FLOOR, z: z + dz, ry }, (r) => seatRow(r, names, { style: 'cloth', count: 2, pitch: 0.42, paint: 'wood-dark', pad: 'fabric#7c1d28' }));
    if (!b.detail) continue;
    b.mat('plastic', '#f4f1e8').box(0.86, 0.035, 0.74, { x, y: FLOOR + 0.73, z }).box(0.87, 0.2, 0.75, { x, y: FLOOR + 0.56, z, skip: 'tb' });
    b.mat('brass').cylinder(0.035, 0.7, { x, y: FLOOR, z, segments: 8 });
    for (const dz of [-0.2, 0.2]) b.mat('white').cylinder(0.11, 0.012, { x: x - s * 0.08, y: FLOOR + 0.766, z: z + dz, segments: 12 }).mat('glass', '#cfe0e4').cylinder(0.03, 0.12, { x: x + s * 0.2, y: FLOOR + 0.766, z: z + dz, segments: 8 });
    b.mat('brass').cylinder(0.014, 0.3, { x: s * 1.22, y: FLOOR + 0.76, z, segments: 6 }).cylinder(0.06, 0.012, { x: s * 1.22, y: FLOOR + 0.765, z, segments: 10 });
    b.mat('led-amber', '#ff9f8e').at({ x: s * 1.22, y: FLOOR + 1.02, z }, (m) => m.lathe([[0.11, 0], [0.085, 0.07], [0.04, 0.12]], { segments: 12 }));
    // Curtains tied back beside the window.
    for (const e of [-1, 1]) b.mat('fabric', '#8a2431').box(0.035, 0.86, 0.17, { x: s * 1.32, y: 2.18, z: z + e * 1.05 });
  }
  if (b.detail) for (const s of [1, -1]) handrail(b, [[s * 1.05, 3.06, -7.8], [s * 1.05, 3.06, 7.8]], 'brass', 0.014);
}

/** Corridor on the left, nine compartments on the right: velvet sofa, folded upper berth, a door half open. */
function compartments(b: B, names: Names): void {
  const pitch = 1.7, from = -4.5 * pitch, wall = -0.5, x = 0.44, depth = 1.8;
  for (let i = 0; i <= 9; i++) {
    const z = from + i * pitch;
    b.collideBox(depth, 2, 0.05, { x, y: FLOOR, z });
    if (b.detail) b.mat('wood-dark', '#6b3a22').box(depth, 2.04, 0.05, { x, y: FLOOR, z });
  }
  for (let i = 0; i < 9; i++) {
    const z = from + (i + 0.5) * pitch;
    b.at({ x: 0.5, y: FLOOR, z: z + 0.45 }, (r) => seatRow(r, names, { style: 'coach', count: 2, pitch: 0.66, paint: 'wood-dark', pad: 'fabric#24386b' }));
    b.collideBox(0.05, 2, pitch - 0.75, { x: wall, y: FLOOR, z: z + 0.37 });
    if (!b.detail) continue;
    b.mat('wood-light', '#8f552e').box(0.05, 2.04, pitch - 0.75, { x: wall, y: FLOOR, z: z + 0.37 });
    b.mat('wood-dark', '#5a2f1b').box(0.035, 1.92, 0.6, { x: wall - 0.04, y: FLOOR, z: z + 0.15 });
    b.mat('brass').sphere(0.028, { x: wall - 0.075, y: FLOOR + 1, z: z - 0.08, segments: 8 }).box(0.06, 0.08, 0.1, { x: wall - 0.03, y: FLOOR + 1.7, z: z - 0.5 });
    b.mat('fabric', '#e8e2d2').at({ x: 0.9, y: FLOOR + 1.62, z: z + 0.6, rx: -0.12 }, (u) => u.box(0.8, 0.12, 0.34, { bevel: 0.04 }));
    b.mat('led-amber', '#ffcf8a').box(0.05, 0.1, 0.12, { x: 1.33, y: FLOOR + 1.35, z: z - 0.55 });
  }
  if (b.detail) handrail(b, [[-1.3, FLOOR + 0.95, from], [-1.3, FLOOR + 0.95, -from]], 'brass', 0.018);
}

export const fourgon = carriage({
  id: 'fourgon', title: 'FURGON', number: '1283', joins: { rear: true },
  windows: [-7.1, -0.9, 0.9, 7.1].map((z): Hole => ({ u: [z - 0.32, z + 0.32], y: [2.36, 2.94], round: 0.26 })),
  doors: [{ z: -3.2, w: 1.7 }, { z: 3.2, w: 1.7 }], furnish: luggage,
});
export const restaurant = carriage({ id: 'restaurant', title: 'VAGON RESTORAN', number: '2419', joins: { front: true, rear: true }, windows: row(6, 2.55, 1.9, [2.18, 3.02], 0.16), furnish: dining });
export const sleeper = carriage({ id: 'sleeper', title: 'YATAKLI VAGON', number: '3544', joins: { front: true }, windows: row(9, 1.7, 1.05), furnish: compartments });
