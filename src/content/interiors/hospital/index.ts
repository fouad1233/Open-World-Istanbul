import type { GameContext, InteriorDef, InteriorRoom, LocalText } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/economy.ts';
import { benches, pose, sell } from '@kit/rooms/index.ts';
import { crashCart, curtain, drip, monitor, reception, trolley, vending, waitingRow } from './parts.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.0, W = -5.0, E = 5.0, N = -5.6, S = 5.6;
const WALL = '#e8eeea', TRIM = '#c4d0cc', CALM = '#5fa8a0';
/** Treatment bays along the east wall: middle on z. The first one is free. */
const BAYS = [-0.6, 1.95, 4.4], BED = 3.75;

const dado = { h: 1.15, mat: 'plastic', tint: '#a9cdc6' };
const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'terrazzo', tint: '#d3d8d4', h: H, ceiling: { mat: 'plaster', tint: '#f4f6f4' } }],
  walls: [
    { from: [E, N], to: [W, N], h: H, tint: WALL, trim: TRIM, openings: [{ x: 4.4, w: 0.96, h: 2.12, fit: 'hole' }, { x: 2.0, y: 0.6, w: 3.2, h: 1.9, fit: 'pane', frame: '#8c979a' }, { x: 7.4, y: 0.6, w: 3.6, h: 1.9, fit: 'pane', frame: '#8c979a' }] },
    { from: [W, N], to: [W, S], h: H, tint: WALL, trim: TRIM, dado },
    { from: [W, S], to: [E, S], h: H, tint: WALL, trim: TRIM, dado },
    { from: [E, S], to: [E, N], h: H, tint: WALL, trim: TRIM, dado },
  ],
};

const furniture: Furnishing[] = [
  { kind: 'clock', at: [2.9, 2.3, S - 0.02], yaw: SOUTH, w: 0.42, color: '#3c4246' },
  { kind: 'plant', at: [W + 0.45, N + 0.45], h: 1.6, color: '#e6eaeb' },
];

const NURSE: LocalText = { tr: 'Hemşire Elif', en: 'Nurse Elif' };

async function treat(ctx: GameContext, room: InteriorRoom): Promise<void> {
  const { services, events } = ctx, player = services.tryGet('player'), dialog = services.tryGet('dialog'), economy = services.tryGet('economy');
  if (!player || !dialog) return;
  const hurt = player.maxHealth - player.health, price = Math.max(100, Math.round(((economy?.price?.('service.hospital') ?? 1200) * Math.min(1, hurt / player.maxHealth + 0.15)) / 10) * 10);
  if (hurt < 1) {
    await dialog.ask({ speaker: NURSE, text: { tr: 'Tansiyon on iki sekiz, nabız saat gibi. Sen buraya kantin tostu için geldin, itiraf et.', en: 'Blood pressure perfect, pulse like a clock. You came for the canteen toast, admit it.' }, options: [{ text: { tr: 'Yakalandım', en: 'You got me' } }] });
    return;
  }
  const pick = await dialog.ask({
    speaker: NURSE,
    text: hurt > player.maxHealth * 0.6 ? { tr: 'Aman Allah’ım, bu hâlde yürüyerek mi geldin? Hemen yatağa!', en: 'Good heavens, you walked here like this? Onto the bed, now!' } : { tr: 'Bir iki dikişlik işin var. Gel, uzan şöyle.', en: 'Nothing a stitch or two will not fix. Come and lie down.' },
    options: [{ text: { tr: `Tedavi ol, ${price} ₺`, en: `Get treated, ${price} ₺` }, disabled: Boolean(economy && economy.money < price) }, { text: { tr: 'Pansuman yeter, param yok', en: 'Just a dressing, I am broke' } }, { text: { tr: 'Bir şeyim yok, geçer', en: 'It is nothing, it will pass' } }],
  });
  if (pick < 0 || pick > 1 || (pick === 0 && economy && !economy.spend(price, 'service.hospital'))) return;
  events.emit('ui:subtitle', { speaker: NURSE.tr, text: { tr: 'Derin nefes al. Biraz batacak… Bak, bitti bile.', en: 'Deep breath. A little sting… There, all done.' }, seconds: 4 });
  if (!(await pose(ctx, room, 'treatment', { position: [BED - 0.38, 0.72, BAYS[0]!], yaw: PI / 2, animation: 'sit' }, 5))) return;
  player.heal(pick ? Math.min(hurt, player.maxHealth * 0.25) : player.maxHealth);
  events.emit('ui:toast', { text: pick ? { tr: 'Yaran sarıldı', en: 'Your wound is dressed' } : { tr: 'Turp gibisin. Geçmiş olsun!', en: 'Fit as a fiddle. Get well soon!' } });
}

export default {
  id: 'hospital',
  name: { tr: 'Acil servis', en: 'Emergency hall' },
  size: { x: 10.6, y: 3.3, z: 11.8 },
  spawn: { position: [0.6, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'street', height: 1.5, headingDeg: 200 },
  // The hospital on Sıraselviler, a few steps from Taksim square.
  door: { at: [41.03335, 28.98321], headingDeg: 34 },
  blip: 'hospital',
  ambience: 'home.fridge',
  plan,
  furniture,

  build(b) {
    // Guide lines on the floor: red to the bays, yellow to the desk, green to the seats.
    const line = (tone: string, points: ReadonlyArray<readonly [number, number]>): void => {
      b.mat('plastic', tone);
      for (let i = 1; i < points.length; i++) {
        const [ax, az] = points[i - 1]!, [bx, bz] = points[i]!;
        b.box(Math.abs(bx - ax) + 0.09, 0.008, Math.abs(bz - az) + 0.09, { x: (ax + bx) / 2, z: (az + bz) / 2, skip: 'b' });
      }
    };
    line('#c8322b', [[0.75, N + 0.4], [0.75, -0.6], [2.4, -0.6]]);
    line('#e0b32c', [[0.6, N + 0.4], [0.6, 1.9], [-1.2, 1.9]]);
    line('#3f9a5a', [[0.45, N + 0.4], [0.45, -2.4], [-2.6, -2.4]]);

    BAYS.forEach((z, i) => {
      b.at({ x: BED, z, ry: PI / 2 }, (c) => trolley(c, i !== 0));
      b.at({ x: E - 0.02, y: 1.55, z: z + 0.62, ry: EAST }, monitor);
      b.at({ x: E - 0.35, z: z - 0.72, ry: 1 }, drip);
      // Supply rail with oxygen, sockets and a lamp over the head of the bed.
      b.at({ x: E - 0.02, y: 1.25, z, ry: EAST }, (c) => {
        c.mat('metal-painted', '#e6eaeb').box(1.9, 0.16, 0.05, { z: -0.025, bevel: 0.008 }).mat('led-white', '#f2fbff').box(1.1, 0.02, 0.04, { y: 0.17, z: -0.03 });
        for (let k = 0; k < 5; k++) c.mat('plastic', ['#3f9a5a', '#2b6cb0', '#c8322b', '#f4f4ef', '#f4f4ef'][k]!).at({ x: -0.6 + k * 0.16, y: 0.08, z: -0.05, rx: -PI / 2 }, (q) => q.cylinder(0.025, 0.02, { segments: 10 }));
      });
      b.sign(`${i + 1}`, 0.3, 0.3, { x: E - 0.03, y: 2.35, z, ry: PI / 2, background: CALM, color: '#ffffff', font: 'sans', glow: 0.3 });
      b.light([E - 0.9, 2.3, z], { color: '#eef8ff', intensity: 3, range: 4.2, when: 'always' });
    });
    for (const z of [-1.85, 0.7, 3.2]) b.at({ x: 3.95, z, ry: 0 }, (c) => curtain(c, 2.0, z > 0.8 ? '#7fbab2' : '#9ccfc7')).collideBox(2.0, 2, 0.1, { x: 3.95, z });
    // The third bay is closed; two shoes are all one sees of its guest.
    b.at({ x: 2.6, z: 4.38, ry: PI / 2 }, (c) => curtain(c, 2.3, '#7fbab2')).collideBox(0.1, 2, 2.3, { x: 2.6, z: 4.38 });

    b.at({ x: -2.2, z: 3.2 }, (c) => reception(c, 4.0));
    // Files and pigeon holes behind the desk.
    b.at(-2.6, 0, S - 0.02, (c) => {
      c.mat('metal-painted', '#cfd8d8').box(3.8, 1.0, 0.42, { z: -0.21 }).mat('wood-light', '#c9a87a').box(3.84, 0.03, 0.45, { y: 1.0, z: -0.22 });
      for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) c.mat('metal-painted', '#dde5e5').box(0.44, 0.29, 0.014, { x: -1.66 + i * 0.474, y: 0.06 + k * 0.31, z: -0.426, bevel: 0.004 }).mat('chrome').box(0.12, 0.014, 0.016, { x: -1.66 + i * 0.474, y: 0.24 + k * 0.31, z: -0.438 });
      for (let i = 0; i < 46; i++) c.mat('paper', ['#e8dcc0', '#5fa8a0', '#d98a5a', '#e0c04a', '#f4f4ef'][Math.floor(i / 4) % 5]!).box(0.045, 0.3, 0.24, { x: -1.8 + i * 0.05, y: 1.03, z: -0.16, skip: 'bk' });
      c.collideBox(3.84, 1.3, 0.45, { z: -0.22 });
    });
    b.at({ x: W + 0.55, z: -1.0, ry: WEST }, (c) => waitingRow(c, 5));
    b.at({ x: -2.35, z: -2.95, ry: PI }, (c) => waitingRow(c, 4));
    b.at({ x: W + 0.02, z: 1.35, ry: WEST }, vending);
    b.at({ x: 1.95, z: S - 0.03 }, crashCart);
    // Spare stretcher and a folded wheelchair by the door.
    b.at({ x: 4.45, z: -3.7 }, (c) => trolley(c, false));
    b.at({ x: 2.85, z: N + 0.55, ry: PI - 0.4 }, (c) => {
      for (const s of [-1, 1]) c.mat('rubber').at({ x: s * 0.3, y: 0.3, rz: PI / 2 }, (k) => k.torus(0.28, 0.018, { segments: 24 }).mat('chrome').torus(0.24, 0.007, { segments: 20 }).ring(8, 0, (q) => q.box(0.005, 0.005, 0.26, { z: -0.13 }))).mat('chrome').tube([[s * 0.24, 0.95, 0.3], [s * 0.24, 0.9, 0.22], [s * 0.24, 0.5, 0.2], [s * 0.24, 0.5, -0.25], [s * 0.2, 0.12, -0.38]], 0.012, { segments: 6 }).mat('plastic', '#3c4246').box(0.05, 0.03, 0.3, { x: s * 0.25, y: 0.68, z: -0.02 }).mat('rubber').sphere(0.06, { x: s * 0.22, z: -0.32, segments: 9 });
      c.mat('leather', '#27405a').box(0.44, 0.04, 0.42, { y: 0.49, round: 0.015 }).at({ y: 0.52, z: 0.21, rx: 0.08 }, (k) => k.box(0.44, 0.4, 0.03, { round: 0.012 })).collideBox(0.66, 0.9, 0.7);
    });
    b.sign('ACİL', 1.7, 0.5, { x: 0.9, y: 2.38, z: S - 0.03, background: '#c8322b', color: '#ffffff', font: 'sans', glow: 1 });
    b.sign('DANIŞMA · KAYIT', 2.2, 0.26, { x: -2.2, y: 2.35, z: 2.86, background: CALM, color: '#ffffff', font: 'sans', glow: 0.6 });
    for (const x of [-3.15, -1.25]) b.mat('steel').cylinder(0.006, H - 2.61, { x, y: 2.61, z: 2.87, segments: 5 });
    b.sign('SESSİZ OLALIM', 0.7, 0.26, { x: W + 0.02, y: 1.75, z: -1.0, ry: -PI / 2, background: '#f4f4ef', color: '#2f6f7a', font: 'sans', glow: 0.1 });
    // Light panels in the ceiling.
    for (const x of [-3, 0.6]) for (const z of [-3.7, -0.4, 2.9]) {
      b.at(x, H, z, (c) => c.mat('metal-painted', '#e6eaeb').box(1.24, 0.03, 0.64, { y: -0.03 }).mat('led-white', '#f4fbff').box(1.16, 0.006, 0.56, { y: -0.036 }));
      b.light([x, H - 0.35, z], { color: '#eef7fb', intensity: 6.5, range: 6.5, when: 'always' });
    }
    // Hospital grid in the ceiling.
    b.mat('metal-painted', '#dfe5e4');
    for (let x = W + 1.2; x < E; x += 1.2) b.box(0.025, 0.008, S - N, { x, y: H - 0.009 });
    for (let z = N + 0.62; z < S; z += 0.62) b.box(E - W, 0.008, 0.025, { y: H - 0.009, z });

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 0.6, 0, N + 0.02, NORTH);
    f('basin', W + 0.02, 0, 0.45 - 4.3, WEST);
    f('lamp-wall.night', E - 0.02, 2.2, -4.6, EAST);
    f('switch.night', -0.12, 1.3, N + 0.02, NORTH);
    f('daylight.left', -2.4, 1.6, N + 0.8);
    f('daylight.right', 3, 1.6, N + 0.8);
  },

  npcs: [
    { archetype: 'nurse', position: [-1.9, 0.02, 3.75], yaw: 0, activity: 'talk' },
    { archetype: 'doctor', position: [2.55, 0.02, 1.9], yaw: EAST, activity: 'idle' },
    { archetype: 'elder-woman', position: [W + 0.55, 0.02, -0.42], yaw: WEST, activity: 'sit' },
    { archetype: 'local-man', position: [-2.93, 0.02, -2.95], yaw: PI, activity: 'phone' },
  ],

  live: (ctx, room) => {
    benches(ctx, room, [
      ...[-2.16, -1.58, -1.0].map((z) => [W + 0.55, 0.44, z, WEST] as const), [W + 0.55, 0.44, 0.16, WEST],
      ...[-1.48, -2.06, -3.22].map((x) => [x, 0.44, -2.95, PI] as const),
    ], 'waiting');
  },

  interactables: (ctx, room) => {
    let busy = false;
    const visit = async (): Promise<void> => {
      busy = true;
      try {
        await treat(ctx, room);
      } finally {
        busy = false;
      }
    };
    return [
      { id: 'desk', position: { x: -1.9, y: 1.1, z: 2.6 }, radius: 1.6, prompt: { tr: 'Hemşireyle konuş', en: 'Talk to the nurse' }, detail: { tr: 'Muayene ve tedavi', en: 'Check-up and treatment' }, enabled: () => !busy, use: visit },
      { id: 'bay', position: { x: BED, y: 0.9, z: BAYS[0]! }, radius: 1.5, prompt: { tr: 'Tedavi ol', en: 'Get treated' }, enabled: () => !busy, use: visit },
      {
        id: 'vending', position: { x: W + 0.85, y: 1.2, z: 1.35 }, radius: 1.2, facing: true, prompt: { tr: 'Otomattan al', en: 'Use the vending machine' },
        use: () => sell(ctx, {
          speaker: { tr: 'Otomat', en: 'Vending machine' }, greeting: { tr: 'Lütfen seçim yapın. Para üstü verilmez, bu bir espri değildir.', en: 'Please choose. No change is given, this is not a joke.' }, more: { tr: 'Güm! Ürün düştü. Başka?', en: 'Clunk! Your item has dropped. Anything else?' },
          goods: ['water', 'mineral-water', 'crisps', 'chocolate', 'wafer'],
        }),
      },
    ];
  },
} satisfies InteriorDef;
