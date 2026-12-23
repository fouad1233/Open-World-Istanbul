import type { GameContext, InteriorDef, InteriorRoom, LocalText } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/economy.ts';
import { benches } from '@kit/rooms/index.ts';
import { answer, open, type Offer } from './haggle.ts';
import { carpet, CARPETS, loom, pile, roll } from './parts.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.5, W = -4.0, E = 4.0, N = -4.8, S = 4.8;
const LIME = '#ddcba6', TRIM = '#5a3a24';
/** Carpets the merchant throws open, one after the other: x, start on z, length, turn. */
const SHOWN = [
  { x: -1.15, z: 0.9, w: 1.5, l: 2.3, ry: 0.06, pattern: 0 },
  { x: 0.6, z: 1.1, w: 1.35, l: 2.1, ry: -0.1, pattern: 4 },
  { x: -0.35, z: 0.55, w: 1.55, l: 2.5, ry: 0.02, pattern: 1 },
] as const;
const ROLL = 0.13;

const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'wood-deck', tint: '#9a7450', h: H, ceiling: { mat: 'wood-painted', tint: '#e2d3b0', beams: 6 } }],
  walls: [
    { from: [E, N], to: [W, N], h: H, tint: LIME, trim: TRIM, openings: [{ x: 1.0, w: 0.96, h: 2.12, fit: 'hole' }, { x: 4.75, y: 0.55, w: 5.2, h: 2.3, fit: 'pane', frame: TRIM }] },
    { from: [W, N], to: [W, S], h: H, tint: LIME, trim: TRIM },
    { from: [W, S], to: [E, S], h: H, tint: LIME, trim: TRIM },
    { from: [E, S], to: [E, N], h: H, tint: LIME, trim: TRIM },
  ],
};

const furniture: Furnishing[] = [
  { kind: 'tea-tray', at: [-0.4, -3.35] },
  { kind: 'copper-pot', at: [W + 0.45, N + 0.5] },
  { kind: 'plant', at: [1.75, N + 0.45], h: 1.2 },
];

const MERCHANT: LocalText = { tr: 'Halıcı Mahmut', en: 'Mahmut the carpet dealer' };
const PITCH: readonly LocalText[] = [
  { tr: 'Bu Hereke işi, santimde yüz düğüm. Üstüne basma, sadece hayal kur!', en: 'Hereke work, a hundred knots to the centimetre. Do not step on it, just dream!' },
  { tr: 'Bunu büyükannem dokudu. Tamam, büyükannemin komşusu. Ama çok iyi komşuydu.', en: 'My grandmother wove this one. All right, her neighbour. But a very good neighbour.' },
  { tr: 'Kök boya! Yüz yıl solmaz. Solarsa getir, yüz yıl sonra buradayım.', en: 'Root dyes! They hold for a hundred years. If not, bring it back, I will be here.' },
];
const ASKED = 18000;

async function haggle({ services, events }: GameContext, room: InteriorRoom): Promise<void> {
  const dialog = services.tryGet('dialog'), economy = services.tryGet('economy');
  if (!dialog) return;
  let deal = open(ASKED), text: LocalText = { tr: `Sana özel, sabah siftahı: ${ASKED} ₺. Vallahi zarar ediyorum.`, en: `A special price for my first customer today: ${ASKED} ₺. I swear I am losing money.` };
  while (!deal.done && deal.round < 6) {
    const pick = await dialog.ask({
      speaker: MERCHANT, text,
      options: [
        { text: { tr: `Anlaştık, ${deal.price} ₺`, en: `Deal, ${deal.price} ₺` }, disabled: Boolean(economy && economy.money < deal.price) },
        { text: { tr: 'Biraz in usta', en: 'Come down a little' } },
        { text: { tr: 'Yarısını bile vermem!', en: 'I would not pay half of that!' } },
        { text: { tr: '(Kapıya doğru yürü)', en: '(Walk towards the door)' } },
        { text: { tr: 'Sadece bakıyordum', en: 'I was only looking' } },
      ],
    });
    if (pick === 0) {
      if (economy && !economy.spend(deal.price, 'buy:carpet')) return;
      room.state.carpets = Number(room.state.carpets ?? 0) + 1;
      services.tryGet('inventory')?.add('nazar');
      events.emit('ui:subtitle', { speaker: MERCHANT.tr, text: { tr: 'Güle güle kullan! Eve kargoluyorum, yanına da bir nazar boncuğu, benden.', en: 'Enjoy it in good health! I am sending it home, and here is a blue bead from me.' }, seconds: 5 });
      return;
    }
    const offer = (['fair', 'low', 'walk'] as const satisfies readonly Offer[])[pick - 1];
    if (!offer) return;
    deal = answer(deal, offer, ASKED);
    text = offer === 'walk' ? { tr: `Dur dur dur! Nereye? Tamam: ${deal.price} ₺, çayın da soğudu.`, en: `Wait, wait, wait! Where are you going? Fine: ${deal.price} ₺, and your tea is getting cold.` }
      : offer === 'low' ? { tr: `Kalbime bıçak sapladın! ${deal.price} ₺, bir kuruş aşağı olmaz.`, en: `You stab me in the heart! ${deal.price} ₺ and not a penny less.` }
        : { tr: `Gözlerin hatırına ${deal.price} ₺. Çocuklarım okulda, bilesin.`, en: `For your honest eyes: ${deal.price} ₺. I have children at school, you know.` };
  }
  events.emit('ui:subtitle', { speaker: MERCHANT.tr, text: deal.done ? { tr: 'Bu halı sana küstü. Git, öbür dükkândan muşamba al!', en: 'This carpet is not speaking to you any more. Go and buy lino next door!' } : { tr: 'Akşam oldu, hâlâ pazarlık ediyoruz. Yarın gel, baştan alalım.', en: 'It is evening and we are still bargaining. Come tomorrow and we start again.' }, seconds: 5 });
}

export default {
  id: 'carpet-shop',
  name: { tr: 'Halı dükkânı', en: 'Carpet shop' },
  size: { x: 8.4, y: 3.8, z: 10 },
  spawn: { position: [3.0, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'golden-horn', height: 32, headingDeg: 40 },
  plan,
  furniture,

  build(b) {
    // Carpets on the walls: one behind the other, up to the ceiling.
    const wall = (x: number, z: number, ry: number, w: number, l: number, k: number): void => {
      b.at({ x, y: H - 0.32, z, ry }, (c) => {
        c.mat('brass').at({ x: -w / 2 - 0.06, y: 0.03, z: -0.05, rz: -PI / 2 }, (q) => q.cylinder(0.014, w + 0.12, { segments: 7 }));
        // Hangs down: the pile looks into the room, the length runs to the floor.
        c.at({ z: -0.03, rx: -PI / 2 }, (q) => carpet(q, w, l, CARPETS[k]!));
      });
    };
    wall(W, -2.9, WEST, 1.7, 2.6, 1);
    wall(W, -0.9, WEST, 1.9, 2.9, 0);
    wall(W, 1.15, WEST, 1.8, 2.7, 3);
    wall(W, 3.3, WEST, 1.9, 2.8, 5);
    wall(E, -2.0, EAST, 1.7, 2.6, 6);
    wall(E, 0.0, EAST, 1.9, 2.8, 4);
    wall(E, 2.05, EAST, 1.7, 2.7, 2);
    wall(-2.75, S, SOUTH, 1.9, 2.8, 2);
    wall(-0.7, S, SOUTH, 1.8, 2.6, 0);

    // The one that is always out, and three that wait rolled up.
    b.at({ x: 0.3, z: -0.95, ry: 0.03 }, (c) => c.at(0, 0, 0, (q) => carpet(q, 1.7, 2.4, CARPETS[6]!)));
    for (const [i, s] of SHOWN.entries()) {
      b.node(`sheet.${i}`, [s.x, 0.012 + i * 0.012, s.z], (c) => c.at({ ry: s.ry }, (q) => carpet(q, s.w, s.l, CARPETS[s.pattern]!)));
      b.node(`roll.${i}`, [s.x, ROLL + i * 0.012, s.z], (c) => c.at({ ry: s.ry }, (q) => q.at({ rz: PI / 2, x: s.w / 2 }, (o) => roll(o, s.w, ROLL, CARPETS[s.pattern]!))));
    }
    // Piles and rolls along the walls.
    b.at({ x: W + 0.62, z: 0.95, ry: PI / 2 }, (c) => pile(c, 9, 0)).at({ x: W + 0.62, z: 2.45, ry: PI / 2 }, (c) => pile(c, 13, 2)).at({ x: E - 0.62, z: 2.2, ry: PI / 2 }, (c) => pile(c, 11, 4)).at({ x: E - 0.62, z: 0.55, ry: PI / 2 }, (c) => pile(c, 6, 1));
    for (let i = 0; i < 9; i++) b.at({ x: -3.65 + i * 0.29, z: S - 0.32 - (i % 2) * 0.2, rx: 0.06 }, (c) => roll(c, 1.7 + (i % 3) * 0.25, 0.11 + (i % 2) * 0.02, CARPETS[(i * 2) % 7]!));
    b.collideBox(2.8, 1.8, 0.6, { x: -2.5, z: S - 0.35 });
    b.at({ x: 2.2, z: S - 0.42 }, loom);
    // Low bench with cushions along the window, for tea and bargaining.
    b.at({ x: -1.0, z: N + 0.03, ry: PI }, (c) => {
      c.mat('wood-dark', TRIM).box(3.6, 0.24, 0.62, { z: -0.31, bevel: 0.01 }).mat('kilim').box(3.58, 0.16, 0.62, { y: 0.24, z: -0.32, round: 0.05 });
      for (let i = 0; i < 5; i++) c.at({ x: -1.44 + i * 0.72, y: 0.4, z: -0.1, rx: -0.2 }, (k) => k.mat('carpet', CARPETS[i]!.field).box(0.5, 0.3, 0.14, { round: 0.055 }).mat('carpet', CARPETS[i]!.line).box(0.2, 0.12, 0.012, { y: 0.09, z: -0.07 }));
      c.collideBox(3.6, 0.42, 0.64, { z: -0.32 });
    });
    b.sign('SULTAN HALI', 2.1, 0.34, { x: 2.2, y: 2.75, z: S - 0.03, background: '#6b1f1c', color: '#f0d48a', font: 'display', glow: 0.5 });
    // Glass lamps on chains, as in the bazaar.
    for (const [x, z] of [[-2.2, -2.6], [0.4, -2.2], [2.6, -2.4], [-1.9, 0.6], [1.4, 0.4], [-1.5, 3.2], [1.9, 3.0]] as const) b.at(x, H - 0.13, z, (c) => {
      c.mat('brass').cylinder(0.005, 0.55, { y: -0.55, segments: 5 }).lathe([[0.02, -0.55], [0.09, -0.62], [0.1, -0.65]], { segments: 14, caps: false }).lathe([[0.02, -0.94], [0.05, -0.9], [0.06, -0.87]], { segments: 12, caps: false }).mat('led-white', '#ffcf8a').lathe([[0.055, -0.88], [0.12, -0.79], [0.125, -0.72], [0.095, -0.64]], { segments: 16, caps: false });
      c.light([0, -1.0, 0], { color: '#ffd39a', intensity: 3.1, range: 5, when: 'always' });
    });

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 3.0, 0, N + 0.02, NORTH);
    f('cat', E - 0.62, 0.51, 0.55, 2.2);
    f('lamp-floor.window', 1.25, 0, N + 0.4);
    f('switch.window', 2.28, 1.3, N + 0.02, NORTH);
    f('daylight.left', -2, 1.8, N + 0.9);
    f('daylight.right', 0.6, 1.8, N + 0.9);
  },

  npcs: [
    { archetype: 'carpet-dealer', position: [1.75, 0.02, 0.75], yaw: 0.7, activity: 'talk' },
    { archetype: 'elder-woman', position: [2.2, 0.02, S - 1.04], yaw: PI, activity: 'sit' },
    { archetype: 'tourist', position: [-2.2, 0.02, N + 0.42], yaw: NORTH, activity: 'sit-tea' },
  ],

  live: (ctx, room) => {
    benches(ctx, room, [[-1.5, 0.41, N + 0.42, NORTH], [-0.8, 0.41, N + 0.42, NORTH], [0.1, 0.41, N + 0.42, NORTH]], 'cafe');
    const parts = SHOWN.map((s, i) => ({ s, sheet: room.model.node(`sheet.${i}`), roll: room.model.node(`roll.${i}`) })), out = SHOWN.map(() => 0);
    return {
      update(dt) {
        const shown = Number(room.state.shown ?? 0);
        parts.forEach(({ s, sheet, roll: tube }, i) => {
          if (!sheet || !tube) return;
          const goal = i < shown ? 1 : 0;
          out[i] = Math.abs(goal - out[i]!) < 0.002 ? goal : out[i]! + (goal - out[i]!) * Math.min(1, dt * 3.2);
          const k = out[i]!, left = Math.sqrt(1 - 0.94 * k), way = s.l * k;
          sheet.scale.z = Math.max(0.004, k);
          sheet.visible = k > 0.004;
          tube.scale.set(1, left, left);
          tube.position.set(s.x - Math.sin(s.ry) * way, ROLL * left + i * 0.012, s.z - Math.cos(s.ry) * way);
          tube.visible = k < 0.995 && (k > 0.004 || i === shown);
        });
      },
    };
  },

  interactables: (ctx, room) => [
    {
      id: 'show', position: { x: 0.9, y: 1.0, z: 0.2 }, radius: 1.7, prompt: () => (Number(room.state.shown ?? 0) < SHOWN.length ? { tr: '“Bir tane daha aç”', en: '“Show me another one”' } : { tr: '“Tamam, topla”', en: '“Fine, roll them up”' }),
      use: () => {
        const shown = Number(room.state.shown ?? 0), next = shown < SHOWN.length ? shown + 1 : 0, [x, y, z] = room.toWorld([0, 0.3, 0]);
        room.state.shown = next;
        ctx.services.tryGet('audio')?.play('body.cloth', { position: { x, y, z }, volume: 0.9, rate: 0.55 });
        if (next) ctx.events.emit('ui:subtitle', { speaker: MERCHANT.tr, text: PITCH[(next - 1) % PITCH.length]!, seconds: 5 });
      },
    },
    { id: 'haggle', position: { x: 1.75, y: 1.2, z: 0.9 }, radius: 1.3, priority: 1, facing: true, prompt: { tr: 'Pazarlık et', en: 'Haggle' }, detail: { tr: 'İlk fiyata kimse almaz', en: 'Nobody pays the first price' }, use: () => haggle(ctx, room) },
    {
      id: 'tea', position: { x: -0.4, y: 0.6, z: -3.35 }, radius: 1.2, prompt: { tr: 'Elma çayı iç', en: 'Accept some apple tea' }, enabled: () => !room.state.tea,
      use: () => {
        room.state.tea = true;
        ctx.services.tryGet('inventory')?.add('apple-tea');
        ctx.events.emit('ui:subtitle', { speaker: MERCHANT.tr, text: { tr: 'Çay ikramdır, içince halı almak zorunda değilsin. Ama ben üzülürüm.', en: 'The tea is on the house, you need not buy anything. I would be sad, though.' }, seconds: 5 });
      },
    },
  ],
} satisfies InteriorDef;
