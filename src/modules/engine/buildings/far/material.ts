import { MeshStandardNodeMaterial, type DataTexture, type Node } from 'three/webgpu';
import { attribute, cameraPosition, cos, float, floor, Fn, fract, fwidth, ivec2, mix, positionPrevious, positionWorld, select, sin, smoothstep, step, textureLoad, transformNormalToView, varying, vec2, vec3, vec4 } from 'three/tsl';
import { STYLES } from '@kit/facade/index.ts';
import { globals } from '@kit/render/index.ts';
import { hash2 } from '@kit/render/noise.ts';
import { PANE, streetShade } from '../distance.ts';
import { facadeUniforms as live } from '../facade-uniforms.ts';
import { LEAST } from './pack.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** Texels per row of the box texture. */
export const FAR_ROW = 2048;

/** A house of the far city: walls with a hint of windows, a tiled or flat roof, lit rooms at night. */
export function farMaterial(boxes: DataTexture): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), id = attribute<'float'>('box', 'float').add(0.5).toInt().mul(2), p = attribute<'vec3'>('position', 'vec3'), n = attribute<'vec3'>('normal', 'vec3');
  const load = (k: number): V4 => textureLoad(boxes, ivec2(id.add(k).bitAnd(FAR_ROW - 1), id.add(k).div(FAR_ROW))) as unknown as V4, a = load(0), b = load(1);
  const w = floor(b.x.div(4096)).div(10) as F, d = b.x.sub(floor(b.x.div(4096)).mul(4096)).div(10) as F, high = floor(b.y.div(256)).div(10) as F, pitch = b.y.sub(floor(b.y.div(256)).mul(256)).div(10) as F;
  // `STEPS` leaves houses out tile by tile; before that happens each one has already sunk into the ground at its own distance.
  const size = w.min(d).mul(high.add(pitch).max(w.max(d).mul(0.6))).sqrt() as F, least = vec3(a.x, a.z, a.y).sub(cameraPosition).length().mul(LEAST).div(live.farReach) as F;
  const stands = smoothstep(1, 1.3, size.div(least)) as F, tall = high.add(1.5).mul(stands).sub(1.5) as F, rise = pitch.mul(stands) as F;
  // The ridge runs along the longer side and ends half a depth before the gable.
  const long = w.greaterThanEqual(d), half = vec2(w, d).mul(0.5) as V2, ridge = select(long, vec2(half.x.sub(half.y), 0), vec2(0, half.y.sub(half.x))) as V2, peak = p.y.greaterThan(1.5);
  // On deep houses the faces swap: the triangle ends always close the short sides.
  const q = select(long, p.xz, vec2(p.z, p.x.negate())) as V2, nq = select(long, n.xz, vec2(n.z, n.x.negate())) as V2, side = p.x.mul(0.5) as F;
  const flatXZ = select(peak, ridge.mul(side).mul(select(long, float(1), float(-1))), q.mul(half)) as V2, slope = rise.div(half.x.min(half.y)) as F;
  const c = cos(a.w), s = sin(a.w), turn = (v: V2): V2 => vec2(v.x.mul(c).add(v.y.mul(s)), v.y.mul(c).sub(v.x.mul(s))) as V2;
  const xz = turn(flatXZ).add(a.xy) as V2, y = a.z.add(select(p.y.lessThan(0.5), float(-1.5), select(peak, tall.add(rise), tall))) as F, at = vec3(xz.x, y, xz.y) as V3;
  m.positionNode = Fn(() => {
    positionPrevious.assign(at);
    return at;
  })() as V3;

  const up = n.y as F, nr = turn(nq), world = varying(select(up.greaterThan(0.5), vec3(nr.x.mul(slope), 1, nr.y.mul(slope)), vec3(nr.x, 0, nr.y)).normalize(), 'vFarNormal') as V3;
  const wallUv = varying(vec2(select(nq.x.abs().greaterThan(0.5), q.y.add(1).mul(half.y), q.x.add(1).mul(half.x)), y.sub(a.z))) as V2;
  // Across the roof in metres, metres from its edge, slope.
  const roofAt = varying(vec4(q.mul(half), half.sub(q.abs().mul(half)).x.min(half.sub(q.abs().mul(half)).y), rise)) as V4;
  const flat = <T extends Node>(v: T): T => varying(v).setInterpolation('flat', 'first') as unknown as T;
  const wall = flat(b.z), tail = flat(b.w), roof = varying(up) as F;
  const field = (v: F, shift: number, size: number): F => floor(v.div(shift)).mod(size) as F;
  const paint = vec3(field(wall, 65536, 256), field(wall, 256, 256), field(wall, 1, 256)).div(255).pow(2.2) as V3, tile = vec3(field(tail, 1048576, 16), field(tail, 65536, 16), field(tail, 4096, 16)).div(15).pow(2.2) as V3;
  const style = field(tail, 256, 16) as F, seed = field(tail, 1, 256).div(256) as F;
  const is = (name: (typeof STYLES)[number]): F => step(style.sub(STYLES.indexOf(name)).abs(), 0.5) as F;

  const glassy = is('glass-tower'), blank = is('industrial').add(is('mall')) as F, bay = mix(float(2.9).add(seed.mul(0.8)), float(2.2), is('levantine').add(is('timber')).add(is('rowhouse'))) as F, floorH = float(3).add(is('levantine').mul(0.7)).add(glassy.mul(0.8)) as F;
  const grid = wallUv.div(vec2(bay, floorH)) as V2, cell = floor(grid), f = fract(grid), across = fwidth(grid.x) as F, upward = fwidth(grid.y) as F, blur = across.max(upward) as F;
  // Along and up fade on their own: rows of windows stay visible as stripes where single windows are smaller than a pixel.
  const band = (v: F, lo: number, hi: number, wide: F): F => {
    const soft = wide.clamp(0.02, 0.5) as F;
    return mix(smoothstep(float(lo).sub(soft), float(lo).add(soft), v).mul(smoothstep(float(hi).sub(soft), float(hi).add(soft), v).oneMinus()), float(hi - lo), smoothstep(0.45, 1, wide)) as F;
  };
  const drawn = band(f.x as F, 0.22, 0.78, across).mul(band(f.y as F, 0.3, 0.8, upward)) as F;
  const window = mix(drawn.mul(blank.mul(0.8).oneMinus()), float(0.8), glassy).mul(roof.oneMinus()) as F;
  const dice = hash2(cell.add(vec2(seed.mul(977).floor(), 3)) as V2) as F, away = positionWorld.sub(cameraPosition).length() as F;
  // Net curtains and dark rooms, and their average where they are too small to tell apart.
  const glass = mix(mix(vec3(0.07, 0.08, 0.09), vec3(0.3, 0.29, 0.26), step(0.45, dice)), vec3(...PANE), smoothstep(0.3, 0.8, blur)) as V3;
  // Where single windows are gone, what is left of them: balconies stand in columns, storeys in pairs, no two walls are evenly dark.
  const block = grid.div(vec2(3, 2)) as V2, tooFine = fwidth(block.x).max(fwidth(block.y)) as F;
  const uneven = hash2(floor(block).add(seed.mul(853).floor()) as V2).sub(0.5).mul(0.34).mul(smoothstep(0.35, 0.8, blur)).mul(smoothstep(1.1, 0.5, tooFine)).mul(blank.oneMinus()) as F;
  // And as far as the horizon: every house a little lighter or darker than its neighbour.
  const own = seed.sub(0.5).mul(0.16).mul(smoothstep(0.4, 1, tooFine)) as F;
  const mottled = hash2(floor(positionWorld.xz.div(2.3))).mul(0.16).add(0.9) as F;
  // A flat roof has a pale parapet with its shadow, the hut of the stairs and a scatter of tanks and dishes.
  const edge = roofAt.z as F, px = fwidth(edge).max(0.05) as F, level = roofAt.w as F, spot = floor(roofAt.xy.div(1.7)), thing = hash2(spot.add(seed.mul(499).floor()) as V2) as F;
  const rim = smoothstep(px.negate(), px, edge.sub(0.3)).oneMinus() as F, gutter = smoothstep(px.negate(), px, edge.sub(1.1)).oneMinus().mul(rim.oneMinus()) as F, clear = smoothstep(1.2, 1.6, edge).mul(smoothstep(1.6, 0.5, px)) as F;
  const flatRoof = mix(tile.mul(gutter.mul(-0.4).add(1)).mul(step(0.86, thing).mul(clear).mul(-0.5).add(1)), paint.mul(0.95), rim.max(step(thing, 0.07).mul(clear))) as V3;
  // Tanks and huts too small to tell apart: patches of 4 m.
  const clutter = hash2(floor(roofAt.xy.div(4)).add(seed.mul(277).floor()) as V2).sub(0.5).mul(0.3).mul(smoothstep(0.8, 1.6, px)).mul(smoothstep(5, 2.5, px)) as F;
  const covered = mix(flatRoof.mul(clutter.add(1)), tile.mul(mix(mottled, float(0.98), smoothstep(400, 2600, away))), smoothstep(0.02, 0.05, level)) as V3;
  m.colorNode = mix(mix(paint, mix(glass, paint.mul(1.5), glassy.mul(0.8)), window).mul(streetShade(wallUv.y as F)).mul(uneven.add(own).add(1)), covered, roof) as V3;
  m.roughnessNode = mix(mix(float(0.92), float(0.3), window.mul(glassy.mul(0.7).add(0.3))), float(0.9), roof) as F;
  m.metalnessNode = glassy.mul(window).mul(0.35) as F;

  const lucky = hash2(cell.mul(1.7).add(vec2(live.evening.mul(3.1).add(seed.mul(631).floor()), seed.mul(77).floor())) as V2) as F, work = glassy.add(is('office')).clamp(0, 1) as F, lit = mix(live.homes, live.offices, work).mul(blank.oneMinus()) as F;
  const warm = mix(mix(vec3(1, 0.62, 0.3), vec3(1, 0.8, 0.55), dice), vec3(0.8, 0.9, 1), step(0.8, dice.mul(7.3).fract()).max(work.mul(0.6))) as V3;
  // Single windows as long as they are larger than a pixel, then their average with a little sparkle left.
  const spark = mix(drawn.mul(step(lucky, lit)), lit.mul(0.28).mul(hash2(floor(cell.div(3)).add(seed.mul(533).floor()) as V2).mul(1.6).add(0.2)), smoothstep(0.35, 0.9, blur)) as F;
  m.emissiveNode = warm.mul(spark).mul(roof.oneMinus()).mul(globals.night).mul(0.3) as V3;
  m.normalNode = transformNormalToView(world.normalize()) as V3;
  m.name = 'buildings / far';
  return m;
}
