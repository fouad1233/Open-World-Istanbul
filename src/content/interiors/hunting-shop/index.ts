import type { InteriorDef } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';
import { sell } from '@kit/rooms/index.ts';
import { sellArms } from './arms.ts';
import { backpack, gunCounter, gunWall, lantern, rods, tent } from './parts.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.1, W = -3.6, E = 3.6, N = -4.1, S = 4.1;
const PINE = '#a87b4c', DARK = '#4a2f1c';

const dado = { h: 1.1, mat: 'wood-light', tint: PINE };
const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'wood-deck', tint: '#8c6a48', h: H, ceiling: { mat: 'wood-light', tint: '#b58a5c', beams: 6 } }],
  walls: [
    { from: [E, N], to: [W, N], h: H, tint: '#cfc3a0', trim: DARK, dado, openings: [{ x: 1.1, w: 0.96, h: 2.12, fit: 'hole' }, { x: 4.6, y: 0.9, w: 3.4, h: 1.6, fit: 'pane', frame: '#2f4a35' }] },
    { from: [W, N], to: [W, S], h: H, tint: '#cfc3a0', trim: DARK, dado },
    { from: [W, S], to: [E, S], h: H, mat: 'wood-light', tint: PINE, trim: DARK },
    { from: [E, S], to: [E, N], h: H, tint: '#cfc3a0', trim: DARK, dado },
  ],
};

const furniture: Furnishing[] = [
  { kind: 'rug', at: [0.6, 0.3], w: 2.4, d: 1.7, color: '#4d5a3a', color2: '#c9b48a' },
  { kind: 'clock', at: [E - 0.02, 2.35, 1.2], yaw: EAST, w: 0.36, color: DARK },
];

export default {
  id: 'hunting-shop',
  name: { tr: 'Av ve doğa sporları', en: 'Hunting and outdoor shop' },
  size: { x: 7.6, y: 3.4, z: 8.6 },
  spawn: { position: [2.5, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'street', height: 1.5, headingDeg: 110 },
  plan,
  furniture,

  build(b) {
    b.at({ x: 0.1, z: S - 0.01, ry: SOUTH }, (c) => gunWall(c, 4.6, 19));
    b.at({ x: 0.1, z: 2.35, ry: 0 }, (c) => gunCounter(c, 4.8));
    // Cartridge boxes under the guns.
    b.at(0.1, 0, S - 0.01, (c) => {
      c.mat('wood-dark', DARK).box(4.8, 0.94, 0.36, { z: -0.18 });
      for (let i = 0; i < 22; i++) for (let k = 0; k < 4; k++) c.mat('paper', ['#a8322a', '#d9a53a', '#2f4a35', '#27405a'][(Math.floor(i / 3) + k) % 4]).box(0.19, 0.12, 0.1, { x: -2.26 + i * 0.215, y: 0.2 + k * 0.145, z: -0.345, skip: 'bk' }).mat('paper', '#f1e6c4').box(0.12, 0.035, 0.002, { x: -2.26 + i * 0.215, y: 0.24 + k * 0.145, z: -0.396 });
      c.collideBox(4.8, 1, 0.42, { z: -0.2 });
    });
    b.at({ x: W + 1.15, z: -2.55, ry: PI + 0.35 }, tent);
    b.at({ x: E - 0.02, z: -1.1, ry: EAST }, (c) => rods(c, 12));
    // Shelf wall with backpacks, boots, lanterns, thermos flasks.
    b.at({ x: W + 0.01, z: 0.75, ry: WEST }, (c) => {
      c.mat('wood-light', PINE).box(2.9, 0.04, 0.42, { y: 0.12, z: -0.21 }).box(2.9, 0.04, 0.42, { y: 0.62, z: -0.21 }).box(2.9, 0.04, 0.42, { y: 1.4, z: -0.21 }).box(2.9, 0.04, 0.36, { y: 1.95, z: -0.18 });
      for (const x of [-1.45, 0, 1.45]) c.box(0.05, 2.35, 0.42, { x, z: -0.21 });
      ['#a8502f', '#4d5a3a', '#27405a', '#8c7a4a', '#6b2f2f', '#2f5a5a'].forEach((t, i) => c.at({ x: -1.12 + i * 0.46, y: 0.66, z: -0.22 }, (k) => k.at({ s: 0.95 }, (q) => backpack(q, t))));
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) c.at({ x: -1.26 + i * 0.31 + s * 0.058, y: 0.16, z: -0.22 }, (k) => k.mat('rubber', '#2b2622').box(0.1, 0.03, 0.29, { bevel: 0.008 }).mat('leather', ['#6b4a2c', '#3b3128', '#8a5a30'][i % 3]).box(0.09, 0.07, 0.27, { y: 0.025, bevel: 0.022 }).box(0.088, 0.17, 0.13, { y: 0.07, z: 0.065, bevel: 0.022 }));
      for (let i = 0; i < 5; i++) c.at(-1.2 + i * 0.24, 1.44, -0.2, lantern);
      for (let i = 0; i < 8; i++) c.mat('steel').cylinder(0.042, 0.27, { x: 0.2 + i * 0.145, y: 1.44, z: -0.2, segments: 12 }).mat('metal-painted', i % 2 ? '#4d5a3a' : '#a8322a').cylinder(0.0425, 0.17, { x: 0.2 + i * 0.145, y: 1.47, z: -0.2, segments: 12, caps: false }).cylinder(0.035, 0.05, { x: 0.2 + i * 0.145, y: 1.71, z: -0.2, segments: 12 });
      // Rolled mats and coiled rope on top.
      for (let i = 0; i < 7; i++) c.mat('rubber', ['#4d5a3a', '#27405a', '#a8502f'][i % 3]).at({ x: -1.25 + i * 0.2, y: 2.08, z: -0.34, rx: PI / 2 }, (k) => k.cylinder(0.085, 0.3, { segments: 14 }));
      for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) c.mat('fabric', ['#c8502f', '#d9a53a', '#3e6ea0'][i]).torus(0.12, 0.014, { x: 0.4 + i * 0.36, y: 2.0 + k * 0.026, z: -0.18, segments: 18 });
      c.collideBox(2.95, 2.3, 0.44, { z: -0.22 });
    });
    // Kayak under the ceiling, keel down, on two straps.
    b.at({ x: 1.75, y: 2.45, z: 0.1, ry: 0.1, s: [1, 0.62, 1] }, (c) => c.at({ rx: PI / 2 }, (k) => k.mat('plastic', '#d9682a').lathe([[0, -1.75], [0.12, -1.35], [0.24, -0.7], [0.29, 0], [0.24, 0.7], [0.12, 1.35], [0, 1.75]], { segments: 14 })).mat('black').box(0.36, 0.05, 0.7, { y: 0.25, bevel: 0.02 }));
    for (const z of [-0.85, 1.05]) b.mat('canvas-awning', '#26282c').tube([[1.42, H - 0.05, z], [1.5, 2.3, z], [1.75, 2.25, z], [2.0, 2.3, z], [2.08, H - 0.05, z]], 0.012, { segments: 5 });
    b.sign('POYRAZ AV & DOĞA', 3.2, 0.36, { x: 0.1, y: 2.62, z: S - 0.05, background: '#2f4a35', color: '#f0d9a8', font: 'display', glow: 0.4 });
    b.sign('RUHSATSIZ SATIŞ YAPILMAZ', 1.5, 0.16, { x: 0.1, y: 1.12, z: 2.04, background: '#a8322a', color: '#ffffff', font: 'sans', glow: 0.1 });
    // Map of the Marmara with pins, compass rose.
    b.at({ x: E - 0.02, y: 1.35, z: 0.75, ry: EAST }, (c) => {
      c.mat('wood-dark', DARK).box(1.3, 0.9, 0.025, { z: -0.0125 }).mat('paper', '#d9cfa8').box(1.2, 0.8, 0.004, { y: 0.05, z: -0.027 }).mat('paper', '#8fb1b8').extrude([[-0.5, 0], [-0.2, 0.12], [0.1, 0.08], [0.42, 0.14], [0.5, 0], [0.2, -0.12], [-0.1, -0.06], [-0.4, -0.14]].map(([x, z]) => [x!, z!] as const), 0.002, { y: 0 });
      for (const [x, y, t] of [[-0.3, 0.6, '#a8322a'], [0.1, 0.35, '#27405a'], [0.35, 0.65, '#a8322a'], [-0.42, 0.25, '#d9a53a']] as const) c.mat('plastic', t).sphere(0.014, { x, y, z: -0.036, segments: 7 });
    });
    for (const [x, z] of [[-1.5, -1.4], [1.9, -2.2], [-1.5, 1.5], [1.7, 1.6]] as const) b.at(x, H - 0.12, z, (c) => {
      c.mat('iron-black').chain([[0, 0, 0], [0, -0.42, 0]], 0.005).at({ y: -0.76, s: 1.25 }, lantern);
      c.light([0, -0.82, 0], { color: '#ffc988', intensity: 4.2, range: 6.5, when: 'always' });
    });
    b.light([0.1, 2.35, 3.35], { color: '#ffe0b0', intensity: 3, range: 4.5, when: 'always' });

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 2.5, 0, N + 0.02, NORTH);
    f('lamp-wall.map', E - 0.02, 2.4, 0.4, EAST);
    f('switch.map', 1.82, 1.3, N + 0.02, NORTH);
    f('daylight.front', -1, 1.7, N + 0.8);
  },

  npcs: [
    { archetype: 'shopkeeper', position: [0.3, 0.02, 3.15], yaw: 0, activity: 'sell' },
    { archetype: 'fisherman', position: [2.55, 0.02, -1.1], yaw: EAST, activity: 'idle' },
  ],

  interactables: (ctx) => [
    { id: 'arms', position: { x: 0.9, y: 1.1, z: 1.9 }, radius: 1.5, prompt: { tr: 'Silahlara bak', en: 'Look at the weapons' }, detail: { tr: 'Ruhsat işi bizde', en: 'We take care of the paperwork' }, use: () => sellArms(ctx) },
    {
      id: 'gear', position: { x: -1.4, y: 1.1, z: 1.9 }, radius: 1.5, prompt: { tr: 'Doğa malzemesi al', en: 'Buy outdoor gear' },
      use: () => sell(ctx, {
        speaker: { tr: 'Avcı Rıza', en: 'Rıza the hunter' },
        greeting: { tr: 'Belgrad Ormanı mı, Galata Köprüsü mü? Ona göre malzeme vereyim.', en: 'Belgrad Forest or the Galata Bridge? I will pick the gear to match.' },
        more: { tr: 'Güzel seçim. Paraşütü denemeden önce ipine bir daha bak.', en: 'Good choice. If it is the parachute, check the cord once more.' },
        goods: ['fishing-rod', 'flashlight', 'binoculars', 'parachute', 'umbrella'],
      }),
    },
  ],
} satisfies InteriorDef;
