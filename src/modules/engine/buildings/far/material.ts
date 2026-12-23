import { MeshStandardNodeMaterial, type DataTexture, type Node } from 'three/webgpu';
import { attribute, cameraPosition, cos, float, floor, Fn, fract, fwidth, ivec2, mix, positionPrevious, positionWorld, select, sin, smoothstep, step, textureLoad, transformNormalToView, varying, vec2, vec3 } from 'three/tsl';
import { STYLES } from '@kit/facade/index.ts';
import { globals } from '@kit/render/index.ts';
import { hash2 } from '@kit/render/noise.ts';
import { facadeUniforms as live } from '../facade-uniforms.ts';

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
  const w = floor(b.x.div(4096)).div(10) as F, d = b.x.sub(floor(b.x.div(4096)).mul(4096)).div(10) as F, tall = floor(b.y.div(256)).div(10) as F, rise = b.y.sub(floor(b.y.div(256)).mul(256)).div(10) as F;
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
  const flat = <T extends Node>(v: T): T => varying(v).setInterpolation('flat', 'first') as unknown as T;
  const wall = flat(b.z), tail = flat(b.w), roof = varying(up) as F;
  const field = (v: F, shift: number, size: number): F => floor(v.div(shift)).mod(size) as F;
  const paint = vec3(field(wall, 65536, 256), field(wall, 256, 256), field(wall, 1, 256)).div(255).pow(2.2) as V3, tile = vec3(field(tail, 1048576, 16), field(tail, 65536, 16), field(tail, 4096, 16)).div(15).pow(2.2) as V3;
  const style = field(tail, 256, 16) as F, seed = field(tail, 1, 256).div(256) as F;
  const is = (name: (typeof STYLES)[number]): F => step(style.sub(STYLES.indexOf(name)).abs(), 0.5) as F;

  const glassy = is('glass-tower'), blank = is('industrial').add(is('mall')) as F, bay = mix(float(2.9).add(seed.mul(0.8)), float(2.2), is('levantine').add(is('timber')).add(is('rowhouse'))) as F, floorH = float(3).add(is('levantine').mul(0.7)).add(glassy.mul(0.8)) as F;
  const grid = wallUv.div(vec2(bay, floorH)) as V2, cell = floor(grid), f = fract(grid), blur = fwidth(grid.x).max(fwidth(grid.y)) as F, soft = blur.clamp(0.02, 0.5) as F;
  const band = (v: F, lo: number, hi: number): F => smoothstep(float(lo).sub(soft), float(lo).add(soft), v).mul(smoothstep(float(hi).add(soft), float(hi).sub(soft), v)) as F;
  const drawn = band(f.x as F, 0.24, 0.76).mul(band(f.y as F, 0.32, 0.8)) as F, share = mix(float(0.27), float(0.05), blank) as F;
  const window = mix(mix(drawn.mul(blank.mul(0.8).oneMinus()), share, smoothstep(0.35, 0.8, blur)), float(0.8), glassy).mul(roof.oneMinus()) as F;
  const dice = hash2(cell.add(vec2(seed.mul(977).floor(), 3)) as V2) as F, away = positionWorld.sub(cameraPosition).length() as F;
  const glass = mix(vec3(0.06, 0.075, 0.09), vec3(0.3, 0.3, 0.28), step(0.45, dice).mul(0.8).mul(smoothstep(0.7, 0.3, blur))) as V3;
  const mottled = hash2(floor(positionWorld.xz.div(2.3))).mul(0.16).add(0.9) as F;
  m.colorNode = mix(mix(paint, mix(glass, paint.mul(0.6), glassy.mul(0.7)), window), tile.mul(mix(mottled, float(0.98), smoothstep(400, 2600, away))), roof) as V3;
  m.roughnessNode = mix(mix(float(0.92), float(0.3), window.mul(glassy.mul(0.7).add(0.3))), float(0.9), roof) as F;
  m.metalnessNode = glassy.mul(window).mul(0.35) as F;

  const lucky = hash2(cell.mul(1.7).add(vec2(live.evening.mul(3.1).add(seed.mul(631).floor()), seed.mul(77).floor())) as V2) as F, work = glassy.add(is('office')).clamp(0, 1) as F, lit = mix(live.homes, live.offices, work).mul(blank.oneMinus()) as F;
  const warm = mix(mix(vec3(1, 0.62, 0.3), vec3(1, 0.8, 0.55), dice), vec3(0.8, 0.9, 1), step(0.8, dice.mul(7.3).fract()).max(work.mul(0.6))) as V3;
  // Single windows as long as they are larger than a pixel, then their average with a little sparkle left.
  const spark = mix(drawn.mul(step(lucky, lit)), lit.mul(0.27).mul(hash2(floor(cell.div(3)).add(seed.mul(533).floor()) as V2).mul(1.6).add(0.2)), smoothstep(0.35, 0.9, blur)) as F;
  m.emissiveNode = warm.mul(spark).mul(roof.oneMinus()).mul(globals.night).mul(0.75) as V3;
  m.normalNode = transformNormalToView(world.normalize()) as V3;
  m.name = 'buildings / far';
  return m;
}
