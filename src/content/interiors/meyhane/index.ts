import type { InteriorDef, LocalText } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';
import { playMusic, pose, sell } from '@kit/rooms/index.ts';
import { backBar, bulbs, darbuka, kanun, longTable, oud, photo, stage } from './parts.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.2, W = -4.4, E = 4.4, N = -5.2, S = 5.2;
const WALL = '#c98a5a', TRIM = '#4a2c1c';
/** Long tables: x, z of the middle, people on each side, turned by 90 degrees. */
const TABLES = [
  { x: -2.7, z: -2.35, side: 5, turn: PI / 2 },
  { x: 0.15, z: -2.35, side: 5, turn: PI / 2 },
  { x: -2.7, z: 1.75, side: 4, turn: PI / 2 },
] as const;
const RED = '#8c2a2a';

/** Seats of a table: x, z, yaw. */
const seats = TABLES.flatMap((t, n) => Array.from({ length: t.side * 2 }, (_, i) => {
  const side = i % 2 ? 1 : -1, along = ((i >> 1) + 0.5 - t.side / 2) * 0.66, off = side * 0.72;
  return { table: n, x: t.x + off, z: t.z - along, yaw: side > 0 ? PI / 2 : -PI / 2 };
}));

/** Seats with a guest. */
const GUESTS = [0, 3, 11, 14, 22];

const dado = { h: 1.1, mat: 'wood-dark', tint: '#6b4028' };
const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'wood-deck', tint: '#7a5236', h: H, ceiling: { mat: 'wood-dark', tint: '#6b4a32', beams: 7 } }],
  walls: [
    { from: [E, N], to: [W, N], h: H, tint: WALL, trim: TRIM, dado, openings: [{ x: 1.6, w: 0.96, h: 2.12, fit: 'hole' }, { x: 4.2, y: 1.15, w: 1.7, h: 1.3, frame: TRIM, curtain: RED }, { x: 6.9, y: 1.15, w: 1.7, h: 1.3, frame: TRIM, curtain: RED }] },
    { from: [W, N], to: [W, S], h: H, tint: WALL, trim: TRIM, dado },
    { from: [W, S], to: [E, S], h: H, mat: 'brick-old', tint: '#a8664c', trim: TRIM },
    { from: [E, S], to: [E, N], h: H, tint: WALL, trim: TRIM, dado },
  ],
};

const furniture: Furnishing[] = seats.map((s) => ({ kind: 'chair', at: [s.x, s.z], yaw: s.yaw, color: '#4a2c1c', color2: RED }));

const TOASTS: readonly LocalText[] = [
  { tr: 'Gidenlere, gelenlere, bir de gelemeyip trafikte kalanlara. Şerefe!', en: 'To those who left, those who came and those still stuck in traffic. Cheers!' },
  { tr: 'Cam cama, can cana! Ama önce haydariyi uzat.', en: 'Glass to glass, soul to soul! But pass the yoghurt dip first.' },
  { tr: 'Bu masadan erken kalkan, hesabı öder. Kural böyle.', en: 'Who leaves this table first pays the bill. That is the rule.' },
];

export default {
  id: 'meyhane',
  name: { tr: 'Meyhane', en: 'Meyhane tavern' },
  size: { x: 9.2, y: 3.5, z: 11 },
  spawn: { position: [2.8, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'street', height: 1.5, headingDeg: 340 },
  ambience: 'people.cafe',
  plan,
  furniture,

  build(b) {
    for (const t of TABLES) b.at({ x: t.x, z: t.z, ry: t.turn }, (c) => void longTable(c, t.side));
    // Musicians' corner: rug, instruments, a red cloth behind them.
    b.at(2.65, 0, S - 1.25, (c) => {
      stage(c, 3.3, 2.3);
      for (const x of [-1.05, 0.0, 1.05]) c.at(x, 0.2, 0.25, (k) => {
        k.mat('wood-dark', '#4a2c1c').cylinder(0.17, 0.04, { y: 0.42, segments: 16 }).mat('leather', RED).cylinder(0.165, 0.04, { y: 0.455, segments: 16 }).mat('wood-dark', '#4a2c1c').ring(4, 0.12, (q) => q.cylinder(0.016, 0.42, { segments: 6 }));
      });
      c.at({ x: 0, y: 0.2, z: -0.32 }, kanun).at({ x: 1.05, y: 0.2, z: -0.3 }, darbuka).at({ x: 1.45, y: 0.2, z: 0.85, ry: 0.5 }, oud).at({ x: -1.45, y: 0.2, z: 0.85, ry: -0.4 }, oud);
    });
    const n = 44;
    b.mat('fabric', RED);
    for (let i = 0; i < n; i++) {
      const p = (k: number): readonly [number, number] => [4.3 - (k * 3.3) / n, S - 0.09 + Math.sin(k * 1.25) * 0.045], [ax, az] = p(i), [bx, bz] = p(i + 1);
      b.quad([ax, 0.2, az], [bx, 0.2, bz], [bx, 2.75, bz], [ax, 2.75, az]);
    }
    b.mat('brass').at({ x: 0.95, y: 2.75, z: S - 0.09, rz: -PI / 2 }, (c) => c.cylinder(0.018, 3.4, { segments: 8 }));

    b.at({ x: -2.2, z: S - 0.02 }, (c) => backBar(c, 3.6));
    // Tray stand with the cold starters: choose with your finger.
    b.at({ x: E - 0.02, z: -0.75, ry: EAST }, (c) => {
      c.mat('wood-dark', '#5a3420').box(2.3, 0.82, 0.62, { z: -0.31, bevel: 0.008 }).mat('marble', '#e6dfd0').box(2.36, 0.035, 0.68, { y: 0.82, z: -0.32, bevel: 0.008 });
      for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) c.at(-0.76 + i * 0.76, 0.86 + k * 0.001, -0.16 - k * 0.16, (q) => {
        const tone = ['#f4f1e2', '#8a3a2a', '#5d8a3a', '#d9b25a', '#6a3a4a', '#c8602a', '#3b3f2a', '#e2d0a0', '#b5626a'][i * 3 + k]!;
        q.at({ x: 0 }, (o) => o.mat('white', '#f6f3ea').box(0.62, 0.05, 0.145, { bevel: 0.01 }).mat('food', tone).box(0.57, 0.02, 0.105, { y: 0.045, bevel: 0.008 }));
        for (let j = 0; j < 7; j++) q.mat('food', ['#5d8a3a', '#c8402a'][j % 2]).sphere(0.013, { x: -0.24 + j * 0.08, y: 0.062, z: b.random(-0.03, 0.03), segments: 5 });
      });
      c.mat('glass', '#e4eeec').box(2.2, 0.26, 0.008, { y: 0.86, z: -0.64 }).collideBox(2.36, 1, 0.68, { z: -0.33 });
    });
    // Walls full of photographs of people nobody knows any more.
    for (let i = 0; i < 26; i++) {
      const w = 0.24 + ((i * 7) % 3) * 0.07, h = w * (i % 2 ? 1.3 : 0.78), west = i < 16, col = west ? i % 8 : (i - 16) % 5, row = west ? i >> 3 : ((i - 16) / 5) | 0;
      b.at({ x: west ? W + 0.012 : E - 0.012, y: 1.35 + row * 0.62 + (col % 2) * 0.06, z: west ? -4.2 + col * 1.12 : -3.9 + col * 0.48 + (row ? 0.1 : 0), ry: west ? WEST : EAST }, (c) => photo(c, i, w, h));
    }
    b.sign('SON KADEH MEYHANESİ', 2.6, 0.4, { x: -2.2, y: 2.68, z: S - 0.04, background: '#33150f', color: '#ffb36a', font: 'neon', glow: 1 });
    b.sign('MÜZİK HER AKŞAM', 1.3, 0.17, { x: 2.65, y: 2.86, z: S - 0.04, background: '#33150f', color: '#f3d9a8', font: 'serif', glow: 0.5 });
    for (const [z, sag] of [[-3.9, 0.22], [-2.3, 0.3], [-0.6, 0.2], [1.1, 0.28], [2.8, 0.2]] as const) bulbs(b, [W + 0.05, H - 0.16, z], [E - 0.05, H - 0.16, z + 0.5], sag);
    // Copper shades low over the tables.
    for (const [x, z] of [[-2.7, -3.3], [-2.7, -1.5], [0.15, -3.3], [0.15, -1.5], [-2.7, 1.1], [-2.7, 2.4]] as const) b.at(x, H - 0.13, z, (c) => {
      c.mat('iron-black').cylinder(0.005, 1.0, { y: -1.0, segments: 5 }).mat('brass', '#c0703a').lathe([[0.2, -1.2], [0.15, -1.08], [0.04, -1.0]], { segments: 20, caps: false }).mat('brass', '#e0a060').lathe([[0.04, -1.005], [0.148, -1.085], [0.196, -1.202]], { segments: 20, caps: false }).mat('led-white', '#ffc88a').sphere(0.04, { y: -1.19, segments: 9 });
    });
    for (const [x, z] of [[-2.7, -2.4], [0.15, -2.4], [-2.7, 1.75]] as const) b.light([x, 1.85, z], { color: '#ffb066', intensity: 4.4, range: 5.5, when: 'always' });
    b.light([2.6, 2.5, 2.9], { color: '#ff9a5a', intensity: 4.5, range: 5.5, when: 'always' }).light([-2.2, 2.0, S - 0.9], { color: '#ffb870', intensity: 2.4, range: 3.6, when: 'always' }).light([2.7, 2.4, -2.6], { color: '#ffb680', intensity: 2.6, range: 5, when: 'always' });

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 2.8, 0, N + 0.02, NORTH);
    for (const [i, s] of seats.entries()) if (!GUESTS.includes(i)) f(`seat.t${s.table}.${i}`, s.x, 0.49, s.z, s.yaw);
    f('lamp-wall.wall', E - 0.02, 2.3, 1.0, EAST);
    f('switch.wall', 2.1, 1.3, N + 0.02, NORTH);
    f('daylight.left', -2.5, 1.7, N + 0.7);
    f('cat', 3.7, 0, 1.2, 2);
  },

  npcs: [
    { archetype: 'musician', position: [2.65, 0.22, S - 1.0], yaw: 0, activity: 'play-saz' },
    { archetype: 'musician', position: [3.7, 0.22, S - 1.0], yaw: 0, activity: 'clap' },
    { archetype: 'waiter', position: [1.75, 0.02, 0.6], yaw: 0.6, activity: 'carry' },
    ...GUESTS.map((i, k) => ({ archetype: k % 2 ? 'local-woman' : 'local-man', position: [seats[i]!.x, 0.02, seats[i]!.z] as [number, number, number], yaw: seats[i]!.yaw, activity: (['sit-eat', 'sit-tea', 'sit'] as const)[k % 3]! })),
  ],

  live: (ctx, room) => playMusic(ctx, room, 'fasil', [2.65, 1.3, S - 1.1], 0.8),

  interactables: (ctx, room) => {
    let toast = 0, dancing = false;
    return [
      {
        id: 'meze', position: { x: E - 0.6, y: 1.0, z: -0.75 }, radius: 1.5, prompt: { tr: 'Meze seç', en: 'Choose starters' },
        use: () => sell(ctx, {
          speaker: { tr: 'Garson Yorgo', en: 'Yorgo the waiter' },
          greeting: { tr: 'Parmağınla göster, gerisini bana bırak. Ciğer yok, bitti; yarın da bitecek.', en: 'Just point, leave the rest to me. No liver, sold out; tomorrow, too.' },
          more: { tr: 'Masana geliyor. Şalgam da koyayım mı?', en: 'Coming to your table. Shall I add some turnip juice?' },
          goods: ['white-cheese', 'fried-mussels', 'fried-fish', 'salgam', 'gazoz'],
        }),
      },
      {
        id: 'dance', position: { x: 1.75, y: 1, z: 2.0 }, radius: 1.3, prompt: { tr: 'Oyna', en: 'Dance' }, detail: { tr: 'Çiftetelli çalıyor, yerinde duramazsın', en: 'Nobody can stand still to this tune' }, enabled: () => !dancing,
        use: async () => {
          dancing = true;
          ctx.events.emit('ui:subtitle', { speaker: 'Masadakiler', text: { tr: 'Oy oy oy! Maşallah, omuzlara bak!', en: 'Hey hey hey! Just look at those shoulders!' }, seconds: 4 });
          await pose(ctx, room, 'meyhane-dance', { position: [1.75, 0.02, 2.0], yaw: 0, animation: 'dance' }, 9);
          dancing = false;
        },
      },
      { id: 'toast', position: { x: -1.3, y: 1, z: -0.1 }, radius: 1.3, prompt: { tr: 'Masaya kadeh kaldır', en: 'Raise a glass to the table' }, use: () => ctx.events.emit('ui:subtitle', { speaker: 'Masanın en kıdemlisi', text: TOASTS[toast++ % TOASTS.length]!, seconds: 5 }) },
    ];
  },
} satisfies InteriorDef;
