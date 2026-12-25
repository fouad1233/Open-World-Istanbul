/**
 * One quad per shop front. The pixel decides what stands there: frame, door, glass with goods and a lit room behind it,
 * the shutter that comes down at closing time, the board, the mezzanine.
 */
import { MeshStandardNodeMaterial, type DataArrayTexture, type Node } from 'three/webgpu';
import {
  attribute, cameraPosition, dFdx, dFdy, exp, float, Fn, floor, fract, fwidth, int, length, max, min, mix, positionPrevious, positionWorld, select, sin, smoothstep, step, texture, transformNormalToView, uniform, varying, vec2, vec3,
} from 'three/tsl';
import { globals } from '@kit/render/index.ts';
import { hash2 } from '@kit/render/noise.ts';
import { FRONT_FLAG } from './build/fronts.ts';
import { PROUD } from './build/layout.ts';
import { BACK_HEIGHT, DISPLAY_HEIGHT, PICTURE } from './paint/themes.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** Clock of the city in hours; shutters and lamps follow it. */
export const clock = uniform(12);

const flat = <T extends Node>(n: T): T => varying(n).setInterpolation('flat', 'first') as unknown as T;
function rgb(packed: F): V3 {
  const r = packed.div(65536).floor(), g = packed.div(256).floor().sub(r.mul(256)), b = packed.sub(packed.div(256).floor().mul(256));
  return vec3(r, g, b).div(255).pow(2.2) as V3;
}

/** To the right along the front and out of the wall. */
export const frameOf = (yaw: F): { right: V3; out: V3 } => ({ right: vec3(yaw.cos().negate(), 0, yaw.sin()) as V3, out: vec3(yaw.sin().negate(), 0, yaw.cos().negate()) as V3 });

/** 1 while the shop is open; the shutter needs a few minutes of the game clock. */
export function openness(opens: F, closes: F): F {
  const stay = closes.sub(opens).add(24).mod(24), since = clock.sub(opens).add(24).mod(24);
  return max(step(23.9, closes.sub(opens)), smoothstep(0, 0.12, since).mul(smoothstep(stay, stay.sub(0.12), since))) as F;
}

/** Colour of the lamps for the lot `w` of the shop. */
export const warmth = (w: F): V3 => mix(vec3(1, 0.76, 0.5), vec3(0.93, 0.97, 1), step(0.52, w)) as V3;

export function frontMaterial(pictures: DataArrayTexture): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const f = [0, 1, 2, 3, 4, 5].map((i) => attribute<'vec4'>(`f${i}`, 'vec4')) as V4[], corner = attribute<'vec3'>('position', 'vec3'), yaw = f[0]!.w as F;
  const { right, out } = frameOf(yaw);
  // The foot reaches below the floor, where a street falls away.
  const local = vec2(corner.x.sub(0.5).mul(f[1]!.x), mix(float(-0.35), f[1]!.y, corner.y)) as V2, at = f[0]!.xyz.add(right.mul(local.x)).add(vec3(0, local.y, 0)).add(out.mul(PROUD)) as V3;
  m.positionNode = Fn(() => {
    positionPrevious.assign(at);
    return at;
  })() as V3;

  const p = varying(local) as V2, u = p.x as F, v = p.y as F, size = flat(f[1]!), look = flat(f[2]!), paint = flat(f[3]!), time = flat(f[4]!), more = flat(f[5]!), tangent = flat(right), normal = flat(out);
  const half = size.x.mul(0.5) as F, top = size.y as F, glassTop = size.z as F, boardH = size.w as F, layer = look.x.add(0.5).toInt(), door = look.y as F, seed = look.z as F, sill = time.z as F;
  const flags = look.w.add(0.5).toInt(), flag = (bit: number): F => select(flags.bitAnd(bit).equal(0), float(0), float(1)) as F, wide = flag(FRONT_FLAG.open), glazed = flag(FRONT_FLAG.glazed), vacant = flag(FRONT_FLAG.vacant);
  const lot = (k: number): F => hash2(vec2(seed, k)) as F, px = fwidth(u).max(0.002) as F, py = fwidth(v).max(0.002) as F;
  const inside = (x: F, r: F | number, w: F): F => smoothstep(w, w.negate(), x.abs().sub(r)) as F, between = (x: F, a: F | number, b: F | number, w: F): F => smoothstep(w.negate(), w, x.sub(a)).mul(smoothstep(w, w.negate(), x.sub(b))) as F;

  const open = openness(time.x as F, time.y as F).mul(vacant.oneMinus()) as F, lamp = smoothstep(0.5, 0.9, open) as F;
  const down = glazed.oneMinus().mul(open.oneMinus()) as F, hem = glassTop.mul(down.oneMinus()) as F, shut = between(v, hem, glassTop, py).mul(step(0.001, down)).mul(inside(u, half.sub(0.05) as F, px)) as F;

  const eye = positionWorld.sub(cameraPosition) as V3, away = length(eye) as F, facing = eye.dot(normal).negate() as F, ray = vec2(eye.dot(tangent), eye.y).div(max(facing, away.mul(0.1))) as V2;

  /** 1 on the frame of windows and door. */
  const frameAt = (q: V2): F => {
    const x = q.x as F, y = q.y as F, d = x.sub(door) as F, aside = step(0.5, d.abs()) as F;
    const outer = max(smoothstep(half.sub(0.07).sub(px), half.sub(0.07).add(px), x.abs()), smoothstep(glassTop.sub(0.07).sub(py), glassTop.sub(0.07).add(py), y)) as F;
    const kick = aside.mul(smoothstep(sill.add(py), sill.sub(py), y)) as F, posts = inside(d.abs().sub(0.5) as F, 0.03, px) as F, transom = inside(y.sub(2.08) as F, 0.03, py).mul(step(2.35, glassTop)) as F;
    const leaf = aside.oneMinus().mul(step(y, 2.08)).mul(max(inside(d.abs().sub(0.43) as F, 0.035, px), step(y, 0.13), inside(y.sub(2.02) as F, 0.035, py))) as F, split = inside(x.sub(door.sign().mul(-0.42)) as F, 0.02, px).mul(step(1.5, half)).mul(aside) as F;
    return max(outer, max(kick, posts).mul(wide.oneMinus()), max(max(transom, leaf), split).mul(wide.oneMinus())) as F;
  };
  const frame = frameAt(p), deep = p.add(ray.mul(0.07)) as V2, cheek = frameAt(deep).mul(frame.oneMinus()).mul(smoothstep(60, 25, away)) as F;

  /* ---- behind the glass */
  const gx = vec2(dFdx(u), dFdx(v)) as V2, gy = vec2(dFdy(u), dFdy(v)) as V2, cut = PICTURE.backRows / PICTURE.height, w = size.x as F;
  const picture = (x: F, y: F, tall: number, from: number, rows: number, blur: number): V4 => {
    // The upper edge of the picture is row 0.
    const k = vec2(float(1).div(w), rows / tall) as V2, uv = vec2(x.clamp(0.004, 0.996), y.oneMinus().clamp(0.012, 0.988).mul(rows).add(from)) as V2;
    return texture(pictures, uv).depth(layer).grad(gx.mul(k).mul(blur), gy.mul(k).mul(blur)) as unknown as V4;
  };
  const rx = select(ray.x.abs().lessThan(0.002), float(0.002), ray.x) as F, ry = select(ray.y.abs().lessThan(0.002), float(0.002), ray.y) as F, depth = mix(float(4.2), float(2.4), wide) as F, ceiling = glassTop.add(0.2) as F;
  const side = select(rx.greaterThan(0), half, half.negate()).sub(u).div(rx).max(0) as F, level = select(ry.greaterThan(0), ceiling, float(0.02)).sub(v).div(ry).max(0) as F, t = min(min(side, level), depth) as F;
  const hx = u.add(rx.mul(t)) as F, hy = v.add(ry.mul(t)) as F, lying = step(level, min(side, depth)) as F, flank = step(side, min(level, depth)) as F;
  const back = picture(mix(hx.div(w).add(0.5) as F, fract(t.div(3.4)) as F, flank) as F, hy.div(BACK_HEIGHT) as F, BACK_HEIGHT, 0, cut, 1.6).rgb as V3;
  const tiles = step(0.5, fract(hx.mul(1.6))).equal(step(0.5, fract(t.mul(1.6)))), ground = mix(vec3(0.5, 0.45, 0.38), vec3(0.28, 0.27, 0.27), step(0.5, lot(3))).mul(select(tiles, float(1), float(0.86))) as V3;
  const panel = inside(fract(t.mul(0.7)).sub(0.5) as F, 0.16, float(0.02) as F).mul(inside(hx.abs().sub(half.mul(0.45)) as F, half.mul(0.26) as F, float(0.03) as F)) as F, above = ry.greaterThan(0);
  const room = mix(back, select(above, vec3(0.72), ground), lying) as V3, shine = select(above, panel.mul(lying).mul(5), float(0)) as F;
  // What stands in the window, a hand behind the glass; open shops have their counter further in.
  const near = mix(float(0.36), float(0.75), wide) as F, q = p.add(ray.mul(near)) as V2, floorAt = mix(sill.add(0.02) as F, float(0.03), wide) as F, rise = q.y.sub(floorAt).div(DISPLAY_HEIGHT) as F;
  const show = picture(q.x.div(w).add(0.5) as F, rise, DISPLAY_HEIGHT, cut, 1 - cut, 1), stands = step(0, rise).mul(step(rise, 1)).mul(step(q.x.abs(), half.sub(0.05))).mul(max(wide, step(0.52, q.x.sub(door).abs()))) as F, front = show.a.mul(stands) as F;
  const goods = mix(room, show.rgb.div(show.a.max(0.2)), front) as V3, dim = mix(exp(t.mul(-0.32)), float(1), front) as F;
  const warm = warmth(time.w as F);
  // By day the street wins, at night the lamps; closed windows keep one lamp for the display.
  const power = max(lamp, glazed.mul(0.16).mul(front.mul(0.8).add(0.2)).mul(vacant.oneMinus())).mul(mix(float(0.34), float(1.05), globals.night)) as F;
  const lit = goods.mul(warm).mul(mix(float(0.55), float(1.05), dim)).add(warm.mul(shine)).mul(power) as V3;

  /* ---- on the glass */
  const card = (x: F, y: F, cx: F | number, cy: number, sx: number, sy: number, from: readonly [F | number, number], cells: readonly [number, number]): V4 => {
    const a = x.sub(cx).div(sx).add(0.5) as F, b = y.sub(cy).div(sy).add(0.5) as F, uv = vec2(a.clamp(0.02, 0.98).mul(cells[0] / PICTURE.width).add(from[0]), b.oneMinus().clamp(0.02, 0.98).mul(cells[1] / PICTURE.height).add(from[1])) as V2, k = vec2(cells[0] / PICTURE.width / sx, cells[1] / PICTURE.height / sy) as V2;
    const c = texture(pictures, uv).depth(int(0)).grad(gx.mul(k), gy.mul(k)) as unknown as V4;
    return c.mul(step(a.sub(0.5).abs(), 0.5)).mul(step(b.sub(0.5).abs(), 0.5)) as V4;
  };
  const hang = wide.oneMinus().mul(vacant.oneMinus()) as F, hours = card(u, v, door.sub(0.16) as F, 1.55, 0.16, 0.24, [more.w.div(8) as F, 0], [80, 120]).mul(hang) as V4, state = card(u, v, door.add(0.14) as F, 1.5, 0.27, 0.135, [open.lessThan(0.5).select(float(0.25), float(0)) as F, 128 / 384], [160, 80]).mul(hang) as V4;
  const offers = card(u, v, door.sign().mul(-0.5).mul(half) as F, 1.62, 0.52, 0.52, [floor(lot(8).mul(4)).div(4) as F, 224 / 384], [160, 160]).mul(hang).mul(step(lot(9), 0.2)).mul(step(1.1, half)) as V4;
  const paper = max(max(hours.a, state.a), offers.a) as F, print = hours.rgb.add(state.rgb).add(offers.rgb) as V3;
  const handle = inside(u.sub(door.add(door.sign().mul(-0.34))) as F, 0.016, px).mul(between(v, 0.85, 1.4, py)).mul(hang) as F;

  /* ---- shutter, board, cladding */
  const slat = fract(v.mul(12.5)) as F, fine = smoothstep(0.05, 0.012, py) as F, iron = rgb(paint.y as F), dust = hash2(vec2(floor(u.mul(9)), seed)).mul(0.14).add(0.86) as F, rail = step(v, hem.add(0.09)) as F;
  const steel = iron.mul(mix(float(0.8), smoothstep(0, 0.25, slat).mul(0.35).add(0.6), fine)).mul(dust).mul(mix(float(0.72), float(1), smoothstep(0, 0.7, v))).mul(mix(float(1), float(0.6), rail)) as V3;
  const low = more.x as F, onBoard = between(v, low, low.add(boardH) as F, py) as F, boardColor = rgb(paint.z as F), ink = rgb(paint.w as F);
  // From afar letters are a row of dark blocks.
  const letters = inside(v.sub(low.add(boardH.mul(0.52))) as F, boardH.mul(0.2) as F, py).mul(inside(u, half.mul(lot(5).mul(0.35).add(0.35)) as F, px)).mul(step(0.24, hash2(vec2(floor(u.mul(6.5)), seed.add(3))))).mul(vacant.oneMinus()) as F;
  const boardTint = mix(boardColor, ink, letters.mul(0.8)) as V3, rest = step(low.add(boardH), v) as F, room2 = top.sub(low).sub(boardH) as F;
  // High ground floors have a mezzanine with its own row of panes.
  const pane = fract(u.add(half).div(size.x).mul(3)) as F, loft = rest.mul(step(0.95, room2)).mul(between(v, low.add(boardH).add(0.14) as F, top.sub(0.1) as F, py)).mul(between(pane, 0.05, 0.95, px.mul(1) as F)) as F, mezz = loft.mul(step(0.3, lot(6)).mul(lamp).mul(0.5)) as F;
  const joinery = rgb(paint.x as F), window = step(0, v).mul(step(v, glassTop)) as F, glass = window.mul(frame.oneMinus()).mul(cheek.oneMinus()).mul(shut.oneMinus()).mul(max(wide, float(1))) as F, bare = glass.mul(paper.oneMinus()).mul(handle.oneMinus()) as F;

  const day = goods.mul(dim).mul(mix(float(0.26), float(0.5), wide).mul(mix(float(0.55), float(1), lamp))) as V3;
  let color = mix(joinery.mul(mix(float(1), float(0.45), cheek)), steel, shut) as V3;
  color = mix(color, mix(mix(day, print.mul(0.8), paper), vec3(0.6), handle), glass) as V3;
  color = mix(color, boardTint, onBoard) as V3;
  color = mix(color, vec3(0.05, 0.06, 0.07), loft) as V3;
  color = mix(color, vec3(0.16, 0.155, 0.15), step(v, 0)) as V3;
  m.colorNode = color.mul(mix(float(1), float(0.75), globals.wetness.mul(0.5))) as V3;
  m.emissiveNode = lit.mul(bare).add(print.mul(paper).mul(glass).mul(power).mul(0.35)).add(boardTint.mul(onBoard).mul(vacant.oneMinus()).mul(globals.night).mul(0.4)).add(warm.mul(mezz).mul(globals.night).mul(0.5)) as V3;
  m.roughnessNode = mix(mix(float(0.42), float(0.55), shut), mix(float(0.05), float(0.8), max(wide, paper)), max(glass, loft)) as F;
  m.metalnessNode = shut.mul(0.35).add(handle.mul(glass).mul(0.9)) as F;
  m.aoNode = mix(float(1), float(0.72), smoothstep(0.25, 0, low.sub(v)).mul(step(v, low))) as F;
  // Every pane hangs a little out of true and mirrors its own piece of the street.
  const lean = vec2(lot(11).sub(0.5), lot(12).sub(0.5)).mul(0.03).mul(glass) as V2, wave = sin(slat.mul(Math.PI * 2)).mul(0.5).mul(shut).mul(fine) as F;
  m.normalNode = transformNormalToView(normal.add(tangent.mul(lean.x)).add(vec3(0, lean.y.add(wave), 0)).normalize()) as V3;
  m.name = 'shopfronts / fronts';
  return m;
}
