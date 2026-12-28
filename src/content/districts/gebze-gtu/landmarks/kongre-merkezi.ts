import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { body, rect } from './parts/body.ts';
import { fields, glaze, over, plain, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import type { Skin } from './parts/front.ts';
import { hut, solar } from './parts/roof.ts';
import { WHITE, WHITE_METAL } from './parts/skins.ts';

/**
 * Congress and Culture Centre: one very high storey of travertine on a brick base, tall dark windows in broad white frames, a white portal that rises
 * over the roof, a flight of steps that turns round the corner; the vault of the stage and hall behind it. Origin: middle of the footprint; -Z looks
 * south to the campus. Plan: OpenStreetMap; the south front after a photograph by the owner of the game, the vault after the official campus map.
 */
const PLAN: readonly Vec2[] = [[37.2, 15.5], [33.4, 15.5], [33.4, 35.1], [-37.2, 35.1], [-37.2, -26.5], [-28.2, -26.5], [-28.2, -35.2], [26.8, -35.2], [26.8, -27.1], [37.2, -27.1]];
const STONE: Skin = ['limestone-smooth', '#dccdae'], BRICK: Skin = ['brick', '#5b4139'], JOINT: Skin = ['concrete', '#b5a482'], STEP: Skin = ['concrete', '#e3d8d1'];
/** Level of the hall, foot of the cornice, edge of the roof. */
const FLOOR = 2.1, CORNICE = 10.7, TOP = 12.1;

const stone: Dress = plain(STONE, Array.from({ length: 13 }, (_, i) => [FLOOR + 0.65 * (i + 1), 0.025, JOINT] as const));
/** Brick base below, white cornice above. */
const bands: Dress = (f) => {
  f.skin(BRICK).block(0, 0, f.w, FLOOR, 0.05);
  f.skin(['stucco-white', '#e9e4d8']).block(-0.02, CORNICE, f.w + 0.02, TOP - 0.35, 0.35);
  f.skin(WHITE).block(-0.02, TOP - 0.35, f.w + 0.02, TOP, 0.45);
};
/** One window: four panes wide, ten high, the lowest row tilted open here and there. */
const window: Dress = over(stone, (f) => {
  const [a, c, y0, y1] = [f.w / 2 - 1.12, f.w / 2 + 1.12, FLOOR + 0.75, CORNICE - 1.35];
  if (f.b.lod < 2) f.skin(WHITE_METAL).frame(a, y0, c, y1, 0.34, 0.16);
  else f.skin(WHITE_METAL).rect(a - 0.34, y0 - 0.34, c + 0.34, y1 + 0.34, 0.02);
  glaze(f, a, y0, c, y1, -0.05, { grid: [4, 10], bar: 0.045, tint: '#26323b' });
  if (f.b.detail) for (const k of [0, 2]) if (f.b.random() < 0.3) f.b.mat('window', '#33434e').quad(f.at(a + k * 0.56, y0, 0.42), f.at(a + (k + 2) * 0.56, y0, 0.42), f.at(a + (k + 2) * 0.56, y0 + 0.78, 0.13), f.at(a + k * 0.56, y0 + 0.78, 0.13));
});
const row = (n: number): Dress => over(fields(...Array.from({ length: n }, () => [0, window] as const)), bands);
/** Brick pier, a little higher than the roof; at the corners with a white louvred field. */
const pier = (louvres: boolean): Dress => (f) => {
  f.skin(BRICK).block(0, 0, f.w, TOP + (louvres ? 0.5 : 0) - 0.02, 0.14, -0.4);
  if (!louvres) return void f.skin(WHITE).block(0, TOP - 0.35, f.w, TOP, 0.45);
  const [a, c] = [f.w / 2 - 0.9, f.w / 2 + 0.9];
  f.skin(WHITE_METAL).rect(a, FLOOR + 0.6, c, TOP - 0.4, 0.17);
  if (f.b.detail) for (let y = FLOOR + 0.7; y < TOP - 0.5; y += 0.32) f.block(a, y, c, y + 0.1, 0.3, 0.17);
};
const portal = (name: string | undefined): Dress => (f) => {
  const { w } = f, high = TOP + 2;
  f.skin(BRICK).rect(0, 0, w, TOP, -0.6);
  glaze(f, 1.1, FLOOR + 0.1, w - 1.1, FLOOR + 7, 0.5, { grid: [7, 7], tint: '#28343c' });
  f.skin(WHITE).block(0, 0, 1.1, high, 1.6, -0.7).block(w - 1.1, 0, w, high, 1.6, -0.7).block(1.1, high - 1.3, w - 1.1, high, 1.6, -0.7);
  if (f.b.lod === 2) return;
  f.skin(BRICK).block(1.1, FLOOR + 7, w - 1.1, high - 1.3, 0.2, -0.6);
  f.skin(WHITE_METAL).frame(w / 2 - 1.7, FLOOR, w / 2 + 1.7, FLOOR + 3, 0.28, 0.1, -0.5);
  f.stand(w / 2, FLOOR, (b) => b.anchor('door.main', [0, 0, -2], 0).light([0, 3.4, -2.4], { color: '#fff0d6', intensity: 160, range: 18, when: 'night' }));
  f.b.mat('glass-lit', '#ffe0ad');
  f.rect(w / 2 - 1.7, FLOOR, w / 2 + 1.7, FLOOR + 3, -0.4);
  if (name && f.b.detail) f.stand(w / 2, high - 0.95, (b) => b.mat('metal-painted', '#22314e').text(name, 0.52, { depth: 0.05 }), 1.62);
};
const front = (name?: string): Dress => fields([2.4, pier(true)], [0, row(5)], [2.2, pier(false)], [8.8, portal(name)], [2.2, pier(false)], [0, row(5)], [2.4, pier(true)]);

/** Fourteen low steps with a wide landing; the lower ones run on round the end at -x. */
function flight(b: ModelBuilderApi, x0: number, x1: number, z: number): void {
  const steps = 14, rise = FLOOR / steps, run = 0.36, land = 3.2, mid = 1.3;
  b.solid(() => {
    b.mat(...STEP);
    const n = b.lod === 2 ? 1 : steps, k = steps / n;
    for (let i = 0; i < n; i++) {
      // After the seventh step a landing.
      const out = i * run * k + (i > 6 ? mid : 0), h = FLOOR - i * rise * k;
      b.box(x1 - x0 + out, h, land + out, { x: (x0 - out + x1) / 2, z: z - (land + out) / 2, skip: 'bk' });
    }
  });
  if (!b.detail) return;
  b.mat('steel');
  const deep = steps * run + mid, path = (h: number) => [[x1 - 0.1, FLOOR + h, z - 0.4], [x1 - 0.1, FLOOR + h, z - land], [x1 - 0.1, FLOOR / 2 + h, z - land - deep / 2 + mid / 2], [x1 - 0.1, h, z - land - deep]] as const;
  for (const h of [0.3, 0.52, 0.74, 0.98]) b.tube(path(h), h > 0.9 ? 0.03 : 0.015, { segments: 6 });
  for (let i = 0; i <= 7; i++) {
    const t = i / 7, y = FLOOR * (1 - t);
    b.cylinder(0.022, 0.98, { x: x1 - 0.1, y, z: z - land - deep * t, segments: 6 });
  }
}

export default {
  build(b) {
    const side = (n: number): Dress => over(row(n));
    const roof = body(b, {
      plan: PLAN, raised: FLOOR, storeys: [8.9], parapet: 1.1, wall: over(stone, bands), coping: WHITE, short: 6, roof: ['roof-felt', '#a5a29b'],
      edges: { 2: front('GTÜ KONGRE VE KÜLTÜR MERKEZİ'), 6: front(), 1: side(3), 3: fields([3, over(stone, bands)], [0, side(11)], [3, over(stone, bands)]), 9: side(8), 4: side(2), 8: side(2), 5: side(2), 7: side(2) },
    });
    // Vault over hall and stage: light gable ends, dusty red skin.
    const arc = (r: number, rise: number, y: number): Vec2[] => Array.from({ length: b.lod === 2 ? 7 : 15 }, (_, i, a = i / (b.lod === 2 ? 6 : 14)) => [r - 2 * r * a, y + rise * Math.sin(Math.PI * a)] as const);
    b.at(-1, roof, 2, () => {
      const wall = (z: number): { z: number; outline: Vec2[] } => ({ z, outline: [[-19, 0], [19, 0], ...arc(19, 2.8, 3.6)] });
      b.mat('stucco-white', '#e3dfd4').loft([wall(-21), wall(21)], { capStart: true, capEnd: true, smooth: false });
      const skin = (z: number): { z: number; outline: Vec2[] } => ({ z, outline: [...arc(19.5, 3, 3.75), ...arc(19.5, 2.7, 3.5).reverse()] });
      b.mat('metal-painted', '#a9695d').loft([skin(-21.8), skin(21.8)], { capStart: true, capEnd: true });
    });
    b.collideBox(38, 5, 42, { x: -1, y: roof, z: 2 });
    for (const [x, z, w, d] of [[-28, 3, 13, 48], [28.5, -4, 13, 34], [-1, 28, 38, 7], [-1, -27, 38, 9]] as const) solar(b, w, d, { x, y: roof, z });
    hut(b, 5, 2.6, 5, { x: 28, z: 24, y: roof });
    // Paved square before the steps: pale slabs with yellowish lines.
    b.solid(() => b.mat('plaza-stone', '#c9c0b8').box(84, 0.12, 22, { x: -2, z: -53.5 }));
    if (b.detail) {
      b.mat('limestone-smooth', '#cdbd86');
      for (let x = -40; x <= 36; x += 9.5) b.box(0.22, 0.012, 22, { x, y: 0.12, z: -53.5, skip: 'b' });
      for (const z of [-46.5, -56, -63]) b.box(84, 0.014, 0.22, { x: -2, y: 0.12, z, skip: 'b' });
    }
    flight(b, -30.5, 14, -35.2);
    b.at({ ry: Math.PI }, () => flight(b, -36, 12, -35.1));
  },
} satisfies LandmarkBuilder;
