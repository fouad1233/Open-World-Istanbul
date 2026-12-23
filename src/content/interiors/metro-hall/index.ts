import type { GameContext, InteriorDef, InteriorRoom, LocalText, SoundHandle } from '@contracts';
import type { RoomPlan } from '@contracts/ext/interiors.ts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/economy.ts';
import '@contracts/ext/transit.ts';
import { benches, playMusic, sell, worldYaw } from '@kit/rooms/index.ts';
import { DROP, escalator, RUN, runEscalators, SLOPE } from './escalator.ts';
import { AXIS, bench, cardMachine, gates, hubOf, kiosk, LANES, lightbox, streetStairs, totem, tripod } from './hall.ts';
import { DOORS, mural, screen, train, tunnel } from './platform.ts';
import { destinations, trainAt, type TrainState } from './timetable.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
/** Street, row of turnstiles, top and foot of the escalators, edge of the platform. */
const N = -12, GATES = -4, TOP = 0.4, FOOT = TOP + RUN, EDGE = FOOT + 4.4;
const W = -7, E = 7, H = 4.2, DEEP = -DROP, STAIRS = { x: -3.9, w: 4.2, h: 2.9 } as const;
const PALE = '#dfe3e2', NAVY = '#16355c', LINE = '#1f8a5a';
const LIFTS = [['belt.down', -1.95, TOP, 1], ['belt.up', 1.95, TOP, -1]] as const;

const wall = { h: H, mat: 'metal-painted', tint: PALE, trim: null };
const plan: RoomPlan = {
  floors: [
    { min: [W, N], max: [E, TOP], mat: 'terrazzo', tint: '#c9ccca', h: H, ceiling: { mat: 'metal-painted', tint: '#eef0ef' } },
    { min: [W, TOP], max: [E, EDGE], y: DEEP, mat: 'terrazzo', tint: '#c2c6c5', h: H - DEEP, ceiling: { mat: 'metal-painted', tint: '#eef0ef' } },
  ],
  walls: [
    { from: [E, N], to: [W, N], ...wall, openings: [{ x: E - STAIRS.x, w: STAIRS.w, h: STAIRS.h, fit: 'hole' }] },
    { from: [W, N], to: [W, EDGE], ...wall },
    { from: [W, EDGE], to: [E, EDGE], ...wall },
    { from: [E, EDGE], to: [E, N], ...wall },
  ],
};

const GUARD: LocalText = { tr: 'Güvenlik Cemal', en: 'Cemal from security' }, VOICE: LocalText = { tr: 'Anons', en: 'Announcement' };
const FARE = 42;

/** Choose a station and come out of the ground there. */
async function board(ctx: GameContext, room: InteriorRoom, doors: () => number): Promise<void> {
  const { services, events } = ctx, dialog = services.tryGet('dialog'), player = services.tryGet('player');
  if (!dialog || !player) return;
  const { x, z } = player.position, list = destinations(services.tryGet('transit')?.stops ?? [], x, z, 4);
  if (!list.length) return events.emit('ui:subtitle', { speaker: VOICE.tr, text: { tr: 'Bu tren depoya gidiyor, lütfen binmeyiniz. Makinist de eve gidiyor zaten.', en: 'This train is going to the depot, please do not board. The driver is going home as well.' }, seconds: 5 });
  const pick = await dialog.ask({
    speaker: { tr: 'Metro', en: 'Metro' }, text: { tr: 'Kapılar kapanmadan karar ver: nerede iniyorsun?', en: 'Decide before the doors close: where do you get off?' },
    options: [...list.map((s) => ({ text: s.name })), { text: { tr: 'Vazgeçtim', en: 'Changed my mind' } }],
  }), stop = list[pick];
  if (!stop) return;
  if (doors() < 0.5) return events.emit('ui:subtitle', { speaker: VOICE.tr, text: { tr: 'Kapılar kapandı. Üzülme, birazdan bir tane daha gelir.', en: 'The doors have closed. Never mind, there will be another one in a moment.' }, seconds: 4 });
  events.emit('ui:subtitle', { speaker: VOICE.tr, text: { tr: `Gelecek istasyon: ${stop.name.tr}`, en: `Next station: ${stop.name.en}` }, seconds: 4 });
  await room.leave();
  await player.teleport({ x: stop.position[0], z: stop.position[2] });
}

export default {
  id: 'metro-hall',
  name: { tr: 'Metro istasyonu', en: 'Metro station' },
  size: { x: 14.6, y: 4.4, z: 28 },
  spawn: { position: [STAIRS.x, 0.02, N + 0.5], yaw: PI },
  view: { scene: 'none', height: 0, headingDeg: 0 },
  ambience: 'people.crowd',
  plan,

  build(b) {
    b.at(STAIRS.x, 0, N, (c) => streetStairs(c, STAIRS.w, STAIRS.h));
    b.at(1.9, 0, N + 0.12, totem).collideBox(1.5, 2.6, 0.3, { x: 1.9, z: N + 0.26 });
    b.at(0, 0, GATES, (c) => gates(c, W, E));
    for (const i of [0, 1]) b.node(`gate.${i}`, [hubOf(i)[0], hubOf(i)[1], GATES + hubOf(i)[2]], tripod);
    for (const [i, z] of [-10.4, -9.5, -8.6].entries()) b.at({ x: W + 0.01, z, ry: WEST }, (c) => cardMachine(c, ['#2b6cb0', '#2b6cb0', '#d98a1c'][i]!));
    b.at({ x: E - 1.62, z: N + 0.02, ry: PI }, kiosk);

    // Yellow guide for the blind: street, open gate, escalator, platform.
    const guide = (points: ReadonlyArray<readonly [number, number]>, y = 0): void => {
      for (let i = 1; i < points.length; i++) {
        const [ax, az] = points[i - 1]!, [bx, bz] = points[i]!, w = Math.abs(bx - ax), l = Math.abs(bz - az);
        b.mat('line-yellow').box(w + 0.3, 0.006, l + 0.3, { x: (ax + bx) / 2, y, z: (az + bz) / 2, skip: 'b' });
        for (const s of [-0.09, 0, 0.09]) b.mat('plastic', '#f0c02a').box(w ? w : 0.035, 0.011, w ? 0.035 : l, { x: (ax + bx) / 2 + (w ? 0 : s), y, z: (az + bz) / 2 + (w ? s : 0), skip: 'b' });
      }
    };
    guide([[STAIRS.x, N + 0.1], [STAIRS.x, -7.2], [LANES[0], -7.2], [LANES[0], -5.0]]);
    guide([[LANES[0], -3.1], [LANES[0], TOP - 1.3]]);
    guide([[-1.95, FOOT + 1.3], [-1.95, EDGE - 1.3], [-DOORS[2] - 0.2, EDGE - 1.3]], DEEP);

    // Escalators with fixed stairs between them; the block below is clad in steel.
    for (const [name, x, z] of LIFTS) b.at(x, 0, z, (c) => escalator(c, name));
    const n = 26, rise = DROP / n, run = RUN / n;
    for (let i = 0; i < n; i++) b.mat('granite', '#aeb0ae').box(2.44, 0.2, run + 0.02, { y: -rise * (i + 1) - 0.2, z: TOP + (i + 0.5) * run }).mat('line-yellow').box(2.44, 0.005, 0.04, { y: -rise * (i + 1), z: TOP + (i + 1) * run - 0.01, skip: 'b' });
    b.at({ z: TOP, rx: SLOPE }, (c) => c.collideBox(5.3, 0.3, Math.hypot(RUN, DROP), { y: -0.3, z: Math.hypot(RUN, DROP) / 2 }));
    b.mat('steel', '#b9bfc2');
    for (const s of [-1, 1]) {
      const x = s * 2.68, a = [x, DEEP, TOP] as const, c = [x, DEEP, FOOT] as const, d = [x, -0.1, TOP] as const;
      if (s > 0) b.tri([...a], [...d], [...c]);
      else b.tri([...a], [...c], [...d]);
    }
    // Edge of the upper floor: beam, glass rail, wall below.
    b.mat('metal-painted', PALE).box(E - W, -DEEP - 0.3, 0.12, { y: DEEP, z: TOP - 0.06 }).mat('metal-painted', NAVY).box(E - W, 0.32, 0.14, { y: -0.33, z: TOP - 0.06 }).collideBox(E - W, -DEEP - 0.35, 0.2, { y: DEEP, z: TOP - 0.1 });
    for (const s of [-1, 1]) {
      const from = 2.72, w = E - from;
      b.mat('steel').box(w, 0.05, 0.07, { x: s * (from + w / 2), y: 1.05, z: TOP - 0.08, bevel: 0.01 }).collideBox(w, 1.1, 0.12, { x: s * (from + w / 2), z: TOP - 0.08 });
      for (let i = 0; i <= 3; i++) b.box(0.05, 1.05, 0.05, { x: s * (from + 0.04 + (i * (w - 0.1)) / 3), z: TOP - 0.08 });
      for (let i = 0; i < 3; i++) b.mat('glass', '#dfeaec').box((w - 0.1) / 3 - 0.08, 0.9, 0.014, { x: s * (from + 0.04 + ((i + 0.5) * (w - 0.1)) / 3), y: 0.1, z: TOP - 0.08 }).mat('steel');
      // Side walls of the lower level with a band of tiles.
      const l = EDGE - TOP, z = TOP + l / 2;
      b.mat('metal-painted', PALE).box(0.2, -DEEP, l, { x: s * (E + 0.1), y: DEEP, z }).mat('iznik').box(0.03, 0.9, l, { x: s * (E - 0.015), y: DEEP + 1.1, z }).mat('steel').box(0.05, 0.04, l, { x: s * (E - 0.02), y: DEEP + 2.0, z }).box(0.05, 0.04, l, { x: s * (E - 0.02), y: DEEP + 1.08, z }).box(0.04, 0.12, l, { x: s * (E - 0.02), y: DEEP, z });
      b.collideBox(0.3, -DEEP, l, { x: s * (E + 0.14), y: DEEP, z });
      // Joints of the panels upstairs, skirting and a coloured band that leads down.
      b.mat('steel', '#a9b0b3');
      for (let k = N + 1.2; k < EDGE; k += 1.2) b.box(0.008, H, 0.012, { x: s * (E - 0.003), z: k });
      b.mat('metal-painted', LINE).box(0.014, 0.16, EDGE - N, { x: s * (E - 0.006), y: 2.62, z: (EDGE + N) / 2 }).mat('steel').box(0.03, 0.14, EDGE - N, { x: s * (E - 0.015), z: (EDGE + N) / 2 });
    }

    // Platform, train and picture.
    b.at(0, DEEP, EDGE + 0.06, (c) => screen(c, E)).at(0, DEEP, EDGE + 0.12, (c) => tunnel(c, E, 3.25, 2.75));
    b.node('track', [0, DEEP, EDGE + 0.28], train);
    b.at(0, DEEP + 2.78, EDGE, (c) => mural(c, E - W - 0.3, H - DEEP - 2.78 - 0.55));
    b.mat('metal-painted', PALE).box(E - W, -DEEP - 2.7, 0.2, { y: DEEP + 2.72, z: EDGE + 0.1 }).collideBox(E - W, -DEEP - 2.7, 0.2, { y: DEEP + 2.72, z: EDGE + 0.12 });
    b.at({ x: -5.2, y: DEEP, z: TOP + 1.1, ry: PI }, bench).at({ x: 5.2, y: DEEP, z: TOP + 1.1, ry: PI }, bench).at({ x: 5.6, z: -1.4, ry: EAST }, bench);

    // Lit posters for things nobody can buy.
    const poster = (x: number, y: number, z: number, ry: number, line: string, small: string, tone: string, ink: string, art: (c: typeof b) => void): void => void b.at({ x, y, z, ry }, (c) => {
      lightbox(c, 1.3, 1.8, (q) => {
        q.mat('led-white', tone).box(1.26, 1.76, 0.008, { y: 0.02 }).at(0, 0, -0.012, art);
      });
      c.sign(line, 1.2, 0.24, { y: 1.55, z: -0.1, background: tone, color: ink, font: 'display', glow: 0.6 }).sign(small, 1.2, 0.13, { y: 0.17, z: -0.1, background: tone, color: ink, font: 'sans', glow: 0.6 });
    });
    const disc = (c: typeof b, tone: string, x: number, y: number, r: number, z = 0): void => void c.mat('plastic', tone).at({ x, y, z, rx: -PI / 2 }, (q) => q.cylinder(r, 0.006, { segments: 26 }));
    poster(W + 0.02, 0.75, -6.4, WEST, 'ÇAY VAR!', 'Dert mi var? Yok, çay var.', '#b8352a', '#fff3d8', (c) => {
      disc(c, '#fff3d8', 0, 0.8, 0.44);
      c.mat('plastic', '#8f2a18').at({ y: 0.55, z: -0.008, rx: -PI / 2 }, (q) => q.extrude([[-0.14, 0], [0.14, 0], [0.11, 0.22], [0.17, 0.46], [-0.17, 0.46], [-0.11, 0.22]], 0.008));
      disc(c, '#e6c89a', 0, 0.53, 0.05, -0.006);
      c.mat('plastic', '#e6c89a').box(0.5, 0.03, 0.008, { y: 0.5, z: -0.008 });
    });
    poster(W + 0.02, 0.75, -1.9, WEST, 'MARTI HAVA', 'Simit karşılığı her yere uçuş', '#2b7ab8', '#ffffff', (c) => {
      disc(c, '#f6c84a', 0.25, 1.05, 0.22);
      c.mat('white').at({ y: 0.62, z: -0.008, rx: -PI / 2 }, (q) => q.extrude([[0, 0], [0.12, 0.1], [0.5, 0.34], [0.2, 0.28], [0, 0.16], [-0.2, 0.28], [-0.5, 0.34], [-0.12, 0.1]], 0.008));
      c.mat('plastic', '#e8952a').box(0.05, 0.05, 0.01, { y: 0.6, z: -0.01 });
    });
    poster(E - 0.02, 0.75, -7.3, EAST, 'KEDİ GYO', 'Beş koltuk, bir insan, deniz manzarası', '#e8b84a', '#3a2a1a', (c) => {
      disc(c, '#3a2a1a', 0, 0.72, 0.3);
      for (const s of [-1, 1]) {
        c.mat('plastic', '#3a2a1a').tri([s * 0.29, 0.82, -0.004], [s * 0.25, 1.14, -0.004], [s * 0.06, 0.98, -0.004]).tri([s * 0.06, 0.98, -0.004], [s * 0.25, 1.14, -0.004], [s * 0.29, 0.82, -0.004]);
        disc(c, '#e8d84a', s * 0.12, 0.78, 0.055, -0.006);
        disc(c, '#1a120a', s * 0.12, 0.78, 0.022, -0.012);
      }
    });

    // Signs over the way.
    const over = (text: string, x: number, z: number, w: number, tone: string, y = 2.75): void => {
      b.sign(text, w, 0.36, { x, y, z: z - 0.034, background: tone, color: '#ffffff', font: 'sans', glow: 0.9 });
      b.mat('metal-painted', tone).box(w + 0.08, 0.42, 0.06, { x, y: y - 0.21, z });
      for (const s of [-1, 1]) b.mat('steel').box(0.02, H - y - 0.2, 0.02, { x: x + s * w * 0.4, y: y + 0.2, z });
    };
    over('TRENLER  ↓', -0.9, GATES + 0.1, 2.4, LINE);
    over('ÇIKIŞ YALNIZ', 3.0, GATES + 0.1, 1.7, '#a8322a');
    b.sign('ÇIKIŞ  ↑', 2.0, 0.36, { x: -0.9, y: 2.75, z: GATES + 0.14, ry: PI, background: LINE, color: '#ffffff', font: 'sans', glow: 0.9 });
    b.sign('ÇEVRE HARİTASI', 1.24, 0.26, { x: 1.9, y: 2.3, z: N + 0.4, ry: PI, background: NAVY, color: '#ffffff', font: 'sans', glow: 0.8 });
    b.sign('KART DOLUM', 2.5, 0.34, { x: W + 0.03, y: 2.25, z: -9.5, ry: WEST, background: NAVY, color: '#ffffff', font: 'sans', glow: 0.8 });
    b.sign('BÜFE  çay · simit · su', 3.0, 0.3, { x: E - 1.62, y: 2.63, z: N + 2.03, ry: PI, background: '#a8322a', color: '#ffe9b0', font: 'display', glow: 0.9 });
    b.sign('YENİKAPI  —  TAKSİM  —  HACIOSMAN', 6.2, 0.34, { y: DEEP + 2.5, z: EDGE - 0.066, background: NAVY, color: '#ffffff', font: 'sans', glow: 0.9 });
    b.sign('GÜVENLİK', 1.6, 0.2, { x: 4.2, y: 2.45, z: GATES - 0.91, background: NAVY, color: '#ffffff', font: 'sans', glow: 0.8 });
    b.sign('SAĞDA DUR, SOLDAN YÜRÜ', 1.9, 0.2, { x: -3.85, y: 0.72, z: TOP - 0.13, background: '#e8b21c', color: '#1c1e20', font: 'sans', glow: 0.3 });

    // Place of the musician: a circle on the floor, an open case with coins.
    b.mat('plastic', '#2b6cb0').cylinder(0.85, 0.006, { x: 4.6, z: -9.0 + 1.9, segments: 36 }).mat('plastic', '#e8b21c').cylinder(0.74, 0.008, { x: 4.6, z: -7.1, segments: 36 });
    b.at({ x: 3.7, z: -6.5, ry: 2.6 }, (c) => {
      c.mat('leather', '#1c1a1a').box(1.0, 0.09, 0.36, { bevel: 0.02 }).mat('fabric', '#8a1f2a').box(0.94, 0.012, 0.3, { y: 0.085 }).at({ y: 0.09, z: 0.18, rx: -0.35 }, (q) => q.mat('leather', '#1c1a1a').box(1.0, 0.36, 0.05, { bevel: 0.015 }).mat('fabric', '#8a1f2a').box(0.92, 0.3, 0.01, { y: 0.03, z: -0.028 }));
      for (let i = 0; i < 14; i++) c.mat(i % 3 ? 'brass' : 'steel').cylinder(0.013, 0.004, { x: b.random(-0.4, 0.4), y: 0.098, z: b.random(-0.12, 0.12), segments: 8 });
    });

    // Ceiling: metal slats and lines of light that run down the hall and out over the platform.
    b.mat('metal-painted', '#d5dada');
    for (let x = W + 0.35; x < E; x += 0.7) b.box(0.05, 0.12, EDGE - N, { x, y: H - 0.12, z: (N + EDGE) / 2, skip: 't' });
    for (const x of [-4.2, 0, 4.2]) b.mat('metal-painted', '#eef0ef').box(0.3, 0.09, EDGE - N - 1, { x, y: H - 0.2, z: (N + EDGE) / 2 }).mat('led-white', '#f6fbff').box(0.2, 0.02, EDGE - N - 1.1, { x, y: H - 0.215, z: (N + EDGE) / 2 });
    for (const [x, y, z] of [[-3.9, 3.5, -9.6], [3.6, 3.5, -8.6], [-3.6, 3.5, -5.4], [3.6, 3.5, -4.8], [-3.2, 3.5, -1.3], [3.2, 3.5, -1.3], [0, 3.0, 4.4], [-4.6, 0.6, 9.4], [0.2, 0.6, 10.4], [4.6, 0.6, 9.4]] as const) b.light([x, y, z], { color: '#f2f7ff', intensity: 5.6, range: 7.5, when: 'always' });
    b.light([5.4, 2.0, N + 1.3], { color: '#ffdca8', intensity: 3, range: 4, when: 'always' });
    for (const x of [-4.6, 4.6]) b.light([x, DEEP + 2.0, EDGE - 1.5], { color: '#eaf4ff', intensity: 3, range: 5, when: 'always' });

    b.anchor('fixture.door', [1.9, 0, N + 0.02], NORTH);
  },

  npcs: [
    { archetype: 'police', position: [2.0, 0.02, -5.5], yaw: 0.6, activity: 'idle' },
    { archetype: 'shopkeeper', position: [E - 1.4, 0.02, N + 1.0], yaw: NORTH, activity: 'sell' },
    { archetype: 'musician', position: [4.6, 0.02, -7.1], yaw: 1.2, activity: 'play-saz' },
    { archetype: 'local-woman', position: [W + 1.05, 0.02, -9.5], yaw: EAST, activity: 'phone' },
    { archetype: 'office-worker', position: [3.5, DEEP + 0.02, EDGE - 1.6], yaw: SOUTH, activity: 'phone' },
    { archetype: 'student', position: [-1.1, DEEP + 0.02, EDGE - 2.2], yaw: SOUTH + 0.3, activity: 'listen' },
    { archetype: 'elder-woman', position: [-5.6, DEEP + 0.02, TOP + 1.1], yaw: PI, activity: 'sit' },
  ].map((n) => ({ ...n, position: n.position as [number, number, number] })),

  live: (ctx, room) => {
    const { services, events } = ctx, { model } = room, physics = services.tryGet('physics'), audio = services.tryGet('audio');
    benches(ctx, room, [[-5.0, DEEP + 0.45, TOP + 1.1, PI], [-4.6, DEEP + 0.45, TOP + 1.1, PI], [4.8, DEEP + 0.45, TOP + 1.1, PI], [5.6, DEEP + 0.45, TOP + 1.1, PI], [5.6, 0.45, -1.8, EAST], [5.6, 0.45, -1.0, EAST]], 'waiting');
    playMusic(ctx, room, 'oud', [4.6, 1.2, -7.1], 0.5);

    const yaw = worldYaw(room, 0), [ox, , oz] = room.toWorld([0, 0, 0]), belts = runEscalators(ctx, room, LIFTS);
    /** Bar over an open lane: gone while somebody may pass. */
    const bars = [0, 1].map((i) => {
      const put = (): (() => void) | undefined => physics?.addStatic([{ shape: 'box', center: [0, 0.6, 0], halfExtents: [0.36, 0.6, 0.06] }], { position: room.toWorld([LANES[i]!, 0, GATES + 0.1]), yaw }, 'static');
      const bar = { off: put(), open: 0, turn: 0, goal: 0, node: model.node(`gate.${i}`), put };
      room.own(() => bar.off?.());
      return bar;
    });
    room.state.open = (i: number): void => {
      const bar = bars[i]!;
      bar.off?.();
      bar.off = undefined;
      bar.open = 6;
    };

    const carriage = model.node('track'), leaves = (['screen', 'train'] as const).map((k) => [model.node(`${k}.l`), model.node(`${k}.r`)] as const);
    const state: TrainState = { x: 0, doors: 0, visible: false };
    let clock = ctx.rng('metro').range(0, 20), before: number | null = null, scolded = false, rolling: SoundHandle | undefined, opened = false;
    const [tx, ty, tz] = room.toWorld([0, DEEP + 1, EDGE + 1]), there = { x: tx, y: ty, z: tz };
    room.own(() => rolling?.stop(0.3));
    return {
      update(dt) {
        belts(dt);
        trainAt((clock += dt), state);
        room.state.doors = state.doors;
        if (carriage) {
          carriage.visible = state.visible;
          carriage.position.x = state.x;
        }
        const ease = state.doors * state.doors * (3 - 2 * state.doors) * 0.7;
        for (const [l, r] of leaves) {
          l?.position.setX(-ease);
          r?.position.setX(ease);
        }
        const moving = state.visible && state.x !== 0;
        if (moving && !rolling) rolling = audio?.play('engine.metro', { position: there, volume: 0.8, loop: true });
        else if (!moving && rolling) {
          rolling.stop(0.6);
          rolling = undefined;
        }
        if (state.doors > 0 !== opened) {
          opened = !opened;
          audio?.play('rail.door-chime', { position: there, volume: 0.7 });
        }
        // Whoever goes through a lane turns its arms; whoever climbs over them hears about it.
        const p = services.tryGet('player')?.position, dx = p ? p.x - ox : 0, dz = p ? p.z - oz : 0, x = dx * Math.cos(yaw) - dz * Math.sin(yaw), z = dx * Math.sin(yaw) + dz * Math.cos(yaw) - GATES;
        for (const [i, bar] of bars.entries()) {
          const inside = Math.abs(x - LANES[i]!) < 0.4 && Math.abs(z) < 0.75;
          if (bar.open > 0) {
            const crossed = inside && before !== null && before < 0.1 !== z < 0.1;
            if (crossed) bar.goal += ((before! < z ? -2 : 2) * PI) / 3;
            bar.open = crossed ? Math.min(bar.open, 0.7) : bar.open - dt;
            if (bar.open <= 0 && !inside) bar.off ??= bar.put();
            else bar.open = Math.max(bar.open, 0.05);
          }
          bar.turn += (bar.goal - bar.turn) * Math.min(1, dt * 7);
          const s = Math.sin(bar.turn / 2);
          bar.node?.quaternion.set(AXIS[0] * s, AXIS[1] * s, 0, Math.cos(bar.turn / 2));
        }
        if (before !== null && before < 0.1 && z >= 0.1 && !room.state.paid && !scolded && z < 2) {
          scolded = true;
          events.emit('ui:subtitle', { speaker: GUARD.tr, text: { tr: 'Hop hop! Turnikeden atlayan olimpiyatlara, kartını basan trene!', en: 'Hey, hey! Hurdlers go to the Olympics, people with a card go to the train!' }, seconds: 5 });
        }
        before = z;
      },
    };
  },

  interactables: (ctx, room) => {
    const { services, events } = ctx, fare = (): number => services.tryGet('economy')?.price?.('fare.city-card') ?? FARE;
    const say = (speaker: LocalText, tr: string, en: string): void => events.emit('ui:subtitle', { speaker: speaker.tr, text: { tr, en }, seconds: 4 });
    const open = (i: number): void => {
      (room.state.open as ((lane: number) => void) | undefined)?.(i);
      services.tryGet('audio')?.play('ui.pickup', { volume: 0.5 });
    };
    return [
      { id: 'stairs', position: { x: STAIRS.x, y: 1.2, z: N - 0.6 }, radius: 1.5, prompt: { tr: 'Caddeye çık', en: 'Go up to the street' }, use: () => void room.leave() },
      ...[0, 1].flatMap((i) => [
        {
          id: `gate-in-${i}`, position: { x: LANES[i]!, y: 1.0, z: GATES - 0.75 }, radius: 0.8, facing: true, prompt: () => ({ tr: `Kart bas, ${fare()} ₺`, en: `Tap your card, ${fare()} ₺` }),
          use: () => {
            const economy = services.tryGet('economy');
            if (economy && !economy.spend(fare(), 'fare:metro')) return say(GUARD, 'Bakiye yetersiz. Simit alırken iyiydi ama, değil mi?', 'Not enough credit. The simit was worth it, though, wasn’t it?');
            room.state.paid = true;
            open(i);
          },
        },
        { id: `gate-out-${i}`, position: { x: LANES[i]!, y: 1.0, z: GATES + 0.9 }, radius: 0.8, facing: true, prompt: { tr: 'Turnikeden çık', en: 'Go out through the gate' }, use: () => open(i) },
      ]),
      ...DOORS.map((x, i) => ({ id: `board-${i}`, position: { x, y: DEEP + 1.1, z: EDGE - 0.3 }, radius: 1.3, prompt: { tr: 'Trene bin', en: 'Get on the train' }, enabled: () => Number(room.state.doors ?? 0) > 0.9, use: () => board(ctx, room, () => Number(room.state.doors ?? 0)) })),
      {
        id: 'kiosk', position: { x: E - 1.6, y: 1.1, z: N + 2.1 }, radius: 1.5, prompt: { tr: 'Büfeden al', en: 'Buy a snack' },
        use: () => sell(ctx, {
          speaker: { tr: 'Büfeci Orhan', en: 'Orhan of the kiosk' }, greeting: { tr: 'Tren kaçar, simit kaçmaz. Ne vereyim?', en: 'Trains leave, a simit stays. What will it be?' }, more: { tr: 'Üstü kalsın mı? Şaka şaka. Başka?', en: 'Shall I keep the change? Just kidding. Anything else?' },
          goods: ['simit', 'tea', 'water', 'ayran', 'crisps'],
        }),
      },
      {
        id: 'musician', position: { x: 3.7, y: 0.5, z: -6.5 }, radius: 1.2, prompt: { tr: 'Müzisyene para at', en: 'Tip the musician' },
        use: () => {
          const economy = services.tryGet('economy'), musician: LocalText = { tr: 'Udi Rıza', en: 'Rıza with the oud' };
          if (economy && !economy.spend(20, 'service.tip')) return say(musician, 'Canın sağ olsun abi, dinlemesi bedava.', 'Never mind, my friend, listening is free.');
          say(musician, 'Eyvallah! Sıradaki parça senin için: “Metroda bir ney, pardon ud.”', 'Bless you! The next one is for you.');
        },
      },
      {
        id: 'machine', position: { x: W + 0.6, y: 1.2, z: -8.6 }, radius: 0.9, facing: true, prompt: { tr: 'Makineye bir tane vur', en: 'Give the machine a slap' }, enabled: () => !room.state.slapped,
        use: () => {
          room.state.slapped = true;
          services.tryGet('audio')?.play('ui.money', { volume: 0.8 });
          services.tryGet('economy')?.earn(5, 'found:coins');
          say({ tr: 'Makine', en: 'Machine' }, 'Tamam, tamam! Para üstünüz: 5 ₺. Kimseye söylemeyin.', 'All right, all right! Your change: 5 ₺. Do not tell anyone.');
        },
      },
    ];
  },
} satisfies InteriorDef;
