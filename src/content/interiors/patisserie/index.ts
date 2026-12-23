import type { InteriorDef } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';
import { cafeTable, chandelier, centrepiece, CREAM, giftWall, glassCounter, PISTACHIO } from './parts.ts';
import { sell } from '@kit/rooms/index.ts';

const PI = Math.PI, NORTH = PI, WEST = -PI / 2, EAST = PI / 2;
const H = 3.5, W = -3.9, E = 3.9, N = -4.4, S = 4.4;
const TRIM = '#fbf6ea', FRAME = '#3d5b48';

/** x, z, turn, what is served. Two chairs each. */
const TABLES: ReadonlyArray<readonly [number, number, number, 0 | 1 | 2]> = [[-2.95, -3.3, PI / 2, 1], [-0.95, -3.35, PI / 2, 2], [-2.95, -1.45, PI / 2, 0], [-2.95, 0.4, PI / 2, 2], [-0.8, -1.5, 0.6, 0]];
const seat = (x: number, z: number, turn: number, s: 1 | -1): readonly [number, number, number] => [x + Math.sin(turn) * 0.62 * s, z + Math.cos(turn) * 0.62 * s, turn + (s > 0 ? 0 : PI)];

const dado = { h: 1, mat: 'wood-painted', tint: PISTACHIO };
const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'marble', tint: '#efe9dc', h: H, ceiling: { mat: 'stucco-white', tint: '#fbf7ec' } }],
  walls: [
    { from: [E, N], to: [W, N], h: H, tint: CREAM, trim: TRIM, openings: [{ x: 1.05, w: 0.96, h: 2.12, fit: 'hole' }, { x: 4.75, y: 0.5, w: 4.9, h: 2.3, fit: 'pane', frame: FRAME }] },
    { from: [W, N], to: [W, S], h: H, tint: CREAM, trim: TRIM, dado },
    { from: [W, S], to: [E, S], h: H, tint: CREAM, trim: TRIM },
    { from: [E, S], to: [E, N], h: H, tint: CREAM, trim: TRIM, dado },
  ],
};

const furniture: Furnishing[] = [
  ...TABLES.flatMap(([x, z, turn]) => ([1, -1] as const).map((s): Furnishing => {
    const [cx, cz, yaw] = seat(x, z, turn, s);
    return { kind: 'chair', at: [cx, cz], yaw, color: '#2f2723', color2: '#8c2a35' };
  })),
  { kind: 'mirror', at: [W + 0.02, 1.35, -3.3], yaw: WEST, w: 0.75, h: 1.2 },
  { kind: 'mirror', at: [W + 0.02, 1.35, -1.45], yaw: WEST, w: 0.75, h: 1.2 },
  { kind: 'picture', at: [W + 0.02, 1.6, 0.4], yaw: WEST, w: 0.6, h: 0.46, color: '#cfb3b8', color2: '#d2a94f' },
  { kind: 'coat-hooks', at: [E - 0.02, 1.8, -2.2], yaw: EAST, w: 0.9 },
  { kind: 'plant', at: [E - 0.45, -1.35], h: 1.5, color: '#efe7da' },
];

export default {
  id: 'patisserie',
  name: { tr: 'Pastane', en: 'Patisserie' },
  size: { x: 8.4, y: 3.8, z: 9.4 },
  spawn: { position: [2.85, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'street', height: 1.5, headingDeg: 300 },
  ambience: 'people.cafe',
  plan,
  furniture,

  build(b) {
    // Dark lozenges in the marble floor.
    b.mat('marble-grey', '#5f7466');
    for (let i = 0; i < 9; i++) for (let j = 0; j < 10; j++) {
      const x = W + 0.42 + i * 0.87, z = N + 0.42 + j * 0.88, r = 0.17;
      b.quad([x - r, 0.007, z], [x, 0.007, z + r], [x + r, 0.007, z], [x, 0.007, z - r]);
    }
    for (const [x, z, turn, treat] of TABLES) b.at({ x, z, ry: turn }, (c) => cafeTable(c, treat));
    b.at({ x: 0.75, z: 2.0 }, (c) => glassCounter(c, 2.8, 'sweets'));
    b.at({ x: -1.7, z: 2.0 }, (c) => glassCounter(c, 2.1, 'cakes'));
    b.at(1.6, 0, -0.6, centrepiece);
    // Till between counter and wall.
    b.at(2.62, 0, 2.0, (c) => {
      c.mat('marble', '#efe7da').box(0.9, 1.04, 0.62, { bevel: 0.008 }).mat('gold').box(0.904, 0.02, 0.624, { y: 0.95 });
      c.at({ y: 1.04, z: 0.02 }, (k) => k.mat('brass').box(0.4, 0.16, 0.36, { bevel: 0.02 }).at({ y: 0.16, z: 0.08 }, (t) => t.box(0.38, 0.2, 0.18, { bevel: 0.03 }).mat('white').box(0.3, 0.07, 0.004, { y: 0.1, z: -0.091 })).mat('black').box(0.05, 0.035, 0.007, { x: -0.06, y: 0.275, z: -0.014 }).box(0.05, 0.035, 0.007, { x: 0.03, y: 0.275, z: -0.014 }));
      for (let i = 0; i < 15; i++) c.mat('white').cylinder(0.011, 0.014, { x: -0.12 + (i % 5) * 0.06, y: 1.2, z: -0.12 + Math.floor(i / 5) * 0.04, segments: 8 });
      c.collideBox(0.9, 1.1, 0.62);
    });
    b.at(-0.6, 0, S - 0.02, (c) => giftWall(c, 5.6, 2.6));
    b.sign('PERA PASTANESİ', 3, 0.42, { x: -0.6, y: 2.82, z: S - 0.03, background: '#3d5b48', color: '#f0d48a', font: 'display', glow: 0.5 });
    b.sign('1928’DEN BERİ', 1.1, 0.16, { x: -0.6, y: 2.64 + 0.62, z: S - 0.03, background: CREAM, color: '#8a6a2c', font: 'serif', glow: 0.2 });
    // Espresso machine on the back counter.
    b.at(2.75, 0, S - 0.02, (c) => {
      c.mat('wood-painted', CREAM).box(0.95, 0.88, 0.6, { z: -0.3 }).mat('marble', '#efe7da').box(1, 0.035, 0.64, { y: 0.88, z: -0.31, bevel: 0.008 });
      c.at(0, 0.915, -0.3, (k) => {
        k.mat('chrome').box(0.72, 0.34, 0.4, { y: 0.06, round: 0.05 }).mat('metal-painted', '#8c2a35').box(0.74, 0.1, 0.42, { y: 0.32, round: 0.03 }).mat('steel').box(0.7, 0.03, 0.44, { z: -0.04 });
        for (const x of [-0.18, 0.18]) k.mat('chrome').cylinder(0.035, 0.05, { x, y: 0.17, z: -0.2, segments: 12 }).mat('black').tube([[x, 0.19, -0.22], [x, 0.18, -0.36]], 0.013, { segments: 6 });
        for (let i = 0; i < 12; i++) k.mat('white').lathe([[0.02, 0], [0.036, 0.05], [0.032, 0.05], [0, 0.01]], { x: -0.28 + (i % 6) * 0.11, y: 0.425, z: -0.08 + Math.floor(i / 6) * 0.13, segments: 9 });
      });
      c.collideBox(1, 1.3, 0.64, { z: -0.31 });
    });
    b.at(-1.6, H, -2.2, chandelier).at(1.6, H, -0.6, chandelier);
    // Plaster rings where the chandeliers hang.
    for (const [x, z] of [[-1.6, -2.2], [1.6, -0.6]] as const) b.at({ x, y: H, z, rx: PI }, (c) => c.mat('stucco-white').lathe([[0.55, 0], [0.52, 0.03], [0.45, 0.015], [0.4, 0.04], [0.2, 0.02], [0, 0.03]], { segments: 32 }).ring(16, 0.33, (k) => k.sphere(0.045, { y: 0.01, squash: 0.5, segments: 7 })));
    b.light([0, 2.3, 2.9], { color: '#ffe3bd', intensity: 6, range: 6.5, when: 'always' });

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 2.85, 0, N + 0.02, NORTH);
    TABLES.forEach(([x, z, turn, treat], n) => ([1, -1] as const).forEach((s) => {
      if (treat && (n === 1 || s > 0)) return;
      const [cx, cz, yaw] = seat(x, z, turn, s);
      f(`seat.t${n}.${s > 0 ? 'a' : 'b'}`, cx, 0.49, cz, yaw);
    }));
    f('lamp-wall.wall', W + 0.02, 2.1, -2.38, WEST);
    f('lamp-wall.wall.2', W + 0.02, 2.1, -0.52, WEST);
    f('switch.wall', 2.12, 1.3, N + 0.02, NORTH);
    f('daylight.front', -0.8, 1.7, N + 0.8);
  },

  npcs: [
    { archetype: 'shopkeeper', position: [0.6, 0.02, 2.95], yaw: 0, activity: 'sell' },
    { archetype: 'baker', position: [-1.8, 0.02, 2.95], yaw: 0.2, activity: 'idle' },
    { archetype: 'elder-woman', position: [-0.33, 0.02, -3.35], yaw: PI / 2, activity: 'sit-eat' },
    { archetype: 'elder-woman', position: [-1.57, 0.02, -3.35], yaw: -PI / 2, activity: 'sit-tea' },
    { archetype: 'student', position: [-2.33, 0.02, 0.4], yaw: PI / 2, activity: 'sit-eat' },
  ],

  interactables: (ctx) => [
    {
      id: 'sweets', position: { x: 0.8, y: 1.1, z: 1.45 }, radius: 1.6, prompt: { tr: 'Tatlı al', en: 'Buy something sweet' }, detail: { tr: 'Fıstıklı baklava, bugünün tepsisi', en: 'Pistachio baklava from today’s tray' },
      use: () => sell(ctx, {
        speaker: { tr: 'Nermin Hanım', en: 'Nermin' },
        greeting: { tr: 'Hoş geldiniz efendim! Baklava çıtır çıtır, daha tepsiden yeni kestik.', en: 'Good day and welcome! The baklava still crackles, we have only just cut the tray.' },
        more: { tr: 'Paket yapalım mı, burada mı yersiniz? Başka ne vereyim?', en: 'Shall I wrap it or will you eat here? What else can I get you?' },
        goods: ['baklava', 'lokum', 'kazandibi', 'revani', 'chestnut-candy'],
      }),
    },
    {
      id: 'cakes', position: { x: -1.7, y: 1.1, z: 1.45 }, radius: 1.3, prompt: { tr: 'Pasta ve kahve al', en: 'Buy cake and coffee' },
      use: () => sell(ctx, {
        speaker: { tr: 'Usta Artin', en: 'Artin the pastry chef' },
        greeting: { tr: 'Çikolatalı pasta dedemin tarifi. Kimseye vermem, dilimini veririm.', en: 'The chocolate cake is my grandfather’s recipe. The recipe stays here, a slice may go.' },
        more: { tr: 'Yanına bir kahve yakışır.', en: 'A coffee would go well with that.' },
        goods: ['cake', 'turkish-coffee', 'filter-coffee', 'tea', 'lemonade'],
      }),
    },
  ],
} satisfies InteriorDef;
