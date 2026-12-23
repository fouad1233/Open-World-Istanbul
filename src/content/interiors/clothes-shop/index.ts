import type { GameContext, InteriorDef, InteriorRoom } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';
import { billOf } from './bill.ts';
import { cabins, foldTable, mannequin, rail, shoes, till } from './parts.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.3, W = -3.75, E = 3.75, N = -4.6, S = 4.6;
const WALL = '#e6ddcf', TRIM = '#f6f1e6';

const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'parquet', tint: '#b58c5c', h: H, ceiling: { mat: 'stucco-white', tint: '#f6f1e6' } }],
  walls: [
    { from: [E, N], to: [W, N], h: H, tint: WALL, trim: TRIM, openings: [{ x: 3.75, w: 0.96, h: 2.12, fit: 'hole' }, { x: 1.6, y: 0.35, w: 2.5, h: 2.3, fit: 'pane', frame: '#26282c' }, { x: 5.9, y: 0.35, w: 2.5, h: 2.3, fit: 'pane', frame: '#26282c' }] },
    { from: [W, N], to: [W, S], h: H, tint: WALL, trim: TRIM },
    { from: [W, S], to: [E, S], h: H, mat: 'brick-old', tint: '#a86f57', trim: TRIM },
    { from: [E, S], to: [E, N], h: H, tint: WALL, trim: TRIM },
  ],
};

const furniture: Furnishing[] = [
  { kind: 'rug', at: [0, 1.15], w: 2.2, d: 1.5, color: '#4d5b63', color2: '#d9cfb8' },
  { kind: 'mirror', at: [W + 0.02, 0.75, 3.15], yaw: WEST, w: 0.85, h: 1.5 },
  { kind: 'armchair', at: [-1.35, S - 0.12], yaw: SOUTH, color: '#59683a' },
  { kind: 'plant', at: [-0.55, S - 0.4], h: 1.4 },
];

/** What is worn and not paid; the cabin lets the player try everything. */
class Fitting {
  readonly #ctx: GameContext;
  readonly #room: InteriorRoom;
  #paid;

  constructor(ctx: GameContext, room: InteriorRoom) {
    this.#ctx = ctx;
    this.#room = room;
    this.#paid = structuredClone(ctx.services.tryGet('player')?.character.look);
  }

  get bill(): ReturnType<typeof billOf> {
    const worn = this.#ctx.services.tryGet('player')?.character.look;
    return this.#paid && worn ? billOf(this.#paid, worn) : { total: 0, text: { tr: '', en: '' } };
  }

  /** False when the money is not enough. */
  pay(): boolean {
    const { total } = this.bill, { services } = this.#ctx, economy = services.tryGet('economy');
    if (total && economy && !economy.spend(total, 'buy:clothes')) return false;
    this.#paid = structuredClone(services.tryGet('player')?.character.look);
    return true;
  }

  /** At the door: pay, or everything goes back on its hanger. */
  leave(): void {
    const { total } = this.bill, { services, events } = this.#ctx, player = services.tryGet('player');
    if (!total || !player || !this.#paid) return;
    const own = { ...player.character.look, top: this.#paid.top, bottom: this.#paid.bottom, shoes: this.#paid.shoes, hat: this.#paid.hat };
    if (this.pay()) return events.emit('ui:toast', { text: { tr: `Yeni kıyafetlerin: ${total} ₺. Güle güle giy!`, en: `Your new clothes: ${total} ₺. Wear them well!` } });
    player.character.setLook(own);
    this.#room.dressed?.(own);
    events.emit('ui:toast', { text: { tr: 'Paran yetmedi, kıyafetler askıya döndü', en: 'Not enough money, the clothes went back on the rack' } });
  }
}

export default {
  id: 'clothes-shop',
  name: { tr: 'Giyim mağazası', en: 'Clothes shop' },
  size: { x: 8.1, y: 3.6, z: 9.8 },
  spawn: { position: [0, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'street', height: 1.5, headingDeg: 250 },
  plan,
  furniture,

  build(b) {
    // Shop windows with figures on a step.
    for (const s of [-1, 1]) {
      b.mat('wood-light', '#c2a071').box(2.4, 0.3, 0.95, { x: s * 2.35, z: N + 0.5, bevel: 0.006 }).collideBox(2.4, 1.2, 0.95, { x: s * 2.35, z: N + 0.5 });
      b.at({ x: s * 2.8, y: 0.3, z: N + 0.5, ry: 0.2 * s }, (c) => mannequin(c, s > 0 ? '#8a2f2b' : '#1f2a3a', s > 0 ? '#26282c' : '#7a7f86', false));
      b.at({ x: s * 1.9, y: 0.3, z: N + 0.5, ry: -0.25 * s }, (c) => mannequin(c, s > 0 ? '#d2a13c' : '#2f6a67', s > 0 ? '#d2a13c' : '#2f6a67', true));
      b.at(s * 2.35, 0.3, N + 0.72, (c) => shoes(c, s > 0 ? '#5a3a25' : '#e8e6e0'));
    }
    b.at({ x: W + 0.32, z: -1.45, ry: WEST }, (c) => rail(c, 2.7, ['coat', 'coat', 'shirt'], 0));
    b.at({ x: W + 0.32, z: 1.35, ry: WEST }, (c) => rail(c, 2.1, ['shirt', 'trousers'], 4));
    b.at({ x: E - 0.32, z: -1.45, ry: EAST }, (c) => rail(c, 2.7, ['dress', 'dress', 'coat'], 3));
    b.at(-0.95, 0, -1.2, foldTable).at(1.15, 0, -1.25, foldTable);
    b.at({ x: 2.3, z: S - 0.03 }, cabins);
    b.at({ x: E - 1.35, z: 1.35, ry: EAST }, till);
    // Shoe wall over the second rail.
    for (const y of [1.85, 2.2, 2.55]) b.at({ x: W + 0.01, y, z: 0.0, ry: WEST }, (c) => {
      c.mat('wood-light', '#c2a071').box(4.6, 0.028, 0.32, { z: -0.16, bevel: 0.004 });
      for (let i = 0; i < 13; i++) c.at({ x: -2.1 + i * 0.35, y: 0.028, z: -0.16, ry: 0.25 }, (k) => shoes(k, ['#1c1a19', '#5a3a25', '#e8e6e0', '#9c2f2a', '#2e4a6e', '#8c6a45'][(i + Math.round(y * 3)) % 6]!));
    });
    // Folded shirts in pigeon holes behind the till.
    b.at({ x: E - 0.01, y: 1.95, z: 1.3, ry: EAST }, (c) => {
      c.mat('wood-light', '#c2a071').box(2.2, 0.9, 0.012, { z: -0.006 });
      for (let i = 0; i <= 5; i++) c.box(0.02, 0.9, 0.3, { x: -1.09 + i * 0.436, z: -0.15 });
      for (let r = 0; r <= 3; r++) c.box(2.2, 0.02, 0.3, { y: r * 0.293, z: -0.15 });
      for (let i = 0; i < 15; i++) for (let k = 0; k < 5; k++) c.mat('fabric', ['#e9e4d8', '#3e6ea0', '#d8c3b0', '#7a7f86', '#c4633a'][(i + Math.floor(k / 3)) % 5]!).box(0.32, 0.03, 0.24, { x: -0.872 + (i % 5) * 0.436, y: 0.022 + Math.floor(i / 5) * 0.293 + k * 0.034, z: -0.15, bevel: 0.008 });
    });
    b.sign('MODA HAN', 2.6, 0.46, { x: -1.75, y: 2.45, z: S - 0.03, background: '#26282c', color: '#f0d9a8', font: 'display', glow: 0.6 });
    b.sign('SOYUNMA KABİNİ', 1.5, 0.2, { x: 2.3, y: 2.45, z: S - 1.24, background: '#7a2f34', color: '#ffffff', font: 'sans', glow: 0.5 });
    // Track lights on black rails.
    for (const x of [-1.9, 1.9]) {
      b.mat('iron-black').box(0.035, 0.03, 7, { x, y: H - 0.09, z: -0.4 });
      for (let i = 0; i < 6; i++) b.at({ x, y: H - 0.12, z: -3.4 + i * 1.2, rx: i % 2 ? 0.4 : -0.3, rz: x > 0 ? 0.5 : -0.5 }, (c) => c.mat('iron-black').cylinder(0.045, 0.15, { y: -0.17, segments: 12 }).mat('led-white', '#ffeccb').cylinder(0.038, 0.006, { y: -0.174, segments: 12 }));
      for (const z of [-3.1, -0.7, 1.9]) b.light([x, H - 0.4, z], { color: '#ffe8cc', intensity: 4.2, range: 6, when: 'always' });
    }

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 0, 0, N + 0.02, NORTH);
    // The mirror in the open cabin opens the clothes panel.
    f('mirror', 2.875, 0, S - 0.06, SOUTH);
    f('seat.chair', -1.35, 0.5, S - 0.6, SOUTH);
    f('lamp-floor.corner', -2.3, 0, S - 0.05);
    f('switch.corner', 0.72, 1.3, N + 0.02, NORTH);
    f('daylight.left', -2.2, 1.7, N + 1.2);
    f('daylight.right', 2.2, 1.7, N + 1.2);
  },

  npcs: [
    { archetype: 'shopkeeper', position: [E - 0.7, 0.02, 1.35], yaw: EAST, activity: 'sell' },
    { archetype: 'student', position: [-2.35, 0.02, -0.9], yaw: PI / 2, activity: 'idle' },
  ],

  live: (ctx, room) => {
    const fitting = new Fitting(ctx, room);
    const [x, y, z] = room.toWorld([E - 1.8, 1.1, 1.35]);
    const off = ctx.services.tryGet('interaction')?.add({
      id: 'clothes-shop/pay', position: { x, y, z }, radius: 1.4, priority: 1, enabled: () => fitting.bill.total > 0,
      prompt: { tr: 'Kasada öde', en: 'Pay at the till' }, detail: () => ({ tr: `${fitting.bill.text.tr}: ${fitting.bill.total} ₺`, en: `${fitting.bill.text.en}: ${fitting.bill.total} ₺` }),
      use: () => {
        const text = fitting.pay() ? { tr: 'Üstüne dikilmiş gibi! Güle güle giy.', en: 'As if it were made for you! Wear it well.' } : { tr: 'Kartın çekmedi canım. Taksit de yapıyoruz ama bugün değil.', en: 'Your card was declined, dear. We do offer instalments, but not today.' };
        ctx.events.emit('ui:subtitle', { speaker: 'Satıcı Gizem', text, seconds: 4 });
      },
    });
    if (off) room.own(off);
    return { dispose: () => fitting.leave() };
  },

  interactables: (ctx) => [{
    id: 'advice', position: { x: E - 1.8, y: 1.1, z: 1.35 }, radius: 1.3, prompt: { tr: 'Satıcıyla konuş', en: 'Talk to the assistant' },
    use: () => ctx.events.emit('ui:subtitle', { speaker: 'Satıcı Gizem', text: { tr: 'Beğendiğini kabinde dene, perde açık. Bordo sana çok yakışır, demedi deme.', en: 'Try on whatever you like, the cabin is open. Burgundy would suit you, mark my words.' }, seconds: 5 }),
  }],
} satisfies InteriorDef;
