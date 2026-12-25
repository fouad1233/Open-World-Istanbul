import {
  BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataArrayTexture, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, LinearFilter, LinearMipmapLinearFilter, Mesh, RGBAFormat, Sphere, SRGBColorSpace, Vector3, type Material,
} from 'three/webgpu';
import type { JobMap } from '@contracts';
import type { SolidArrays } from '@contracts/ext/buildings.ts';
import { uploadOnce } from '@kit/render/upload-once.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import { FRONT_STRIDE } from './build/fronts.ts';

/** Bounds from known limits: cheaper than looking at every vertex. */
export function bound(g: BufferGeometry, x: number, z: number, size: number, low: number, high: number): void {
  g.boundingSphere = new Sphere(new Vector3(x + size / 2, (low + high) / 2, z + size / 2), Math.hypot(size, high - low, size) / 2 + 4);
}

export function still<T extends Mesh>(mesh: T, name: string): T {
  mesh.name = name;
  mesh.matrixAutoUpdate = false;
  mesh.receiveShadow = true;
  return mesh;
}

/** One quad drawn once per shop front, and once more for its light on the pavement. */
export function frontMeshes(rows: Float32Array, low: number, high: number, material: Material, spill: Material): [front: Mesh, light: Mesh] {
  const g = new InstancedBufferGeometry(), data = new InstancedInterleavedBuffer(rows, FRONT_STRIDE);
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  for (let i = 0; i < FRONT_STRIDE / 4; i++) g.setAttribute(`f${i}`, new InterleavedBufferAttribute(data, 4, i * 4));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = rows.length / FRONT_STRIDE;
  bound(g, 0, 0, TILE_SIZE, low, high);
  const light = still(new Mesh(g, spill), 'light of the shops');
  light.receiveShadow = light.visible = false;
  return [still(new Mesh(g, material), 'shop fronts'), light];
}

export function solidGeometry(a: SolidArrays): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(a.positions, 3));
  g.setAttribute('normal', new BufferAttribute(a.normals, 3));
  g.setAttribute('uv', new BufferAttribute(a.uvs, 2));
  g.setAttribute('color', new BufferAttribute(a.colors, 4, true));
  g.setAttribute('material', new BufferAttribute(a.materials, 1));
  g.setIndex(new BufferAttribute(a.materials.length < 65536 ? Uint16Array.from(a.indices) : a.indices, 1));
  return g;
}

export function ledGeometry({ positions, uvs, indices }: { positions: Float32Array; uvs: Float32Array; indices: Uint32Array }): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(positions, 3));
  g.setAttribute('uv', new BufferAttribute(uvs, 2));
  g.setIndex(new BufferAttribute(indices, 1));
  g.computeVertexNormals();
  return g;
}

export function pictureTexture({ width, height, layers, data }: JobMap['shopfronts/windows']['out']): DataArrayTexture {
  const t = new DataArrayTexture(data, width, height, layers);
  t.name = 'shopfronts-windows';
  t.format = RGBAFormat;
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  uploadOnce(t).needsUpdate = true;
  return t;
}
