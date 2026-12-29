import type { DataArrayTexture } from 'three/webgpu';
import { expect, it } from 'vitest';
import { HEIGHT_ROW, TILE_SIZE } from '@kit/world/index.ts';
import { TINT_SIZE } from './paint.ts';
import { TilePool, type TilePicture } from './tile-pool.ts';

const picture = (height: number): TilePicture => ({
  heights: new Float32Array(HEIGHT_ROW ** 2 * 2).fill(height), normals: new Uint16Array((HEIGHT_ROW - 2) ** 2 * 2), tint: new Uint8Array(TINT_SIZE ** 2 * 4), low: height, high: height, slivers: new Uint32Array(),
});
const ground = new Uint8Array(TILE_SIZE ** 2);
/** Layers three.js would send to the card with the next picture; none named = all of them. */
const sent = (t: DataArrayTexture): number[] => [...t.layerUpdates].sort((a, b) => a - b);

it('sends every tile again when it moves to a larger pool, also when another tile arrives before the next picture', () => {
  const small = new TilePool(3, 2);
  for (const key of ['0_0', '0_1', '0_2'] as const) small.hold(key, picture(7));
  small.holdClasses('0_1', ground);
  // The card has all of them.
  for (const t of [small.heights, small.normals, small.tints, small.classes]) t.clearLayerUpdates();
  small.release('0_2');

  const large = new TilePool(6, 4, small);
  large.hold('1_0', picture(9));
  large.holdClasses('1_0', ground);
  const used = (['0_0', '0_1', '1_0'] as const).map((k) => large.slot(k)).sort((a, b) => a - b), near = (['0_1', '1_0'] as const).map((k) => large.nearSlot(k)).sort((a, b) => a - b);
  for (const t of [large.heights, large.normals, large.tints]) expect(sent(t)).toEqual(used);
  expect(sent(large.classes)).toEqual(near);
  expect((large.heights.image.data as unknown as Float32Array)[large.slot('0_1') * HEIGHT_ROW ** 2 * 2]).toBe(7);
});
