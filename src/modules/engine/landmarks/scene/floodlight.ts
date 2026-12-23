import { Color, Mesh, Vector2, type NodeMaterial, type Node, type Object3D } from 'three/webgpu';
import { attribute, normalWorldGeometry, positionWorld, smoothstep, uniform, vec4 } from 'three/tsl';
import { classMaterial, globals } from '@kit/render/index.ts';

/** Light on the walls, relative to white paper in the evening. */
const STRENGTH = 0.55;
const DARK = { color: new Color(0), span: new Vector2(0, 1) };

/**
 * The common wall material with the light of floodlights on it. Real lamps cannot do this: a mosque needs dozens of them, and
 * from the other shore the whole old town glows. `skyline` takes colour and height from the vertices (`flood`), `model` from
 * `mesh.userData.flood`.
 */
function floodMaterial(source: 'skyline' | 'model'): NodeMaterial {
  const base = classMaterial('solid') as NodeMaterial & { emissiveNode: Node<'vec3'> | null }, m = base.clone() as typeof base;
  const own = (object: Object3D | null | undefined): typeof DARK => (object?.userData.flood as typeof DARK | undefined) ?? DARK;
  const span = uniform(new Vector2(0, 1)).onObjectUpdate(({ object }) => own(object).span);
  const color = uniform(new Color(0)).onObjectUpdate(({ object }) => own(object).color);
  const light = source === 'skyline' ? attribute<'vec4'>('flood', 'vec4') : vec4(color, positionWorld.y.sub(span.x).mul(span.y).clamp());
  // The lamps stand below: roofs and domes get less, the upper end of a wall as well.
  const facing = smoothstep(1.15, -0.1, normalWorldGeometry.y), height = light.w.mul(0.5).oneMinus();
  const glow = (m.colorNode as Node<'vec3'>).mul(light.rgb).mul(facing).mul(height).mul(m.aoNode as Node<'float'>).mul(globals.night).mul(STRENGTH);
  m.emissiveNode = (base.emissiveNode ? base.emissiveNode.add(glow) : glow) as Node<'vec3'>;
  return m;
}

const made: Partial<Record<'skyline' | 'model', NodeMaterial>> = {};

export const skylineMaterial = (): NodeMaterial => (made.skyline ??= floodMaterial('skyline'));

/** Puts the floodlit material on the walls of a model that stands with its foot at `y`. */
export function floodlit(root: Object3D, color: string, y: number, height: number): void {
  const flood = { color: new Color(color), span: new Vector2(y, 1 / height) }, walls = classMaterial('solid');
  root.traverse((o) => {
    if (!(o instanceof Mesh) || o.material !== walls) return;
    o.material = made.model ??= floodMaterial('model');
    o.userData.flood = flood;
  });
}
