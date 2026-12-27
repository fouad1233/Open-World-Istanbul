import { MeshStandardNodeMaterial, type Node, type Texture } from 'three/webgpu';
import { attribute, clamp, float, Fn, ivec2, max, mix, positionPrevious, smoothstep, texture, textureLoad, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { GroundId } from '@contracts';
import { groundIndex, TILE_SIZE } from '@kit/world/index.ts';
import { LOOKS, type GroundLook } from './ground-look.ts';
import { distanceTo, finish, fourCells, look, noises, pixelSize, varied } from './ground-shading.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

export interface FarPictures {
  heights: Texture;
  normals: Texture;
  tint: Texture;
  /** The class raster of the far city as it is. */
  classes: Texture;
  noise: Texture;
  table: Texture;
  /** Corner and size of the height grid. */
  x: number;
  z: number;
  cell: number;
  width: number;
  height: number;
  /** Corner, cell and size of the class raster. */
  raster: { x: number; z: number; cell: number; width: number; height: number };
}

/** Metres over which the land beyond the border of the map changes from the last known row into plain hills. */
const FADE_OUT = 2500;

const lookOf = (id: GroundId): GroundLook => LOOKS[groundIndex(id)];
/** Average of roofs, walls and streets in shade, linear. */
const TOWN = [0.17, 0.14, 0.122] as const;
const WOODS = lookOf('forest').far, FIELDS = lookOf('farmland').far;

/** The city on the horizon. `square` = tile x, tile z, side in tiles; every square has `cells` x `cells` squares. */
export function farMaterial(t: FarPictures, cells: number): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const patch = attribute<'vec4'>('square', 'vec4'), node = attribute<'vec3'>('position', 'vec3');
  const side = patch.z.mul(TILE_SIZE), xz = patch.xy.mul(TILE_SIZE).add(node.xz.mul(side.div(cells))) as V2;
  const grid = xz.sub(vec2(t.x, t.z)).div(t.cell).round() as V2, edge = vec2(t.width - 1, t.height - 1) as V2;
  const inside = clamp(grid, vec2(0), edge) as V2;
  const known = (textureLoad(t.heights, ivec2(inside)) as unknown as V4).x as F;
  const out = grid.sub(inside).length().mul(t.cell);
  const hills = (texture(t.noise, xz.div(9000)).level(float(0)) as unknown as V4).x.mul(110).add(4);
  const y = mix(known, hills, smoothstep(0, FADE_OUT, out).mul(known.greaterThan(0).select(float(1), float(0)))).sub(node.y.mul(side.mul(0.03).add(6)));
  const at = vec3(xz.x, y, xz.y) as V3;
  m.positionNode = Fn(() => {
    positionPrevious.assign(at);
    return at;
  })() as V3;

  const world = varying(at) as V3, flat = world.xz as V2, n = noises(t.noise, flat);
  const outside = varying(smoothstep(0, FADE_OUT, out)) as F;
  // The last known classes would smear into stripes, so invented woods and fields take over at once.
  const invented = varying(smoothstep(0, 350, out)).mul(smoothstep(-0.5, 1, world.y)) as F;
  const g = (texture(t.normals, flat.sub(vec2(t.x, t.z)).div(t.cell).add(0.5).div(vec2(t.width, t.height))) as unknown as V4).xy;
  const normal = mix(vec3(g.x, g.dot(g).oneMinus().max(0.01).sqrt(), g.y), vec3(0, 1, 0), outside).normalize() as V3;

  // Class cells up close, their averaged picture where a pixel covers more than one of them.
  const r = t.raster, q = flat.sub(vec2(r.x, r.z)).div(r.cell) as V2;
  const averaged = texture(t.tint, q.div(vec2(r.width, r.height))) as unknown as V4;
  const wander = vec2(n.patch.x.sub(0.5), n.patch.y.sub(0.5)).mul(averaged.a.mul(1.4)) as V2;
  const four = fourCells((c) => (textureLoad(t.classes, c) as unknown as V4).x as F, q.add(wander).sub(0.5) as V2, vec2(r.width, r.height) as V2);
  const w = four.weights.mul(four.weights) as V4, total = w.x.add(w.y).add(w.z).add(w.w);
  const pick = (id: F, k: F): V4 => vec4(look(t.table, id, 1).rgb, look(t.table, id, 0).w).mul(k.div(total)) as V4;
  const crisp = pick(four.ids.x, w.x).add(pick(four.ids.y, w.y)).add(pick(four.ids.z, w.z)).add(pick(four.ids.w, w.w)) as V4;
  const seen = mix(crisp, averaged, smoothstep(r.cell * 0.35, r.cell * 1.3, pixelSize(flat))) as V4;
  const natural = max(seen.a, invented) as F;
  // Farther out ever more small houses are left out: built-up ground takes on the colour of roofs and shaded walls instead.
  const town = smoothstep(2200, 6500, distanceTo(world)).mul(seen.a.oneMinus()).mul(0.75) as F;
  // Large quiet shapes: this land only has to close the horizon.
  const wide = texture(t.noise, flat.div(14000)) as unknown as V4;
  const fields = smoothstep(0.3, 0.8, wide.y.mul(0.65).add(n.region.x.mul(0.35))) as F;
  const wild = mix(mix(seen.rgb, vec3(...TOWN), town), mix(vec3(...WOODS), vec3(...FIELDS), fields.mul(0.45)), invented) as V3;
  finish(m, { color: varied(wild, n, mix(float(0.35), float(0.9), natural) as F, natural), roughness: float(0.96) as F, normal, ao: float(1) as F, natural }, world, n);
  return m;
}
