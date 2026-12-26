/** Close-up detail that everybody shares: threads, stitches, leather, pores. Seven small tiles, laid on by the place of a point in the bind pose, so no body needs coordinates for them. */
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType, type Node } from 'three/webgpu';
import { cross, float, int, select, texture, vec3 } from 'three/tsl';
import { uploadOnce } from '../render/upload-once.ts';

type B = Node<'bool'>;
type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** Edge of a tile in texels, and their number; written by `tools/human/fabric.py`. */
const SIZE = 256;
/** Metres that one tile covers: canvas, knit, denim, leather, wool, smooth cloth, skin. The number of a cloth in the palette is its place here + 1. */
const METRES = [0.045, 0.15, 0.032, 0.11, 0.06, 0.04, 0.034] as const;
const SKIN = METRES.length - 1;
/** Sine and cosine of the angle at which the arms are bound. */
const ARM = [Math.sin((35 * Math.PI) / 180), Math.cos((35 * Math.PI) / 180)] as const;

export const fabrics: DataArrayTexture = ((): DataArrayTexture => {
  // Grey = no change, until the picture is here.
  const t = new DataArrayTexture(new Uint8Array(4 * 4 * METRES.length).fill(128), 2, 2, METRES.length);
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
})();

export async function loadFabrics(url: URL): Promise<void> {
  const reply = await fetch(url);
  if (!reply.ok) throw new Error(`${url.href}: ${reply.status}`);
  const picture = await createImageBitmap(await reply.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), width = SIZE * 4, rows = SIZE * METRES.length;
  const context = new OffscreenCanvas(width, rows).getContext('2d', { willReadFrequently: true })!;
  context.drawImage(picture, 0, 0);
  picture.close();
  const grey = context.getImageData(0, 0, width, rows).data, data = new Uint8Array(SIZE * SIZE * 4 * METRES.length);
  for (let y = 0, o = 0; y < rows; y++) for (let x = 0; x < SIZE; x++) for (let c = 0; c < 4; c++) data[o++] = grey[(y * width + x + c * SIZE) * 4]!;
  fabrics.dispose();
  fabrics.image = { data, width: SIZE, height: SIZE, depth: METRES.length };
  uploadOnce(fabrics).needsUpdate = true;
}

/** Point of the bind pose with the arms turned down, so that threads run along the sleeves. `bone` = the one that moves it most. */
export function hanging(p: V3, bone: F): V3 {
  const arm = bone.greaterThan(6.5).and(bone.lessThan(11.5)).or(bone.greaterThan(12.5).and(bone.lessThan(17.5))), side = p.x.sign();
  return select(arm, vec3(p.x.mul(ARM[1]).add(p.y.mul(side).mul(ARM[0])), p.y.mul(ARM[1]).sub(p.x.mul(side).mul(ARM[0])), p.z), p) as V3;
}

export interface Detail {
  /** Slopes to the right and up, change of brightness and of roughness, all -1..1. */
  readonly value: V4;
  /** What the coordinates of the tile change per pixel. */
  readonly dx: V2;
  readonly dy: V2;
}

/** Number of the tile for a cloth of the palette (0 = none), for the vertex stage; -1 = nothing. */
export const tileOf = (cloth: F, skin: Node<'bool'>): F => select(skin, SKIN, cloth.sub(1)) as F;

/** `at`: what `hanging` said, handed over to the pixel; `tile`: what `tileOf` said, the same all over a triangle; `zoom` > 1 = a larger tile. */
export function detailAt(at: V3, tile: F, zoom = 1): Detail {
  const layer = tile.max(0).add(0.5).floor() as F, some = select(tile.lessThan(-0.5), 0, 1) as F;
  const metres = METRES.reduceRight<F>((other, m, i) => (i === SKIN ? other : select(layer.lessThan(i + 0.5), m, other)) as F, float(METRES[SKIN]) as F).mul(zoom).toVar() as F;
  const px = at.dFdx() as V3, py = at.dFdy() as V3, facing = cross(px, py).abs() as V3;
  // The tile lies on the side of a box that the triangle faces most.
  const top = facing.y.greaterThan(facing.x.max(facing.z).mul(1.3)) as B, flank = facing.x.greaterThan(facing.z) as B;
  const on = (v: V3): V2 => select(top, v.xz, select(flank, v.zy, v.xy)).div(metres) as V2, dx = on(px).toVar() as V2, dy = on(py).toVar() as V2;
  const picture = texture(fabrics, on(at)).depth(int(layer)).grad(dx, dy) as unknown as V4;
  return { value: picture.sub(128 / 255).mul(2).mul(some) as V4, dx, dy };
}

/** Tilts a normal of view space by the slopes of a picture whose coordinates change by `dx`, `dy` per pixel. */
export function tilted(normal: V3, slope: V2, height: F | number, position: V3, dx: V2, dy: V2): V3 {
  const px = position.dFdx(), py = position.dFdy(), a = cross(py, normal), b = cross(normal, px);
  const t = a.mul(dx.x).add(b.mul(dy.x)).toVar(), s = a.mul(dx.y).add(b.mul(dy.y)).toVar(), size = t.dot(t).max(s.dot(s)).max(1e-20).inverseSqrt();
  return t.mul(slope.x.mul(size)).add(s.mul(slope.y.mul(size))).add(normal.mul(height)).normalize() as V3;
}

/** The same for a height in metres that was computed in the shader. */
export function raised(normal: V3, height: F, position: V3): V3 {
  const px = position.dFdx(), py = position.dFdy(), a = cross(py, normal), b = cross(normal, px), area = px.dot(a);
  return normal.mul(area.abs()).sub(a.mul(height.dFdx()).add(b.mul(height.dFdy())).mul(area.sign())).normalize() as V3;
}
