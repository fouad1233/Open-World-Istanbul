/** TSL pieces that all ground materials share, so near, mid and far ground match where they meet. */
import { Vector4, type DataTexture, type MeshStandardNodeMaterial, type Node, type Texture } from 'three/webgpu';
import { cameraPosition, clamp, color, dFdx, dFdy, dot, float, ivec2, max, mix, select, smoothstep, step, texture, textureLoad, transformNormalToView, uniformArray, vec2, vec3, vec4 } from 'three/tsl';
import { material } from '@kit/index.ts';
import { globals, sampleSurface, textureLayer } from '@kit/render/index.ts';
import { LOOKS } from './ground-look.ts';
import { flatTexture, TABLE } from './textures.ts';
import { PATCH, WAVES } from './waves.ts';

const WIDE = 0.21;
/** Linear colour of trodden earth. */
const SOIL = [0.15, 0.115, 0.075] as const;

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

export interface Ground {
  color: V3;
  roughness: F;
  /** World space, unit length. */
  normal: V3;
  ao: F;
  /** 0 = laid by people: puddles, tyre tracks in the snow; 1 = soil and plants. */
  natural: F;
}

/** One column per ground class. Row 0: near colour, natural. Row 1: far colour, patches. Row 2: texture layer, repeats per metre, roughness, bump. */
export function lookTable(): DataTexture {
  const n = LOOKS.length, data = new Float32Array(n * 3 * 4);
  LOOKS.forEach((l, i) => {
    const m = material(l.material);
    data.set([...l.near, l.natural], i * 4);
    data.set([...l.far, l.patches], (n + i) * 4);
    data.set([textureLayer(m.texture), 1 / m.metres, m.roughness, m.bump], (2 * n + i) * 4);
  });
  return flatTexture(data, n, 3, TABLE, 'looks');
}

export const look = (table: Texture, id: F, row: 0 | 1 | 2): V4 => textureLoad(table, ivec2(id.toInt(), row)) as unknown as V4;

/** The same table as uniforms, for a material that has no room for another texture. */
export function lookRows(table: DataTexture): (id: F, row: 0 | 1 | 2) => V4 {
  const data = table.image.data as unknown as Float32Array, n = LOOKS.length, rows = uniformArray(Array.from({ length: n * 3 }, (_, i) => new Vector4().fromArray(data, i * 4)), 'vec4');
  return (id, row) => rows.element(id.toInt().add(row * n)) as unknown as V4;
}

/** Class numbers of the four cells around a point and how much each one counts. `q` = position in cells minus one half. */
export function fourCells(load: (cell: Node<'ivec2'>) => F, q: V2, size: V2): { ids: V4; weights: V4 } {
  const base = q.floor(), f = q.sub(base), top = size.sub(1);
  const at = (x: number, y: number): F => load(clamp(base.add(vec2(x, y)), vec2(0), top).toIVec2() as unknown as Node<'ivec2'>).mul(255).round() as F;
  const u = f.x, v = f.y, u1 = u.oneMinus(), v1 = v.oneMinus();
  return { ids: vec4(at(0, 0), at(1, 0), at(0, 1), at(1, 1)) as V4, weights: vec4(u1.mul(v1), u.mul(v1), u1.mul(v), u.mul(v)) as V4 };
}

/** The two strongest of four weighted classes, in a fixed order so nothing flips where they are equal. `share` = weight of `b`. */
export function twoClasses(ids: V4, weights: V4): { a: F; b: F; share: F } {
  const same = (id: F): V4 => step(ids.sub(vec4(id)).abs(), vec4(0.5)) as V4;
  const total = vec4(dot(weights, same(ids.x)), dot(weights, same(ids.y)), dot(weights, same(ids.z)), dot(weights, same(ids.w))) as V4;
  const pick = (w: V4): { id: F; weight: F } => {
    const best = max(max(w.x, w.y), max(w.z, w.w)) as F;
    return { weight: best, id: select(w.x.greaterThanEqual(best), ids.x, select(w.y.greaterThanEqual(best), ids.y, select(w.z.greaterThanEqual(best), ids.z, ids.w))) as F };
  };
  const first = pick(total), rest = pick(total.mul(same(first.id).oneMinus()) as V4);
  const second = select(rest.weight.greaterThan(0.001), rest.id, first.id) as F;
  const flip = second.lessThan(first.id);
  const secondShare = rest.weight.div(first.weight.add(rest.weight)) as F;
  return { a: select(flip, second, first.id) as F, b: select(flip, first.id, second) as F, share: select(flip, secondShare.oneMinus(), secondShare) as F };
}

export interface Detail { ratio: V3; roughness: F; normal: V2; ao: F; height: F }

/**
 * One layer of the shared surface textures as a multiplier around 1, so the class colour stays the average. Gradients
 * are explicit: neighbouring pixels may belong to classes with other repeats. Where `only` does not hold nothing is read.
 */
export function detail(row: V4, local: V2, origin: V2, only?: Node<'bool'>): Detail {
  const layer = row.x.add(0.5).toInt(), scale = row.y;
  // Tile-local position plus the phase of the tile corner: world positions would lose texels to rounding.
  const uv = local.mul(scale).add(origin.mul(scale).fract()) as V2;
  const dx = dFdx(local).mul(scale), dy = dFdy(local).mul(scale);
  const s = sampleSurface(layer, uv, [dx as V2, dy as V2], only);
  return { ratio: s.color, roughness: s.roughness, normal: s.normal.xy.mul(row.w) as V2, ao: s.ao, height: s.height };
}

/** The same layer five times as wide: breaks the repetition and carries the pattern where the first one is too fine to see. */
export function wide(row: V4, local: V2, origin: V2): V3 {
  const scale = row.y.mul(WIDE), layer = row.x.add(0.5).toInt();
  return sampleSurface(layer, local.mul(scale).add(origin.mul(scale).fract()) as V2, [dFdx(local).mul(scale) as V2, dFdy(local).mul(scale) as V2]).color;
}

export interface Noises {
  /** See `waves.ts`; every channel 0..1. */
  region: V4;
  field: V4;
  patch: V4;
  tuft: V4;
}

export function noises(map: Texture, xz: V2): Noises {
  const at = ([metres, turn]: readonly [number, number]): V4 => texture(map, vec2(xz.x.add(xz.y.mul(turn)), xz.y.sub(xz.x.mul(turn))).div(metres)) as unknown as V4;
  return { region: at(WAVES.region), field: at(WAVES.field), patch: at(WAVES.patch), tuft: at(WAVES.tuft) };
}

/** Lush and dry, dark and pale, worn down to the soil: keeps large areas of one class from looking like one flat colour. */
export function varied(base: V3, n: Noises, patches: F, natural: F): V3 {
  const tone = n.region.x.mul(PATCH.tone[0]).add(n.field.x.mul(PATCH.tone[1])).add(n.patch.x.mul(PATCH.tone[2])).sub(0.5) as F, grown = patches.mul(natural) as F;
  const lit = base.mul(tone.mul(patches).mul(1.1).add(1)) as V3;
  const dry = smoothstep(...PATCH.dryFrom, n.region.y.mul(PATCH.dry[0]).add(n.field.y.mul(PATCH.dry[1])).add(n.patch.z.mul(PATCH.dry[2]))) as F;
  const straw = mix(lit, lit.mul(vec3(1.5, 1.08, 0.7)), dry.mul(grown).mul(0.8)) as V3;
  const worn = smoothstep(...PATCH.wornFrom, n.patch.w.mul(PATCH.worn[0]).add(n.tuft.z.mul(PATCH.worn[1]))) as F;
  return mix(straw, vec3(...SOIL), worn.mul(grown).mul(0.6)) as V3;
}

/** Adds what the place and the weather do to any ground and hands the result to a material. */
export function finish(m: MeshStandardNodeMaterial, g: Ground, world: V3, n: Noises): void {
  // Under water it gets dark and green with depth; the water module draws the surface.
  const deep = smoothstep(-0.5, -13, world.y) as F;
  const bed = mix(g.color, color('#16323a').rgb, deep.mul(0.92)) as V3;
  const dry = smoothstep(-0.2, 0.35, world.y) as F;

  // Rain: soil soaks and darkens, pavement shines, water stands in the hollows of flat pavement.
  const wet = max(globals.wetness.mul(dry), dry.oneMinus().mul(0.8)) as F, paved = g.natural.oneMinus() as F;
  const flat = smoothstep(0.985, 0.999, g.normal.y) as F;
  const puddle = smoothstep(0.56, 0.7, n.patch.y.mul(0.6).add(n.field.z.mul(0.4))).mul(flat).mul(paved).mul(smoothstep(0.35, 0.9, globals.wetness)).mul(dry) as F;
  const soaked = bed.mul(mix(float(1), mix(float(0.62), float(0.72), paved), wet)).mul(puddle.mul(0.45).oneMinus()) as V3;
  const wetRough = mix(mix(g.roughness, g.roughness.mul(mix(float(0.72), float(0.42), paved)), wet), float(0.05), puddle) as F;

  // Snow lies on flat ground first and thins out where people drive and walk.
  const lies = globals.snow.mul(1.5).sub(n.tuft.y.mul(0.25)).sub(n.patch.w.mul(0.25)).sub(paved.mul(0.35)).sub(g.normal.y.oneMinus().mul(1.6)) as F;
  const snow = smoothstep(0, 0.3, lies).mul(dry) as F;

  m.colorNode = mix(soaked, vec3(0.8, 0.84, 0.9), snow) as V3;
  m.roughnessNode = clamp(mix(wetRough, float(0.75), snow), 0.04, 1);
  m.metalnessNode = float(0);
  m.aoNode = mix(g.ao, float(1), max(snow, puddle).mul(0.7));
  m.normalNode = transformNormalToView(mix(g.normal, vec3(0, 1, 0), max(puddle.mul(0.9), snow.mul(0.35))).normalize()) as V3;
}

/** Metres that one pixel covers, the longer side: decides how much detail is worth showing. */
export const pixelSize = (local: V2): F => max(dFdx(local).length(), dFdy(local).length()) as F;

export const distanceTo = (world: V3): F => world.sub(cameraPosition).length() as F;
