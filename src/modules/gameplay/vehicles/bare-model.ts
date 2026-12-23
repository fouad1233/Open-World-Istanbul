import { Group, Object3D } from 'three/webgpu';
import type { ModelData, ModelInstance } from '@contracts';

/** Nodes and anchors without anything to see: stands in for the `models` service in tests. */
export function bareModel(data: ModelData): ModelInstance {
  const root = new Group(), nodes = new Map<string, Object3D>([['root', root]]);
  for (const n of data.nodes) {
    if (n.name === 'root') continue;
    const o = new Object3D();
    o.name = n.name;
    o.position.fromArray(n.position);
    o.rotation.set(...n.rotation);
    nodes.get(n.parent ?? 'root')!.add(o);
    nodes.set(n.name, o);
  }
  const anchors = new Map(data.anchors.map((a) => [a.name, a]));
  return { root, node: (name) => nodes.get(name), anchor: (name) => anchors.get(name), setPaint: () => {}, dispose: () => root.removeFromParent() };
}
