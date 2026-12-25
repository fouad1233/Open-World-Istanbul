import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, type Object3D } from 'three/webgpu';
import type { MeshData, ModelData, ModelInstance, ModelNode, RenderClass } from '@contracts';
import { glowSeeds } from '../materials/glow-seeds.ts';
import { classMaterial, type PaintPair } from './materials.ts';
import { signGeometry } from './sign-material.ts';

export function meshGeometry(data: MeshData): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new BufferAttribute(data.normals, 3));
  g.setAttribute('uv', new BufferAttribute(data.uvs, 2));
  g.setAttribute('color', new BufferAttribute(data.colors, 4, true));
  g.setAttribute('material', new BufferAttribute(glowSeeds(data.materials, data.positions, data.indices), 1));
  g.setIndex(new BufferAttribute(data.positions.length / 3 < 65536 ? new Uint16Array(data.indices) : data.indices, 1));
  return g;
}

/** GPU side of one model: geometries are shared by all its copies. */
export class ModelAsset {
  readonly data: ModelData;
  readonly #geometries = new Map<MeshData, BufferGeometry>();
  #signs: BufferGeometry | null = null;
  users = 0;

  constructor(data: ModelData) {
    this.data = data;
  }

  geometry(mesh: MeshData): BufferGeometry {
    let g = this.#geometries.get(mesh);
    if (!g) this.#geometries.set(mesh, (g = meshGeometry(mesh)));
    return g;
  }

  /** All texts of the model in one mesh; null without signs or without a page. */
  signs(): BufferGeometry | null {
    return (this.#signs ??= signGeometry(this.data.signs));
  }

  dispose(): void {
    this.#signs?.dispose();
    this.#signs = null;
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
  // White until somebody calls `setPaint`: a door or a kiosk of a landmark keeps the colour its author gave it.
  const paint: PaintPair = [new Color('#ffffff'), new Color('#202020')];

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

  const signs = asset.signs();
  if (signs) {
    const mesh = new Mesh(signs, classMaterial('sign'));
    mesh.receiveShadow = true;
    root.add(mesh);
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
