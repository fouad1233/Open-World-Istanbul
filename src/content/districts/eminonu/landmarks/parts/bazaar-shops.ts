import type { ModelBuilderApi } from '@contracts';

/** What the 66 shops of the Spice Bazaar sell; every kind is one instanced part. */
export const TRADES = ['spice', 'sweets', 'lamps', 'cloth', 'herbs'] as const;
export type Trade = (typeof TRADES)[number];

const SPICES = ['#c8281e', '#e0a01c', '#7d2616', '#d8c07a', '#5f6f2a', '#b5521b', '#efe3c2', '#8b3a62', '#3f2c20', '#d56a1e', '#9aa04a', '#e8c64a'];
const SWEETS = ['#e9b7c0', '#f3ead6', '#b7c98a', '#d98a3c', '#c94f5c', '#f0d890', '#8c5a34'];
const GLASS = ['#d8432f', '#2f6fae', '#e2a52c', '#2f8f6d', '#8f3f8f', '#e07a2c', '#3fb0b8'];
/** Lit from inside, so darker than the glass itself. */
const LAMP_GLASS = ['#4e120c', '#0e2348', '#5c380c', '#0c3828', '#331644', '#5c240e', '#0c4049'];
const CLOTH = ['#a5283a', '#24507a', '#d9a441', '#2f7a6a', '#7a3f7a', '#e2d3b4', '#c2622d'];
const HERBS = ['#8a7a4a', '#c9b48c', '#6f7f4f', '#a85f42', '#7a5a3a'];
/** Height and middle of the two steps of the outer stalls. */
export const STEPS = [[0.34, 0], [0.7, 0.46]] as const;
/** Metres between two sacks along the inner counters, twelve in a row, and the two rows up its slope. */
export const COLUMN = 0.355, COUNTER_ROWS = [0.28, 0.8] as const;
/** The sloping top of the inner counters. */
export const COUNTER = { y: 0.67, z: -0.28, rx: -0.42 } as const;
const pick = (list: readonly string[], i: number): string => list[((i * 11) % list.length + list.length) % list.length]!;

/**
 * Shop towards the vaulted street: front in the plane z = 0 looking to −Z, room behind it 4 m deep. `w` = bay from pier to pier.
 * The arch is part of the wall of the street; the goods stand on a sloping counter in front of the seller.
 */
export function innerShop(b: ModelBuilderApi, w: number, trade: Trade): void {
  const open = w - 0.9, cream = '#eadfc6';
  b.mat('plaster', cream).arch(open, 4.7, 0.55, { z: 0.28, shape: 'pointed', pier: 0.45, top: 0.9 });
  b.mat('marble', '#d9d0c0').box(0.96, 0.9, 0.06, { x: w / 2 - 0.02, z: -0.03 }).box(w, 0.16, 0.16, { y: 5.45, z: -0.08 });
  b.mat('plaster', '#b4553a').box(w, 0.1, 0.03, { y: 5.2, z: -0.015 });
  // Room: floor, back with shelves, sides, ceiling.
  b.mat('wood-dark').box(open + 0.5, 0.14, 3.6, { z: 2.3 }).box(open + 0.5, 4.7, 0.08, { z: 4.05, skip: 'bktlr' });
  b.mat('wood-dark', '#6b4a30').box(0.08, 4.7, 3.6, { x: open / 2 + 0.25, z: 2.3, skip: 'tbfk' }).box(0.08, 4.7, 3.6, { x: -open / 2 - 0.25, z: 2.3, skip: 'tbfk' });
  b.mat('plaster', '#e2cfa4').box(open + 0.5, 0.06, 3.6, { y: 4.72, z: 2.3 });
  const colors = trade === 'sweets' ? SWEETS : trade === 'lamps' ? GLASS : trade === 'cloth' ? CLOTH : SPICES;
  for (let r = 0; r < 3; r++) {
    b.mat('wood-light', '#a87b4c').box(open, 0.05, 0.4, { y: 1.15 + r * 0.8, z: 3.8, skip: 'klr' });
    for (let i = 0; i < 6; i++) b.mat(trade === 'cloth' ? 'fabric' : 'plastic', pick(colors, i + r * 3)).box(open / 6 - 0.12, 0.42 + ((i * 5 + r) % 3) * 0.07, 0.26, { x: (i - 2.5) * (open / 6), y: 1.2 + r * 0.8, z: 3.74, skip: 'kblr' });
  }
  // Goods along both side walls: what one sees when walking down the street.
  for (const s of [1, -1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) {
    b.mat(trade === 'cloth' ? 'fabric' : trade === 'lamps' ? 'iznik' : 'plastic', trade === 'lamps' ? undefined : pick(colors, i * 2 + r + (s > 0 ? 1 : 0)));
    b.box(0.3, 0.5, 0.95, { x: s * (open / 2 + 0.06), y: 0.95 + r * 0.78, z: 1.2 + i * 1.02, skip: s > 0 ? 'brfk' : 'blfk' });
  }
  // Counter that leans to the customer.
  b.mat('wood-dark', '#7a5232').box(open - 0.7, 0.62, 0.95, { x: 0.35, z: 0.2 });
  b.mat('brass').box(open - 0.66, 0.05, 0.05, { x: 0.35, y: 0.62, z: -0.29 });
  b.at({ x: 0.35, y: 0.62, z: -0.28, rx: -0.42 }, () => {
    b.mat('wood-light', '#8f6238').box(open - 0.7, 0.05, 1.1, { z: 0.55 });
    // Coarse goods in the places of the fine ones, which come near the player and enclose them.
    for (let i = 0; i < 24; i++) {
      const x = ((i % 12) - 5.5) * COLUMN, z = COUNTER_ROWS[Math.floor(i / 12)]!;
      if (trade === 'spice' || trade === 'herbs') b.mat('sand', pick(SPICES, i)).lathe([[0.14, 0.05], [0, 0.28]], { x, z, segments: 5, caps: false });
      else if (trade === 'lamps') b.mat('iznik').lathe([[0.05, 0.05], [0.12, 0.12]], { x, z, segments: 5, caps: false });
      else b.mat(trade === 'cloth' ? 'fabric' : 'plaster', pick(colors, i)).box(0.24, trade === 'cloth' ? 0.16 : 0.1, 0.3, { x, y: 0.05, z, skip: 'bklr' });
    }
  });
  hanging(b, trade, open);
  for (const x of [-1.5, 0, 1.5]) b.mat('lamp').box(0.12, 0.1, 0.12, { x, y: 3.3, z: 0.1, skip: 't' });
  b.mat('iron-black').box(open, 0.05, 0.05, { y: 3.42, z: 0.1 });
}

function hanging(b: ModelBuilderApi, trade: Trade, open: number): void {
  if (trade === 'lamps') {
    for (let i = 0; i < 9; i++) {
      const x = -open / 2 + 0.5 + (i % 5) * (open - 1) / 4, y = 2.45 + ((i * 5) % 4) * 0.3 + (i > 4 ? 0.35 : 0), z = -0.15 + (i > 4 ? 0.5 : 0);
      b.mat('iron-black').cylinder(0.008, 4.2 - y, { x, y, z, segments: 3 });
      b.mat('led-white', pick(LAMP_GLASS, i)).sphere(0.13 + (i % 3) * 0.03, { x, y: y - 0.05, z, segments: 7 });
      b.mat('brass').cone(0.06, 0.12, { x, y: y + 0.08, z, segments: 5 });
    }
    return;
  }
  // Strings of dried peppers and aubergines, or shawls, beside the opening.
  for (let i = 0; i < 6; i++) {
    const x = (i < 3 ? -1 : 1) * (open / 2 - 0.12 - (i % 3) * 0.22), long = 0.9 + ((i * 3) % 4) * 0.12;
    if (trade === 'cloth') b.mat('fabric', pick(CLOTH, i)).box(0.18, long + 0.4, 0.05, { x, y: 3.35 - long - 0.4, z: -0.02 });
    else b.mat('leather', trade === 'sweets' ? '#8a5a2c' : i % 2 ? '#a3221a' : '#4a2233').lathe([[0, 0], [0.055, long * 0.14], [0.035, long * 0.36], [0.06, long * 0.6], [0.03, long * 0.84], [0, long]], { x, y: 3.36 - long, z: 0.02, segments: 5, caps: false });
  }
}

/** Small shop on the outside of the bazaar: front at z = 0 looking to −Z, 4.8 m deep, awning over the pavement. */
export function outerShop(b: ModelBuilderApi, w: number, kind: number): void {
  const h = 4.1, awning = ['#a3312a', '#2f5f4a', '#c9a24a'][kind % 3]!, open = w - 0.8;
  b.mat('plaster-worn', '#d8c9a8').box(0.8, h, 4.7, { x: w / 2, z: 2.4, skip: 'b' }).box(w, h - 3.1, 4.7, { y: 3.1, z: 2.4 });
  b.mat('ashlar-rough', '#a99f8b').box(w, 1.6, 4.7, { y: -1.6, z: 2.4, skip: 'b' });
  b.mat(b.lod ? 'glass-dark' : 'wood-dark').box(open, 3.1, 0.1, { z: b.lod ? 0.6 : 3.2, skip: 'bk' });
  b.mat('lead').quad([w / 2, h - 0.02, -0.25], [-w / 2, h - 0.02, -0.25], [-w / 2, h + 1, 4.9], [w / 2, h + 1, 4.9]);
  b.mat('canvas-awning', awning).at({ y: 3.15, z: -0.02 }, () => void b.quad([w / 2 - 0.3, -0.55, -1.7], [-w / 2 + 0.3, -0.55, -1.7], [-w / 2 + 0.3, 0, 0], [w / 2 - 0.3, 0, 0])
    .quad([-w / 2 + 0.3, -0.57, -1.7], [w / 2 - 0.3, -0.57, -1.7], [w / 2 - 0.3, -0.02, 0], [-w / 2 + 0.3, -0.02, 0]).box(w - 0.6, 0.24, 0.03, { y: -0.78, z: -1.7 }));
  if (!b.detail) return;
  // Lit room with full shelves; what stands in front of it is coarse here and gets its fine shape near the player (`stall-goods.ts`).
  const room = 1.5, list = kind % 3 === 0 ? SPICES : kind % 3 === 1 ? HERBS : CLOTH;
  b.mat('led-white', '#6a5540').box(open, 3.05, 0.02, { z: room, skip: 'tblrk' }).mat('led-white', '#e8c48c').box(open - 0.6, 0.04, 0.06, { y: 2.98, z: 0.9, skip: 'tlr' });
  for (let r = 0; r < 3; r++) {
    b.mat('wood-light', '#8a623c').box(open, 0.04, 0.3, { y: 1.12 + r * 0.6, z: room - 0.16, skip: 'klr' });
    for (let i = 0; i < 7; i++) b.mat(kind % 3 === 2 ? 'fabric' : 'plastic', pick(list, i * 3 + r)).box(open / 7 - 0.2, 0.3 + ((i * 5 + r) % 3) * 0.07, 0.2, { x: (i - 3) * (open / 7), y: 1.16 + r * 0.6, z: room - 0.14, skip: 'tbklr' });
  }
  const n = Math.floor(open / 1.2);
  for (let r = 0; r < 2; r++) {
    const [y, z] = STEPS[r]!;
    b.mat('wood-light', '#9c7244').box(open - 0.05, 0.05, 0.46, { y: y - 0.05, z, skip: 'k' }).mat('wood-dark').box(open - 0.05, r ? 0.32 : y - 0.05, 0.03, { y: r ? STEPS[0]![0] : 0, z: z - 0.18, skip: 'tbklr' });
    for (let i = 0; i < n * 3; i++) {
      const x = ((i % 3) - 1) * 0.385 + (Math.floor(i / 3) - (n - 1) / 2) * (open / n);
      if (kind % 3 === 2) b.mat('fabric', pick(CLOTH, i + r)).box(0.2, 0.22, 0.18, { x, y, z, skip: 'bk' });
      else b.mat(kind % 3 ? 'food' : 'fabric', kind % 3 ? '#b5694a' : '#c4ad80').lathe([[0.1, 0], [0.125, 0.19]], { x, y, z, segments: 5, caps: false }).mat(kind % 3 ? 'hedge' : 'sand', kind % 3 ? '#4a7a34' : pick(SPICES, i + r * 2)).lathe([[0.13, 0.19], [0, 0.38]], { x, y, z, segments: 5, caps: false });
    }
  }
}
