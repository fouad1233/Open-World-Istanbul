import type { LandmarkBuilder, ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { drawProp } from '@kit/props/index.ts';
import { body, rect } from './parts/body.ts';
import { glaze, over, plain, punched, WHITE_FRAME, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import type { Front, Skin } from './parts/front.ts';
import { ballBush } from './parts/green.ts';
import { acUnit, farBars } from './parts/outside.ts';
import { PALE, RED, WHITE } from './parts/skins.ts';

/**
 * Department of Foreign Languages: a white wing of two storeys whose windows sit in a red grid, its name on the blank end to the junction, a second wing
 * with a red wall, before it the round canteen with a terrace on the roof and a red awning. Origin: middle of the footprint; -Z looks to the stream, +X
 * north. Plan: OpenStreetMap; faces and heights measured in a film of the owner of the game (December 2026), the north side built alike.
 */
type B = ModelBuilderApi;
const SLATE: Skin = ['plaster', '#565b67'], TAN: Skin = ['brick', '#b79a74'], TINT = '#5d6f7a', TOP = 8.5;
const white = plain(WHITE);
const plainRooms: Dress = punched({ wall: WHITE, size: [1.15, 1.6], sill: 1.2, every: 3.6, group: 2, gap: 0.35, margin: 0.8, glazing: { grid: [2, 1], frame: WHITE_FRAME, tint: TINT } });
const redTop: Dress = over(plainRooms, (f) => f.skin(RED).block(0, f.h - 0.75, f.w, f.h, 0.12));

/** Windows in a red grid, 3.04 m to a bay: white panel, window of four lights, white panel, on two storeys. */
function grid(f: Front): void {
  const n = Math.max(1, Math.round(f.w / 3.04)), step = f.w / n;
  f.skin(WHITE).rect(0, 7.3, f.w, f.h).skin(RED).rect(0, 0, f.w, 0.5).rect(0, 3.35, f.w, 3.95).rect(0, 7, f.w, 7.3);
  for (let i = 0; i <= n; i++) f.rect(Math.max(0, step * i - 0.18), 0.5, Math.min(f.w, step * i + 0.18), 7);
  for (let i = 0; i < n; i++) for (const [y, low, high] of [[0.5, 1.3, 2.65], [3.95, 4.8, 6.27]] as const) {
    const [a, c, e, d] = [step * i + 0.18, step * (i + 1) - 0.18, y + (y < 1 ? 2.85 : 3.05), f.b.detail ? -0.14 : 0];
    f.skin(WHITE).rect(a, y, c, low, d).rect(a, high, c, e, d);
    if (f.b.detail) f.reveal(a, y, c, e, 0.14);
    if (f.b.lod < 2) glaze(f, a, low, c, high, f.b.detail ? 0.2 : 0, { grid: [4, 1], frame: WHITE_FRAME, bar: 0.1, tint: TINT }), farBars(f, a, low, c, high, 4, 1, WHITE_FRAME);
    else f.b.mat('window', TINT), f.rect(a, low, c, high, 0.02);
    if (f.b.detail && y > 1) f.stand(c - 0.5, 4.02, () => acUnit(f.b, {}));
  }
}
/** Stairs between the two grids: upright strips of slate and narrow windows between white piers. */
const stair: Dress = (f) => {
  f.skin(WHITE).rect(0, 0, f.w, f.h);
  if (f.b.lod === 2) return;
  for (const [u, w] of [[0.16, 0.13], [0.42, 0.2], [0.76, 0.12]] as const) {
    const [a, c] = [f.w * u, f.w * (u + w)];
    f.skin(SLATE).rect(a, 0.1, c, 7.3, 0.02);
    for (const y of [1.3, 4.9]) glaze(f, a + 0.05, y, c - 0.05, y + 1.5, -0.04, { grid: [2, 1], frame: WHITE_FRAME, bar: 0.08, tint: TINT });
  }
  for (const u of [0.08, 0.35, 0.68, 0.94]) f.skin(WHITE).block(f.w * u - 0.35, 0, f.w * u + 0.35, f.h - 0.3, 0.3, 0);
};
const road: Dress = (f) => {
  white(f.part(0, 1.4)), grid(f.part(1.4, 16.6)), white(f.part(16.6, 17.4)), stair(f.part(17.4, 23)), grid(f.part(23, f.w - 0.8)), white(f.part(f.w - 0.8, f.w));
};
/** The end to the junction: the name in grey letters, a red strip that stands out at the corner. */
const nameWall: Dress = (f) => {
  f.skin(WHITE).rect(0, 0, f.w, f.h);
  f.skin(RED).block(0, 0, 1, f.h + 0.25, 0.25, 0);
  if (!f.b.detail) return;
  const ink: Skin = ['metal-painted', '#7d828b'];
  f.stand(f.w / 2 + 0.5, 6, (b) => b.mat(...ink).text('YABANCI DİLLER', 0.62, { depth: 0.09 }), 0.01);
  f.stand(f.w / 2 + 0.5, 4.95, (b) => b.mat(...ink).text('BÖLÜMÜ', 0.62, { depth: 0.09 }), 0.01);
};

const DRUM = { x: -16.6, z: -10.6, r: 10.2, h: 4.2 } as const;
/** One facet of the round canteen, three upright lights to each. */
function canteen(f: Front): void {
  f.skin(PALE).rect(0, -0.6, f.w, 0.35).rect(0, 3, f.w, f.h);
  glaze(f, 0, 0.35, f.w, 3, -0.01, { grid: [3, 1], frame: WHITE_FRAME, bar: 0.12, tint: '#6b7b84' });
  farBars(f, 0, 0.35, f.w, 3, 3, 1, WHITE_FRAME);
}

/** Round canteen, its red awning over the tables on the garden side, the terrace on its roof. */
function drum(b: B): void {
  const n = 18, { x, z, r, h } = DRUM, arc = (R: number, from: number, to: number, k: number): Vec2[] => Array.from({ length: k + 1 }, (_, i, a = from + ((to - from) * i) / k) => [x - R * Math.cos(a), z + R * Math.sin(a)]);
  // The straight back reaches to the red wall of the second wing.
  const plan: Vec2[] = [...arc(r, -Math.PI * 0.62, Math.PI * 0.62, n), [-6.7, -2.4], [-6.7, -14]];
  body(b, { plan: [...plan].reverse(), storeys: [h - 0.35], parapet: 0.35, short: 0.1, wall: (f) => (f.w > 6 ? white(f) : canteen(f)), roof: ['paving-slab', '#a9a49b'], coping: PALE });
  // Awning on the western half: cloth from 3.1 m down to 2.5 m, a scalloped edge, a low wall in tan brick with clear sheets under it.
  const [inn, out] = [arc(r + 0.05, -Math.PI * 0.6, -0.12, 10), arc(r + 2.4, -Math.PI * 0.6, -0.12, 10)];
  for (let i = 0; i < 10; i++) {
    const [p, q, s, t] = [inn[i]!, inn[i + 1]!, out[i + 1]!, out[i]!];
    b.mat('canvas-awning', '#b5353a').quad([p[0], 3.15, p[1]], [q[0], 3.15, q[1]], [s[0], 2.55, s[1]], [t[0], 2.55, t[1]]).quad([q[0], 3.12, q[1]], [p[0], 3.12, p[1]], [t[0], 2.52, t[1]], [s[0], 2.52, s[1]]);
    if (b.lod === 2) continue;
    b.quad([t[0], 2.55, t[1]], [s[0], 2.55, s[1]], [s[0], 2.3, s[1]], [t[0], 2.3, t[1]]).quad([s[0], 2.55, s[1]], [t[0], 2.55, t[1]], [t[0], 2.3, t[1]], [s[0], 2.3, s[1]]);
    const [m, l, a] = [[(s[0] + t[0]) / 2, (s[1] + t[1]) / 2], Math.hypot(s[0] - t[0], s[1] - t[1]), Math.atan2(-(s[1] - t[1]), s[0] - t[0])] as const;
    b.at({ x: m[0] * 0.985 + x * 0.015, z: m[1] * 0.985 + z * 0.015, ry: a }, () => { b.mat(...TAN).box(l, 0.85, 0.14).mat('metal-painted', '#e3e3de').box(0.07, 2.5, 0.07, { x: l / 2 }); b.collideBox(l, 0.9, 0.16); });
    if (b.detail && i % 2 === 1) drawProp(b, 'cafe-set-4', { x: x + (m[0] - x) * 1.17, z: z + (m[1] - z) * 1.17, ry: a }, i);
  }
  // Steps up to the glass on the side of the junction.
  for (let i = 0; i < 3; i++) b.solid(() => b.mat('concrete', '#c3c1ba').at({ x: x - 0.7 * r - 0.5, z: z + 0.72 * r + 0.5, ry: -Math.PI * 0.27 }, () => b.box(5.4 - i * 0.7, 0.13, 2.6 - i * 0.62, { y: i * 0.13 - 0.02 })));
  if (b.detail) for (const [dx, dz, ry] of [[6.6, -1.5, 0.4], [7, 0.2, 2.4], [5.2, 1.6, 1.2]] as const) b.at({ x: x + dx, y: h - 0.35, z: z + dz, ry }, () => b.mat('plastic', '#eeeeea').box(0.46, 0.05, 0.46, { y: 0.42 }).box(0.46, 0.44, 0.05, { y: 0.46, z: 0.21 }).box(0.4, 0.42, 0.4, { skip: 'tb' }));
}

export default {
  build(b) {
    // Eastern wing along the road under the pines.
    body(b, { plan: rect(4.3, 16.9, 45.2, 7.8), storeys: [3.6, 3.4], parapet: TOP - 7, coping: PALE, wall: white, sides: { back: road, front: plainRooms, left: nameWall, right: white } });
    body(b, { plan: rect(4.6, 4.5, 11, 17), storeys: [3.6, 3.4], parapet: 0.9, coping: RED, wall: redTop, sides: { left: over(redTop, (f) => doorway(f, { w: 2.8, h: 2.5, d: 0.1, steps: 1, main: true })) } });
    body(b, { plan: rect(9.7, -8.35, 32.2, 8.7), storeys: [3.6, 3.4], parapet: 0.9, coping: RED, wall: redTop });
    drum(b);
    // Red wall behind the terrace with a door under a small awning, beside it a white room with windows.
    // Its top falls from west to east and runs on as the edge of the hall.
    for (const [x, z0, z1, y0, h0, h1] of [[-6.9, -14, -2.4, 0, 11, 9.8], [-1.05, -4, 13, 7, 9.9, 8.3]] as const) b.at({ x, y: y0, z: z0, ry: -Math.PI / 2 }, () => {
      const l = z1 - z0, p = (u: number, y: number, d: number): Vec3 => [u, y, d], [a, c] = [h0 - y0, h1 - y0];
      b.mat(...RED).quad(p(l, 0, -0.2), p(0, 0, -0.2), p(0, a, -0.2), p(l, c, -0.2)).quad(p(0, 0, 0.2), p(l, 0, 0.2), p(l, c, 0.2), p(0, a, 0.2)).quad(p(l, c, -0.2), p(0, a, -0.2), p(0, a, 0.2), p(l, c, 0.2)).quad(p(0, 0, -0.2), p(0, 0, 0.2), p(0, a, 0.2), p(0, a, -0.2)).quad(p(l, 0, 0.2), p(l, 0, -0.2), p(l, c, -0.2), p(l, c, 0.2));
    });
    b.at({ x: -8.9, y: DRUM.h - 0.35, z: -5.2 }, () => {
      b.mat(...WHITE).box(3.6, 3.7, 5.6);
      b.collideBox(3.6, 3.7, 5.6);
      if (b.lod < 2) b.at({ x: -1.82, ry: Math.PI / 2 }, () => b.window(1.5, 2.2, { x: -1.4, y: 0.7, panes: [2, 1] }).window(1.5, 2.2, { x: 1.2, y: 0.7, panes: [2, 1] }));
    });
    if (b.detail) b.at({ x: -7.16, y: DRUM.h - 0.35, z: -10.8, ry: Math.PI / 2 }, () => {
      b.door(1, 2.2, { style: 'glass' }).mat('metal-painted', '#e0552d').box(2.2, 2.3, 0.04, { x: 1.7 });
      b.at({ y: 2.75, z: -0.05, rx: -0.25 }, () => b.mat('canvas-awning', '#c4462f').box(4.4, 0.03, 1.8, { x: 0.4, z: -0.9 }));
    });
    for (const [x, z, r, h] of [[-20.6, 14.6, 1.15, 1.35], [-14.2, 9.6, 1, 2.1], [-15.6, 7, 0.85, 1.9], [-8, 23.6, 0.8, 1.9], [1.2, 23.4, 0.75, 2.2]] as const) ballBush(b, { x, z }, r, h);
  },
} satisfies LandmarkBuilder;
