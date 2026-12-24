import type { GameContext, InteriorDef, InteriorRoom, LocalText } from '@contracts';
import type { RoomPlan } from '@contracts/ext/interiors.ts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/economy.ts';
import '@contracts/ext/vfx.ts';
import { benches, pose } from '@kit/rooms/index.ts';
import { bench, clogs, kurna, lantern, MARBLE, starDome, towels, warmStone } from './parts.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.5, R = 4.6, W = -R, E = R, N = -R, S = R, DOME = 3.5, STONE = 1.75;
const PALE = '#d3c8b2';

const dado = { h: 1.7, mat: 'marble', tint: MARBLE };
const wall = { h: H, mat: 'plaster', tint: PALE, trim: '#c3b8a2', dado };
const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'marble', tint: '#cfc7b8' }],
  walls: [
    { from: [E, N], to: [W, N], ...wall, openings: [{ x: R, w: 0.96, h: 2.12, fit: 'hole' }] },
    { from: [W, N], to: [W, S], ...wall },
    { from: [W, S], to: [E, S], ...wall },
    { from: [E, S], to: [E, N], ...wall },
  ],
};

const TELLAK: LocalText = { tr: 'Tellak Hasan', en: 'Hasan the bath attendant' };

/** Lie on the warm stone, get scrubbed, leave as new. */
async function scrub(ctx: GameContext, room: InteriorRoom): Promise<void> {
  const { services, events } = ctx, player = services.tryGet('player'), dialog = services.tryGet('dialog'), economy = services.tryGet('economy');
  if (!player || !dialog) return;
  const price = economy?.price?.('service.hammam') ?? 1500, poor = (amount: number): boolean => Boolean(economy && economy.money < amount), half = Math.round(price / 20) * 10;
  const pick = await dialog.ask({
    speaker: TELLAK, text: { tr: 'Hoş geldin! Taş kıvamında. Kese, köpük, masaj… Ne istersin?', en: 'Welcome! The stone is just right. Scrub, foam, massage… What will it be?' },
    options: [
      { text: { tr: `Hepsi, padişah usulü: ${price} ₺`, en: `Everything, like a sultan: ${price} ₺` }, disabled: poor(price) },
      { text: { tr: `Sadece kese: ${half} ₺`, en: `Just the scrub: ${half} ₺` }, disabled: poor(half) },
      { text: { tr: 'Önce biraz ısınayım', en: 'Let me warm up first' } },
    ],
  });
  if (pick < 0 || pick > 1 || (economy && !economy.spend(pick ? half : price, 'service.hammam'))) return;
  const lines: readonly LocalText[] = [
    { tr: 'Şöyle otur bakalım. Bu kir değil, coğrafya!', en: 'Sit down here. This is not dirt, this is geography!' },
    { tr: 'Kemiğin mi çıtladı? Yok yok, o benim parmağım.', en: 'Was that your bone cracking? No, no, that was my finger.' },
  ];
  const { x, y, z } = player.position, vfx = services.tryGet('vfx'), audio = services.tryGet('audio');
  for (const text of lines.slice(0, pick ? 1 : 2)) {
    events.emit('ui:subtitle', { speaker: TELLAK.tr, text, seconds: 4 });
    vfx?.burst('steam', { x, y: y + 0.8, z }, { scale: 0.7 });
    audio?.play('home.pour', { position: { x, y, z }, volume: 0.6 });
    if (!(await pose(ctx, room, 'hamam', { position: [0, 0.49, -STONE * 0.86], yaw: 0, animation: 'sit' }, 4))) return;
  }
  player.heal(pick ? player.maxHealth / 2 : player.maxHealth);
  player.stamina = 1;
  events.emit('home:washed', { interior: room.id });
  events.emit('ui:toast', { text: { tr: 'Sıhhatler olsun! Tüy gibisin.', en: 'Good health to you! You feel light as a feather.' } });
}

export default {
  id: 'hamam',
  name: { tr: 'Tarihî hamam', en: 'Historic bathhouse' },
  size: { x: 9.8, y: 7.2, z: 9.8 },
  spawn: { position: [0, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'none', height: 0, headingDeg: 0 },
  // Çemberlitaş, on Vezirhan Street.
  door: { at: [41.00851, 28.97158], headingDeg: 235 },
  blip: 'landmark',
  ambience: 'water.fountain',
  plan,

  build(b) {
    starDome(b, DOME, H, 2.7, R, R);
    b.collideBox(R * 2, 0.2, R * 2, { y: H + 3.2 });
    warmStone(b, STONE);
    // Four columns with muqarnas capitals carry the arches towards the corners.
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      b.at(x * 2.95, 0, z * 2.95, (c) => {
        c.mat('marble', MARBLE).box(0.5, 0.1, 0.5, { bevel: 0.01 }).lathe([[0.22, 0.1], [0.24, 0.14], [0.2, 0.2], [0.175, 0.24], [0.165, 2.35], [0.2, 2.4], [0.18, 2.44]], { segments: 22 });
        for (let k = 0; k < 3; k++) c.ring(8, 0.16 + k * 0.035, (q) => q.cone(0.07 + k * 0.012, 0.12, { y: 2.44 + k * 0.09, segments: 4 }), k % 2 ? { start: PI / 8 } : {});
        c.box(0.52, 0.12, 0.52, { y: 2.68, bevel: 0.015 }).collideCylinder(0.25, 2.6);
      });
      // Arches from the column to both walls.
      b.at({ x: x * 3.8, y: 2.8, z: z * 2.95 }, (c) => c.mat('marble', '#d8cfbd').arch(1.2, 0.45, 0.34, { shape: 'pointed', pier: 0.2, top: 0.25 }));
      b.at({ x: x * 2.95, y: 2.8, z: z * 3.8, ry: PI / 2 }, (c) => c.arch(1.2, 0.45, 0.34, { shape: 'pointed', pier: 0.2, top: 0.25 }));
    }
    for (const s of [-1, 1]) {
      b.at({ x: s * 2.95, y: 2.8, z: 0, ry: PI / 2 }, (c) => c.mat('marble', '#d8cfbd').arch(5.2, 0.5, 0.34, { shape: 'segmental', pier: 0.2, top: 0.2 }));
      b.at({ x: 0, y: 2.8, z: s * 2.95 }, (c) => c.arch(5.2, 0.5, 0.34, { shape: 'segmental', pier: 0.2, top: 0.2 }));
    }
    // Basins in the middle of three walls and beside them, benches between.
    for (const z of [-1.7, 0, 1.7]) b.at({ x: W + 0.02, z, ry: WEST }, kurna).at({ x: E - 0.02, z, ry: EAST }, kurna);
    for (const x of [-1.3, 1.3]) b.at({ x, z: S - 0.02 }, kurna);
    for (const x of [-3.55, 3.55]) b.at({ x, z: S - 0.02 }, (c) => bench(c, 2.0)).at({ x: x * 0.94, z: N + 0.02, ry: PI }, (c) => bench(c, 2.3));
    b.at({ x: 0, z: S - 0.02 }, (c) => bench(c, 1.1));
    // Towels, clogs, soap, bowls.
    b.at(-3.9, 0.45, N + 0.3, (c) => towels(c, 7)).at(-3.35, 0.45, N + 0.3, (c) => towels(c, 5)).at(3.9, 0.45, N + 0.3, (c) => towels(c, 8));
    for (const [x, z, y] of [[-1.7, N + 0.55, 0], [-1.35, N + 0.5, 0], [1.6, N + 0.6, 0], [0.7, -STONE - 0.55, 0], [-0.5, STONE + 0.6, 0], [2.6, -1.0, 0]] as const) b.at({ x, y, z, ry: x * 2 }, clogs);
    b.at(0.55, 0.482, 0.35, (c) => c.mat('brass', '#c98a4a').lathe([[0.05, 0], [0.1, 0.04], [0.13, 0.075], [0.123, 0.075], [0, 0.014]], { segments: 20 }).mat('food', '#cfd8a0').box(0.08, 0.035, 0.055, { x: 0.2, ry: 0.5, bevel: 0.01 }).mat('fabric', '#3b3a38').box(0.12, 0.02, 0.18, { x: 0.32, z: 0.12, ry: -0.4, round: 0.008 }));
    b.at(-0.7, 0.482, 0.7, (c) => towels(c, 2));
    // Drain channel around the stone.
    b.mat('marble-grey', '#8f897c').ring(8, 2.4, (c) => c.box(1.98, 0.006, 0.12, { skip: 'b' }));
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.at(x * 3.75, H - 0.02, z * 3.75, (c) => lantern(c, 0.5));
    // Daylight falls through the stars.
    b.light([0, H + 1.7, 0], { color: '#d6ebff', intensity: 18, range: 9.5, when: 'always' }).light([0, 2.3, 0], { color: '#ffe2bd', intensity: 3, range: 6, when: 'always' });

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 0, 0, N + 0.02, NORTH);
    f('lamp-wall.wall', W + 0.02, 2.3, 0.85, WEST);
    f('lamp-wall.wall.2', E - 0.02, 2.3, 0.85, EAST);
    f('switch.wall', 0.72, 1.3, N + 0.02, NORTH);
  },

  npcs: [
    { archetype: 'bath-attendant', position: [1.0, 0.1, -2.05], yaw: PI - 0.4, activity: 'idle' },
    { archetype: 'local-man', position: [-1.35, 0.1, 0.9], yaw: PI / 2 + 0.4, activity: 'sit' },
    { archetype: 'elder-man', position: [3.55, 0.02, S - 0.3], yaw: SOUTH, activity: 'sit' },
  ],

  live: (ctx, room) => {
    const around = [1, 2, 3, 6, 7].map((i) => (i / 8) * PI * 2);
    benches(ctx, room, [
      ...around.map((a) => [-Math.sin(a) * STONE * 0.86, 0.48, -Math.cos(a) * STONE * 0.86, a] as const),
      [-3.0, 0.45, S - 0.32, SOUTH], [-4.0, 0.45, S - 0.32, SOUTH], [0, 0.45, S - 0.32, SOUTH], [2.7, 0.45, N + 0.32, NORTH], [-2.5, 0.45, N + 0.32, NORTH],
    ], 'warm-stone');
    const vfx = ctx.services.tryGet('vfx');
    for (const at of [[0, 0.5, 0], [W + 0.5, 0.6, 1.7], [E - 0.5, 0.6, -1.7]] as const) {
      const [x, y, z] = room.toWorld([...at]), steam = vfx?.emitter('steam', { x, y, z }, { rate: 0.35, scale: 1.2 });
      if (steam) room.own(() => steam.stop());
    }
  },

  interactables: (ctx, room) => {
    let busy = false;
    const splash = (id: string, x: number, z: number) => ({
      id, position: { x, y: 0.8, z }, radius: 1.2, facing: true, prompt: { tr: 'Bir tas su dök', en: 'Pour a bowl of water' },
      use: () => {
        const [wx, wy, wz] = room.toWorld([x, 1, z]);
        ctx.services.tryGet('audio')?.play('body.splash', { position: { x: wx, y: wy, z: wz }, volume: 0.5, rate: 1.3 });
        ctx.services.tryGet('vfx')?.burst('splash', { x: wx, y: wy - 0.4, z: wz }, { scale: 0.4 });
        ctx.events.emit('home:washed', { interior: room.id });
      },
    });
    return [
      {
        id: 'stone', position: { x: 0.4, y: 0.7, z: -STONE - 0.1 }, radius: 1.5, prompt: { tr: 'Kese ve köpük', en: 'Scrub and foam' }, detail: { tr: 'Göbektaşında, canını tazeler', en: 'On the warm stone, restores your health' }, enabled: () => !busy,
        use: async () => {
          busy = true;
          try {
            await scrub(ctx, room);
          } finally {
            busy = false;
          }
        },
      },
      splash('basin-west', W + 0.45, 0), splash('basin-east', E - 0.45, 0), splash('basin-south', 1.3, S - 0.45),
    ];
  },
} satisfies InteriorDef;
