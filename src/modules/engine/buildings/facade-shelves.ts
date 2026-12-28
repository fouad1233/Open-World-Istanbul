import type { Node } from 'three/webgpu';
import { float, floor, fract, length, mix, select, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { when } from '@kit/render/index.ts';
import { hash2 } from '@kit/render/noise.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

interface ShelfView {
  /** 1 where a shelf stands, 0 elsewhere. */
  stocked: F;
  /** Metres along the wall (side walls count from 9 on) and up from the floor. */
  across: F;
  hy: F;
  /** Metres from the glass to the wall, and the look per metre of depth: along, up, 1. */
  t: F;
  look: V3;
  away: F;
  /** Metres of the glass that one pixel covers. */
  blur: F;
  /** Random numbers of this window, and the one of the building. */
  lot(k: number): F;
  seed: F;
  walls: V3;
  /** Colour of this shop. */
  hue: V3;
}

/** Height of the top board. */
export const SHELF_TOP = 2.3;

/**
 * Shelves full of goods; costs nothing where no shelf stands. A shelf has slots of 12 to 32 cm; each holds one kind of thing, as many side by side
 * as fit: bottles, boxes or piles of folded cloth. Where a thing is no more than a few pixels wide its slot shows the mean colour.
 */
export function shelves({ stocked, across, hy, t, look, away, blur, lot, seed, walls, hue }: ShelfView): V3 {
  return when(stocked.greaterThan(0), () => {
    const fine = mix(float(3.1), float(8.7), lot(13.9)) as F, tier = mix(float(1.7), float(3.3), lot(19.1)) as F;
    const place = across.mul(fine) as F, storey = hy.sub(SHELF_TOP).mul(tier) as F, up = fract(storey) as F;
    const slot = hash2(vec2(floor(place), floor(storey).add(seed.mul(91))) as V2) as F, roll = (k: number): F => slot.mul(k).fract() as F;
    // Things of 7 to 14 cm.
    const many = floor(float(1).div(fine.mul(roll(11).mul(0.07).add(0.07)))).max(1) as F;
    // One pixel covers more of a wall that stands farther back, and less of a side wall that is seen from the front.
    const foot = blur.mul(t.mul(length(look)).div(away).add(1)).div(select(across.greaterThan(8), look.x.abs().max(0.2), float(1))) as F;
    // 1 where a thing is five pixels wide, 0 at two.
    const crisp = float(1.7).sub(foot.mul(fine).mul(many).mul(3.4)).clamp(0, 1) as F;

    // Edge of the next board with its price tags, and the dark under it.
    const edge = up.greaterThan(0.925), tag = edge.and(fract(place).sub(0.5).abs().lessThan(0.13)).and(crisp.greaterThan(0.5));
    const back = select(tag, vec3(0.8, 0.79, 0.74), walls.mul(mix(float(0.4), select(edge, float(0.8), up.mul(-0.3).add(0.5)), crisp))) as V3;

    // x: 0 in the middle of a thing, 1 at its side; y: 0 at its foot, 1 at its top.
    const y = up.div(roll(7).mul(0.43).add(0.42)) as F;
    return when(y.lessThan(1), () => {
      const spot = place.mul(many) as F, x = fract(spot).mul(2).sub(1).abs() as F, each = floor(spot).mul(0.618).add(slot.mul(3)).fract() as F;
      const kind = slot.mul(17).add(lot(23.3)).fract() as F, bottle = kind.lessThan(0.4), pile = kind.greaterThan(0.75), printed = select(pile, float(0), float(1)) as F;
      const side = select(bottle, smoothstep(0.6, 0.8, y).mul(-0.55).add(0.85), float(0.93)) as F, bulge = select(bottle, x, select(pile, fract(y.mul(5)).mul(2).sub(1), float(0.55))) as F;
      // Label, and the cap of a bottle.
      const label = step(x, 0.66).mul(step(y.sub(0.38).abs(), 0.18)).mul(printed).add(select(bottle, step(0.9, y), float(0))).mul(crisp) as F;
      const ink = step(x, 0.5).mul(step(fract(y.mul(14)).sub(0.5).abs(), 0.2)).mul(step(y.sub(0.36).abs(), 0.1)).mul(printed).mul(float(1.7).sub(foot.mul(85)).clamp(0, 1)) as F;
      const shade = bulge.mul(bulge).mul(-0.66).add(1.22).mul(each.mul(0.28).add(0.86)).mul(ink.mul(-0.5).add(1)) as F;

      // Most goods are pale, the others have the colour of the shop or one of its neighbours. Labels and caps take the other of the two.
      const tone = mix(hue, hue.yzx, roll(23).mul(0.8)) as V3, paint = mix(tone, vec3(0.7, 0.66, 0.58), step(0.4, roll(5)).sub(label).abs()) as V3;
      const ware = paint.mul(slot.mul(0.5).add(0.4)).mul(mix(float(1), shade, crisp)) as V3, there = mix(float(0.88), step(x, side).mul(step(each, 0.93)), crisp) as F;
      return mix(back, ware, there) as V3;
    }, back);
  }, walls);
}
