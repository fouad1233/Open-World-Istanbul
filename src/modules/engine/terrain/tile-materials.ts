import { MeshStandardNodeMaterial, type DataTexture, type Node, type Texture, type UniformNode } from 'three/webgpu';
import { attribute, float, Fn, ivec2, max, mix, positionPrevious, select, smoothstep, texture, textureLoad, varying, vec2, vec3, vec4 } from 'three/tsl';
import { HEIGHT_ROW, TILE_SIZE } from '@kit/world/index.ts';
import { FAR_STEP, MOVE_STEP } from './shore.ts';
import { detail, distanceTo, finish, fourCells, lookRows, noises, pixelSize, twoClasses, varied, wide } from './ground-shading.ts';
import type { TilePool } from './tile-pool.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

const CELL = TILE_SIZE / (HEIGHT_ROW - 3);
const NODES = HEIGHT_ROW - 2;
/** How far the skirt around every tile hangs down. */
export const SKIRT = 9;

interface Placed { local: V2; origin: V2; world: V3; slot: Node<'int'>; near: Node<'int'>; position: V3 }

/**
 * Vertex side: `square` = tile x, tile z, layer in the shared arrays, layer in the class array. At a quay the near nodes
 * move sideways onto the coastline, the coarse squares of the middle ring take another height instead.
 */
function place(pool: TilePool, near: boolean): Placed {
  const patch = attribute<'vec4'>('square', 'vec4'), flat = attribute<'vec3'>('position', 'vec3');
  const corner = patch.xy.mul(TILE_SIZE) as V2, slot = patch.z.add(0.5).toInt();
  const texel = (textureLoad(pool.heights, ivec2(flat.xz.add(1.5))).depth(slot) as unknown as V4).toVar(), up = texel.y.div(65536).floor(), rest = texel.y.sub(up.mul(65536)), south = rest.div(256).floor();
  const move = near ? vec2(rest.sub(south.mul(256)), south).sub(128).mul(MOVE_STEP / CELL) : vec2(0), node = vec3(flat.x.add(move.x), flat.y, flat.z.add(move.y));
  const y = texel.x.add(near ? float(0) : up.sub(128).mul(FAR_STEP)).sub(flat.y.mul(SKIRT));
  const at = vec3(corner.x.add(node.x.mul(CELL)), y, corner.y.add(node.z.mul(CELL))) as V3;
  return {
    local: varying(node.xz.mul(CELL)) as V2, origin: varying(corner) as V2, world: varying(at) as V3,
    slot: varying(patch.z).add(0.5).toInt() as Node<'int'>, near: varying(patch.w).add(0.5).toInt() as Node<'int'>,
    // The ground does not move: the previous position is the same one.
    position: Fn(() => {
      positionPrevious.assign(at);
      return at;
    })() as V3,
  };
}

/** `corner`: read at the corners of the grid. The squares of the near ground are as large as those of the picture, so nothing is lost and the fragment stage has one texture less. */
function relief(pool: TilePool, p: Placed, corner = false): V3 {
  const uv = p.local.div(CELL).add(0.5).div(NODES), node = attribute<'vec3'>('position', 'vec3');
  const n = corner ? (varying((textureLoad(pool.normals, ivec2(node.xz.add(0.5))).depth(attribute<'vec4'>('square', 'vec4').z.add(0.5).toInt()) as unknown as V4).xy) as V2) : (texture(pool.normals, uv).depth(p.slot) as unknown as V4).xy as V2;
  return vec3(n.x, n.dot(n).oneMinus().max(0.01).sqrt(), n.y) as V3;
}

/** What the borders between near, mid and far ground need: where they run in metres, and the picture of the far city. */
export interface Borders { near: UniformNode<'float', number>; mid: UniformNode<'float', number>; far: { tint: Texture; x: number; z: number; width: number; depth: number } }

/** Colour (rgb) and naturalness (a) of ground without texture. No shadows reach this far, so the streets between the houses darken towards the look of the far city. */
const plain = (tint: V4, distance: F): V4 => vec4(tint.rgb.mul(smoothstep(200, 900, distance).mul(tint.a.oneMinus()).mul(-0.27).add(1)), tint.a) as V4;
const PLAIN_ROUGH = 0.95;
const plainPatches = (natural: F): F => mix(float(0.3), float(0.85), natural) as F;

/** Ground beyond the near ring: the 2 m colour picture with large-scale variation. */
export function midMaterial(pool: TilePool, noise: Texture, borders: Borders): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), p = place(pool, false);
  m.positionNode = p.position;
  const n = noises(noise, p.world.xz as V2);
  const tint = texture(pool.tints, p.local.div(TILE_SIZE)).depth(p.slot) as unknown as V4, distance = distanceTo(p.world), { far } = borders;
  const beyond = texture(far.tint, p.world.xz.sub(vec2(far.x, far.z)).div(vec2(far.width, far.depth))) as unknown as V4;
  const look = mix(plain(tint, distance), beyond, smoothstep(borders.mid.mul(0.5), borders.mid.mul(0.9), distance)).toVar() as V4, natural = look.a as F;
  finish(m, {
    color: varied(look.rgb as V3, n, plainPatches(natural), natural),
    roughness: float(PLAIN_ROUGH) as F, normal: relief(pool, p), ao: float(1) as F, natural,
  }, p.world, n);
  return m;
}

/** Ground around the player: two classes per pixel from the 1 m raster, each with its own surface texture. A phone allows 16 textures, and shadow maps and mirrors are among them: this one is close to the limit. */
export function nearMaterial(pool: TilePool, noise: Texture, table: DataTexture, borders: Borders): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), p = place(pool, true);
  m.positionNode = p.position;
  const n = noises(noise, p.world.xz as V2), base = relief(pool, p, true), distance = distanceTo(p.world);
  const tint = texture(pool.tints, p.local.div(TILE_SIZE)).depth(p.slot) as unknown as V4;

  // Between two kinds of growth the border wanders; along pavement the 2 m picture is half paved, and only the blades reach over.
  const free = smoothstep(0.68, 0.9, tint.a).mul(0.85).add(smoothstep(0.02, 0.3, tint.a).mul(0.15)) as F;
  const wander = vec2(n.tuft.x.sub(0.5).mul(1.1).add(n.patch.x.sub(0.5).mul(1.6)), n.tuft.z.sub(0.5).mul(1.1).add(n.patch.y.sub(0.5).mul(1.6))).mul(free) as V2;
  const cells = fourCells((c) => (textureLoad(pool.classes, c).depth(p.near) as unknown as V4).x as F, p.local.add(wander).sub(0.5) as V2, vec2(TILE_SIZE) as V2);
  const two = twoClasses(cells.ids, cells.weights);
  const row = lookRows(table);
  const a0 = row(two.a, 0), b0 = row(two.b, 0), a1 = row(two.a, 1), b1 = row(two.b, 1), a2 = row(two.a, 2), b2 = row(two.b, 2);
  // Most ground is of one kind; then `share` is 0 and the second is not read.
  const da = detail(a2, p.local, p.origin), db = detail(b2, p.local, p.origin, two.a.notEqual(two.b) as Node<'bool'>);
  // Grass grows out of the joints: the higher texture wins inside a soft border.
  const soft = a0.w.mul(b0.w) as F, d = two.share.mul(2).sub(1) as F;
  const lift = db.height.sub(da.height).add(n.tuft.y.sub(0.5).mul(0.5)).mul(soft).mul(d.abs().oneMinus());
  const share = d.add(lift).div(mix(float(0.24), float(0.9), soft)).add(0.5).clamp(0, 1) as F;

  // Towards the border of the ring it turns into what the next ring draws, so nobody sees a tile change.
  const leaves = smoothstep(borders.near.mul(0.5), borders.near.mul(0.85), distance).toVar() as F, beyond = plain(tint, distance).toVar() as V4;
  const near = mix(a0.w, b0.w, share) as F, natural = mix(near, beyond.a, leaves) as F, patches = mix(mix(a1.w, b1.w, share), plainPatches(beyond.a as F), leaves) as F;
  // Laid stones betray a copy five times their size, grass and soil do not.
  const flat = mix(a0.rgb, b0.rgb, share) as V3, ratio = mix(mix(da.ratio, db.ratio, share), wide(select(share.greaterThan(0.5), b2, a2) as V4, p.local, p.origin), mix(float(0.15), float(0.4), near)) as V3;
  // Fine grain of soil and grass; pavements carry less of it.
  const grain = n.tuft.w.sub(0.5).mul(mix(float(0.12), float(0.34), near)).add(1);
  const blur = smoothstep(0.5, 1.6, pixelSize(p.local)) as F;
  const color = mix(flat.mul(ratio).mul(grain), beyond.rgb, max(blur, leaves)) as V3;

  const bump = mix(da.normal, db.normal, share).mul(smoothstep(140, 30, distance)) as V2;
  finish(m, {
    color: varied(color, n, patches, natural),
    roughness: mix(mix(a2.z.mul(da.roughness), b2.z.mul(db.roughness), share), float(PLAIN_ROUGH), leaves) as F,
    normal: vec3(base.x.add(bump.x), base.y, base.z.add(bump.y)).normalize() as V3,
    ao: mix(mix(da.ao, db.ao, share), float(1), smoothstep(30, 140, distance)) as F, natural,
  }, p.world, n);
  return m;
}
