import type { ModelBuilderApi } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import * as f from './food.ts';
import { DRY, GLAZE, SATIN, TAU, ball, far, flakes, lump, onDisc, skin } from './shapes.ts';
import { PLATE_Y, bowl, plate, platter } from './tableware.ts';

const { FOOD } = f;
type Draw = (b: ModelBuilderApi) => void;
const on = (b: ModelBuilderApi, fn: () => void): void => { b.at(0, PLATE_Y, 0, fn); };

/** Oval plate with a grilled dish on flat bread, rice, tomato, pepper and onions: the kebab plate of every restaurant. */
export function kebabPlate(b: ModelBuilderApi, o: { meat?: 'adana' | 'shish' | 'kofte' | 'doner' } = {}): void {
  const { meat = 'adana' } = o;
  platter(b, 0.36, 0.25);
  on(b, () => {
    b.at({ x: 0.03, z: 0.015 }, () => f.flatBread(b, 0.2, 0.14));
    b.at({ x: 0.03, y: 0.008, z: 0.012 }, () => {
      if (meat === 'adana') b.repeat(2, [0, 0, 0.038], () => b.at({ z: -0.02, ry: 0.06 }, () => f.adana(b, 0.21)));
      else if (meat === 'shish') b.repeat(2, [0, 0, 0.04], () => b.at({ z: -0.02 }, () => f.shish(b, 6)));
      else if (meat === 'kofte') for (let i = 0; i < 6; i++) f.kofte(b, { x: (i % 3) * 0.055 - 0.055, z: Math.floor(i / 3) * 0.046 - 0.024, ry: 1.3 });
      else f.donerMeat(b, 0.075, 0.024);
    });
    b.at({ x: -0.105, z: 0.012 }, () => f.rice(b, 0.042, 0.034));
    b.at({ x: -0.05, z: -0.082, ry: 0.08 }, () => f.grilledSides(b));
    b.at({ x: 0.105, z: -0.055 }, () => f.onionSalad(b, 0.031));
    f.lemonWedge(b, { x: -0.1, z: -0.052, ry: 0.6 });
  });
}

const DISHES: Record<string, { about: string; w: number; h: number; d: number; color: string; draw: Draw }> = {
  'dish-adana': { about: 'Adana kebab on flat bread with rice, grilled tomato, pepper and onions', w: 0.36, h: 0.05, d: 0.25, color: '#8a4a2a', draw: (b) => kebabPlate(b) },
  'dish-shish': { about: 'grilled cubes of lamb with rice and vegetables', w: 0.36, h: 0.05, d: 0.25, color: '#8a4a2a', draw: (b) => kebabPlate(b, { meat: 'shish' }) },
  'dish-kofte': { about: 'six grilled meat balls with rice and onions', w: 0.36, h: 0.05, d: 0.25, color: '#7a4a2e', draw: (b) => kebabPlate(b, { meat: 'kofte' }) },
  'dish-doner': { about: 'döner on flat bread with rice, tomato and pepper', w: 0.36, h: 0.05, d: 0.25, color: '#8a4a2a', draw: (b) => kebabPlate(b, { meat: 'doner' }) },
  'dish-iskender': { about: 'İskender: döner in tomato butter with yoghurt', w: 0.3, h: 0.04, d: 0.23, color: '#a8421c', draw: (b) => {
    platter(b, 0.3, 0.23, { color: '#e8e4da' });
    on(b, () => {
      b.mat(GLAZE, '#c43c10'); b.at({ s: [1, 1, 0.72] }, () => lump(b, 0.23, 0.008, 0.23, { rough: 0.05, seg: 18, rings: 2 }));
      b.at({ x: 0.022, y: 0.003, s: [1.1, 1, 0.92] }, () => f.donerMeat(b, 0.072, 0.02));
      if (b.detail) { b.mat(GLAZE, '#e0531a'); flakes(b, 16, 0.03, () => [b.random(-0.04, 0.09), 0.0245, b.random(-0.045, 0.045)], { slim: 0.35, tilt: 0.1 }); }
      b.at({ x: -0.085 }, () => { b.mat(GLAZE, FOOD.yoghurt); lump(b, 0.062, 0.026, 0.085, { rough: 0.09, seg: 11, rings: 4 }); });
      b.at({ x: -0.02, z: -0.078, s: 0.8 }, () => f.grilledSides(b));
      f.herbs(b, 16, 0.05, 0.026, { x: 0.02 });
    });
  } },
  'dish-lahmacun': { about: 'lahmacun with lemon and parsley', w: 0.27, h: 0.03, d: 0.27, color: '#a8421c', draw: (b) => { plate(b, 0.135); on(b, () => { f.lahmacun(b); b.at({ x: 0.07, y: 0.008, z: -0.06 }, () => f.lemonWedge(b, { ry: 0.7 })); b.at(-0.06, 0.01, -0.055, () => sprig(b)); }); } },
  'dish-pide': { about: 'boat-shaped pide with cheese and egg on a board', w: 0.42, h: 0.05, d: 0.18, color: '#d59a3c', draw: (b) => { b.mat('wood-light', '#a9784a').box(0.42, 0.014, 0.17, { bevel: 0.004 }); b.at(0, 0.014, 0, () => f.pide(b, 'egg')); } },
  'dish-pide-mince': { about: 'boat-shaped pide with minced meat on a board', w: 0.42, h: 0.05, d: 0.18, color: '#8a4a24', draw: (b) => { b.mat('wood-light', '#a9784a').box(0.42, 0.014, 0.17, { bevel: 0.004 }); b.at(0, 0.014, 0, () => f.pide(b, 'mince')); } },
  'dish-baklava': { about: 'five pieces of pistachio baklava', w: 0.2, h: 0.04, d: 0.2, color: '#b8741c', draw: (b) => { plate(b, 0.1, { line: '#c9a24a' }); on(b, () => f.baklava(b, 5)); } },
  'dish-kunefe': { about: 'künefe in its metal plate with pistachio and cream', w: 0.2, h: 0.03, d: 0.2, color: '#c8701c', draw: (b) => { plate(b, 0.1, { color: '#c9ccce' }); on(b, () => { b.mat(GLAZE, '#b5560a').cylinder(0.08, 0.003, { segments: 20 }); f.kunefe(b); b.at({ x: 0.03, y: 0.016, z: -0.02 }, () => { b.mat(SATIN, '#fffaf0'); ball(b, 0.021, { y: 0.012, squash: 0.75, seg: 10, rings: 4, open: 0.2 }); }); }); } },
  'dish-menemen': { about: 'menemen: eggs, tomato and pepper in a copper pan', w: 0.34, h: 0.05, d: 0.22, color: '#d8602a', draw: (b) => pan(b, (r) => {
    b.mat(GLAZE, '#e2571c'); lump(b, 2 * r, 0.012, 2 * r, { rough: 0.03, seg: 16, rings: 3 });
    const at = onDisc(b, r * 0.86, () => b.random(0.0115, 0.0135));
    if (!b.detail) return;
    for (const [c, n, s] of [['#ffd35a', 46, 0.024], ['#fff0b8', 26, 0.019], [FOOD.tomato, 36, 0.019], ['#4f9a28', 34, 0.014], ['#a82a0c', 16, 0.016]] as const) { b.mat(GLAZE, c); flakes(b, n, s, at, { slim: 0.7, tilt: 0.3 }); }
  }) },
  'dish-sucuk-eggs': { about: 'eggs with slices of sucuk in a copper pan', w: 0.34, h: 0.05, d: 0.22, color: '#e8b04a', draw: (b) => pan(b, (r) => {
    b.mat(GLAZE, '#d9861f').cylinder(r * 0.98, 0.003, { segments: 18 });
    for (const [x, z] of [[-0.035, 0.016], [0.034, 0.024], [0.004, -0.04]] as const) b.at(0, 0.003, 0, () => f.friedEgg(b, { x, z }));
    b.mat(GLAZE, '#8a1f10'); b.ring(9, r * 0.8, () => b.at({ rx: b.random(-0.15, 0.15) }, () => b.cylinder(0.0125, 0.005, { y: 0.004, segments: 10 })));
    f.herbs(b, 14, r * 0.7, 0.012, { color: '#9a2a10', size: 0.005 });
  }) },
  'dish-breakfast': { about: 'breakfast plate: cheese, olives, egg, tomato and cucumber', w: 0.24, h: 0.04, d: 0.24, color: '#e8d8a8', draw: (b) => { plate(b, 0.125, { line: '#2f6fae' }); on(b, () => f.breakfast(b)); } },
  'dish-soup': { about: 'lentil soup with paprika butter and lemon', w: 0.2, h: 0.06, d: 0.2, color: '#e09a2c', draw: (b) => {
    plate(b, 0.105); b.at(0, PLATE_Y, 0, () => { bowl(b, 0.078, 0.052, { fill: '#e39a22' }); if (b.detail) { b.mat(GLAZE, '#b8330c'); flakes(b, 14, 0.024, onDisc(b, 0.036, 0.0418), { slim: 0.3, tilt: 0.02 }); f.herbs(b, 10, 0.045, 0.0422); } });
    b.at({ x: 0.088, y: 0.016, z: -0.02 }, () => f.lemonWedge(b, { ry: 1.4 }));
  } },
  'dish-chickpea-rice': { about: 'rice with chickpeas and chicken, as from the street cart', w: 0.18, h: 0.06, d: 0.18, color: '#f3e6c0', draw: (b) => { plate(b, 0.095, { color: '#fbfbf8' }); on(b, () => { f.rice(b, 0.066, 0.042, { chickpeas: true }); if (b.detail) { b.mat(SATIN, '#e6bf86'); flakes(b, 20, 0.032, onDisc(b, 0.032, () => b.random(0.042, 0.049)), { slim: 0.3, tilt: 0.12 }); } }); } },
  'dish-fish': { about: 'grilled sea bass with rocket, onion and lemon', w: 0.38, h: 0.05, d: 0.2, color: '#8a9088', draw: (b) => { platter(b, 0.38, 0.2); on(b, () => { b.at({ z: 0.016 }, () => f.fish(b, 0.29, { back: '#6d6a58', belly: '#d9c9a2' })); b.at({ x: -0.075, z: -0.05 }, () => leaves(b, 0.06)); b.at({ x: 0.05, z: -0.055, s: 0.85 }, () => f.onionSalad(b)); f.lemonWedge(b, { x: 0.115, z: -0.035, ry: 0.5 }); }); } },
  'dish-fried-fish': { about: 'fried anchovies in a fan', w: 0.26, h: 0.04, d: 0.26, color: '#c98a3c', draw: (b) => { plate(b, 0.13); on(b, () => { b.ring(b.detail ? 14 : 7, 0.056, (_, i) => b.at({ ry: Math.PI / 2, y: (i % 2) * 0.005 }, () => f.fish(b, 0.105, { fried: true, fine: false }))); b.at({ y: 0.012 }, () => f.onionSalad(b, 0.024)); f.lemonWedge(b, { x: 0.02, z: 0.02 }); }); } },
  'dish-salad': { about: "shepherd's salad with white cheese", w: 0.2, h: 0.07, d: 0.2, color: '#5a9a3c', draw: (b) => { bowl(b, 0.1, 0.055, { fill: '#7fae3c' }); if (b.detail) for (const [c, n, s] of [[FOOD.tomato, 40, 0.024], ['#bfe08a', 36, 0.022], ['#3f8a2a', 34, 0.018], [FOOD.onion, 20, 0.02], [FOOD.cheese, 26, 0.016]] as const) { b.mat(GLAZE, c); flakes(b, n, s, onDisc(b, 0.076, () => b.random(0.042, 0.056)), { slim: 0.8, tilt: 0.6 }); } } },
  'dish-manti': { about: 'mantı with yoghurt, paprika butter and mint', w: 0.23, h: 0.04, d: 0.23, color: '#f3e6d0', draw: (b) => { plate(b, 0.115); on(b, () => { b.mat(SATIN, '#f3dfae'); for (let i = 0; i < (b.detail ? 26 : 8); i++) { const [x, , z] = onDisc(b, 0.075, 0)(); b.at({ x, z, ry: b.random(0, 3) }, () => b.box(0.017, 0.013, 0.017, { taper: 0.35, skip: 'b' })); } b.mat(GLAZE, FOOD.yoghurt); lump(b, 0.125, 0.0155, 0.12, { rough: 0.16, seg: 16, rings: 4 }); if (b.detail) { b.mat(GLAZE, '#c8380e'); flakes(b, 26, 0.022, onDisc(b, 0.042, 0.0165), { slim: 0.35, tilt: 0.05 }); f.herbs(b, 16, 0.05, 0.017, { color: '#3a6a2c' }); } }); } },
  'dish-rice-pudding': { about: 'oven rice pudding in a clay bowl', w: 0.12, h: 0.05, d: 0.12, color: '#e8cf9a', draw: (b) => pudding(b) },
  'dish-borek': { about: 'two slabs of cheese börek', w: 0.22, h: 0.06, d: 0.22, color: '#d8a04a', draw: (b) => { plate(b, 0.11); on(b, () => { f.borek(b, 0.095, 0.062); b.at({ x: 0.012, y: 0.036, z: 0.012, ry: 0.5 }, () => f.borek(b, 0.09, 0.055)); }); } },
  'dish-stuffed-aubergine': { about: 'karnıyarık: aubergines filled with mince', w: 0.26, h: 0.05, d: 0.2, color: '#5a2a3a', draw: (b) => { platter(b, 0.27, 0.2); on(b, () => { for (const z of [-0.032, 0.032]) b.at({ z, ry: 0.12 }, () => { b.mat(GLAZE, '#38152b'); lump(b, 0.175, 0.028, 0.056, { rough: 0.03, seg: 13, rings: 4 }); b.mat(GLAZE, '#94401a'); b.at({ y: 0.019 }, () => lump(b, 0.125, 0.016, 0.034, { rough: 0.14, seg: 11, rings: 3 })); f.tomatoSlice(b, 0.03, 0.034, 0, 0.013); b.at({ x: -0.025, y: 0.032, ry: 1.4, s: 0.6 }, () => f.pepper(b, 0, 0, 0.1)); }); }); } },
  'dish-beans': { about: 'white bean stew in a clay bowl', w: 0.2, h: 0.06, d: 0.2, color: '#c8581c', draw: (b) => { b.mat('roof-tile', '#9a4a2c'); bowl(b, 0.085, 0.052, { color: '#8a3f22', fill: '#d2561a' }); b.mat(GLAZE, '#f3dcae'); const at = onDisc(b, 0.062, () => b.random(0.036, 0.041)); for (let i = 0; i < (b.detail ? 32 : 6); i++) { const [x, y, z] = at(); ball(b, 0.0078, { x, y, z, squash: 0.7, seg: 6, rings: 3 }); } f.herbs(b, 8, 0.05, 0.046); } },
  'dish-bread-basket': { about: 'basket with slices of white bread', w: 0.24, h: 0.09, d: 0.18, color: '#d9a860', draw: (b) => {
    b.mat('wood-light', '#b98a52').at({ s: [1.3, 1, 1] }, () => b.lathe([[0, 0], [0.07, 0], [0.09, 0.055], [0.094, 0.06], [0.086, 0.057], [0.066, 0.006], [0, 0.006]], { segments: 16, caps: false }));
    for (let i = 0; i < 7; i++) b.at({ x: -0.075 + i * 0.024, y: 0.008, rz: -0.45, ry: b.random(-0.1, 0.1) }, () => { b.mat(SATIN, FOOD.crust).at({ y: 0.04, rz: Math.PI / 2, s: [0.85, 1, 1] }, () => b.cylinder(0.045, 0.014, { segments: 12 })); b.mat(DRY, FOOD.crumb).at({ y: 0.04, x: -0.0143, rz: Math.PI / 2, s: [0.85, 1, 1] }, () => b.cylinder(0.041, 0.0148, { segments: 12 })); });
  } },
};

/** Copper frying pan with two handles; `fill` draws the food inside the given radius. */
export function pan(b: ModelBuilderApi, fill: (r: number) => void, r = 0.095): void {
  b.mat('brass', '#c06a3a').lathe([[0, 0], [r, 0], [r * 1.12, 0.032], [r * 1.15, 0.033], [r * 1.1, 0.034], [r * 0.99, 0.004], [0, 0.004]], { segments: 22, caps: false });
  if (b.detail) b.mat('brass').mirrorX(() => b.tube([[r * 1.09, 0.026, -0.024], [r * 1.42, 0.036, -0.02], [r * 1.42, 0.036, 0.02], [r * 1.09, 0.026, 0.024]], 0.0035, { segments: 6, elbow: 0.014 }));
  b.at(0, 0.004, 0, () => fill(r));
}

/** Rice pudding with a burnt skin in a clay bowl. */
export function pudding(b: ModelBuilderApi): void {
  bowl(b, 0.055, 0.042, { color: '#9a4f2c', fill: '#f7e6bd', full: 0.85 });
  if (!b.detail) return;
  b.mat(GLAZE, '#5a2c10'); flakes(b, 26, 0.02, onDisc(b, 0.038, 0.0378), { slim: 0.7, tilt: 0.03 });
  b.mat(GLAZE, '#a8662a'); flakes(b, 26, 0.02, onDisc(b, 0.043, 0.0376), { slim: 0.7, tilt: 0.03 });
}

/** Bunch of parsley. */
export function sprig(b: ModelBuilderApi, n = 26, r = 0.024): void {
  if (!b.detail) return;
  b.mat(DRY, '#2f7a1f'); flakes(b, n, 0.014, onDisc(b, r, () => b.random(0.002, 0.012)), { slim: 0.8, tilt: 0.8 });
  b.mat(DRY, '#5ba52f'); flakes(b, n / 2, 0.012, onDisc(b, r, () => b.random(0.008, 0.015)), { slim: 0.8, tilt: 0.8 });
}

/** Rocket or lettuce, a loose bed. */
export function leaves(b: ModelBuilderApi, w = 0.06): void {
  for (let i = 0; i < (b.detail ? 9 : 2); i++) { b.mat(SATIN, i % 2 ? '#4f9a2c' : '#357d20'); b.at({ x: b.random(-0.4, 0.4) * w, y: 0.003 + i * 0.0015, z: b.random(-0.25, 0.25) * w, ry: b.random(0, TAU) }, () => skin(b, 2, 4, (u, v) => { const k = Math.sin(v * 2.9 + 0.12) * (0.8 + 0.3 * Math.sin(v * 16)); return [(0.5 - u) * 0.024 * k, 0.003 + 0.005 * Math.sin(v * 3) + 0.004 * Math.abs(u - 0.5), (v - 0.5) * w]; })); }
}

/** Plates of Turkish food, by id; each stands on y = 0 and is one course for one person. */
export const PLATES: PropSet = Object.fromEntries(Object.entries(DISHES).map(([id, d]): [string, PropDef] => [id, {
  about: d.about, build: (b) => { if (!far(b, d.w, d.h, d.d, d.color)) d.draw(b); }, mass: 0.7, tags: ['table', 'food'],
}]));
