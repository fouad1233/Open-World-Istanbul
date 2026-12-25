import { BufferAttribute, BufferGeometry, InstancedInterleavedBuffer, InstancedBufferGeometry, InterleavedBufferAttribute, Mesh, Sphere, Vector3, type Material } from 'three/webgpu';
import type { RailArrays, SolidArrays } from '@contracts/ext/buildings.ts';
import { blocksOf, type BlockArea } from '@kit/render/blocks.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import { WALL_STRIDE } from './shell/wall-rows.ts';

/** Bounds from known limits: cheaper than looking at every vertex on the main thread. */
function bound(g: BufferGeometry, x0: number, x1: number, low: number, high: number, z0: number, z1: number): void {
  g.boundingSphere = new Sphere(new Vector3((x0 + x1) / 2, (low + high) / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, high - low, z1 - z0) / 2 + 12);
}

function still<T extends Mesh>(mesh: T, name: string): T {
  mesh.name = name;
  mesh.matrixAutoUpdate = false;
  mesh.receiveShadow = true;
  return mesh;
}

/** One quad drawn once per piece of wall. */
export function wallMesh(walls: Float32Array, low: number, high: number, material: Material): Mesh<InstancedBufferGeometry> {
  const g = new InstancedBufferGeometry(), data = new InstancedInterleavedBuffer(walls, WALL_STRIDE);
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
  // Level part 0 is all the weather functions ask for.
  g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  for (let i = 0; i < 6; i++) g.setAttribute(`w${i}`, new InterleavedBufferAttribute(data, 4, i * 4));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = walls.length / WALL_STRIDE;
  bound(g, 0, TILE_SIZE, low, high, 0, TILE_SIZE);
  const mesh = still(new Mesh(g, material), 'walls');
  mesh.castShadow = true;
  return mesh;
}

const indexOf = (indices: Uint32Array, vertices: number): BufferAttribute => new BufferAttribute(vertices < 65536 ? Uint16Array.from(indices) : indices, 1);

export function solidMesh(a: SolidArrays, area: readonly [number, number, number, number], low: number, high: number, material: Material, name: string): Mesh {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(a.positions, 3));
  g.setAttribute('normal', new BufferAttribute(a.normals, 3));
  g.setAttribute('uv', new BufferAttribute(a.uvs, 2));
  g.setAttribute('color', new BufferAttribute(a.colors, 4, true));
  g.setAttribute('material', new BufferAttribute(a.materials, 1));
  g.setIndex(indexOf(a.indices, a.materials.length));
  bound(g, area[0], area[1], low, high, area[2], area[3]);
  const mesh = still(new Mesh(g, material), name);
  mesh.castShadow = true;
  return mesh;
}

/** The same mesh in squares, so that shadow maps and the view take only the part they need. */
export function inSquares(mesh: Mesh, side: number, area: BlockArea): Mesh[] {
  return blocksOf(mesh.geometry, side, area).map((g) => {
    if (g === mesh.geometry) return mesh;
    const m = still(new Mesh(g, mesh.material), mesh.name);
    m.castShadow = mesh.castShadow;
    return m;
  });
}

export function railMesh(a: RailArrays, area: readonly [number, number, number, number], low: number, high: number, material: Material): Mesh {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(a.positions, 3));
  g.setAttribute('normal', new BufferAttribute(a.normals, 3));
  g.setAttribute('uv', new BufferAttribute(a.uvs, 2));
  g.setAttribute('color', new BufferAttribute(a.colors, 4, true));
  g.setIndex(indexOf(a.indices, a.positions.length / 3));
  bound(g, area[0], area[1], low, high, area[2], area[3]);
  return still(new Mesh(g, material), 'railings');
}
