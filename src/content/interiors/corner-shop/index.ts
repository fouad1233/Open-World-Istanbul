import type { InteriorDef, LocalText } from '@contracts';
import type { RoomPlan } from '@contracts/ext/interiors.ts';
import { bakkalCounter, paperStand, produce, shelves } from './parts.ts';
import { sell } from '@kit/rooms/index.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 2.95, W = -2.4, E = 2.4, N = -3.3, S = 3.3;
const PALE = '#e6e6d2', TRIM = '#c9c4ae';

const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'terrazzo', tint: '#b7b09c', h: H, ceiling: { mat: 'plaster', tint: '#eeeada' } }],
  walls: [
    { from: [E, N], to: [W, N], h: H, tint: PALE, trim: TRIM, openings: [{ x: 1.0, w: 0.96, h: 2.12, fit: 'hole' }, { x: 3.15, y: 0.75, w: 2.7, h: 1.7, fit: 'pane', frame: '#2f6a57' }] },
    { from: [W, N], to: [W, S], h: H, tint: PALE, trim: TRIM },
    { from: [W, S], to: [E, S], h: H, tint: PALE, trim: TRIM },
    { from: [E, S], to: [E, N], h: H, tint: PALE, trim: TRIM },
  ],
};

const DEBTS: readonly LocalText[] = [
  { tr: '“Terlikçi Nuri: 2 ekmek, 1 yoğurt. (Maaş günü getirecek, hangi ay belli değil.)”', en: '“Nuri with the slippers: 2 loaves, 1 yoghurt. (Pays on payday, month unknown.)”' },
  { tr: '“3 numara, Sevim Teyze: 1 kilo pirinç. Dolma getirdi, silindi.”', en: '“Number 3, Aunt Sevim: 1 kilo of rice. Brought stuffed vine leaves, crossed out.”' },
  { tr: '“Kedi Pamuk: 1 kutu mama. Ödeyemez, canı sağ olsun.”', en: '“Pamuk the cat: 1 tin of food. Cannot pay, never mind.”' },
  { tr: '“Muhtar: her şey. Sonra konuşacağız.”', en: '“The headman: everything. We shall talk about it.”' },
];

export default {
  id: 'corner-shop',
  name: { tr: 'Mahalle bakkalı', en: 'Corner shop' },
  size: { x: 5.2, y: 3.2, z: 7.1 },
  spawn: { position: [1.4, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'street', height: 1.5, headingDeg: 150 },
  ambience: 'home.fridge',
  plan,

  build(b) {
    b.at({ x: W + 0.01, z: 0.55, ry: WEST }, (c) => shelves(c, 5.4, 2.75, ['detergent', 'packets', 'bottles', 'tins', 'jars', 'boxes', 'biscuits']));
    b.at({ x: 0.05, z: S - 0.01, ry: SOUTH }, (c) => shelves(c, 3.95, 2.75, ['bottles', 'jars', 'packets', 'boxes', 'tins', 'jars', 'boxes']));
    b.at({ x: E - 0.01, z: 0.35, ry: EAST }, (c) => shelves(c, 1.9, 2.75, ['crisps', 'crisps', 'crisps', 'crisps', 'biscuits', 'boxes', 'boxes', 'biscuits']));
    b.at({ x: 0.5, z: 1.72 }, (c) => bakkalCounter(c, 2.1));
    b.collideBox(0.95, 1.2, 0.5, { x: 1.95, z: 1.75 });
    b.mat('wood-dark', '#8a5a36').box(0.8, 1.01, 0.5, { x: 1.95, z: 1.75 }).mat('plastic', '#cfc7b2').box(0.84, 0.035, 0.56, { x: 1.95, y: 1.01, z: 1.75, bevel: 0.008 });
    // Bread box on the side counter.
    b.at(1.95, 1.05, 1.75, (c) => {
      c.mat('wood-light', '#b98d5e').box(0.7, 0.02, 0.42).box(0.7, 0.02, 0.42, { y: 0.4 }).box(0.02, 0.4, 0.42, { x: -0.34 }).box(0.02, 0.4, 0.42, { x: 0.34 });
      for (let i = 0; i < 9; i++) c.at({ x: -0.24 + (i % 5) * 0.12, y: 0.075 + Math.floor(i / 5) * 0.11, z: 0.17, rx: -PI / 2 }, (k) => k.mat('food', i % 2 ? '#c17f38' : '#b8732e').lathe([[0, 0], [0.03, 0.02], [0.05, 0.07], [0.05, 0.27], [0.03, 0.32], [0, 0.34]], { segments: 9 }));
      c.mat('glass', '#e4eeec').box(0.66, 0.36, 0.005, { y: 0.02, z: -0.2, skip: 'tblrk' });
    });
    b.at({ x: -0.85, z: N + 0.42, ry: NORTH }, paperStand);
    b.at({ x: E - 0.02, z: -1.55, ry: EAST }, produce);
    // Drinks fridge beside the window.
    b.at({ x: W + 0.02, z: N + 0.5, ry: WEST }, (c) => {
      c.mat('metal-painted', '#c8322b').box(0.72, 0.3, 0.62, { z: -0.31, bevel: 0.01 }).box(0.72, 0.26, 0.62, { y: 1.74, z: -0.31, bevel: 0.01 }).mat('metal-painted', '#e9ebea').box(0.72, 1.46, 0.04, { y: 0.29, z: -0.02 });
      for (const s of [-1, 1]) c.mat('metal-painted', '#c8322b').box(0.035, 1.46, 0.62, { x: s * 0.3425, y: 0.29, z: -0.31 });
      c.sign('SOĞUK İÇECEK', 0.66, 0.18, { y: 1.78, z: -0.624, background: '#c8322b', color: '#ffffff', font: 'display', glow: 0.9 });
      c.mat('led-white', '#e8f2ff').box(0.6, 0.02, 0.03, { y: 1.71, z: -0.5 });
      for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) for (const z of [-0.25, -0.5]) {
        const tone = ['#8fc3dc', '#d9682a', '#b5321f', '#e8b02a'][r]!;
        c.mat('plastic', tone).lathe([[0.03, 0], [0.032, 0.15], [0.013, 0.2], [0.013, 0.22]], { x: -0.26 + i * 0.104, y: 0.32 + r * 0.35, z, segments: 7 }).mat('plastic', '#f4f4f0').cylinder(0.015, 0.018, { x: -0.26 + i * 0.104, y: 0.54 + r * 0.35, z, segments: 6 });
      }
      for (let r = 0; r < 4; r++) c.mat('steel').box(0.64, 0.01, 0.52, { y: 0.31 + r * 0.35, z: -0.31 });
      c.mat('glass', '#dfe8ea').quad([0.33, 0.3, -0.62], [-0.33, 0.3, -0.62], [-0.33, 1.74, -0.62], [0.33, 1.74, -0.62]).mat('steel').box(0.025, 0.45, 0.03, { x: 0.29, y: 0.85, z: -0.64, bevel: 0.006 });
      c.collideBox(0.72, 1.95, 0.64, { z: -0.31 }).light([0, 1.3, -0.95], { color: '#dfeeff', intensity: 1.6, range: 2.8, when: 'always' });
    });
    // What hangs from the ceiling: balls in a net, plastic pails, a string of dried peppers.
    b.at(-0.55, H, -0.4, (c) => {
      c.mat('white').cylinder(0.003, 0.35, { y: -0.35, segments: 4 });
      for (let i = 0; i < 7; i++) c.mat('plastic', ['#c8322b', '#2b6cb0', '#e8b02a', '#3f8f4a'][i % 4]).sphere(0.1, { x: Math.cos(i * 1.05) * (i ? 0.13 : 0), y: -0.62 + (i > 3 ? 0.13 : 0), z: Math.sin(i * 1.05) * (i ? 0.13 : 0), segments: 12 });
      for (let i = 0; i < 8; i++) c.mat('white').tube([[0, -0.33, 0], [Math.cos(i * 0.785) * 0.24, -0.5, Math.sin(i * 0.785) * 0.24], [0, -0.66, 0]], 0.002, { segments: 3 });
    });
    for (let i = 0; i < 3; i++) b.at(0.55 + i * 0.32, H - 0.5 - (i % 2) * 0.08, -0.1, (c) => c.mat('plastic', ['#2b6cb0', '#d9682a', '#3f8f4a'][i]).lathe([[0.09, 0], [0.13, 0.22], [0.125, 0.22], [0, 0.01]], { segments: 14 }).mat('steel').tube([[-0.125, 0.2, 0], [0, 0.36, 0], [0.125, 0.2, 0]], 0.004, { segments: 5 }).mat('white').cylinder(0.002, 0.15 + (i % 2) * 0.08, { y: 0.35, segments: 3 }));
    // Fluorescent tubes, as it should be.
    for (const z of [-1.7, 0.6]) b.at(0, H, z, (c) => c.mat('metal-painted', '#e9ebea').box(1.25, 0.05, 0.12, { y: -0.05 }).mat('led-white', '#f2f6ee').box(1.18, 0.03, 0.035, { y: -0.08, z: 0.03 }).box(1.18, 0.03, 0.035, { y: -0.08, z: -0.03 }).light([0, -0.3, 0], { color: '#eef3ea', intensity: 5, range: 6.5, when: 'always' }));
    b.sign('VERESİYE DEFTERİ DOLMUŞTUR', 1.7, 0.2, { x: 0.5, y: 2.32, z: 1.5, background: '#f3d95a', color: '#7a1f1c', font: 'sans', glow: 0.1 });

    for (const x of [-0.3, 1.3]) b.mat('steel').cylinder(0.004, H - 2.5, { x, y: 2.5, z: 1.51, segments: 4 });

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 1.4, 0, N + 0.02, NORTH);
    f('radio', 1.95, 1.47, 1.75);
    f('cat', -0.1, 0, -1.9, 0.7);
    f('lamp-wall.till', E - 0.02, 2.25, 1.75, EAST);
    f('switch.till', 0.68, 1.3, N + 0.02, NORTH);
    f('daylight.front', -0.7, 1.6, N + 0.6);
  },

  npcs: [
    { archetype: 'shopkeeper', position: [0.5, 0.02, 2.35], yaw: 0, activity: 'sell' },
    { archetype: 'child', position: [1.0, 0.02, -0.4], yaw: PI / 2, activity: 'idle' },
  ],

  interactables: (ctx) => {
    let page = 0;
    const speaker: LocalText = { tr: 'Bakkal Cemal Amca', en: 'Uncle Cemal' }, more: LocalText = { tr: 'Yaz deftere derdim ama defter dolu. Başka?', en: 'I would write it in the book, but the book is full. Anything else?' };
    return [
      {
        id: 'counter', position: { x: 0.35, y: 1.1, z: 1.35 }, radius: 1.5, prompt: { tr: 'Bakkaldan al', en: 'Buy at the counter' },
        use: () => sell(ctx, { speaker, more, greeting: { tr: 'Hoş geldin evladım! Annen nasıl? Ne lazım?', en: 'Welcome, my child! How is your mother? What do you need?' }, goods: ['bread', 'white-cheese', 'olives', 'sunflower-seeds', 'cat-food'] }),
      },
      {
        id: 'snacks', position: { x: E - 0.4, y: 1.1, z: 0.35 }, radius: 1.3, facing: true, prompt: { tr: 'Cips, çikolata al', en: 'Take crisps or chocolate' },
        use: () => sell(ctx, { speaker, more, greeting: { tr: 'Yemekten önce yeme, iştahın kaçar.', en: 'Not before dinner, it spoils your appetite.' }, goods: ['crisps', 'chocolate', 'wafer', 'leblebi', 'hazelnuts'] }),
      },
      {
        id: 'drinks', position: { x: W + 0.75, y: 1.1, z: N + 0.55 }, radius: 1.3, facing: true, prompt: { tr: 'Dolaptan içecek al', en: 'Take a drink from the fridge' },
        use: () => sell(ctx, { speaker, more, greeting: { tr: 'Kapağı iyi kapat, soğuğu kaçmasın.', en: 'Close the door properly, keep the cold in.' }, goods: ['water', 'gazoz', 'ayran', 'mineral-water', 'cola'] }),
      },
      {
        id: 'debts', position: { x: 1.2, y: 1.1, z: 1.5 }, radius: 0.9, facing: true, priority: 1, prompt: { tr: 'Veresiye defterine göz at', en: 'Peek into the credit book' },
        use: () => ctx.events.emit('ui:subtitle', { speaker: 'Veresiye defteri', text: DEBTS[page++ % DEBTS.length]!, seconds: 5 }),
      },
    ];
  },
} satisfies InteriorDef;
