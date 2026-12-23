import { BufferAttribute, BufferGeometry, Mesh, type Node } from 'three/webgpu';
import { attribute, Fn, modelWorldMatrix, positionLocal, varyingProperty, vec4 } from 'three/tsl';
import type { TileData, TileView } from '@contracts';
import { triangulate } from '@kit/model/geometry2d.ts';
import { WaterMaterial } from './water-material.ts';
import type { WaterShared } from './water-shared.ts';

/** The height model shows the surface of a lake as ground: the water is laid just above it, metres. */
const LIFT = 0.06;

/** All ponds of a tile as one flat mesh in tile coordinates; null if there are none. */
export function pondGeometry({ count, polyStart, ringStart, xz, level }: TileData['ponds']): BufferGeometry | null {
  const positions: number[] = [], index: number[] = [];
  for (let p = 0; p < count; p++) {
    const rings: Array<Array<[number, number]>> = [], base = positions.length / 3;
    for (let r = polyStart[p]!; r < polyStart[p + 1]!; r++) {
      const ring: Array<[number, number]> = [];
      for (let i = ringStart[r]!; i < ringStart[r + 1]!; i++) ring.push([xz[i * 2]!, xz[i * 2 + 1]!]);
      if (ring.length > 2) rings.push(ring);
    }
    const [outline, ...holes] = rings;
    if (!outline) continue;
    for (const ring of rings) for (const [x, z] of ring) positions.push(x, level[p]! + LIFT, z);
    // Counter-clockwise in x and z looks down; swapped, the triangles face the sky.
    const triangles = triangulate(outline, holes);
    for (let i = 0; i < triangles.length; i += 3) index.push(base + triangles[i]!, base + triangles[i + 2]!, base + triangles[i + 1]!);
  }
  if (!index.length) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

/** Lakes and ponds above sea level, tile by tile. */
export class Ponds {
  readonly #material: WaterMaterial;

  constructor(shared: WaterShared) {
    const p = varyingProperty('vec2', 'vPondPosition') as unknown as Node<'vec2'>;
    const position = Fn(() => {
      const at = attribute<'vec3'>('position', 'vec3');
      p.assign(modelWorldMatrix.mul(vec4(at, 1)).xz.sub(shared.uniforms.origin));
      return positionLocal;
    })() as unknown as Node<'vec3'>;
    this.#material = new WaterMaterial({ shared, position: () => position, p, pond: true });
  }

  build(tile: TileView): void {
    const geometry = pondGeometry(tile.data.ponds);
    if (!geometry) return;
    const mesh = new Mesh(geometry, this.#material);
    mesh.name = 'ponds';
    mesh.renderOrder = -18;
    mesh.receiveShadow = true;
    tile.group.add(mesh);
    tile.onDispose(() => {
      mesh.removeFromParent();
      geometry.dispose();
    });
  }

  dispose(): void {
    this.#material.dispose();
  }
}
