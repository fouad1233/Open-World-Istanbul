import type { Node } from 'three/webgpu';
import { cos, exp, float, floor, fract, max, min, mix, select, sin, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { globals } from '@kit/render/index.ts';
import { hash2 } from '@kit/render/noise.ts';
import { facadeUniforms as live } from './facade-uniforms.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

interface RoomView {
  /** Where the look passes the glass: metres from the middle of the bay and from the floor. */
  at: V2;
  /** Metres along and up per metre of depth. */
  ray: V2;
  width: F;
  height: F;
  /** 0 homes, 1 offices, 2 shops, 3 empty halls. */
  life: F;
  /** Random number of this window, and of the building. */
  pane: F;
  seed: F;
  cell: V2;
  away: F;
  /** Metres along the curtain that one pixel covers; a slope, so it is taken outside of the branch that asks for the room. */
  blur: F;
}

/** Metres from the glass to the curtain. */
export const CURTAIN = 0.1;

const is = (life: F, k: number): F => step(life.sub(k).abs(), 0.5) as F;

/**
 * What one sees through a window: a box-shaped room with furniture, and in front of it the net curtains, drapes and
 * blinds without which no flat in Istanbul is complete. `light` is what the lamps of the room give off at night.
 */
export function roomBehind({ at, ray, width, height, life, pane, seed, cell, away, blur }: RoomView): { color: V3; light: V3 } {
  const lot = (k: number): F => pane.mul(k).fract() as F, home = is(life, 0), work = is(life, 1), shop = is(life, 2);
  const half = width.mul(0.5) as F, top = height.sub(0.25) as F, deep = mix(float(3).add(lot(3.3).mul(2)), float(6.5), shop) as F;
  const rx = select(ray.x.abs().lessThan(0.002), float(0.002), ray.x) as F, ry = select(ray.y.abs().lessThan(0.002), float(0.002), ray.y) as F;
  const side = select(rx.greaterThan(0), half, half.negate()).sub(at.x).div(rx).max(0) as F, level = select(ry.greaterThan(0), top, float(0.03)).sub(at.y).div(ry).max(0) as F;
  const t = min(min(side, level), deep) as F, hx = at.x.add(rx.mul(t)) as F, hy = at.y.add(ry.mul(t)) as F;
  const across = select(side.lessThan(min(level, deep)), t.add(9), hx) as F, lying = step(level, min(side, deep)) as F;

  const walls = mix(vec3(0.72, 0.66, 0.55), mix(vec3(0.5, 0.6, 0.62), vec3(0.7, 0.5, 0.42), lot(5.1)), step(0.6, lot(9.7))) as V3;
  const board = mix(vec3(0.26, 0.15, 0.08), vec3(0.42, 0.38, 0.34), step(0.5, lot(12.1))) as V3;
  // Cupboards, sofas and pictures as dark blocks of different height along the walls.
  const slot = floor(across.mul(1.15).add(pane.mul(40))), piece = hash2(vec2(slot, floor(pane.mul(977)))) as F;
  const things = step(hy, piece.mul(piece).mul(2.2).add(0.2)).mul(lying.oneMinus()) as F;
  const picture = step(0.72, piece).mul(step(1.35, hy)).mul(step(hy, 1.95)).mul(step(0.2, fract(across.mul(1.15).add(pane.mul(40)))).mul(lying.oneMinus())) as F;
  // Shelves full of goods.
  const fine = mix(float(3.1), float(8.7), lot(13.9)) as F, tier = mix(float(1.7), float(3.3), lot(19.1)) as F, goods = hash2(vec2(floor(across.mul(fine)), floor(hy.mul(tier)).add(seed.mul(91).floor()))) as F;
  // Every shop has its own colour, most of its goods are pale.
  const hue = cos(vec3(0, 2.1, 4.2).add(lot(3.7).mul(6.28))).mul(0.32).add(0.42) as V3, ware = mix(hue, vec3(0.7, 0.66, 0.58), step(0.4, goods.mul(5).fract())) as V3;
  const shelf = mix(walls.mul(0.45), ware.mul(goods.mul(0.5).add(0.4)), step(0.1, fract(hy.mul(tier))).mul(step(fract(hy.mul(tier)), goods.mul(7).fract().mul(0.5).add(0.45)))) as V3;
  const dressed = mix(mix(walls, board, things), vec3(0.3, 0.33, 0.36), picture) as V3;
  const room = mix(mix(dressed, shelf, shop.mul(step(0.35, lot(37.3))).mul(lying.oneMinus()).mul(step(hy, 2.3))), select(ry.greaterThan(0), vec3(0.75), board), lying) as V3;

  // Curtains hang a hand behind the glass.
  const c = at.add(ray.mul(CURTAIN)) as V2, soft = blur.mul(16).clamp(0, 1) as F;
  const fold = mix(sin(c.x.mul(41).add(sin(c.x.mul(6.3).add(pane.mul(50))).mul(2.6))).mul(0.5).add(0.5), float(0.5), soft) as F;
  const kind = lot(21.7), net = step(kind, 0.62) as F, reach = c.x.div(half).mul(select(lot(33.1).greaterThan(0.5), float(1), float(-1))) as F;
  const drawn = step(0.62, kind).mul(step(kind, 0.8)).mul(step(reach, lot(41.9).mul(1.2).sub(0.7))) as F, drapes = step(lot(17.3), 0.4).mul(step(0.36, c.x.abs().div(half))) as F;
  const slats = step(0.86, kind).mul(step(top.sub(lot(51.3).mul(1.9)).sub(0.4), c.y)) as F, blind = step(lot(27.7), 0.55).mul(step(top.sub(lot(14.3).mul(2.1)).sub(0.3), c.y)) as F;
  const veil = max(max(net.mul(0.8).add(fold.mul(net).mul(0.12)), drawn.mul(0.85)).mul(home), 0) as F, heavy = max(drapes, slats).mul(home) as F, office = blind.mul(work) as F;
  const cloth = mix(vec3(0.55, 0.5, 0.42), mix(vec3(0.42, 0.18, 0.13), vec3(0.3, 0.33, 0.4), lot(61.3)), lot(8.9)) as V3;
  const white = vec3(0.82, 0.8, 0.75).mul(fold.mul(0.26).add(0.74)) as V3;
  const curtain = mix(white, mix(cloth.mul(fold.mul(0.4).add(0.6)), vec3(0.72, 0.7, 0.66).mul(mix(fract(c.y.mul(17)).mul(0.35).add(0.7), float(0.87), soft)), slats), heavy) as V3;
  const cover = max(max(veil, heavy), office.mul(0.95)) as F;

  // By day the room is much darker than the street and gets darker towards the back.
  const day = exp(t.mul(-0.5)).mul(0.3).add(0.035) as F;
  const color = mix(room.mul(day), curtain.mul(0.52), cover) as V3;

  // Another evening, other lamps.
  const lucky = hash2(vec2(cell.x.add(live.evening.mul(13.7)).add(seed.mul(711).floor()), cell.y.mul(3).add(seed.mul(177).floor()))) as F;
  const share = live.homes.mul(home).add(live.offices.mul(work)).add(live.shops.mul(shop)).add(is(life, 3).mul(0.06)) as F, on = smoothstep(share, share.sub(0.03), lucky) as F;
  const warm = mix(mix(vec3(1, 0.5, 0.2), vec3(1, 0.74, 0.46), lot(71.7)), vec3(0.78, 0.9, 1), step(0.88, lot(81.1)).mul(home).add(work.mul(0.55)).add(shop.mul(step(0.5, lot(4.7))).mul(0.7))) as V3;
  const lamp = vec2(hx.sub(lot(6.1).sub(0.5)), hy.sub(top.sub(0.3))), near = float(1.5).div(lamp.dot(lamp).mul(0.35).add(1)) as F;
  // Behind a curtain the lamp is a soft spot and the furniture a dim shadow.
  const veiled = curtain.mul(near.mul(near).mul(0.32).add(0.06)).mul(things.mul(0.35).oneMinus()) as V3;
  const glow = mix(room.mul(near).mul(0.75), veiled, cover) as V3;
  const dusk = max(globals.night, shop.mul(0.16)) as F;
  return { color, light: warm.mul(glow).mul(on).mul(dusk).mul(mix(float(0.75), float(1.25), shop)).mul(lot(5.9).mul(0.7).add(0.6)).mul(smoothstep(3000, 200, away).mul(0.3).add(1)) as V3 };
}
