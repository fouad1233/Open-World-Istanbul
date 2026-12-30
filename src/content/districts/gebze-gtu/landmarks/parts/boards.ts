/** Boards of the campus in brown steel, all drawings our own: birds of the campus, a low reading board, the map. Front to -Z, foot at y = 0. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import { hash2 } from '@core';
import type { Skin } from './front.ts';
import MAP from './campus-map.json' with { type: 'json' };

type B = ModelBuilderApi;
export const CORTEN: Skin = ['metal-painted', '#4e2f26'];
const SHEET: Skin = ['paper', '#eceae4'], INK = '#3a3f46';

/** Outline of a sitting bird, 1 unit long, beak to the left; `slim` for wagtails, upright for owls. */
const BIRD: readonly Vec2[] = [[-0.5, 0.2], [-0.4, 0.27], [-0.3, 0.33], [-0.17, 0.27], [0.02, 0.16], [0.24, 0.02], [0.5, -0.12], [0.47, -0.19], [0.2, -0.13], [0, -0.19], [-0.2, -0.13], [-0.33, 0.02], [-0.39, 0.15]];

/** Flat shape on a sheet that looks to -Z: points as somebody in front of it sees them. */
function shape(b: B, points: readonly Vec2[], z: number): void {
  b.polygon(points.map(([x, y]) => [-x, y, z] as const));
}

/** Rows of grey text as bars. */
function lines(b: B, x: number, y: number, w: number, n: number, step: number, z: number): void {
  b.mat('paper', '#9a9ca0');
  for (let i = 0; i < n; i++) shape(b, [[x, y - i * step], [x, y - i * step - step * 0.38], [x + w * (i === n - 1 ? 0.6 : 0.94 + 0.06 * hash2(i, n)), y - i * step - step * 0.38], [x + w * (i === n - 1 ? 0.6 : 1), y - i * step]], z);
}

/** Tall board between two posts with the birds of the campus, 1.15 m wide, 2.3 m high. */
export function birdBoard(b: B): void {
  for (const x of [-0.55, 0.55]) b.mat(...CORTEN).box(0.09, 2.3, 0.16, { x });
  b.collideBox(1.2, 2.3, 0.18);
  b.box(1.02, 1.62, 0.07, { y: 0.66 });
  if (b.lod === 2) return;
  b.mat(...SHEET).box(0.92, 1.52, 0.02, { y: 0.71, z: -0.035 });
  if (!b.detail) return;
  b.sign('KAMPÜSÜN KUŞLARI', 0.62, 0.07, { y: 2.1, z: -0.047, background: '#eceae4', color: '#7c2f26' });
  lines(b, -0.4, 2.08, 0.8, 4, 0.022, -0.047);
  for (let row = 0; row < 8; row++) for (let col = 0; col < (row < 6 ? 8 : 5); col++) {
    const k = hash2(row + 3, col + 7), x = -0.385 + col * 0.11 + (row < 6 ? 0 : 0.165), y = 1.86 - row * 0.142, s = 0.066 + 0.024 * k, up = 0.8 + 0.5 * hash2(col, row), flip = hash2(col * 3, row) > 0.5 ? 1 : -1;
    b.mat('paper', ['#2d3036', '#5b5148', '#3e4650', '#75695a'][Math.floor(k * 4)]!);
    const p = BIRD.map(([u, v]) => [x + u * s * flip, y + v * s * up] as Vec2);
    shape(b, flip > 0 ? p : p.reverse(), -0.048);
    b.mat('paper', '#a9abad');
    shape(b, [[x - 0.03, y - 0.045], [x - 0.03, y - 0.051], [x + 0.03, y - 0.051], [x + 0.03, y - 0.045]], -0.047);
  }
}

/** Sheet on a tilted frame over a post; `draw` works on the sheet: x to the right, y up the slope, front to -Z. */
function desk(b: B, w: number, h: number, top: number, post: number, draw: (b: B) => void): void {
  b.mat(...CORTEN).box(post, top, post * 0.45, { z: 0.05 });
  b.collideBox(w * 0.8, top + 0.2, 0.4);
  b.at({ y: top - 0.12, z: -0.16, rx: 0.98 }, () => {
    b.mat(...CORTEN).box(w, h, 0.045);
    if (b.lod === 2) return;
    b.mat(...SHEET).box(w - 0.07, h - 0.07, 0.01, { y: 0.035, z: -0.024 });
    if (b.detail) b.at({ y: h / 2, z: -0.031 }, () => draw(b));
  });
}

/** Low board with text, knee-high before the reader. */
export function readingBoard(b: B): void {
  desk(b, 0.95, 0.66, 0.78, 0.09, () => {
    b.sign('BİYOLOJİK ÇEŞİTLİLİK', 0.5, 0.055, { y: 0.21, background: '#eceae4', color: '#7c2f26' });
    for (const x of [-0.4, 0.02]) lines(b, x, 0.17, 0.38, 12, 0.032, -0.002);
  });
}

/** Map of the campus on a brown post. */
export function campusMap(b: B): void {
  desk(b, 1.18, 0.8, 0.98, 0.24, () => {
    b.sign('GEBZE TEKNİK ÜNİVERSİTESİ', 0.42, 0.07, { x: 0.32, y: 0.27, background: '#eceae4', color: '#28407a' });
    b.at({ y: 0.02, s: 0.98 }, () => {
      b.mat('paper', '#7f9470');
      shape(b, [...(MAP.edge as unknown as Vec2[])].reverse(), 0);
      b.mat('paper', '#d9d6cc');
      for (const road of MAP.roads as unknown as Vec2[][]) for (let i = 1; i < road.length; i++) {
        const [p, q] = [road[i - 1]!, road[i]!], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, [nx, ny] = [(-(q[1] - p[1]) / l) * 0.004, ((q[0] - p[0]) / l) * 0.004];
        shape(b, [[p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]], -0.002);
      }
      b.mat('paper', INK);
      for (const [x, y, w, h] of MAP.houses as unknown as (readonly [number, number, number, number])[]) shape(b, [[x - w / 2, y + h / 2], [x + w / 2, y + h / 2], [x + w / 2, y - h / 2], [x - w / 2, y - h / 2]], -0.004);
    });
    for (const x of [-0.5, -0.24, 0.02]) lines(b, x, -0.3, 0.2, 3, 0.018, -0.002);
  });
}
