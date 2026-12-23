import type { InteriorDef } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';
import { BLUE, boatModel, clothTable, iceDisplay, lantern, lifeRing, netWall, WHITE } from './parts.ts';
import { sell } from '@kit/rooms/index.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.2, W = -4.75, E = 4.75, N = -4.2, S = 4.2;
const TRIM = '#f4f1e8';

/** x, z, a fish on it. The first row stands at the water. */
const TABLES: ReadonlyArray<readonly [number, number, boolean]> = [[-3.35, -2.75, true], [-0.95, -2.75, false], [1.45, -2.75, true], [3.65, -2.6, false], [-3.35, 0.05, false], [-0.75, 0.05, true]];
const CHAIRS: ReadonlyArray<readonly [number, number, number]> = [[-0.32, 0.66, 0], [0.32, 0.66, 0], [-0.32, -0.66, PI], [0.32, -0.66, PI]];

const dado = { h: 1.05, mat: 'wood-painted', tint: BLUE };
const wall = { h: H, mat: 'wood-painted', tint: WHITE, trim: TRIM };
const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'wood-deck', tint: '#a08a6c', h: H, ceiling: { mat: 'wood-painted', tint: '#e9f0f0', beams: 7 } }],
  walls: [
    { ...wall, from: [E, N], to: [W, N], openings: [{ x: 2.45, y: 0.55, w: 4.3, h: 2.1, fit: 'pane', frame: '#f4f1e8' }, { x: 7.05, y: 0.55, w: 4.3, h: 2.1, fit: 'pane', frame: '#f4f1e8' }] },
    { ...wall, from: [W, N], to: [W, S], dado, openings: [{ x: 1.75, y: 1.1, w: 1.5, h: 1.45, frame: '#f4f1e8', curtain: '#3f7594' }] },
    { ...wall, from: [W, S], to: [E, S], dado, openings: [{ x: 7.95, w: 0.96, h: 2.12, fit: 'hole' }] },
    { ...wall, from: [E, S], to: [E, N], dado },
  ],
};

const furniture: Furnishing[] = [
  ...TABLES.flatMap(([x, z], n) => CHAIRS.map(([cx, cz, yaw], i): Furnishing => ({ kind: 'chair', at: [x + cx, z + cz], yaw: yaw + ((n * 3 + i * 5) % 5 - 2) * 0.03, color: '#eef0ec', color2: '#3f7594' }))),
  { kind: 'plant', at: [E - 0.4, S - 0.45], h: 1.3 },
  { kind: 'picture', at: [1.0, 1.55, S - 0.02], yaw: SOUTH, w: 0.7, h: 0.48, color: '#8fb1bd', color2: '#e8e2d2' },
  { kind: 'coat-hooks', at: [E - 0.02, 1.75, 2.0], yaw: EAST, w: 1 },
  { kind: 'clock', at: [E - 0.02, 2.2, -0.9], yaw: EAST, w: 0.36, color: '#2f6483' },
];

export default {
  id: 'fish-restaurant',
  name: { tr: 'Balık lokantası', en: 'Fish restaurant' },
  size: { x: 10.2, y: 3.5, z: 9 },
  spawn: { position: [3.2, 0.02, S - 0.85], yaw: 0 },
  view: { scene: 'strait', height: 3, headingDeg: 105 },
  waterLight: { x: 0, y: H - 0.15, z: -2.2, w: 9, d: 3.6 },
  ambience: 'water.quay',
  plan,
  furniture,

  build(b) {
    for (const [x, z, food] of TABLES) b.at(x, 0, z, (c) => clothTable(c, food));
    b.at({ x: -1.55, z: 2.55, ry: 0 }, iceDisplay);
    // Kitchen pass behind the ice: grill with glowing charcoal under a copper hood.
    b.at(-3.35, 0, S - 0.02, (c) => {
      c.mat('brick', '#a4583f').box(1.7, 0.85, 0.7, { z: -0.35 }).mat('marble', '#e6e1d6').box(1.76, 0.04, 0.1, { y: 0.85, z: -0.68 }).mat('iron-black').box(1.5, 0.05, 0.5, { y: 0.83, z: -0.34 });
      for (let i = 0; i < 60; i++) c.mat(i % 3 ? 'led-amber' : 'black', i % 3 === 1 ? '#e8541a' : i % 3 ? '#b8330e' : undefined).box(0.05, 0.03, 0.045, { x: b.random(-0.68, 0.68), y: 0.875, z: -0.34 + b.random(-0.18, 0.18), ry: b.random(0, 3) });
      for (let i = 0; i < 30; i++) c.mat('steel').box(0.007, 0.007, 0.54, { x: -0.72 + i * 0.05, y: 0.95, z: -0.34 });
      c.mat('metal-plate', '#b8703a').box(1.8, 0.5, 0.8, { y: 1.75, z: -0.4, taper: [0.45, 0.5] }).box(0.5, 0.95, 0.38, { y: 2.25, z: -0.32 }).box(1.84, 0.05, 0.84, { y: 1.71, z: -0.4, bevel: 0.01 });
      c.collideBox(1.76, 1.6, 0.72, { z: -0.35 });
      c.light([0, 1.35, -0.45], { color: '#ff8a4a', intensity: 2.6, range: 3.6, when: 'always' });
    });
    b.at({ x: W + 0.03, y: 1.2, z: 0.6, ry: WEST }, (c) => netWall(c, 2.9, 1.5));
    b.at({ x: W + 0.02, y: 1.35, z: 2.75, ry: WEST }, lifeRing);
    b.at({ x: E - 0.03, y: 1.3, z: -2.35, ry: EAST }, (c) => netWall(c, 2.4, 1.4));
    // Shelf with a boat; two crossed oars.
    b.at({ x: E - 0.02, y: 1.45, z: 0.35, ry: EAST }, (c) => c.mat('wood-dark', '#6b4a30').box(1.1, 0.03, 0.28, { z: -0.14, bevel: 0.006 }).at({ y: 0.03, z: -0.14, ry: PI / 2 }, boatModel));
    for (const s of [-1, 1]) b.at({ x: -0.75, y: 2.05, z: S - 0.05, rz: s * 1.15 }, (c) => c.mat('wood-light', '#c79f6c').cylinder(0.018, 1.9, { y: -0.95, segments: 7 }).mat('wood-light', '#2f6483').box(0.13, 0.5, 0.018, { y: -1.2, bevel: 0.006 }));
    b.sign('POYRAZ BALIK', 2.2, 0.36, { x: -1.55, y: 2.62, z: S - 0.03, background: '#1f4c68', color: '#ffffff', font: 'display', glow: 0.4 });
    b.sign('RASTGELE!', 0.8, 0.2, { x: 1.0, y: 2.2, z: S - 0.03, background: '#f3efe2', color: '#1f4c68', font: 'serif', glow: 0.2 });
    // Sideboard with the till, oil, vinegar and the visitors' book.
    b.at(1.1, 0, S - 0.02, (c) => {
      c.mat('wood-painted', '#e9f0f0').box(1.5, 0.88, 0.45, { z: -0.24 }).mat('wood-dark', '#6b4a30').box(1.56, 0.035, 0.5, { y: 0.88, z: -0.25, bevel: 0.008 });
      for (const x of [-0.5, 0, 0.5]) c.mat('wood-painted', '#d8e6e8').box(0.44, 0.7, 0.014, { x, y: 0.1, z: -0.468, bevel: 0.006 }).mat('brass').sphere(0.013, { x: x + 0.15, y: 0.5, z: -0.485, segments: 7 });
      for (let i = 0; i < 6; i++) c.mat('glass', i % 2 ? '#a8b34a' : '#8f3a2c').lathe([[0.03, 0], [0.032, 0.13], [0.011, 0.18], [0.012, 0.24]], { x: -0.62 + i * 0.085, y: 0.915, z: -0.16, segments: 9 }).mat('wood-light').cylinder(0.011, 0.02, { x: -0.62 + i * 0.085, y: 1.15, z: -0.16, segments: 7 });
      c.at({ x: 0.45, y: 0.915, z: -0.25, ry: 0.15 }, (k) => k.mat('leather', '#7a2f24').box(0.3, 0.03, 0.22, { bevel: 0.005 }).mat('paper').box(0.28, 0.02, 0.2, { y: 0.006, x: 0.006 }));
      c.collideBox(1.56, 0.95, 0.5, { z: -0.25 });
    });
    for (const [x, z] of [[-3.35, -2.6], [-0.95, -2.6], [1.45, -2.6], [3.65, -2.4], [-2.0, 0.1], [2.2, 1.2]] as const) b.at(x, H - 0.13, z, (c) => lantern(c, 0.42));
    b.at(-1.55, H - 0.13, 2.4, (c) => lantern(c, 0.5));

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 3.2, 0, S - 0.02, SOUTH);
    TABLES.forEach(([x, z, food], n) => CHAIRS.forEach(([cx, cz, yaw], i) => {
      if (food && i % 2 === 0) return;
      f(`seat.t${n}.${i}`, x + cx, 0.49, z + cz, yaw);
    }));
    f('lamp-wall.side', E - 0.02, 2.1, 1.1, EAST);
    f('lamp-wall.side.2', W + 0.02, 2.2, -1.35, WEST);
    f('switch.side', 2.45, 1.3, S - 0.02);
    f('daylight.left', -2.3, 1.6, N + 0.6);
    f('daylight.right', 2.3, 1.6, N + 0.6);
    f('cat', 4.1, 0, 0.3, 2.2);
  },

  npcs: [
    { archetype: 'fishmonger', position: [-1.55, 0.02, 3.45], yaw: 0, activity: 'sell' },
    { archetype: 'cook', position: [-3.3, 0.02, 3.05], yaw: PI, activity: 'cook' },
    { archetype: 'waiter', position: [1.5, 0.02, -0.4], yaw: 0.4, activity: 'carry' },
    { archetype: 'local-woman', position: [-3.67, 0.02, -2.09], yaw: 0, activity: 'sit-eat' },
    { archetype: 'local-man', position: [-3.67, 0.02, -3.41], yaw: PI, activity: 'sit-eat' },
    { archetype: 'tourist', position: [1.13, 0.02, -2.09], yaw: 0, activity: 'sit-eat' },
    { archetype: 'tourist', position: [1.13, 0.02, -3.41], yaw: PI, activity: 'sit-tea' },
    { archetype: 'elder-man', position: [-1.07, 0.02, 0.71], yaw: 0, activity: 'sit-eat' },
  ],

  interactables: (ctx) => [
    {
      id: 'ice', position: { x: -1.55, y: 1, z: 1.95 }, radius: 1.9, prompt: { tr: 'Balık seç', en: 'Choose your fish' }, detail: { tr: 'Bu sabah denizdeydi', en: 'It was in the sea this morning' },
      use: () => sell(ctx, {
        speaker: { tr: 'Balıkçı Temel', en: 'Temel the fishmonger' },
        greeting: { tr: 'Buyur kaptan! Gözüne bak gözüne, daha göz kırpıyor. Hangisini atalım ızgaraya?', en: 'Come in, captain! Look at that eye, it is still winking. Which one goes on the grill?' },
        more: { tr: 'Limonu bol, rokası benden. Başka?', en: 'Plenty of lemon, and the rocket is on me. Anything else?' },
        goods: ['fried-fish', 'fish-sandwich', 'fried-mussels', 'stuffed-mussels', 'lemonade'],
      }),
    },
    {
      id: 'book', position: { x: 1.55, y: 1, z: S - 0.4 }, radius: 1.2, facing: true, prompt: { tr: 'Hatıra defterine bak', en: 'Leaf through the visitors’ book' },
      use: () => ctx.events.emit('ui:subtitle', { speaker: 'Hatıra defteri', text: { tr: '“Lüfer şahaneydi, vapuru kaçırdık, pişman değiliz.”', en: '“The bluefish was superb. We missed the ferry and regret nothing.”' }, seconds: 5 }),
    },
  ],
} satisfies InteriorDef;
