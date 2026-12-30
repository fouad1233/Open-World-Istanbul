/** How one plant fits into four numbers: x, y, z and one integer below 2^24, which a float holds exactly. */
import { hash2 } from '@core';
import type { PlantBlocks } from '@contracts/ext/vegetation.ts';

/** Plants per block: the unit of culling and of GPU memory. */
export const BLOCK = 64;
/** With 64 shapes the code stays below 2^24. */
export const YAW_STEPS = 64;
export const SCALE_MIN = 0.4;
export const SCALE_STEP = 0.01;
export const RANKS = 32;

export interface Plant {
  x: number;
  y: number;
  z: number;
  /** Position in `SHAPES`. */
  shape: number;
  yaw: number;
  scale: number;
  /** 0..1: how early it gives way with distance. Low ranks stay visible to the horizon. */
  rank: number;
}

export function pack(p: Pick<Plant, 'shape' | 'yaw' | 'scale' | 'rank'>): number {
  const turn = p.yaw / (Math.PI * 2), yaw = Math.floor((turn - Math.floor(turn)) * YAW_STEPS) % YAW_STEPS;
  const scale = Math.min(127, Math.max(0, Math.round((p.scale - SCALE_MIN) / SCALE_STEP)));
  return ((p.shape * YAW_STEPS + yaw) * 128 + scale) * RANKS + Math.min(RANKS - 1, Math.floor(p.rank * RANKS));
}

export const shapeOf = (code: number): number => Math.floor(code / (YAW_STEPS * 128 * RANKS));
/** 0..1 of a whole turn. */
export const turnOf = (code: number): number => (Math.floor(code / (128 * RANKS)) % YAW_STEPS) / YAW_STEPS;
export const scaleOf = (code: number): number => (Math.floor(code / RANKS) % 128) * SCALE_STEP + SCALE_MIN;

/** Interleaves the bits of two numbers below 1024: neighbours on the map become neighbours in the list. */
function morton(x: number, z: number): number {
  let out = 0;
  for (let i = 0; i < 10; i++) out |= (((x >> i) & 1) << (2 * i)) | (((z >> i) & 1) << (2 * i + 1));
  return out;
}

/** Sorts plants into compact blocks. Ranks of one block lie close together, so far away whole blocks fall out. */
export function toBlocks(plants: readonly Plant[], tiers: readonly number[], heightOf: (shape: number) => number, x0: number, z0: number): PlantBlocks {
  const groups = tiers.map(() => [] as Plant[]);
  for (const p of plants) groups[Math.max(0, tiers.findIndex((t) => p.rank < t))]!.push(p);
  const blocks = groups.reduce((n, g) => n + Math.ceil(g.length / BLOCK), 0);
  const data = new Float32Array(blocks * BLOCK * 4).fill(-1), bounds = new Float32Array(blocks * 5);
  let block = 0;
  for (const group of groups) {
    const order = group.map((p) => [morton(Math.floor((p.x - x0) / 8) & 1023, Math.floor((p.z - z0) / 8) & 1023), p] as const).sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < order.length; i += BLOCK, block++) {
      let [x1, y1, z1, x2, y2, z2, rank] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity, 1];
      for (let k = i; k < Math.min(order.length, i + BLOCK); k++) {
        const p = order[k]![1], h = heightOf(p.shape) * p.scale, r = h * 0.4;
        data.set([p.x, p.y, p.z, pack(p)], (block * BLOCK + k - i) * 4);
        [x1, y1, z1] = [Math.min(x1, p.x - r), Math.min(y1, p.y), Math.min(z1, p.z - r)];
        [x2, y2, z2] = [Math.max(x2, p.x + r), Math.max(y2, p.y + h), Math.max(z2, p.z + r)];
        rank = Math.min(rank, p.rank);
      }
      bounds.set([(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, Math.hypot(x2 - x1, y2 - y1, z2 - z1) / 2, rank], block * 5);
    }
  }
  return { data, bounds, count: plants.length };
}

/** Steady random number for a place on the map. */
export const dice = (x: number, z: number, salt: number): number => hash2(Math.round(x * 8), Math.round(z * 8), salt);
