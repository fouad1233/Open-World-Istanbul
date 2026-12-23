import { BufferAttribute, BufferGeometry, CanvasTexture, MeshStandardNodeMaterial, SRGBColorSpace, type Node, type Texture } from 'three/webgpu';
import { attribute, Fn, OnObjectUpdate, texture, uv } from 'three/tsl';
import type { ModelSign, Vec3 } from '@contracts';
import { globals, signMaterial } from '@kit/render/index.ts';

const WIDTH = 1024;
/** Empty pixels between two signs, so mipmaps do not mix them. */
const GAP = 4;

export interface SignAtlas {
  geometry: BufferGeometry;
  texture: Texture;
}

interface Rect { x: number; y: number; w: number; h: number }

/** Rows of pictures from left to right, tall ones first. Returns the places in the order of the input. */
export function packRows(sizes: ReadonlyArray<{ w: number; h: number }>, width = WIDTH): { places: Rect[]; height: number } {
  const places: Rect[] = new Array(sizes.length);
  let x = 0, y = 0, row = 0;
  for (const i of sizes.map((_, k) => k).sort((a, b) => sizes[b]!.h - sizes[a]!.h || sizes[b]!.w - sizes[a]!.w)) {
    const { w, h } = sizes[i]!;
    if (x > 0 && x + w > width) [x, y, row] = [0, y + row + GAP, 0];
    places[i] = { x, y, w, h };
    x += w + GAP;
    row = Math.max(row, h);
  }
  return { places, height: y + row };
}

function lengthOf(a: Vec3, b: Vec3): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

/** The picture that the kit paints for a sign. */
function picture(sign: ModelSign): HTMLCanvasElement {
  const [a, b, , d] = sign.corners;
  const material = signMaterial(sign, lengthOf(a, b) / Math.max(lengthOf(a, d), 0.01));
  let canvas: HTMLCanvasElement | undefined;
  (material.colorNode as Node | null)?.traverse((n) => {
    const image = (n as Node & { value?: Texture }).value?.image as unknown;
    if (image instanceof HTMLCanvasElement) canvas ??= image;
  });
  if (!canvas) throw new Error('signMaterial has no canvas');
  return canvas;
}

/** All signs of one model in one texture and one mesh, so a taxi with plates and roof sign needs one draw call for them. */
export function createSignAtlas(signs: readonly ModelSign[]): SignAtlas | null {
  if (!signs.length || typeof document === 'undefined') return null;
  const pictures = signs.map(picture);
  let { places, height } = packRows(pictures.map((p) => ({ w: p.width, h: p.height })));
  const scale = height > 2048 ? 0.5 : 1;
  height = Math.ceil((height * scale) / 4) * 4;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * scale;
  canvas.height = height;
  const c = canvas.getContext('2d')!;
  places = places.map((p) => ({ x: p.x * scale, y: p.y * scale, w: p.w * scale, h: p.h * scale }));
  places.forEach((p, i) => c.drawImage(pictures[i]!, p.x, p.y, p.w, p.h));
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;

  const n = signs.length, positions = new Float32Array(n * 12), uvs = new Float32Array(n * 8), glow = new Float32Array(n * 4), index: number[] = [];
  signs.forEach((sign, i) => {
    positions.set(sign.corners.flat(), i * 12);
    const p = places[i]!, inset = 0.5;
    const u0 = (p.x + inset) / canvas.width, u1 = (p.x + p.w - inset) / canvas.width, v0 = 1 - (p.y + p.h - inset) / height, v1 = 1 - (p.y + inset) / height;
    uvs.set([u0, v0, u1, v0, u1, v1, u0, v1], i * 8);
    glow.fill(sign.glow, i * 4, i * 4 + 4);
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setAttribute('glow', new BufferAttribute(glow, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return { geometry, texture: map };
}

let material: MeshStandardNodeMaterial | null = null;

/** One material for all atlases: the texture comes from `mesh.userData.signs`, so there is one pipeline. */
export function signAtlasMaterial(first: Texture): MeshStandardNodeMaterial {
  if (material) return material;
  material = new MeshStandardNodeMaterial({ roughness: 0.5 });
  const map = texture(first, uv());
  const texel = Fn(() => {
    OnObjectUpdate(({ object }) => {
      const own = object?.userData.signs as Texture | undefined;
      if (own) map.value = own;
    });
    return map;
  })() as unknown as Node<'vec4'>;
  material.colorNode = texel;
  material.emissiveNode = texel.rgb.mul(globals.night).mul(attribute<'float'>('glow', 'float')).mul(1.8);
  return material;
}

