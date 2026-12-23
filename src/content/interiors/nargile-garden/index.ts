import type { GameContext, InteriorDef, InteriorRoom, LocalText } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/economy.ts';
import '@contracts/ext/vfx.ts';
import { playMusic, pose, sell } from '@kit/rooms/index.ts';
import { brazier, divan, fountain, mosaicLamp, trayTable, vine, waterPipe } from './parts.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.6, W = -4.6, E = 4.6, N = -4.6, S = 4.6;
const STONE = '#cbbd9e', TRIM = '#8a7a5c';
/** Tray tables with a pipe: x, z, direction of the divan they belong to, glass of the pipe. */
const PLACES = [
  { x: -3.05, z: -2.2, at: WEST, glass: '#2f7a9a' },
  { x: -3.05, z: 1.7, at: WEST, glass: '#8c2a35' },
  { x: 3.05, z: -0.4, at: EAST, glass: '#3f8a5a' },
  { x: 3.05, z: 2.5, at: EAST, glass: '#7a4a9a' },
  { x: 0, z: 3.05, at: SOUTH, glass: '#c98a2a' },
] as const;

const arch = (x: number) => ({ x, y: 0.95, w: 1.7, h: 1.95, fit: 'arch', frame: '#8a7a5c' }) as const;
const wall = { h: H, mat: 'limestone', tint: STONE, trim: null };
const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'paving-slab', tint: '#b3a588' }],
  walls: [
    { from: [E, N], to: [W, N], ...wall, openings: [{ x: 7.6, w: 0.96, h: 2.12, fit: 'hole' }, arch(1.35), arch(3.45), arch(5.55)] },
    { from: [W, N], to: [W, S], ...wall },
    { from: [W, S], to: [E, S], ...wall },
    { from: [E, S], to: [E, N], ...wall },
  ],
};

const furniture: Furnishing[] = [
  { kind: 'plant', at: [E - 0.5, N + 0.5], h: 2.0, color: '#a8623a' },
  { kind: 'plant', at: [W + 0.55, S - 0.55], h: 2.2, color: '#a8623a' },
  { kind: 'plant', at: [E - 0.55, S - 0.5], h: 1.9, color: '#a8623a' },
  { kind: 'rug', at: [-2.9, -2.2], w: 1.9, d: 2.4, color: '#7a2f2a', color2: '#d2b46a' },
  { kind: 'rug', at: [2.9, 1.0], w: 1.9, d: 3.2, color: '#2f4f5a', color2: '#d9c08a' },
];

const FLAVOURS: ReadonlyArray<{ name: LocalText; color: string }> = [
  { name: { tr: 'Çift elma', en: 'Double apple' }, color: '#e8e6e0' },
  { name: { tr: 'Nane', en: 'Mint' }, color: '#dfeee4' },
  { name: { tr: 'Köpüklü kavun', en: 'Frothy melon' }, color: '#f1ead2' },
  { name: { tr: 'Usta işi: içinde ne var sorma', en: 'House special: do not ask' }, color: '#d8c8e8' },
];
const PRICE = 350;

/** Pick a flavour, lean back, blow rings. */
async function smoke(ctx: GameContext, room: InteriorRoom, place: (typeof PLACES)[number]): Promise<void> {
  const { services, events } = ctx, dialog = services.tryGet('dialog'), economy = services.tryGet('economy'), player = services.tryGet('player'), speaker: LocalText = { tr: 'Marpuççu Selim', en: 'Selim of the pipes' };
  if (!dialog || !player) return;
  const pick = await dialog.ask({
    speaker, text: { tr: `Köz hazır, manzara hazır. Hangisini kurayım? Tek fiyat, ${PRICE} ₺.`, en: `The coals are ready and so is the view. Which one shall I set up? One price, ${PRICE} ₺.` },
    options: [...FLAVOURS.map((f) => ({ text: f.name, disabled: Boolean(economy && economy.money < PRICE) })), { text: { tr: 'Ben çay içeyim', en: 'I had better have tea' } }],
  }), flavour = FLAVOURS[pick];
  if (!flavour || (economy && !economy.spend(PRICE, 'buy:water-pipe'))) return;
  const back = 1.05, sx = place.x - Math.sin(place.at) * -back, sz = place.z - Math.cos(place.at) * -back;
  const [mx, my, mz] = room.toWorld([sx + Math.sin(place.at) * -0.35, 1.15, sz + Math.cos(place.at) * -0.35]);
  const bubbling = services.tryGet('audio')?.play('home.boil', { position: { x: mx, y: my - 0.9, z: mz }, volume: 0.5, rate: 0.8, loop: true });
  events.emit('ui:subtitle', { speaker: speaker.tr, text: { tr: 'Yavaş çek, acele eden öksürür. Şu Haliç’e bak hele…', en: 'Draw slowly, haste makes you cough. Now look at that Golden Horn…' }, seconds: 5 });
  try {
    for (let puff = 0; puff < 3; puff++) {
      if (!(await pose(ctx, room, 'water-pipe', { position: [sx, 0.41, sz], yaw: place.at, animation: 'sit' }, 3))) return;
      services.tryGet('vfx')?.burst('smoke', { x: mx, y: my, z: mz }, { scale: 0.35, color: flavour.color });
    }
  } finally {
    bubbling?.stop(0.5);
  }
  player.stamina = Math.min(player.stamina, 0.4);
  events.emit('ui:toast', { text: { tr: 'Keyfin yerinde, nefesin biraz kısık', en: 'In high spirits, a little short of breath' } });
}

export default {
  id: 'nargile-garden',
  name: { tr: 'Nargile bahçesi', en: 'Water-pipe garden' },
  size: { x: 9.6, y: 3.9, z: 9.6 },
  spawn: { position: [-3.0, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'golden-horn', height: 48, headingDeg: 130 },
  ambience: 'water.fountain',
  plan,
  furniture,

  build(b) {
    // Pergola: beams, reed mats, vines; a striped awning over the back half.
    b.mat('wood-dark', '#6b4a30');
    for (let i = 0; i < 8; i++) b.box(0.13, 0.17, S - N, { x: W + 0.65 + i * 1.13, y: H - 0.34, bevel: 0.012 });
    for (let i = 0; i < 5; i++) b.box(E - W, 0.12, 0.1, { y: H - 0.18, z: N + 0.9 + i * 1.8, bevel: 0.01 });
    b.mat('wood-light', '#c2a878').box(E - W + 0.3, 0.03, S - N + 0.3, { y: H - 0.05, skip: 'tlrfk' });
    b.mat('wood-light', '#a88a5a');
    for (let i = 0; i < 92; i++) b.box(0.018, 0.012, S - N, { x: W + 0.05 + i * 0.1, y: H - 0.065, skip: 'tfk' });
    b.collideBox(E - W, 0.2, S - N, { y: H });
    for (let i = 0; i < 8; i += 1) b.at({ x: W + 0.65 + i * 1.13, y: H - 0.52, z: i % 2 ? -1.6 : 0.9, ry: PI / 2 }, (c) => vine(c, 4.6));
    b.at({ y: H - 0.75, z: N + 0.14 }, (c) => vine(c, 9));
    b.at({ x: W + 0.14, y: H - 0.7, z: 0.6, ry: PI / 2 }, (c) => vine(c, 7.4)).at({ x: E - 0.14, y: H - 0.75, z: 0.6, ry: PI / 2 }, (c) => vine(c, 7.4));
    for (const [x, z, h] of [[W + 0.12, 3.9, 2.6], [E - 0.12, -2.4, 2.2]] as const) for (let y = 0.7; y < h; y += 0.34) b.at({ x, y, z: z + Math.sin(y * 4) * 0.2, ry: PI / 2 }, (c) => vine(c, 0.6));

    b.at(0, 0, -0.45, fountain);
    b.at({ x: W + 0.01, z: -0.35, ry: WEST }, (c) => divan(c, 7.0, 0)).at({ x: E - 0.01, z: 0.9, ry: EAST }, (c) => divan(c, 5.4, 2)).at({ x: 0, z: S - 0.01 }, (c) => divan(c, 5.0, 1));
    for (const [i, p] of PLACES.entries()) {
      const back = p.at + PI, ux = -Math.sin(back), uz = -Math.cos(back);
      b.at(p.x, 0, p.z, (c) => trayTable(c, 0.4));
      b.at({ x: p.x + uz * 0.62, z: p.z + ux * 0.62 }, (c) => waterPipe(c, p.glass, [ux * 0.55 - uz * 0.2, 0.52, uz * 0.55 - ux * 0.2])).collideCylinder(0.14, 0.8, { x: p.x + uz * 0.62, z: p.z + ux * 0.62 });
      b.light([p.x, 1.75, p.z], { color: ['#ffc07a', '#ff9a6a', '#ffc98a', '#ffb0a0', '#ffd08a'][i]!, intensity: 2.8, range: 4.2, when: 'always' });
    }
    // Table with spare pipes, and the charcoal beside it.
    b.at({ x: E - 0.03, z: -3.0, ry: EAST }, (c) => {
      c.mat('wood-dark', '#5a3420').box(1.5, 0.8, 0.5, { z: -0.25, bevel: 0.008 }).mat('marble', '#ddd6c6').box(1.56, 0.03, 0.56, { y: 0.8, z: -0.27, bevel: 0.006 }).box(1.4, 0.03, 0.24, { y: 1.55, z: -0.12 }).collideBox(1.56, 1.2, 0.56, { z: -0.27 });
      for (let i = 0; i < 3; i++) c.at(-0.5 + i * 0.46, 0.83, -0.28, (k) => waterPipe(k, ['#2f7a9a', '#c98a2a', '#8c2a35'][i]!, [0.16, 0.05, -0.12]));
      for (let i = 0; i < 9; i++) c.mat('glass', ['#c98a4a', '#5d8a3a', '#a83a4a'][i % 3]).cylinder(0.05, 0.14, { x: -0.6 + i * 0.15, y: 1.58, z: -0.12, segments: 11 }).mat('brass').cylinder(0.051, 0.02, { x: -0.6 + i * 0.15, y: 1.72, z: -0.12, segments: 11 });
    });
    b.at(2.75, 0, -3.3, brazier);
    // Mosaic lamps in a loose cloud.
    const warm = ['#d8442a', '#f0a83a', '#f6e2a8', '#b5304a'], cold = ['#2f7ac0', '#3fb0a8', '#e8f0d8', '#2a4a9a'];
    for (const [i, [x, z, drop, r]] of ([[-2.4, -1.2, 1.0, 0.15], [-2.0, 0.6, 1.35, 0.12], [-2.8, 2.2, 0.95, 0.17], [-0.9, 2.2, 1.2, 0.13], [0.7, 2.6, 0.9, 0.16], [2.2, 1.6, 1.25, 0.14], [2.6, -0.2, 0.95, 0.16], [1.5, 0.4, 1.45, 0.11], [-1.2, -2.9, 1.15, 0.13], [1.0, -2.6, 0.95, 0.15]] as const).entries()) b.at(x, H - 0.3, z, (c) => mosaicLamp(c, drop, r, i % 2 ? cold : warm));
    b.light([0, 2.4, -2.2], { color: '#ffd09a', intensity: 3, range: 6, when: 'always' }).light([-1, 2.4, 1.2], { color: '#ffc890', intensity: 2.6, range: 5.5, when: 'always' });
    b.sign('HALİÇ NARGİLE BAHÇESİ', 2.4, 0.32, { x: 0, y: 2.35, z: S - 0.03, background: '#2f4a3a', color: '#f0d48a', font: 'display', glow: 0.5 });

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', -3.0, 0, N + 0.02, NORTH);
    for (const [i, z] of [-3.2, -1.2, 0.6, 2.7].entries()) if (i !== 1) f(`seat.west.${i}`, W + 0.5, 0.41, z, WEST);
    for (const [i, z] of [-0.9, 0.9, 1.75].entries()) if (i !== 1) f(`seat.east.${i}`, E - 0.5, 0.41, z, EAST);
    for (const [i, x] of [-1.4, 0.75].entries()) f(`seat.south.${i}`, x, 0.41, S - 0.5, SOUTH);
    f('cat', 1.9, 0.41, S - 0.5, 0.8);
    f('lamp-wall.wall', W + 0.02, 2.2, 3.0, WEST);
    f('switch.wall', -2.28, 1.3, N + 0.02, NORTH);
    f('daylight.left', 0, 1.9, N + 0.8);
    f('daylight.right', 2.6, 1.9, N + 0.8);
  },

  npcs: [
    { archetype: 'waiter', position: [1.9, 0.02, -2.6], yaw: 0.8, activity: 'carry' },
    { archetype: 'student', position: [W + 0.5, 0.02, -1.2], yaw: WEST, activity: 'sit-tea' },
    { archetype: 'tourist', position: [E - 0.5, 0.02, 0.9], yaw: EAST, activity: 'sit' },
    { archetype: 'student', position: [-0.3, 0.02, S - 0.5], yaw: SOUTH, activity: 'sit-tea' },
  ],

  live: (ctx, room) => {
    playMusic(ctx, room, 'oud', [2.4, 1.6, 3.6], 0.5);
    for (const p of [PLACES[0], PLACES[2]]) {
      const [x, y, z] = room.toWorld([p.x * 1.3, 1.25, p.z]), haze = ctx.services.tryGet('vfx')?.emitter('smoke', { x, y, z }, { rate: 0.12, scale: 0.3, color: '#e8e6e0' });
      if (haze) room.own(() => haze.stop());
    }
  },

  interactables: (ctx, room) => {
    let busy = false;
    const pipe = (p: (typeof PLACES)[number], i: number) => ({
      id: `pipe-${i}`, position: { x: p.x, y: 0.8, z: p.z }, radius: 1.25, prompt: { tr: 'Nargile iç', en: 'Smoke a water pipe' }, enabled: () => !busy,
      use: async () => {
        busy = true;
        try {
          await smoke(ctx, room, p);
        } finally {
          busy = false;
        }
      },
    });
    return [
      ...PLACES.map(pipe),
      {
        id: 'counter', position: { x: E - 0.6, y: 1.0, z: -3.0 }, radius: 1.3, prompt: { tr: 'İçecek söyle', en: 'Order a drink' },
        use: () => sell(ctx, {
          speaker: { tr: 'Marpuççu Selim', en: 'Selim of the pipes' }, greeting: { tr: 'Çay demini aldı, salep de koyu. Hangisi?', en: 'The tea has brewed and the salep is thick. Which one?' }, more: { tr: 'Tepsiyle getiriyorum. Başka?', en: 'I will bring it on a tray. Anything else?' },
          goods: ['tea', 'apple-tea', 'turkish-coffee', 'salep', 'lokum'],
        }),
      },
    ];
  },
} satisfies InteriorDef;
