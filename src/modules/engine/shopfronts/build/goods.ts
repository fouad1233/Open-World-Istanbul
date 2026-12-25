/** What the shopkeeper carries out in the morning: crates, sacks, racks, stools. */
import type { ColliderShape, MeshData, ModelBuilderApi, ModelSign, Vec3 } from '@contracts';
import { hash2 } from '@core/math/rng.ts';
import { buildModel } from '@kit/model/index.ts';
import { prop } from '@kit/props/index.ts';
import type { Shop } from '../street/assign.ts';
import type { Goods } from '../street/trades.ts';
import type { FrontMesh } from './mesh.ts';

type Draw = (b: ModelBuilderApi) => void;
interface Part { meshes: MeshData[]; signs: ModelSign[] }
const parts = new Map<string, Part>();
/** Metres of free street a shop needs in front of it to put something out. */
const PASSAGE = 5;

/** Built once per worker, then only copied. */
function model(id: string, draw: Draw, lod: 0 | 1 = 0): Part {
  let found = parts.get(id);
  if (!found) {
    const { nodes, signs } = buildModel(draw as never, { lod });
    parts.set(id, (found = { meshes: nodes.flatMap((n) => (n.meshes.solid ? [n.meshes.solid] : [])), signs }));
  }
  return found;
}

/** A prop of the kit, by default in few triangles. */
const kit = (id: string, lod: 0 | 1 = 1, seed = 1): Part => model(`${id}.${lod}.${seed}`, (b) => prop(id).build(b, { seed }), lod);

const FRUIT: ReadonlyArray<readonly [name: string, color: string, radius: number, long?: number]> = [
  ['tomato', '#d3311f', 0.045], ['lemon', '#f2cf2e', 0.042, 1.3], ['orange', '#f08a1c', 0.05], ['aubergine', '#33193f', 0.042, 2.4], ['green-apple', '#8fbf3a', 0.047], ['pepper', '#3f8a2b', 0.035, 2.4], ['pomegranate', '#b02a3a', 0.055], ['potato', '#b8935a', 0.048, 1.4],
  ['cucumber', '#3a6d2a', 0.032, 3], ['red-apple', '#a81e24', 0.047], ['mandarin', '#f59a23', 0.04], ['onion', '#c98a4a', 0.05],
];

/** Wooden crate with a heap of round things. */
function crate(b: ModelBuilderApi, [, color, radius, long = 1]: (typeof FRUIT)[number]): void {
  b.mat('wood-light', '#c9a878').box(0.5, 0.16, 0.34, { skip: 'tb' });
  b.mat('food', color).box(0.47, 0.13, 0.31, { skip: 'b' });
  const nx = Math.max(2, Math.floor(0.46 / (radius * 2.05))), nz = Math.max(2, Math.floor(0.3 / (radius * 2.05 * long)));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const w = b.random();
    b.at({ x: ((i + 0.5) / nx - 0.5) * 0.46, y: 0.115 + 0.05 * Math.cos(((i + 0.5) / nx - 0.5) * 3) * Math.cos(((j + 0.5) / nz - 0.5) * 3), z: ((j + 0.5) / nz - 0.5) * 0.31 }, (c) => {
      c.mat('food', w < 0.5 ? color : tone(color, 0.86 + w * 0.26));
      if (long < 2) c.dome(radius, { segments: 6 });
      else c.at({ y: radius * 0.4, z: radius * long * 0.9, rx: -Math.PI / 2 }, (d) => d.cylinder(radius, radius * long * 1.8, { segments: 6, top: radius * 0.6 }));
    });
  }
}

const tone = (hex: string, k: number): string => `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`;

/** Two steps for crates, with green cloth in front. */
const bench: Draw = (b) => {
  b.mat('fabric', '#2c6b3a').box(1.6, 0.42, 0.4, { z: -0.2, skip: 'b' }).box(1.6, 0.72, 0.4, { z: 0.2, skip: 'b' });
};
const shelf: Draw = (b) => {
  const { steel, colors } = { steel: '#b9bcc0', colors: ['#1b1b1d', '#7a4a2a', '#f0eee8', '#b3202a', '#28406e', '#c9a36a'] };
  for (let row = 0; row < 3; row++) {
    b.mat('metal-painted', steel).box(1.3, 0.02, 0.3, { y: 0.2 + row * 0.3, z: -0.12 + row * 0.14 });
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.at({ x: -0.54 + i * 0.216 + s * 0.045, y: 0.22 + row * 0.3, z: -0.12 + row * 0.14 }, (c) => c.mat('leather', colors[(i * 5 + row * 3) % 6]!).box(0.075, 0.045, 0.25).box(0.075, 0.05, 0.11, { y: 0.045, z: 0.07 }));
  }
  for (const x of [-0.64, 0.64]) b.mat('metal-painted', steel).box(0.025, 0.95, 0.03, { x, z: 0.2 });
};
const freezer: Draw = (b) => {
  b.mat('plastic', '#f4f5f6').box(1.25, 0.86, 0.62, { bevel: 0.03 }).mat('plastic', '#1b6fc2').box(1.26, 0.3, 0.02, { y: 0.3, z: -0.315 }).mat('glass-dark').box(1.12, 0.03, 0.5, { y: 0.86 });
};
const tyres: Draw = (b) => {
  for (let i = 0; i < 5; i++) b.at({ x: (b.random() - 0.5) * 0.05, y: i * 0.2, z: (b.random() - 0.5) * 0.05 }, (c) => c.mat('rubber', '#1a1a1b').cylinder(0.32, 0.19, { segments: 14 }).mat('black').cylinder(0.19, 0.195, { segments: 10 }));
};
const brooms: Draw = (b) => {
  const colors = ['#c8281e', '#1f6fb5', '#2f8a3f', '#e8b81c', '#d8d8d8'];
  b.mat('plastic', '#2a62a8').cylinder(0.17, 0.42, { top: 0.21, segments: 12 });
  for (let i = 0; i < 7; i++) b.at({ x: Math.cos(i * 2.4) * 0.1, y: 0.1, z: Math.sin(i * 2.4) * 0.1, rx: Math.sin(i * 2.4) * 0.1, rz: -Math.cos(i * 2.4) * 0.1 }, (c) => c.mat('wood-light').box(0.022, 1.15, 0.022).mat('plastic', colors[i % 5]!).box(0.24, 0.1, 0.05, { y: 1.15 }));
  for (let i = 0; i < 4; i++) b.at({ x: 0.5, y: i * 0.09 }, (c) => c.mat('plastic', colors[(i * 2 + 1) % 5]!).cylinder(0.13, 0.26, { top: 0.17, segments: 10 }));
};
const rail: Draw = (b) => {
  const colors = ['#20242c', '#8a2230', '#d9d4c7', '#365a7c', '#c78a3a', '#4c5b43', '#e7e7e4', '#6e4a6e'];
  b.mat('chrome').box(1.3, 0.025, 0.025, { y: 1.5 });
  for (const x of [-0.64, 0.64]) b.mat('chrome').box(0.025, 1.5, 0.025, { x }).box(0.03, 0.03, 0.5, { x });
  for (let i = 0; i < 15; i++) b.at({ x: -0.56 + i * 0.08, y: 0.55 + b.random() * 0.2, ry: (b.random() - 0.5) * 0.3 }, (c) => c.mat('fabric', colors[Math.floor(b.random() * 8)]!).box(0.045, 0.72, 0.36, { skip: 'b' }).box(0.03, 0.12, 0.2, { y: 0.72, skip: 'b' }));
};
const trays: Draw = (b) => {
  // Round red trays with fish on ice, tilted to the customer.
  b.mat('wood-painted', '#2f6f9a').box(1.7, 0.6, 0.7, { skip: 'b' });
  for (let i = 0; i < 4; i++) b.at({ x: i % 2 ? 0.42 : -0.42, y: 0.63 + (i > 1 ? 0.12 : 0), z: i > 1 ? 0.2 : -0.18, rx: -0.3 }, (c) => {
    c.mat('plastic', '#c5201c').cylinder(0.36, 0.035, { segments: 18 }).mat('plastic', '#e9f1f4').cylinder(0.33, 0.045, { segments: 14 });
    for (let k = 0; k < 16; k++) c.at({ x: -0.22 + (k % 8) * 0.063, y: 0.05, z: k > 7 ? 0.12 : -0.11, ry: 0.15 }, (f) => f.mat('steel', ['#9fb2be', '#c98a76', '#8094a4', '#b9c3c8'][i]!).box(0.04, 0.03, 0.21, { skip: 'b' }));
  });
};

interface Item { part: Part; u: number; d: number; turn?: number; lift?: number; scale?: number }

function pile(kind: Goods, shop: Shop, r: (k: number) => number): { items: Item[]; body?: readonly [width: number, height: number, depth: number, d: number, u: number] } {
  const away = shop.door > 0 ? -1 : 1, half = shop.slot.width / 2, mid = away * Math.max(0.3, half - 0.95), items: Item[] = [], put = (part: Part, u: number, d: number, turn = 0, lift = 0, scale = 1): void => void items.push({ part, u, d, turn, lift, scale });
  switch (kind) {
    case 'fruit': {
      put(model('bench', bench), mid, 0.6);
      for (let i = 0; i < 6; i++) {
        const f = FRUIT[Math.floor(r(60 + i) * FRUIT.length)]!;
        put(model(`crate.${f[0]}`, (b) => crate(b, f)), mid + ((i % 3) - 1) * 0.53, i < 3 ? 0.8 : 0.4, 0, i < 3 ? 0.42 : 0.72);
      }
      for (let i = 0; i < 2; i++) put(kit(['crate-lettuce', 'crate-bananas', 'crate-parsley', 'crate-grapes'][Math.floor(r(70 + i) * 4)]!, 0), mid + (i ? 0.45 : -0.35), 1.12, 0, 0);
      return { items, body: [1.6, 0.8, 0.8, 0.6, mid] };
    }
    case 'sacks': {
      const ids = ['sack-red-pepper-flakes', 'sack-turmeric', 'sack-sumac', 'sack-mint', 'sack-bulgur', 'sack-lentils', 'sack-hazelnuts'];
      for (let i = 0; i < 5; i++) put(kit(ids[(i * 3 + Math.floor(r(61) * 7)) % 7]!, 0), mid + (i - 2) * 0.4, 0.45 + (i % 2) * 0.12, r(62 + i));
      return { items, body: [2, 0.6, 0.5, 0.5, mid] };
    }
    case 'market':
      if (r(63) < 0.6) put(model('freezer', freezer), mid, 0.42);
      put(kit(r(64) < 0.5 ? 'water-bottles' : 'soda-crates'), mid + away * (r(63) < 0.6 ? -1.05 : 0), 0.4);
      return { items, body: r(63) < 0.6 ? [1.25, 0.9, 0.62, 0.42, mid] : undefined };
    case 'shoes': put(model('shoes', shelf), mid, 0.4); return { items, body: [1.3, 0.9, 0.5, 0.4, mid] };
    case 'clothes': if (r(65) < 0.45) put(model('rail', rail), mid, 0.5); return { items };
    case 'carpets': put(kit(r(66) < 0.5 ? 'carpet-stack' : 'bazaar-carpet-rolls', 0), mid, 0.6); return { items, body: [1.4, 0.6, 0.8, 0.6, mid] };
    case 'souvenirs': put(kit(r(67) < 0.5 ? 'postcard-rack' : 'evil-eye-board'), mid, 0.5); return { items };
    case 'flowers': for (let i = 0; i < 6; i++) put(kit('flower-bucket', 0, 1 + (i % 4)), mid + ((i % 3) - 1) * 0.5, 0.4 + (i > 2 ? 0.45 : 0), 0, 0, 1.15); return { items, body: [1.7, 0.6, 0.8, 0.6, mid] };
    case 'hardware': put(model('brooms', brooms), mid, 0.4); if (r(68) < 0.5) put(kit('gas-bottle'), mid + away * -0.55, 0.35); return { items };
    case 'books': put(kit('bookseller-table'), mid, 0.7); return { items, body: [1.4, 0.8, 0.7, 0.7, mid] };
    case 'stools':
      if (!shop.terrace) for (const [u, d] of [[mid, 0.85]] as const) {
        put(kit('tea-house-tray-table'), u, d);
        for (let i = 0; i < 4; i++) put(kit('tea-stool'), u + Math.cos(i * 1.57 + 0.5) * 0.55, d + Math.sin(i * 1.57 + 0.5) * 0.5, i);
      }
      return { items };
    case 'menu': if (!shop.terrace) put(kit(r(69) < 0.5 ? 'chalk-board' : 'menu-stand', 0), mid, 0.75, (r(68) - 0.5) * 0.6); return { items };
    case 'tyres': put(model('tyres', tyres), mid, 0.5); put(model('tyres', tyres), mid + away * -0.68, 0.45); return { items, body: [1.4, 1, 0.64, 0.5, mid] };
    case 'fish': put(model('trays', trays), mid, 0.55); return { items, body: [1.7, 0.75, 0.7, 0.55, mid] };
    default: return { items };
  }
}

/** `ground(u, d)` = height of a pavement one can put things on, or null; `free` = metres to the house across. */
export function putGoods(mesh: FrontMesh, bodies: ColliderShape[], signs: ModelSign[], shop: Shop, free: number, ground: (u: number, d: number) => number | null): void {
  const kind = shop.look.goods;
  if (!kind || kind === 'nothing' || shop.trade === 'vacant' || free < PASSAGE) return;
  const { items, body } = pile(kind, shop, (k) => hash2(shop.seed, k, 97));
  if (!items.length || items.some((i) => ground(i.u, i.d + 0.35) === null)) return;
  mesh.at(shop.slot);
  // One level for a whole pile, otherwise crates leave their bench on a slope.
  const y = Math.min(...items.map((i) => ground(i.u, i.d)!));
  for (const { part, u, d, turn = 0, lift = 0, scale = 1 } of items) {
    for (const m of part.meshes) mesh.stamp(m, u, d, y + lift, turn, scale);
    // Price tags and the menu of the day.
    for (const sign of part.signs) signs.push({ ...sign, corners: sign.corners.map((c) => mesh.stamped(c, u, d, y + lift, turn, scale)) as [Vec3, Vec3, Vec3, Vec3] });
  }
  if (!body) return;
  const [w, h, depth, d, u] = body, [x, , z] = mesh.point(u, 0, d);
  bodies.push({ shape: 'box', center: [x, y + h / 2, z], halfExtents: [w / 2, h / 2, depth / 2], rotation: [0, shop.slot.yaw, 0] });
}
