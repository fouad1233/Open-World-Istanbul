import type { TileData } from '@contracts';
import { hash2 } from '@core/math/rng.ts';
import { THEMES } from '../street/trades.ts';
import { HOUR_CARDS } from '../paint/themes.ts';
import type { Shop } from '../street/assign.ts';
import { groundHeight } from './ground.ts';
import { layoutOf } from './layout.ts';

/** Numbers per front: six vec4 `f0` to `f5`. */
export const FRONT_STRIDE = 24;
export const FRONT_FLAG = { open: 1, glazed: 2, vacant: 4 } as const;

const FRAMES = [0xd9d9d6, 0x2b2c2e, 0x8e9396, 0x4a2f20, 0x1d3b32, 0x5b1b1b, 0x3c4652, 0xb08d57];
const SHUTTERS = [0xa9adb0, 0xc4c7c8, 0x8a9094, 0x70777c, 0x39556e, 0x7d2b24, 0x37604a, 0xcfc7b2];
const hex = (css: string): number => parseInt(css.slice(1), 16);

/** Printed card that comes closest to the hours of the shop. */
function cardOf({ opens, closes }: Shop): number {
  const off = ([a, b]: readonly [number, number]): number => gap(a, opens) + gap(b, closes) + (b - a >= 24 !== closes - opens >= 24 ? 50 : 0);
  return HOUR_CARDS.reduce((best, card, i) => (off(card) < off(HOUR_CARDS[best]!) ? i : best), 0);
}
const gap = (a: number, b: number): number => Math.min((((a - b) % 24) + 24) % 24, (((b - a) % 24) + 24) % 24);

/**
 * f0 x y z yaw, f1 width height glass-top board-height, f2 layer door seed flags, f3 frame shutter board ink (0xRRGGBB),
 * f4 opens closes sill lamp-warmth, f5 board-bottom street-at-wall street-3-m-out hour-card
 * (heights from the floor).
 */
export function frontRows(tile: TileData, shops: readonly Shop[]): Float32Array {
  const out = new Float32Array(shops.length * FRONT_STRIDE);
  shops.forEach((shop, i) => {
    const { slot, look, seed } = shop, l = layoutOf(shop), r = (k: number): number => hash2(seed, k, 53), vacant = shop.trade === 'vacant', nx = -Math.sin(slot.yaw), nz = -Math.cos(slot.yaw);
    const street = (d: number): number => groundHeight(tile, slot.x + nx * d, slot.z + nz * d) - slot.y, near = street(0.3);
    // Rather float over the lane than sink into the kerb.
    const far = Math.max(...[1, 2, 3].map((d) => near + ((street(d) - near) * 3) / d));
    const flags = (look.open ? FRONT_FLAG.open : 0) | (look.glazed ? FRONT_FLAG.glazed : 0) | (vacant ? FRONT_FLAG.vacant : 0);
    const frame = FRAMES[Math.floor(r(1) ** 1.4 * FRAMES.length)]!, shutter = SHUTTERS[Math.floor(r(2) ** 1.5 * SHUTTERS.length)]!, sill = look.theme === 'clothes' || look.theme === 'office' ? 0.12 : r(3) < 0.35 ? 0.12 : 0.35 + r(4) * 0.2;
    out.set([slot.x, slot.y, slot.z, slot.yaw, slot.width + 0.12, l.top, l.glass, l.boardH, THEMES.indexOf(look.theme) + 1, shop.door, seed % 4096, flags, frame, shutter, hex(shop.board[0]), hex(shop.board[1]), shop.opens, shop.closes, sill, r(5), l.board, near, far, cardOf(shop)], i * FRONT_STRIDE);
  });
  return out;
}
