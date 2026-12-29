import type { DistrictStyle, FarData, JobMap } from '@contracts';
import { buildingSpec, STYLES, type BuildingSpec } from '@kit/facade/index.ts';
import { closedRoofs, ROOFS } from './horizon.ts';
import { parseTileKey } from '@core';
import { BUILDING_KINDS, TILE_SIZE } from '@kit/world/index.ts';

/** Numbers per box: two RGBA texels. */
export const BOX_STRIDE = 8;
/** A box is drawn as long as it is larger than about two pixels: metres at which each step begins. */
export const STEPS = [0, 1800, 3000, 4600, 7000, 11000, 17000] as const;
/** Smallest size in metres that is still drawn from that distance on. */
export const SMALLEST = [0, 3.5, 6, 9, 13.5, 21, 34];
/** The same as a slope, metres of house per metre of distance: the shader sinks every house before its tile leaves it out. */
export const LEAST = 0.00202;

/**
 * Describes every building of the city in 32 bytes, with the same colours, floors and roofs as from close by.
 * texel 0: x, z, foot, turn; texel 1: size (width and depth in decimetres, 12 bits each), wall height + roof rise (16 bits
 * decimetres + 8 bits of 0.1 m), wall colour, roof colour (4 bits per channel) + style (4 bits) + random (8 bits).
 */
export function packFar(b: FarData['buildings'], styles: Readonly<Record<number, DistrictStyle>>): JobMap['buildings/far']['out'] {
  const boxes = new Float32Array(b.count * BOX_STRIDE), order = new Uint32Array(b.count), size = new Float32Array(b.count), tiles = b.tiles.length, steps = new Uint32Array(tiles * STEPS.length), high = new Float32Array(tiles), rest = new Float32Array(tiles * STEPS.length), roofs = new Float32Array(tiles * ROOFS), mosques: number[] = [];
  for (let i = 0; i < b.count; i++) {
    const spec = buildingSpec({ osm: b.osm[i], kind: BUILDING_KINDS[b.kind[i]] ?? 'yes', width: Math.max(b.width[i], b.depth[i]), depth: Math.min(b.width[i], b.depth[i]), height: 0, levels: 0, estimate: b.height[i], roof: 0, roofHeight: 0, wallColor: 0, roofColor: 0 }, styles[b.neighbourhood[i]] ?? styles[0]);
    const w = b.width[i], d = b.depth[i], tall = spec.height + spec.parapet, rise = spec.special ? 0 : Math.min(4.4, (Math.min(w, d) / 2) * spec.roof.pitch);
    boxes.set([b.xz[i * 2], b.xz[i * 2 + 1], b.y[i], b.yaw[i], pack(w * 10, d * 10), Math.min(65535, Math.round(tall * 10)) * 256 + Math.round(rise * 10), spec.wall, tail(spec)], i * BOX_STRIDE);
    // Towers matter from far away, low sheds do not.
    size[i] = Math.sqrt(Math.min(w, d) * Math.max(tall + rise, Math.max(w, d) * 0.6));
    // Taken out by a landmark or by a street that runs through (`world.far.buildings`).
    if (b.height[i] <= 0) {
      size[i] = -1;
      continue;
    }
    if (spec.special === 'mosque' && Math.min(w, d) > 5.5) {
      mosques.push(b.xz[i * 2], b.y[i], b.xz[i * 2 + 1], b.yaw[i], w, d, spec.seed % 1000, i);
      size[i] = -1;
    }
  }
  for (let t = 0; t < tiles; t++) {
    const from = b.start[t], to = b.start[t + 1], list = Array.from({ length: to - from }, (_, k) => from + k).sort((p, q) => size[q] - size[p]);
    order.set(list, from);
    SMALLEST.forEach((least, s) => {
      let n = 0;
      while (n < list.length && size[list[n]] >= least) n++;
      steps[t * STEPS.length + s] = n;
    });
    // Highest point of what is left out from each step on.
    let top = -100;
    for (let k = list.length - 1, s = 0; s < STEPS.length; s++) {
      // The steps hold ever fewer houses, so walk from the last house to the first.
      const kept = steps[t * STEPS.length + s];
      for (; k >= kept; k--) top = Math.max(top, b.y[list[k]] + boxes[list[k] * BOX_STRIDE + 5] / 2560 + 5);
      rest[t * STEPS.length + s] = top;
    }
    const { tx, tz } = parseTileKey(b.tiles[t]);
    roofs.set(closedRoofs(b, t, tx * TILE_SIZE, tz * TILE_SIZE), t * ROOFS);
    for (const i of list) high[t] = Math.max(high[t], b.y[i] + boxes[i * BOX_STRIDE + 5] / 2560 + 8);
  }
  return { boxes, order, steps, mosques: Float32Array.from(mosques), high, rest, roofs };
}

const pack = (a: number, b: number): number => Math.min(4095, Math.max(1, Math.round(a))) * 4096 + Math.min(4095, Math.max(1, Math.round(b)));

function tail(spec: BuildingSpec): number {
  const c = spec.roof.color, four = (v: number): number => Math.min(15, Math.round((v & 255) / 17));
  return ((four(c >> 16) << 20) | (four(c >> 8) << 16) | (four(c) << 12) | (STYLES.indexOf(spec.style) << 8) | (spec.seed & 255)) >>> 0;
}
