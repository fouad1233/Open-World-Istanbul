import type { InteriorDef, LocalText } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';
import { bookcase, globe, gramophone, ladder, openBook, pile, postcards, row } from './parts.ts';
import { playMusic, sell } from '@kit/rooms/index.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.2, W = -3.0, E = 3.0, N = -4.3, S = 4.3;
const WALL = '#cdbb95', TRIM = '#5a3a24';

const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'parquet', tint: '#8f6a45', h: H, ceiling: { mat: 'wood-painted', tint: '#d9c9a2', beams: 7 } }],
  walls: [
    { from: [E, N], to: [W, N], h: H, tint: WALL, trim: TRIM, openings: [{ x: 1.05, w: 0.96, h: 2.12, fit: 'hole' }, { x: 3.85, y: 0.8, w: 3.3, h: 1.8, fit: 'pane', frame: '#3d4f34' }] },
    { from: [W, N], to: [W, S], h: H, tint: WALL, trim: TRIM },
    { from: [W, S], to: [E, S], h: H, tint: WALL, trim: TRIM },
    { from: [E, S], to: [E, N], h: H, tint: WALL, trim: TRIM },
  ],
};

const furniture: Furnishing[] = [
  { kind: 'rug', at: [1.6, 2.3], w: 1.9, d: 2.6, color: '#7a2f2a', color2: '#c9a45a' },
  { kind: 'armchair', at: [2.45, S - 0.42], yaw: 0.55, color: '#5b3a2a' },
  { kind: 'rug', at: [1.5, -2.6], w: 1.5, d: 2.0, color: '#2f4f5a', color2: '#c9b48a' },
];

/** Invented lines from invented books. */
const PAGES: readonly LocalText[] = [
  { tr: '“Bu şehirde kaybolmak kolaydır; asıl hüner, bulunmak istememektir.” (Kayıp Vapurlar, 1931)', en: '“It is easy to get lost in this city; the art is not to want to be found.” (Lost Ferries, 1931)' },
  { tr: '“Boğaz iki yakayı ayırmaz. Onları konuşturur.” (Bir Kayıkçının Defteri)', en: '“The strait does not part the two shores. It lets them talk.” (A Boatman’s Notebook)' },
  { tr: '“Lodosta verilen söz, poyrazda tutulur.” (Rüzgâr Takvimi, ikinci baskı)', en: '“What is promised in the south wind is kept in the north wind.” (Calendar of Winds, second edition)' },
  { tr: '“Her kedinin üç sokağı, iki adı, bir de gerçek sahibi vardır: kendisi.” (Balat Kedileri Ansiklopedisi)', en: '“Every cat has three streets, two names and one true owner: itself.” (Encyclopaedia of the Cats of Balat)' },
  { tr: '“Yedi tepeyi saydım, sekiz çıktı. Bir daha çay içip baştan saydım.” (Haritacının Hatıratı)', en: '“I counted the seven hills and got eight. I had another tea and began again.” (Memoirs of a Mapmaker)' },
  { tr: 'Kitabın arasından kurumuş bir lale ve 1958 tarihli bir vapur bileti düşüyor.', en: 'A pressed tulip and a ferry ticket from 1958 fall out of the book.' },
];

export default {
  id: 'bookshop',
  name: { tr: 'Sahaf', en: 'Second-hand bookshop' },
  size: { x: 6.4, y: 3.5, z: 9.1 },
  spawn: { position: [1.95, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'street', height: 1.5, headingDeg: 35 },
  plan,
  furniture,

  build(b) {
    b.at({ x: W + 0.01, z: 0.35, ry: WEST }, (c) => bookcase(c, 7.6, 2.95));
    b.at({ x: 0.15, z: S - 0.01, ry: SOUTH }, (c) => bookcase(c, 5.6, 2.95));
    b.at({ x: E - 0.01, z: 0.2, ry: EAST }, (c) => bookcase(c, 4.6, 2.95));
    b.at({ x: -0.35, z: 0.55, ry: PI / 2 }, (c) => bookcase(c, 2.9, 2.05, true));
    // On top of the case in the middle: globe, a bust of nobody, more books.
    b.at(-0.35, 2.05, -0.45, globe).at(-0.35, 2.05, 0.3, (c) => pile(c, 7)).at(-0.35, 2.05, 0.75, (c) => pile(c, 5)).at(-0.32, 2.05, 1.45, (c) => pile(c, 9));
    b.at({ x: W + 1.02, z: 2.3, ry: WEST }, (c) => ladder(c, 2.75)).mat('brass').at({ x: W + 0.29, y: 2.62, z: -3.4, rx: PI / 2 }, (c) => c.cylinder(0.012, 7.5, { segments: 7 }));
    // The desk of the owner behind the window: lamp, ledger, gramophone, tea.
    b.at({ x: -1.45, z: N + 1.55 }, (c) => {
      c.mat('wood-dark', '#5a3a24').box(1.7, 0.05, 0.75, { y: 0.73, bevel: 0.01 });
      for (const s of [-1, 1]) c.box(0.42, 0.72, 0.66, { x: s * 0.6 }).mat('brass').sphere(0.014, { x: s * 0.6, y: 0.6, z: 0.342, segments: 7 }).sphere(0.014, { x: s * 0.6, y: 0.35, z: 0.342, segments: 7 }).mat('wood-dark', '#5a3a24');
      c.box(1.5, 0.45, 0.02, { y: 0.25, z: 0.2 }).mat('leather', '#33503f').box(0.8, 0.004, 0.5, { y: 0.78 });
      c.at({ x: -0.02, y: 0.784, z: -0.06, ry: PI - 0.12 }, (k) => openBook(k, 0.44)).at({ x: 0.58, y: 0.78, z: 0.08 }, (k) => pile(k, 6)).at({ x: 0.62, y: 0.78, z: -0.22, ry: 1 }, (k) => pile(k, 3));
      c.at({ x: 0.28, y: 0.78, z: 0.22 }, (k) => k.mat('glass', '#e4eeec').lathe([[0.022, 0], [0.026, 0.02], [0.019, 0.05], [0.027, 0.085]], { segments: 10 }).mat('food', '#8f3a14').cylinder(0.02, 0.05, { y: 0.006, segments: 9 }).mat('white').cylinder(0.045, 0.006, { segments: 14 }));
      c.collideBox(1.7, 0.8, 0.75);
    });
    b.at({ x: -2.55, z: N + 0.42, ry: PI }, (c) => c.mat('wood-dark', '#6b4a30').box(0.7, 0.66, 0.5, { bevel: 0.008 }).collideBox(0.7, 0.9, 0.5).at(0, 0.66, 0, gramophone));
    b.at({ x: -1.45, z: N + 0.72, ry: PI }, (c) => {
      c.mat('wood-dark', '#6b4a30').box(0.44, 0.04, 0.42, { y: 0.44, bevel: 0.01 });
      for (const x of [-0.18, 0.18]) for (const z of [-0.17, 0.17]) c.cylinder(0.018, 0.44, { x, z, segments: 7 });
      for (const x of [-0.18, 0, 0.18]) c.box(0.025, 0.45, 0.02, { x, y: 0.48, z: 0.19 });
      c.box(0.42, 0.07, 0.024, { y: 0.88, z: 0.19, bevel: 0.006 });
    });
    // Bargain crates in the window and towers on the floor.
    b.at({ x: 0.0, z: N + 0.38 }, (c) => {
      for (const x of [-0.32, 0.32]) c.at(x, 0, 0, (k) => {
        k.mat('wood-light', '#b08a5a').box(0.58, 0.42, 0.4).box(0.58, 0.02, 0.4, { y: 0.42 });
        for (const s of [-1, 1]) k.box(0.58, 0.16, 0.014, { y: 0.42, z: s * 0.195 }).box(0.014, 0.16, 0.4, { x: s * 0.284, y: 0.42 });
        k.at({ y: 0.44, z: 0.02, ry: PI }, (q) => row(q, 0.54, 0.24, 0));
      });
      c.collideBox(1.24, 0.65, 0.42);
    });
    b.sign('HEPSİ 50 ₺', 0.5, 0.15, { x: 0.0, y: 0.2, z: N + 0.59, background: '#e9d9a8', color: '#7a1f1c', font: 'serif' });
    for (const [x, z, n] of [[-0.95, 2.3, 13], [-0.62, 2.42, 9], [-0.25, 2.4, 16], [2.55, -2.35, 14], [2.5, -2.68, 8], [0.42, S - 0.45, 17], [0.12, S - 0.5, 10], [-2.45, S - 0.55, 15], [-2.42, S - 0.95, 8], [1.55, S - 0.45, 6]] as const) b.at({ x, z, ry: x * 3 }, (c) => pile(c, n)).collideBox(0.24, n * 0.03, 0.28, { x, z });
    b.at(2.55, 0, -3.35, postcards);
    // Reading stand with an old atlas at the end of the middle case.
    b.at({ x: -0.35, z: -1.2 }, (c) => c.mat('wood-dark', '#5a3a24').box(0.5, 0.03, 0.4, { bevel: 0.006 }).box(0.06, 1.02, 0.06).at({ y: 1.02, z: 0.02, rx: -0.4 }, (k) => k.box(0.62, 0.02, 0.44, { bevel: 0.005 }).box(0.62, 0.035, 0.02, { y: 0.015, z: -0.21 }).at(0, 0.02, 0, (q) => openBook(q, 0.52))).collideBox(0.5, 1.1, 0.4));
    b.sign('SAHAF KİRKOR & KIZI', 1.7, 0.3, { x: 0.95, y: 2.68, z: N + 0.02, ry: PI, background: '#3d4f34', color: '#f0dfae', font: 'serif', glow: 0.3 });
    // Old brass lamps with green shades over the aisles.
    for (const [x, z] of [[-1.55, -0.4], [-1.55, 2.2], [1.3, -2.4], [1.3, 0.2], [1.3, 2.7]] as const) b.at(x, H - 0.1, z, (c) => {
      c.mat('brass').cylinder(0.006, 0.5, { y: -0.5, segments: 6 }).cylinder(0.03, 0.05, { y: -0.52, segments: 10 }).mat('metal-painted', '#2f5a45').lathe([[0.19, -0.64], [0.13, -0.56], [0.035, -0.5]], { segments: 20 }).mat('white').lathe([[0.035, -0.505], [0.128, -0.565], [0.186, -0.642]], { segments: 20 }).mat('led-white', '#ffd9a0').sphere(0.04, { y: -0.645, segments: 10 });
      c.light([0, -0.76, 0], { color: '#ffcb8c', intensity: 6.5, range: 6.5, when: 'always' });
    });

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 1.95, 0, N + 0.02, NORTH);
    f('seat.reader', 2.2, 0.47, S - 0.82, 0.55);
    f('cat', -0.95, 0.44, 2.3, 0.4);
    f('lamp-table.desk', -2.05, 0.78, N + 1.45);
    f('lamp-floor.reader', E - 0.3, 0, S - 1.35);
    f('switch.reader', 1.27, 1.3, N + 0.02, NORTH);
    f('daylight.front', -0.8, 1.7, N + 0.7);
  },

  npcs: [
    { archetype: 'elder-man', position: [-1.45, 0.02, N + 0.76], yaw: PI, activity: 'sit' },
    { archetype: 'student', position: [1.9, 0.02, 0.9], yaw: -PI / 2, activity: 'idle' },
  ],

  live: (ctx, room) => {
    const record = room.model.node('record');
    playMusic(ctx, room, 'gramophone', [-2.55, 1.1, N + 0.5], 0.5);
    return { update: (dt) => void (record && (record.rotation.y -= dt * 8.2)) };
  },

  interactables: (ctx) => {
    let page = 0;
    const read = (): void => ctx.events.emit('ui:subtitle', { speaker: 'Eski kitap', text: PAGES[page++ % PAGES.length]!, seconds: 6 });
    return [
      { id: 'atlas', position: { x: -0.35, y: 1.1, z: -1.45 }, radius: 1.2, facing: true, prompt: { tr: 'Atlası karıştır', en: 'Leaf through the atlas' }, use: read },
      { id: 'shelf-west', position: { x: W + 0.35, y: 1.3, z: 0.6 }, radius: 1.3, facing: true, prompt: { tr: 'Bir kitap çek', en: 'Pull out a book' }, use: read },
      { id: 'shelf-east', position: { x: E - 0.35, y: 1.3, z: 0.6 }, radius: 1.3, facing: true, prompt: { tr: 'Bir kitap çek', en: 'Pull out a book' }, use: read },
      {
        id: 'owner', position: { x: -1.45, y: 1.0, z: N + 1.95 }, radius: 1.4, prompt: { tr: 'Sahafla konuş', en: 'Talk to the bookseller' },
        use: () => sell(ctx, {
          speaker: { tr: 'Sahaf Kirkor', en: 'Kirkor the bookseller' },
          greeting: { tr: 'Kitaba bakan para vermez, oku istediğini. Ama vitrindeki ıvır zıvır satılıktır.', en: 'Looking at books costs nothing, read what you like. The odds and ends in the window are for sale, though.' },
          more: { tr: 'Güzel seçim. Bunun bir hikâyesi vardı ama unuttum.', en: 'A good choice. There was a story to it, but I have forgotten.' },
          goods: ['camera', 'iznik-tile', 'tesbih', 'binoculars', 'fridge-magnet'],
        }),
      },
    ];
  },
} satisfies InteriorDef;
