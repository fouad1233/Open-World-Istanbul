import type { InteriorDef } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';
import { coldCabinet, lunchTable, steamCounter } from './parts.ts';
import { sell } from '@kit/rooms/index.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.1, W = -3.75, E = 3.75, N = -4.5, S = 4.5;
const CREAM = '#efe4c8', RED = '#a63427', TRIM = '#e8dfca';

/** x, z, turn, plates on the table. */
const TABLES: ReadonlyArray<readonly [number, number, number, number]> = [[-2.75, -3.15, 0, 4], [-2.75, -0.95, 0, 2], [0.05, -3.15, 0, 0], [0.05, -0.95, 0, 3], [2.95, 0.55, PI / 2, 0]];
const CHAIRS: ReadonlyArray<readonly [number, number, number]> = [[-0.31, 0.6, 0], [0.31, 0.6, 0], [-0.31, -0.6, PI], [0.31, -0.6, PI]];
const place = ([x, z, turn]: readonly [number, number, number, number], [cx, cz, yaw]: readonly [number, number, number]): { x: number; z: number; yaw: number } => ({ x: x + cx * Math.cos(turn) + cz * Math.sin(turn), z: z - cx * Math.sin(turn) + cz * Math.cos(turn), yaw: yaw + turn });

const dado = { h: 1.3, mat: 'tile-white', tint: '#f3f0e6' };
const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'terrazzo', tint: '#cfc6b2', h: H, ceiling: { mat: 'plaster', tint: '#f2ecdc' } }],
  walls: [
    { from: [E, N], to: [W, N], h: H, tint: CREAM, trim: TRIM, openings: [{ x: 0.95, w: 0.96, h: 2.12, fit: 'hole' }, { x: 4.4, y: 0.7, w: 5, h: 1.9, fit: 'pane', frame: '#8c2a20' }] },
    { from: [W, N], to: [W, S], h: H, tint: CREAM, trim: TRIM, dado },
    { from: [W, S], to: [E, S], h: H, mat: 'tile-white', tint: '#f3f0e6', trim: TRIM },
    { from: [E, S], to: [E, N], h: H, tint: CREAM, trim: TRIM, dado },
  ],
};

const furniture: Furnishing[] = [
  ...TABLES.flatMap((t) => CHAIRS.map((c): Furnishing => {
    const p = place(t, c);
    return { kind: 'chair', at: [p.x, p.z], yaw: p.yaw, color: '#8a5a36', color2: '#a63427' };
  })),
  { kind: 'picture', at: [W + 0.02, 1.65, -3.1], yaw: WEST, w: 0.7, h: 0.46, color: '#9db7bd' },
  { kind: 'picture', at: [W + 0.02, 1.7, -0.9], yaw: WEST, w: 0.42, h: 0.54, color: '#cbb98f' },
  { kind: 'clock', at: [2.6, 2.2, S - 0.02], yaw: SOUTH, w: 0.38 },
  { kind: 'coat-hooks', at: [E - 0.02, 1.78, -2.35], yaw: EAST, w: 0.95 },
  { kind: 'plant', at: [W + 0.36, N + 0.36], h: 1.2 },
];

export default {
  id: 'eatery',
  name: { tr: 'Esnaf lokantası', en: 'Tradesmen’s eatery' },
  size: { x: 8, y: 3.4, z: 9.6 },
  spawn: { position: [2.8, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'street', height: 1.5, headingDeg: 200 },
  ambience: 'people.cafe',
  plan,
  furniture,

  build(b) {
    for (const t of TABLES) b.at({ x: t[0], z: t[1], ry: t[2] }, (c) => lunchTable(c, t[3]));
    b.at(-1.55, 0, 2.05, (c) => steamCounter(c, [['soup', 'soup'], ['beans', 'rice'], ['stew', 'bulgur'], ['aubergine', 'meatballs'], ['chicken', 'greens'], ['pudding', 'pudding']]));
    // Till at the end of the rail, with toothpicks, cologne and mints.
    b.at(1.1, 0, 2.05, (c) => {
      c.mat('wood-dark', '#7a4c2c').box(1.1, 0.98, 0.6, { bevel: 0.008 }).mat('marble', '#ece8df').box(1.16, 0.035, 0.66, { y: 0.98, bevel: 0.008 });
      c.at({ x: 0.2, y: 1.015, z: 0.06, ry: -0.1 }, (k) => k.mat('plastic', '#3b3f44').box(0.34, 0.1, 0.34, { round: 0.02 }).at({ y: 0.1, z: 0.05, rx: 0.5 }, (t) => t.box(0.28, 0.02, 0.18, { round: 0.008 }).mat('plastic', '#d8d9d4').box(0.2, 0.012, 0.12, { y: 0.018 })));
      c.mat('glass', '#d9e6b0').lathe([[0.035, 0], [0.04, 0.02], [0.04, 0.12], [0.014, 0.15], [0.014, 0.18]], { x: -0.32, y: 1.015, z: -0.1, segments: 12 }).mat('gold').cylinder(0.017, 0.03, { x: -0.32, y: 1.19, z: -0.1, segments: 10 });
      c.mat('glass', '#dfe8ea').lathe([[0.05, 0], [0.07, 0.04], [0.065, 0.08]], { x: -0.17, y: 1.015, z: -0.08, segments: 14 });
      for (let i = 0; i < 24; i++) c.mat('white').sphere(0.011, { x: -0.17 + Math.cos(i * 2.4) * 0.01 * Math.sqrt(i), y: 1.02 + (24 - i) * 0.0016, z: -0.08 + Math.sin(i * 2.4) * 0.01 * Math.sqrt(i), segments: 6 });
      c.collideBox(1.16, 1.05, 0.66);
    });
    // Range with the big pots at the back wall.
    b.at(-1.9, 0, S - 0.02, (c) => {
      c.mat('steel', '#c3c7ca').box(2.6, 0.88, 0.75, { z: -0.38, bevel: 0.01 }).mat('iron-black').box(2.5, 0.03, 0.66, { y: 0.88, z: -0.38 });
      for (let i = 0; i < 4; i++) c.box(0.5, 0.42, 0.012, { x: -0.93 + i * 0.62, y: 0.3, z: -0.762, bevel: 0.004 }).mat('steel').box(0.4, 0.02, 0.03, { x: -0.93 + i * 0.62, y: 0.66, z: -0.79 }).mat('iron-black');
      for (const [x, r, h, lid] of [[-0.9, 0.24, 0.34, 1], [-0.32, 0.2, 0.26, 0], [0.22, 0.22, 0.3, 1], [0.82, 0.26, 0.2, 0]] as const) {
        c.mat('metal-plate', x > 0.5 ? '#b8703a' : '#c9cdd0').lathe([[r * 0.96, 0], [r, 0.02], [r, h], [r * 1.05, h + 0.008], [r * 0.97, h + 0.008], [r * 0.96, h - 0.03]], { x, y: 0.91, z: -0.38, segments: 24 }).torus(0.035, 0.007, { x: x + r + 0.02, y: 0.91 + h * 0.7, z: -0.38, segments: 10 });
        if (lid) c.lathe([[r * 1.03, 0], [r * 0.8, 0.035], [0, 0.05]], { x, y: 0.915 + h, z: -0.38, segments: 22 }).sphere(0.022, { x, y: 0.96 + h, z: -0.38, segments: 8 });
        else c.mat('food', x > 0.5 ? '#a8471f' : '#d98234').cylinder(r * 0.95, 0.004, { x, y: 0.91 + h - 0.05, z: -0.38, segments: 20 });
      }
      c.mat('steel', '#b9bec2').box(2.7, 0.34, 0.85, { y: 2.05, z: -0.43, taper: [0.92, 0.6] }).box(0.5, 0.75, 0.4, { x: 0.3, y: 2.38, z: -0.3 }).mat('steel').box(2.5, 0.02, 0.02, { y: 1.75, z: -0.05 });
      for (let i = 0; i < 9; i++) c.mat('steel').box(0.012, 0.24, 0.008, { x: -1.1 + i * 0.27, y: 1.5, z: -0.06 }).sphere(0.045, { x: -1.1 + i * 0.27, y: 1.43, z: -0.06, segments: 8, squash: 0.5 });
      c.collideBox(2.6, 1.3, 0.78, { z: -0.38 });
      c.light([0, 1.95, -0.5], { color: '#ffe2bd', intensity: 2.6, range: 4, when: 'always' });
    });
    b.at(0.85, 0, S - 0.02, (c) => {
      // Bread chest: loaves behind a slatted front.
      c.mat('wood-light', '#a67c50').box(1.1, 0.7, 0.5, { z: -0.25, bevel: 0.006 });
      for (let i = 0; i < 9; i++) c.box(1.06, 0.018, 0.012, { y: 0.74 + i * 0.05, z: -0.49 + i * 0.012 });
      for (const s of [-1, 1]) c.box(0.03, 0.5, 0.48, { x: s * 0.535, y: 0.7, z: -0.25 });
      for (let i = 0; i < 16; i++) c.at({ x: -0.42 + (i % 8) * 0.12, y: 0.72 + Math.floor(i / 8) * 0.11, z: -0.25, ry: b.random(-0.12, 0.12) }, (k) => k.mat('food', '#c17f38').sphere(0.055, { squash: 1.1, segments: 10 }).at({ rx: PI / 2, y: 0.055, z: -0.14 }, (t) => t.cylinder(0.052, 0.28, { segments: 9 })));
      c.collideBox(1.1, 1.2, 0.5, { z: -0.25 });
    });
    b.at({ x: E - 0.02, z: 2.9, ry: EAST }, coldCabinet);
    // Lights: plain opal globes on chains.
    for (const [x, z] of [[-2.75, -3.1], [-2.75, -0.9], [0.05, -3.1], [0.05, -0.9], [2.8, 0.4]] as const) b.at(x, H, z, (c) => {
      c.mat('brass').cylinder(0.05, 0.02, { y: -0.02, segments: 12 }).cylinder(0.005, 0.6, { y: -0.6, segments: 5 }).cylinder(0.05, 0.05, { y: -0.64, segments: 12 }).mat('led-white', '#ffe3b8').sphere(0.12, { y: -0.86, segments: 16 });
      c.light([0, -0.98, 0], { color: '#ffd7a4', intensity: 3.6, range: 6, when: 'always' });
    });
    b.mat('wood-dark', '#5b3a25').box(1.5, 1, 0.025, { x: 1.55, y: 1.45, z: S - 0.0125, bevel: 0.006 });
    ['GÜNÜN YEMEKLERİ', 'MERCİMEK ÇORBASI', 'KURU FASULYE · PİLAV', 'KARNIYARIK · KÖFTE', 'FIRIN SÜTLAÇ'].forEach((line, i) => b.sign(line, 1.4, i ? 0.15 : 0.19, { x: 1.55, y: 2.2 - i * 0.175, z: S - 0.03, background: '#1f2f29', color: i ? '#f3ead2' : '#f0b54a', font: 'serif', glow: 0.3 }));
    b.sign('LEZZET SOFRASI', 2.3, 0.36, { x: -1.6, y: 2.55, z: 2.05 - 0.36, background: RED, color: '#fbf1d8', font: 'display', glow: 0.5 });
    b.mat('steel').box(0.02, 0.4, 0.02, { x: -2.6, y: 2.72, z: 1.7 }).box(0.02, 0.4, 0.02, { x: -0.6, y: 2.72, z: 1.7 });

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 2.8, 0, N + 0.02, NORTH);
    TABLES.forEach((t, n) => CHAIRS.forEach((c, i) => {
      if (n === 0 || (n === 3 && i < 2)) return;
      const p = place(t, c);
      f(`seat.t${n}.${i}`, p.x, 0.49, p.z, p.yaw);
    }));
    f('sink', E - 0.02, 0, -0.95, EAST);
    f('bin', E - 0.1, 0, -1.55, EAST);
    f('lamp-wall.side', W + 0.02, 2.2, 1.0, WEST);
    f('switch.side', 2.02, 1.3, N + 0.02, NORTH);
    f('daylight.front', -0.7, 1.7, N + 0.8);
  },

  npcs: [
    { archetype: 'cook', position: [-1.6, 0.02, 2.95], yaw: 0, activity: 'cook' },
    { archetype: 'waiter', position: [1.4, 0.02, 0.9], yaw: 0.6, activity: 'carry' },
    { archetype: 'worker', position: [-3.06, 0.02, -2.55], yaw: 0, activity: 'sit-eat' },
    { archetype: 'worker', position: [-2.44, 0.02, -3.75], yaw: PI, activity: 'sit-eat' },
    { archetype: 'office-worker', position: [0.36, 0.02, -0.35], yaw: 0, activity: 'sit-eat' },
  ],

  interactables: (ctx) => [
    {
      id: 'counter', position: { x: -1.3, y: 1.1, z: 1.35 }, radius: 1.9, prompt: { tr: 'Yemek seç', en: 'Choose your lunch' }, detail: { tr: 'Tabldot, sıcak sıcak', en: 'Straight from the pot' },
      use: () => sell(ctx, {
        speaker: { tr: 'Aşçı Mehmet Usta', en: 'Mehmet the cook' },
        greeting: { tr: 'Hoş geldin! Fasulye bugün lokum gibi. Ne koyayım?', en: 'Welcome! The beans melt on the tongue today. What will it be?' },
        more: { tr: 'Yanına ne verelim? Tepsini al, boş masaya otur.', en: 'And with that? Take your tray to any free table.' },
        goods: ['lentil-soup', 'white-beans', 'pilaf', 'karniyarik', 'baked-sutlac'],
      }),
    },
    {
      id: 'fridge', position: { x: E - 0.7, y: 1.1, z: 2.9 }, radius: 1.3, facing: true, prompt: { tr: 'Dolaptan içecek al', en: 'Take a drink from the fridge' },
      use: () => sell(ctx, {
        speaker: { tr: 'Garson Selim', en: 'Selim the waiter' }, greeting: { tr: 'Ayran yayık, köpüğüne kurban.', en: 'The ayran is churned here, look at that foam.' }, more: { tr: 'Başka?', en: 'Anything else?' },
        goods: ['ayran', 'water', 'gazoz', 'salgam'],
      }),
    },
  ],
} satisfies InteriorDef;
