import type { LandmarkBuilder, ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { crown, ball } from '@kit/plants/index.ts';
import { spray, unit } from '@kit/plants/growth.ts';
import { SeededRng } from '@core';
import { body, rect } from './parts/body.ts';
import { glaze, over, plain, type Dress } from './parts/dress.ts';
import type { Skin } from './parts/front.ts';
import { kerbs, signs, southSide } from './parts/forecourt.ts';
import { flexPost, liftGate, steelRail, swingGate, turnstile } from './parts/turnstile.ts';

/**
 * Main gate on Bayramoğlu Caddesi: a white slab tower with a field of grey louvres and a red beam in the south, a low guard house behind an open screen of
 * slats in the north, between them a sky-blue canopy over six turnstiles. Origin: middle of the plan of OpenStreetMap; -Z looks east to the street, +X south.
 * All measures come from a film made on the spot (December 2026), solved from the corners of the plan; error about 0.2 m.
 */
const WHITE: Skin = ['stucco-white', '#faf8f4'], RED: Skin = ['plaster', '#dc3a3f'], SKY: Skin = ['plaster', '#b2d3e2'], SUN: Skin = ['plaster', '#ffd020'], FLASHING: Skin = ['metal-painted', '#7f8285'];
const SLAT: Skin = ['metal-painted', '#cbc6bb'], DEEP: Skin = ['metal-painted', '#5d5a55'], INK: Skin = ['metal-painted', '#1d3f8f'], FRAME: Skin = ['metal-painted', '#5a6470'], SLATE: Skin = ['paving-slab', '#77757a'];
const TOWER = 15.15, HOUSE = 4.2, X = [4.35, 5.49, 7.21, 8.35] as const, Z = [0.45, 8.5] as const, BEAM = [12.35, 12.92] as const;

export default {
  build(b) {
    tower(b);
    house(b);
    // Canopy: 0.75 m thick, its underside in its own shade.
    b.mat(...SKY).box(6.95, 0.75, 5.8, { x: 0.87, y: 2.73, z: 3.7, skip: 'lrb' }).mat('plaster', '#7f9cab').box(6.95, 0.02, 5.8, { x: 0.87, y: 2.725, z: 3.7, skip: 'tlr' });
    b.collideBox(6.95, 0.75, 5.8, { x: 0.87, y: 2.73, z: 3.7 });
    if (b.lod === 2) return;
    b.solid(() => b.mat(...SLATE).box(6.95, 0.05, 7.2, { x: 0.87, z: 4.1, skip: 'b' }));
    passage(b);
    for (const [x, reach] of [[8.8, 3.3], [15.7, -3.3]] as const) b.at({ x, z: -1.65, ry: reach < 0 ? Math.PI : 0 }, () => liftGate(b, 3.3));
    // The entry in the north has a pair of the same gates; the posts between its lanes stand further out.
    for (const x of [-8.9, -15.6]) b.at({ x, z: 3.6, ry: x < -10 ? 0 : Math.PI }, () => liftGate(b, 3.2));
    for (const [x, z] of [[10.4, -3.4], [9.5, -2.2], [-12.6, -16.8], [-12.65, -14.5], [-12.7, -12.2], [-12.8, -10]] as const) b.at(x, 0, z, () => flexPost(b));
    kerbs(b);
    signs(b);
    southSide(b);
    b.light([1.1, 2.6, 2.2], { color: '#fff1d6', intensity: 130, range: 14, when: 'night' }).light([-1.2, 2, -4], { color: '#fff1d6', intensity: 60, range: 9, when: 'night' }).light([6.3, 1, -3], { color: '#fff1da', intensity: 260, range: 22, when: 'night' });
    b.anchor('photo.1', [1, 0, -22], Math.PI);
  },
} satisfies LandmarkBuilder;

function tower(b: ModelBuilderApi): void {
  const [x0, x1, x2, x3] = X, [z0, z1] = Z, mid = (x0 + x3) / 2, w = x3 - x0, slit = 1.25, field = (x1 + x2) / 2, fw = x2 - x1;
  b.collideBox(w, TOWER, z1 - z0, { x: mid, z: (z0 + z1) / 2 });
  b.mat(...WHITE).box(w, TOWER + 0.6, z1 - z0 - slit, { x: mid, y: -0.6, z: (z0 + slit + z1) / 2, skip: 'b' });
  for (const [a, c] of [[x0, x1], [x2, x3]] as const) b.box(c - a, TOWER + 0.6, slit, { x: (a + c) / 2, y: -0.6, z: z0 + slit / 2, skip: 'bk' });
  // Red beam before the street face, 0.8 m past the south corner, and along the north side.
  b.mat(...RED).box(w + 0.8 + 0.55, BEAM[1] - BEAM[0], 0.62, { x: mid + 0.125, y: BEAM[0], z: z0 - 0.31 }).box(0.55, BEAM[1] - BEAM[0], 4.6, { x: x0 - 0.275, y: BEAM[0], z: z0 + 2.3 });
  b.mat(...DEEP).box(fw, BEAM[1] - 2.1, 0.3, { x: field, y: 2.1, z: z0 + 0.45, skip: 'bk' });
  b.mat('metal-painted', '#262a2e').box(fw, 2.1, 0.1, { x: field, z: z0 + 0.95, skip: 'bk' });
  if (b.lod === 2) return void b.box(0.2, 5.3, 0.2, { x: field, y: TOWER, z: z0 + 0.6 });
  // Blades of the louvres lean out: a bright face over a dark gap.
  const n = b.detail ? 30 : 0, step = (BEAM[0] - 2.12) / 30;
  b.mat(...SLAT);
  // From afar one even field: single blades would flicker.
  if (!b.detail) b.mat('metal-painted', '#a7a298').box(fw, BEAM[0] - 2.12, 0.1, { x: field, y: 2.12, z: z0 + 0.12, skip: 'k' });
  for (let i = 0; i < n; i++) {
    const y = 2.12 + step * i, [p, q] = [x1 + 0.02, x2 - 0.02];
    b.quad([q, y, z0 + 0.04], [p, y, z0 + 0.04], [p, y + step * 0.62, z0 + 0.26], [q, y + step * 0.62, z0 + 0.26]);
    if (b.detail) b.quad([q, y - 0.03, z0 + 0.04], [p, y - 0.03, z0 + 0.04], [p, y, z0 + 0.04], [q, y, z0 + 0.04]).quad([p, y - 0.03, z0 + 0.04], [q, y - 0.03, z0 + 0.04], [q, y - 0.03, z0 + 0.3], [p, y - 0.03, z0 + 0.3]);
  }
  // White reveal left of the glass door.
  b.mat(...WHITE).box(0.66, 2.1, 0.5, { x: x2 - 0.33, z: z0 + 0.68, skip: 'b' }).box(fw, 0.12, 0.7, { x: field, y: 2, z: z0 + 0.4 });
  b.mat(...FLASHING);
  for (const [a, c] of [[x0, x1], [x2, x3]] as const) b.box(c - a + 0.04, 0.05, slit, { x: (a + c) / 2, y: TOWER, z: z0 + slit / 2 });
  b.box(w + 0.04, 0.05, z1 - z0 - slit, { x: mid, y: TOWER, z: (z0 + slit + z1) / 2 });
  // Siren of four discs in the open top, the mast on it.
  b.at(field, BEAM[1], z0 + 0.42, () => {
    b.mat('metal-painted', '#3c3d3e').cylinder(0.16, 2, { segments: 10 });
    for (let i = 0; i < 4; i++) b.mat('steel', '#b9b7ae').cylinder(0.53, 0.25, { y: 0.24 + i * 0.43, segments: 20 }).mat('metal-painted', '#2c2d2e').cylinder(0.36, 0.17, { y: 0.5 + i * 0.43, segments: 14 });
    b.mat('metal-painted', '#4a4c4e').cylinder(0.075, 3.2, { y: 1.9, segments: 8, top: 0.06 }).cylinder(0.022, 2.45, { y: 5.05, segments: 5 }).mat('metal-painted', '#e8e8e6').cylinder(0.05, 0.3, { y: 7, segments: 6 });
  });
  if (!b.detail) return;
  b.at({ x: x0, y: 13.35, z: z0 + 3.5, ry: Math.PI / 2 }, () => b.mat(...INK).text('GTÜ', 1.12, { depth: 0.16, weight: 0.21 }));
  // Guard's window under the canopy.
  b.at({ x: x0, y: 1.05, z: 3.25, ry: Math.PI / 2 }, () => {
    b.mat('window', '#5b646a').box(1.95, 1.2, 0.03, { z: 0 }).mat('metal-painted', '#a7a8a6');
    for (const x of [-0.96, 0, 0.96]) b.box(0.07, 1.26, 0.07, { x, y: -0.03, z: -0.02 });
    b.box(2, 0.07, 0.07, { y: 1.16, z: -0.02 }).box(2.1, 0.06, 0.2, { y: -0.06, z: -0.06 });
  });
}

/** Open screen before a wall with one wide window: white piers, 16 slats, two uprights. */
const screen: Dress = (f) => {
  const p = 0.47, { w, h, b } = f;
  f.skin(WHITE).rect(0, 0, p, h).rect(w - p, 0, w, h).rect(p, h - 0.12, w - p, h);
  if (b.lod === 2) return void f.skin(['metal-painted', '#b9b9b4']).rect(p, 0, w - p, h - 0.12);
  f.reveal(p, 0, w - p, h - 0.12, 0.42).skin(['stucco-white', '#c9c8c3']).rect(p, 0, w - p, h - 0.12, -0.42);
  f.b.mat('window', '#454b4b');
  f.rect(p + 0.12, 0.9, w - p - 0.12, 2.5, -0.4);
  f.skin(['metal-painted', '#e6e5df']);
  const n = b.detail ? 16 : 8;
  for (let i = 0; i < n; i++) f.block(p, 0.1 + (i * (h - 0.3)) / n, w - p, 0.155 + (i * (h - 0.3)) / n + (b.detail ? 0 : 0.05), -0.05, -0.1);
  if (b.detail) for (const u of [0.32, 0.72]) f.block(p + (w - 2 * p) * u - 0.03, 0, p + (w - 2 * p) * u + 0.03, h - 0.12, -0.03, -0.1, false);
};
const ribbon = (panes: number, from: number, to: number): Dress => over(plain(WHITE), (f) => glaze(f, Math.max(0.02, from), 0.98, f.w - to, 2.2, -0.05, { grid: [panes, 1], frame: FRAME, tint: '#4d5a60' }));

function house(b: ModelBuilderApi): void {
  const edge: Skin = ['concrete', '#6e6f70'];
  const board: Dress = over(plain(WHITE), (f) => {
    // Door of the guards, then the long glass case for notices under a small slanting roof.
    f.b.mat('window', '#39424a');
    f.rect(0.55, 0.05, 1.4, 2.1, 0.02);
    glaze(f, 2.6, 0.95, 6.2, 2.05, -0.06, { grid: [4, 1], frame: FRAME, tint: '#8b9ba6' });
    if (f.b.detail) f.skin(FRAME).block(2.5, 2.05, 6.3, 2.12, 0.28);
  });
  body(b, {
    plan: [[-6.9, -11.8], [-2, -11.8], [-2, -2.6], [-2.6, 0.8], [-2.6, 13.2], [-6.3, 13.2], [-6.3, -0.4], [-6.9, -0.4]], storeys: [HOUSE - 0.25], parapet: 0.25, coping: edge, wall: plain(WHITE), roof: ['roof-felt', '#9a9893'],
    edges: { 0: screen, 1: ribbon(4, 4.2, 0), 2: ribbon(2, 0, 0.8), 3: board, 5: ribbon(3, 1.5, 7) },
  });
  // Cabin towards the car entry: glass on a white parapet, the name on its edge, an orange sun roof.
  body(b, {
    plan: rect(-7.7, -4.05, 1.6, 7.3), storeys: [3.3], parapet: 0.2, coping: edge, wall: plain(WHITE),
    sides: {
      front: over(plain(['stucco-white', '#d9dad8']), (f) => glaze(f, 0.15, 1.05, 1.15, 2.3, -0.05, { grid: [1, 1], frame: FRAME, tint: '#2c3432' })),
      left: over(plain(WHITE), (f) => {
        glaze(f, 0.1, 1.1, f.w - 0.9, 2.42, -0.05, { grid: [5, 1], frame: ['metal-painted', '#c9cbc9'], tint: '#6f7a78' });
        f.skin(['metal-painted', '#b5561f']).block(1.6, 2.5, f.w, 2.8, 0.75);
        if (b.detail) f.stand(f.w * 0.55, 3, (c) => c.mat(...INK).text('GEBZE TEKNİK ÜNİVERSİTESİ', 0.27, { depth: 0.05 }), 0.005);
      }),
    },
  });
  // The sun roof of the walk grows towards the street in width, height and thickness.
  const low = (z: number): number => 2.15 + 0.27 * Math.min(1, Math.max(0, (-1.1 - z) / 5)), high = (z: number): number => low(z) + 0.35 + 0.15 * Math.min(1, Math.max(0, (-1.1 - z) / 5));
  b.mat(...SUN);
  slab(b, [[-1.95, -6.1], [-0.3, -6.1], [-0.9, -1.1], [-2.25, -1.1]], low, high);
  slab(b, [[-2.25, -1.1], [-0.9, -1.1], [-2.3, 1.9], [-2.6, 1.9]], low, high);
  // Low white wall before the windows; it leaves the building at a slant like the roof above it.
  b.mat(...WHITE);
  const parapet: Vec2[] = [[-2, -6.5], [-1.45, -6.5], [-1.2, -5.9], [-2.45, 0], [-2.05, -2.5]];
  slab(b, parapet, () => -0.3, () => 0.95);
  b.collideBox(0.7, 0.95, 5, { x: -1.75, z: -4 });
  if (b.lod === 2) return;
  b.at({ x: -1.5, z: -4.1, ry: -0.2 }, () => b.mat('plaster', '#d5242b').box(0.24, 1.3, 0.55, { y: 0.98 }));
  if (!b.detail) return;
  b.mat('metal-painted', '#a9abaa');
  slab(b, parapet.map(([x, z]) => [x + 0.04, z] as const), () => 0.95, () => 0.985);
  // Blue plate at the corner of the car entry.
  b.at(-8.22, 2.15, -7.74, () => {
    b.mat('metal-painted', '#1f4fa8').box(0.62, 1.15, 0.03);
    b.sign('ARAÇ\nGİRİŞİ', 0.58, 0.42, { y: 0.68, z: -0.018, background: '#1f4fa8', color: '#ffffff', glow: 0.1 }).sign('↗', 0.5, 0.5, { y: 0.1, z: -0.018, background: '#1f4fa8', color: '#ffffff', glow: 0.1 });
  });
  // On the roof: flood light at the street corner, camera on its post, aerial.
  b.at({ x: -2.2, y: HOUSE, z: -11.55 }, () => b.mat('metal-painted', '#8a8d90').box(0.3, 0.1, 0.12).at({ y: 0.08, rx: -0.35 }, () => b.mat('metal-painted', '#a5a8aa').box(0.36, 0.44, 0.09).mat('led-white', '#e9ecef').box(0.3, 0.36, 0.01, { y: 0.04, z: -0.05 })));
  b.mat('metal-painted', '#6f7376').tube([[-3.7, HOUSE - 0.3, -9], [-3.7, 5.7, -9], [-3.45, 5.7, -9]], 0.035, { segments: 6 }).mat('plastic', '#dfe0dd').cylinder(0.11, 0.3, { x: -3.38, y: 5.3, z: -9, segments: 12 }).sphere(0.1, { x: -3.38, y: 5.28, z: -9, segments: 10 });
  b.mat('metal-painted', '#c3c6c8').cylinder(0.018, 2.6, { x: -6.05, y: HOUSE - 0.3, z: -9, segments: 5 });
}

/** Block over a convex plan whose foot and head follow functions of z. */
function slab(b: ModelBuilderApi, plan: readonly Vec2[], low: (z: number) => number, high: (z: number) => number): void {
  const area = plan.reduce((s, [x, z], i) => s + x * plan[(i + 1) % plan.length]![1] - plan[(i + 1) % plan.length]![0] * z, 0), p = area > 0 ? plan : [...plan].reverse(), at = ([x, z]: Vec2, f: (z: number) => number): Vec3 => [x, f(z), z];
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length]!;
    b.quad(at(r, low), at(q, low), at(q, high), at(r, high));
  });
  b.polygon([...p].reverse().map((q) => at(q, high))).polygon(p.map((q) => at(q, low)));
}

/** Under the canopy, from the tower in the south to the guard house. */
function passage(b: ModelBuilderApi): void {
  const front = 1.15;
  for (const x of [2.15, 1.43, 0.71, -0.98, -1.68, -2.36]) b.at(x, 0.05, front, () => turnstile(b));
  b.at(-0.36, 0.05, front + 0.1, () => b.at({ ry: Math.PI }, () => swingGate(b, 0.82, 'blue')));
  b.at(3.5, 0.05, front + 0.65, () => swingGate(b, 0.72, 'no-entry'));
  b.at(2.68, 0.05, front + 0.1, () => steelRail(b));
  b.at(3.95, 0.05, front + 0.6, () => b.at({ ry: -Math.PI / 2 }, () => steelRail(b, 0.36)));
  b.collideBox(1.5, 1, 0.1, { x: 3.5, z: front + 0.65 });
  for (const x of [-1.1, 1.05, 3.2]) for (const z of [1.5, 3.5, 5.4]) b.mat('led-white', '#f2efe6').cylinder(0.11, 0.012, { x, y: 2.715, z, segments: b.detail ? 14 : 6 });
  if (!b.detail) return;
  b.mat('metal-painted', '#4a4e52').tube([[3.9, 3.47, 1.5], [3.9, 3.85, 1.5]], 0.012, { segments: 5 }).box(0.08, 0.06, 0.12, { x: 3.9, y: 3.84, z: 1.45 }).tube([[3.7, 3.47, 3], [3.7, 4.2, 3]], 0.014, { segments: 5 });
  // Two pots with small palms before the tower.
  b.at(4.02, 0, 0.5, () => pot(b, '#c87f55', 0.27, 0.42, 5));
  b.at(3.72, 0, 1.25, () => pot(b, '#dcdbd6', 0.25, 0.5, 9));
  // Metal step with two treads beside the glass case.
  b.at(-2.2, 0, 8.2, () => {
    b.mat('metal-painted', '#4b4f54').box(0.5, 0.03, 0.75, { x: -0.1, y: 0.42 }).box(0.45, 0.03, 0.75, { x: 0.4, y: 0.2 });
    for (const [x, y] of [[-0.33, 0.42], [0.13, 0.42], [0.6, 0.2]] as const) for (const z of [-0.35, 0.35]) b.box(0.035, y, 0.035, { x, z });
  });
}

/** Pot with a small phoenix palm, or a bushy green for the white one. */
function pot(b: ModelBuilderApi, tint: string, r: number, h: number, seed: number): void {
  b.mat('paper', tint).lathe([[r * 0.68, 0], [r * 0.94, h * 0.84], [r * 1.06, h * 0.84], [r * 1.06, h], [r * 0.9, h], [r * 0.88, h * 0.9]], { segments: 18 }).mat('dirt', '#4f3c2a').cylinder(r * 0.88, 0.02, { y: h * 0.88, segments: 12 });
  b.collideCylinder(r, h);
  if (seed === 9) return crown(b, { seed, bottom: h, top: h + 0.62, radius: 0.3, clouds: 7, cloud: 0.5, profile: ball, sprays: 220, spray: 0.13, leaves: { mat: 'leaves', tints: ['#5a7a3c', '#6b8a48', '#4b6a32'] } });
  const rng = new SeededRng(seed);
  b.mat('bark', '#6d5a44').cylinder(0.055, h * 0.2 + 0.12, { y: h * 0.8, segments: 7 });
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4 + rng.range(-0.2, 0.2), rise = 1.25 - (i / 15) * 1.15, l = rng.range(0.5, 0.72);
    let p: Vec3 = [0, h + 0.1, 0];
    for (let k = 0; k < 5; k++) {
      const e = rise - k * 0.27, to = unit([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]), side: Vec3 = [-Math.sin(a), 0, Math.cos(a)];
      // Leaflets left and right of the rib.
      if (k) for (const s of [-1, 1]) for (const t of [0, 0.5]) spray(b, rng, { mat: 'grass-blades', at: [p[0] + (to[0] * l * t) / 5, p[1] + (to[1] * l * t) / 5, p[2] + (to[2] * l * t) / 5], to: unit([to[0] * 0.8 + side[0] * s, to[1] * 0.8 - 0.15, to[2] * 0.8 + side[2] * s]), face: [0, 1, 0], length: 0.17, width: 0.07, normal: [to[0] * 0.3, 1, to[2] * 0.3], tint: '#6d8f4a', ao: 0.9 });
      p = [p[0] + (to[0] * l) / 5, p[1] + (to[1] * l) / 5, p[2] + (to[2] * l) / 5];
    }
  }
}
