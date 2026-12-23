import type { InteriorDef } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';
import '@contracts/ext/vfx.ts';
import { bakeryCounter, breadRack, doughTable, oven, peels, pide, sacks, simit } from './parts.ts';
import { sell } from '@kit/rooms/index.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.1, W = -3.3, E = 3.3, N = -4.2, S = 4.2;
const LIME = '#e8d9ba', TRIM = '#8a5a36';

const dado = { h: 1.35, mat: 'tile-white', tint: '#f0ece0' };
const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'paving-slab', tint: '#b09a7c', h: H, ceiling: { mat: 'wood-painted', tint: '#d9c9a6', beams: 6 } }],
  walls: [
    { from: [E, N], to: [W, N], h: H, tint: LIME, trim: TRIM, openings: [{ x: 1.0, w: 0.96, h: 2.12, fit: 'hole' }, { x: 3.95, y: 0.85, w: 3.9, h: 1.75, fit: 'pane', frame: '#6b4329' }] },
    { from: [W, N], to: [W, S], h: H, tint: LIME, trim: TRIM, dado },
    // The mouth of the oven is a hole in this wall.
    { from: [W, S], to: [E, S], h: H, tint: LIME, trim: TRIM, openings: [{ x: 3.1, y: 0.88, w: 2.24, h: 0.72, fit: 'hole' }] },
    { from: [E, S], to: [E, N], h: H, tint: LIME, trim: TRIM, dado },
  ],
};

const furniture: Furnishing[] = [
  { kind: 'clock', at: [E - 0.02, 2.2, -1.6], yaw: EAST, w: 0.36 },
  { kind: 'picture', at: [W + 0.02, 1.75, -3.2], yaw: WEST, w: 0.46, h: 0.56, color: '#cbb98f' },
  { kind: 'stool', at: [W + 0.5, -2.35], yaw: 0.3 },
];

export default {
  id: 'bakery',
  name: { tr: 'Taş fırın', en: 'Stone-oven bakery' },
  size: { x: 7.2, y: 3.4, z: 9 },
  spawn: { position: [2.3, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'street', height: 1.5, headingDeg: 80 },
  ambience: 'home.fridge',
  plan,
  furniture,

  build(b) {
    b.at(-0.2, 0, S, (c) => oven(c, H - 0.02));
    b.at({ x: -0.65, z: -0.55 }, (c) => bakeryCounter(c, 3.4));
    b.at({ x: W + 0.02, z: 1.15, ry: WEST }, (c) => breadRack(c, 1.6));
    b.at({ x: W + 0.02, z: -0.55, ry: WEST }, (c) => c.collideBox(0.7, 1, 0.55, { z: -0.25 }).mat('wood-light', '#a67c50').box(0.68, 0.98, 0.5, { z: -0.25 }));
    b.at({ x: 1.0, z: 1.55 }, doughTable);
    b.at({ x: 2.45, z: 3.05, ry: 0.05 }, sacks);
    b.at({ x: E - 0.02, z: 0.9, ry: EAST }, peels);
    // Cooling trolley with trays of simit and pide.
    b.at({ x: E - 0.4, z: -0.55, ry: EAST }, (c) => {
      c.mat('steel');
      for (const x of [-0.3, 0.3]) for (const z of [-0.24, 0.24]) c.box(0.025, 1.6, 0.025, { x, y: 0.08, z }).mat('rubber').sphere(0.04, { x, z, segments: 8 }).mat('steel');
      for (let r = 0; r < 6; r++) {
        c.mat('steel').box(0.62, 0.012, 0.5, { y: 0.24 + r * 0.26 });
        if (r % 2) for (let i = 0; i < 12; i++) c.at({ x: -0.22 + (i % 4) * 0.145, y: 0.252 + r * 0.26, z: -0.16 + Math.floor(i / 4) * 0.16, ry: i }, (k) => simit(k, i));
        else for (const x of [-0.15, 0.15]) c.at(x, 0.252 + r * 0.26, 0, pide);
      }
      c.collideBox(0.62, 1.7, 0.52);
    });
    // Paper bags on a hook, prices.
    b.at({ x: -1.75, y: 1.035, z: -0.4 }, (c) => {
      for (let i = 0; i < 14; i++) c.mat('paper', i % 2 ? '#d9bf92' : '#cfb384').box(0.2, 0.004, 0.32, { y: i * 0.004, ry: 0.02 * (i % 3) });
    });
    b.mat('wood-dark', '#4a3122').box(1.3, 0.72, 0.02, { x: E - 0.011, y: 1.55, z: -2.7, ry: PI / 2 });
    b.at({ x: E - 0.03, y: 1.6, z: -2.7, ry: EAST }, (c) => ['EKMEK 15', 'SİMİT 20', 'POĞAÇA 25'].forEach((t, i) => c.sign(t, 1.15, 0.19, { y: 0.43 - i * 0.205, background: '#33261d', color: '#f6e7c4', font: 'serif', glow: 0.25 })));
    b.sign('NAZAR TAŞ FIRIN', 2.4, 0.34, { x: -0.2, y: 2.5, z: S - 0.625, background: '#5b2a1c', color: '#f6d99a', font: 'display', glow: 0.45 });
    // Bare bulbs in wire baskets over counter and table.
    for (const [x, z] of [[-1.4, -0.7], [0.4, -0.7], [1.0, 1.4], [0.5, -2.8]] as const) b.at(x, H - 0.13, z, (c) => {
      c.mat('iron-black').cylinder(0.005, 0.5, { y: -0.5, segments: 5 }).cylinder(0.025, 0.06, { y: -0.55, segments: 9 }).ring(6, 0.05, (k) => k.tube([[0, -0.54, 0.02], [0, -0.63, -0.02], [0, -0.7, 0.03]], 0.003, { segments: 4 }));
      c.mat('led-white', '#ffd49a').sphere(0.042, { y: -0.67, segments: 11 });
      c.light([0, -0.78, 0], { color: '#ffcf98', intensity: 3.6, range: 6, when: 'always' });
    });

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 2.3, 0, N + 0.02, NORTH);
    f('seat.stool', W + 0.5, 0.42, -2.35, WEST);
    f('cat', 2.42, 0.755, 3.0, 2.5);
    f('sink', E - 0.02, 0, 2.05, EAST);
    f('lamp-wall.oven', -1.75, 2.35, S - 0.62, SOUTH);
    f('lamp-wall.oven.2', 1.35, 2.35, S - 0.62, SOUTH);
    f('switch.oven', 1.5, 1.3, N + 0.02, NORTH);
    f('daylight.front', -0.6, 1.7, N + 0.7);
  },

  npcs: [
    { archetype: 'baker', position: [-0.6, 0.02, 2.45], yaw: PI, activity: 'cook' },
    { archetype: 'shopkeeper', position: [-0.4, 0.02, 0.2], yaw: 0, activity: 'sell' },
    { archetype: 'local-woman', position: [-1.2, 0.02, -1.55], yaw: PI, activity: 'talk' },
  ],

  live: (ctx, room) => {
    const [x, y, z] = room.toWorld([0.35, 1.1, S + 0.95]), fire = ctx.services.tryGet('vfx')?.emitter('fire', { x, y, z }, { scale: 0.25, rate: 0.5 });
    if (fire) room.own(() => fire.stop());
    const [sx, sy, sz] = room.toWorld([-0.2, 1.1, S - 0.4]), crackle = ctx.services.tryGet('audio')?.play('home.fry', { position: { x: sx, y: sy, z: sz }, volume: 0.35, rate: 0.6, loop: true, refDistance: 2 });
    if (crackle) room.own(() => crackle.stop(0.4));
  },

  interactables: (ctx) => {
    let warming = false;
    return [
      {
        id: 'counter', position: { x: -0.6, y: 1.1, z: -1.0 }, radius: 1.8, prompt: { tr: 'Ekmek, simit al', en: 'Buy bread or simit' }, detail: { tr: 'Fırından yeni çıktı', en: 'Fresh from the oven' },
        use: () => sell(ctx, {
          speaker: { tr: 'Fırıncı Hatice', en: 'Hatice from the bakery' },
          greeting: { tr: 'Günaydın canım! Ucunu yolda koparırsın, herkes koparır. Kaç tane?', en: 'Good morning, dear! You will tear off the end on the way home, everybody does. What will it be?' },
          more: { tr: 'Tamam, kâğıda sardım. Başka?', en: 'There, wrapped in paper. Anything else?' },
          goods: ['bread', 'simit', 'pogaca', 'acma', 'borek'],
        }),
      },
      {
        id: 'oven', position: { x: -0.2, y: 1.2, z: S - 0.9 }, radius: 1.4, facing: true, prompt: { tr: 'Ellerini ısıt', en: 'Warm your hands' }, enabled: () => !warming,
        use: async () => {
          const player = ctx.services.tryGet('player');
          if (!player) return;
          warming = true;
          const { x, y, z } = player.position, pose = player.beginActivity('warm', { position: [x, y, z], yaw: player.yaw, animation: 'idle' });
          ctx.events.emit('ui:subtitle', { speaker: 'Usta', text: { tr: 'Kara kışın en güzel yeri burasıdır evlat. Bıyığa dikkat!', en: 'Best place in the city when it snows, my friend. Mind your moustache!' }, seconds: 4 });
          await new Promise((done) => setTimeout(done, 4000));
          pose.end();
          player.stamina = 1;
          warming = false;
        },
      },
    ];
  },
} satisfies InteriorDef;
