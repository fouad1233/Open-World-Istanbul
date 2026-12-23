import type { GameContext, InteriorDef, InteriorRoom, Vec3 } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/economy.ts';
import { cut, offers } from './cuts.ts';
import { barberChair, pole, station } from './parts.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.0, W = -2.6, E = 2.6, N = -3.8, S = 3.8;
const WALL = '#dfe5dc', TRIM = '#5b3422', OXBLOOD = '#6e2320';
/** Middle of each chair along z; the first one is free. */
const CHAIRS = [-1.7, 0.2, 2.1], CX = W + 1.35;

const dado = { h: 1.0, mat: 'tile-white', tint: '#e9efe6' };
const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'marble', tint: '#ddd8cb', h: H, ceiling: { mat: 'stucco-white', tint: '#f4f1e6' } }],
  walls: [
    { from: [E, N], to: [W, N], h: H, tint: WALL, trim: TRIM, openings: [{ x: 1.05, w: 0.96, h: 2.12, fit: 'hole' }, { x: 3.4, y: 0.8, w: 2.8, h: 1.7, fit: 'pane', frame: TRIM }] },
    { from: [W, N], to: [W, S], h: H, tint: WALL, trim: TRIM, dado },
    { from: [W, S], to: [E, S], h: H, tint: WALL, trim: TRIM, dado },
    { from: [E, S], to: [E, N], h: H, tint: WALL, trim: TRIM, dado },
  ],
};

const furniture: Furnishing[] = [
  { kind: 'chair', at: [E - 0.35, -0.7], yaw: EAST, color: '#5b3422', color2: OXBLOOD },
  { kind: 'chair', at: [E - 0.35, -0.1], yaw: EAST, color: '#5b3422', color2: OXBLOOD },
  { kind: 'chair', at: [E - 0.35, 0.5], yaw: EAST, color: '#5b3422', color2: OXBLOOD },
  { kind: 'coffee-table', at: [E - 0.45, 1.35], yaw: PI / 2, w: 0.7, d: 0.5 },
  { kind: 'picture', at: [E - 0.02, 1.6, -0.75], yaw: EAST, w: 0.44, h: 0.56, color: '#cbb98f' },
  { kind: 'picture', at: [E - 0.02, 1.62, 0.15], yaw: EAST, w: 0.6, h: 0.44, color: '#8fb1bd' },
  { kind: 'clock', at: [0.2, 2.15, S - 0.02], yaw: SOUTH, w: 0.36, color: '#5b3422' },
  { kind: 'coat-hooks', at: [E - 0.02, 1.78, 2.35], yaw: EAST, w: 0.9 },
  { kind: 'towel-rail', at: [1.1, 1.35, S - 0.02], yaw: SOUTH, w: 0.7 },
  { kind: 'plant', at: [E - 0.4, S - 0.4], h: 1.3 },
];

const LINES = [
  { tr: 'Köprü trafiği var diyorlar, sen hangi köprüden geldin?', en: 'They say the bridge is jammed. Which one did you take?' },
  { tr: 'Kafanı biraz eğ… Hah. Bu sene şampiyon biziz, bak yazıyorum buraya.', en: 'Tilt your head a little… There. We are champions this year, mark my words.' },
  { tr: 'Kolonya biraz yakar, ama adamı kendine getirir.', en: 'The cologne burns a little, but it wakes you up.' },
];

async function sitDown(ctx: GameContext, room: InteriorRoom): Promise<void> {
  const { services, events } = ctx, dialog = services.tryGet('dialog'), player = services.tryGet('player'), economy = services.tryGet('economy'), speaker = { tr: 'Berber Kâmil', en: 'Kâmil the barber' };
  if (!dialog || !player) return;
  const look = player.character.look, full = economy?.price?.('service.barber') ?? 500, topics = (['hair', 'beard'] as const).filter((t) => offers(look, t).length);
  const topic = topics.length < 2 ? 0 : await dialog.ask({ speaker, text: { tr: 'Buyur otur koltuğa. Saç mı, sakal mı?', en: 'Take a seat. Hair or beard?' }, options: [{ text: { tr: 'Saç', en: 'Hair' } }, { text: { tr: 'Sakal', en: 'Beard' } }, { text: { tr: 'Sonra gelirim', en: 'I will come back' } }] });
  const kind = topics[topic];
  if (!kind) return;
  const list = offers(look, kind), price = (share: number): number => Math.round((full * share) / 10) * 10;
  const pick = await dialog.ask({
    speaker, text: { tr: 'Nasıl yapalım?', en: 'How would you like it?' },
    options: [...list.map((c) => ({ text: { tr: `${c.name.tr}, ${price(c.share)} ₺`, en: `${c.name.en}, ${price(c.share)} ₺` }, disabled: Boolean(economy && economy.money < price(c.share)) })), { text: { tr: 'Vazgeçtim', en: 'I have changed my mind' } }],
  }), wish = list[pick];
  if (!wish || (economy && !economy.spend(price(wish.share), 'service.barber'))) return;

  const seat: Vec3 = [CX, 0.08, CHAIRS[0]!], before: Vec3 = [CX + 0.75, 0.05, CHAIRS[0]!], out = room.toWorld(before), a = room.toWorld(seat), ahead = room.toWorld([seat[0] - 1, seat[1], seat[2]]);
  const yaw = Math.atan2(-(ahead[0] - a[0]), -(ahead[2] - a[2])), pose = player.beginActivity('barber', { position: a, yaw, animation: 'sit' });
  try {
    const at = { x: a[0], y: a[1] + 1.4, z: a[2] }, audio = services.tryGet('audio');
    for (let i = 0; i < LINES.length; i++) {
      events.emit('ui:subtitle', { speaker: speaker.tr, text: LINES[i]!, seconds: 2.4 });
      audio?.play(i === 2 ? 'home.tap' : 'home.tea-spoon', { position: at, volume: 0.6, rate: 1.4 }).stop(2.2);
      await new Promise((done) => setTimeout(done, 2400));
    }
    // The player may have left through a cheat in the meantime.
    if (services.tryGet('interiors')?.current !== room.id) return;
    const next = cut(player.character.look, wish);
    player.character.setLook(next);
    room.dressed?.(next);
    events.emit('ui:subtitle', { speaker: speaker.tr, text: { tr: 'Sıhhatler olsun!', en: 'Good health to you!' }, seconds: 3 });
  } finally {
    pose.end();
    if (services.tryGet('interiors')?.current === room.id) await player.teleport(out, yaw + PI);
  }
}

export default {
  id: 'barber',
  name: { tr: 'Berber', en: 'Barber' },
  size: { x: 5.6, y: 3.3, z: 8.1 },
  spawn: { position: [1.55, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'street', height: 1.5, headingDeg: 60 },
  plan,
  furniture,

  build(b) {
    // Black diamonds between the marble slabs.
    b.mat('marble-grey', '#3a3a3c');
    for (let i = 0; i < 8; i++) for (let j = 0; j < 12; j++) {
      const x = W + 0.33 + i * 0.65, z = N + 0.3 + j * 0.65, r = 0.12;
      b.quad([x - r, 0.002, z], [x, 0.002, z + r], [x + r, 0.002, z], [x, 0.002, z - r]);
    }
    CHAIRS.forEach((z, i) => {
      b.at({ x: W + 0.02, z, ry: WEST }, (c) => station(c, i !== 1));
      b.at({ x: CX, z, ry: PI / 2 }, (c) => barberChair(c, OXBLOOD));
      b.light([W + 0.75, 1.95, z], { color: '#ffe6c2', intensity: 3.2, range: 4.5, when: 'always' });
    });
    // Hair on the floor around the busy chair, and the broom.
    for (let i = 0; i < 70; i++) b.mat('black', i % 3 ? '#2a1f18' : '#5a4534').box(b.random(0.01, 0.04), 0.003, 0.006, { x: CX + b.random(-0.6, 0.75), y: 0.003, z: CHAIRS[1]! + b.random(-0.6, 0.6), ry: b.random(0, 3) });
    b.at({ x: 0.9, z: S - 0.2, rx: 0.13 }, (c) => c.mat('wood-light').cylinder(0.013, 1.3, { y: 0.12, segments: 7 }).mat('canvas-awning', '#c9a56a').box(0.3, 0.14, 0.05, { taper: [0.75, 0.6] }));
    // Sheet over the lap of the customer in the second chair is worn by him; clean ones lie on the shelf.
    b.at(-0.7, 0, S - 0.02, (c) => {
      c.mat('wood-dark', '#5b3422').box(1.5, 0.9, 0.42, { z: -0.21, bevel: 0.006 }).mat('marble', '#ece7dc').box(1.54, 0.03, 0.46, { y: 0.9, z: -0.22, bevel: 0.006 });
      for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) c.mat('fabric', k % 3 ? '#f3efe4' : '#9fc0c9').box(0.28, 0.035, 0.24, { x: -0.52 + i * 0.32, y: 0.93 + k * 0.036, z: -0.2, ry: b.random(-0.04, 0.04), bevel: 0.012 });
      c.mat('steel').box(0.3, 0.26, 0.28, { x: 0.58, y: 0.93, z: -0.2, round: 0.03 }).mat('led-red').sphere(0.01, { x: 0.5, y: 1.0, z: -0.345, segments: 6 });
      c.collideBox(1.54, 1.2, 0.46, { z: -0.22 });
    });
    b.at({ x: 0.55, y: 1.3, z: N + 0.03, ry: NORTH }, pole);
    b.sign('BERBER KÂMİL', 1.7, 0.32, { x: -0.7, y: 1.95, z: S - 0.03, background: OXBLOOD, color: '#f6e7bd', font: 'display', glow: 0.4 });
    b.sign('SAÇ · SAKAL · AĞDA · KOLONYA BİZDEN', 1.7, 0.16, { x: -0.7, y: 1.74, z: S - 0.03, background: '#f1ead6', color: OXBLOOD, font: 'serif', glow: 0.15 });
    b.light([1.2, 2.5, -0.6], { color: '#ffeacb', intensity: 3.6, range: 6, when: 'always' });
    b.at(1.2, H, -0.6, (c) => c.mat('brass').cylinder(0.09, 0.02, { y: -0.02, segments: 16 }).mat('led-white', '#ffefd4').at({ rx: PI }, (k) => k.dome(0.19, { rise: 0.12, y: 0.02, segments: 22 })));

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 1.55, 0, N + 0.02, NORTH);
    f('seat.a', E - 0.35, 0.49, -0.7, EAST);
    f('seat.b', E - 0.35, 0.49, -0.1, EAST);
    f('radio', -1.3, 0.93 + 0.216, S - 0.22);
    f('lamp-wall.back', E - 0.02, 2.2, 1.35, EAST);
    f('switch.back', 0.86, 1.3, N + 0.02, NORTH);
    f('daylight.front', -0.7, 1.7, N + 0.7);
  },

  npcs: [
    { archetype: 'barber', position: [CX + 0.62, 0.02, CHAIRS[1]! + 0.12], yaw: PI / 2, activity: 'cook' },
    { archetype: 'local-man', position: [CX, 0.1, CHAIRS[1]!], yaw: PI / 2, activity: 'sit' },
    { archetype: 'elder-man', position: [E - 0.35, 0.02, 0.5], yaw: EAST, activity: 'sit-tea' },
  ],

  live: (ctx, room) => {
    const turning = room.model.node('pole');
    return { update: (dt) => void (turning && (turning.rotation.y += dt * 1.4)) };
  },

  interactables: (ctx, room) => {
    let busy = false;
    return [{
      id: 'chair', position: { x: CX, y: 0.9, z: CHAIRS[0]! }, radius: 1.5, prompt: { tr: 'Tıraş ol', en: 'Have a haircut or a shave' }, enabled: () => !busy,
      use: async () => {
        busy = true;
        try {
          await sitDown(ctx, room);
        } finally {
          busy = false;
        }
      },
    }];
  },
} satisfies InteriorDef;
