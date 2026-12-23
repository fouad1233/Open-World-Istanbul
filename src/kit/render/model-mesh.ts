import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, type Object3D } from 'three/webgpu';
import type { MeshData, ModelData, ModelInstance, ModelNode, RenderClass } from '@contracts';
import { classMaterial, type PaintPair } from './materials.ts';
import { signMaterial } from './signs.ts';

export function meshGeometry(data: MeshData): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new BufferAttribute(data.normals, 3));
  g.setAttribute('uv', new BufferAttribute(data.uvs, 2));
  g.setAttribute('color', new BufferAttribute(data.colors, 4, true));
  g.setAttribute('material', new BufferAttribute(data.materials, 1));
  g.setIndex(new BufferAttribute(data.positions.length / 3 < 65536 ? new Uint16Array(data.indices) : data.indices, 1));
  return g;
}

/** GPU side of one model: geometries are shared by all its copies. */
export class ModelAsset {
  readonly data: ModelData;
  readonly #geometries = new Map<MeshData, BufferGeometry>();
  users = 0;

  constructor(data: ModelData) {
    this.data = data;
  }

  geometry(mesh: MeshData): BufferGeometry {
    let g = this.#geometries.get(mesh);
    if (!g) this.#geometries.set(mesh, (g = meshGeometry(mesh)));
    return g;
  }

  dispose(): void {
    for (const g of this.#geometries.values()) g.dispose();
    this.#geometries.clear();
  }
}

/** Builds scene objects for a model. */
export function createModel(source: ModelData | ModelAsset): ModelInstance {
  const asset = source instanceof ModelAsset ? source : new ModelAsset(source);
  asset.users++;
  const { data } = asset;
  const root = new Group();
  const nodes = new Map<string, Object3D>([['root', root]]);
  const paint: PaintPair = [new Color('#b02020'), new Color('#202020')];

  const fill = (target: Object3D, node: ModelNode, matrices?: Float32Array): void => {
    for (const [cls, mesh] of Object.entries(node.meshes) as Array<[RenderClass, MeshData]>) {
      const geometry = asset.geometry(mesh);
      const material = classMaterial(cls);
      let object: Mesh;
      if (matrices) {
        const im = new InstancedMesh(geometry, material, matrices.length / 16);
        const m = new Matrix4();
        for (let i = 0; i < im.count; i++) im.setMatrixAt(i, m.fromArray(matrices, i * 16));
        im.computeBoundingSphere();
        object = im;
      } else object = new Mesh(geometry, material);
      object.castShadow = cls !== 'glass';
      object.receiveShadow = cls !== 'glass';
      object.userData.paint = paint;
      target.add(object);
    }
  };

  for (const node of data.nodes) {
    let target = nodes.get(node.name);
    if (!target) {
      target = new Group();
      target.name = node.name;
      target.position.fromArray(node.position);
      target.rotation.set(node.rotation[0], node.rotation[1], node.rotation[2]);
      nodes.get(node.parent ?? 'root')!.add(target);
      nodes.set(node.name, target);
    }
    fill(target, node);
  }
  for (const inst of data.instances) fill(nodes.get(inst.node.parent ?? 'root')!, inst.node, inst.matrices);

  if (typeof document !== 'undefined') {
    for (const sign of data.signs) {
      const [a, b, , d] = sign.corners;
      const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(sign.corners.flat()), 3));
      g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.computeVertexNormals();
      const mesh = new Mesh(g, signMaterial(sign, w / Math.max(h, 0.01)));
      mesh.receiveShadow = true;
      root.add(mesh);
    }
  }

  const anchors = new Map(data.anchors.map((a) => [a.name, a]));
  return {
    root,
    node: (name) => nodes.get(name),
    anchor: (name) => anchors.get(name),
    setPaint: (primary, secondary) => {
      paint[0].set(primary);
      if (secondary) paint[1].set(secondary);
    },
    dispose: () => {
      root.removeFromParent();
      if (--asset.users <= 0) asset.dispose();
    },
  };
}
