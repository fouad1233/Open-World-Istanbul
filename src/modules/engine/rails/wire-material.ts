import { BufferAttribute, DoubleSide, InstancedBufferGeometry, InterleavedBufferAttribute, InstancedInterleavedBuffer, MeshBasicNodeMaterial, Sphere, Vector3, type Node } from 'three/webgpu';
import { attribute, cameraPosition, cameraProjectionMatrix, color, cross, float, max, mix, modelPosition, positionGeometry, screenSize, varying } from 'three/tsl';
import { globals } from '@kit/render/globals.ts';
import { TILE_SIZE } from '@kit/world/index.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/**
 * Thin wires that neither flicker nor vanish: a band that faces the camera, never narrower than a pixel. What it is too
 * wide it gives back as transparency.
 */
export function wireMaterial(): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  const a = attribute<'vec3'>('wireFrom', 'vec3') as unknown as V3, b = attribute<'vec3'>('wireTo', 'vec3') as unknown as V3, radius = attribute<'float'>('wireRadius', 'float') as unknown as F;
  const p = mix(a, b, positionGeometry.y) as V3, view = cameraPosition.sub(modelPosition).sub(p) as V3, distance = view.length() as F;
  // Half a pixel in metres at this distance.
  const pixel = distance.div((cameraProjectionMatrix as unknown as { element(column: number): Node<'vec4'> }).element(1).y.mul(screenSize.y)) as F, half = max(radius, pixel.mul(1.1)) as F;
  m.positionNode = p.add(cross(b.sub(a), view).normalize().mul(positionGeometry.x).mul(half));
  m.colorNode = color('#23272a').mul(float(1).sub(globals.night.mul(0.75)));
  m.opacityNode = varying(radius.div(half).pow(0.75)) as F;
  return m;
}

const SQUARE = new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]);

/** One small square, drawn once per piece of wire. The attributes are not called `from` and `to`: WGSL reserves such words. */
export function wireGeometry(wires: Float32Array): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry(), data = new InstancedInterleavedBuffer(wires, 7);
  g.setAttribute('position', new BufferAttribute(SQUARE, 3));
  g.setAttribute('wireFrom', new InterleavedBufferAttribute(data, 3, 0));
  g.setAttribute('wireTo', new InterleavedBufferAttribute(data, 3, 3));
  g.setAttribute('wireRadius', new InterleavedBufferAttribute(data, 1, 6));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = wires.length / 7;
  let low = Infinity, high = -Infinity;
  for (let i = 1; i < wires.length; i += 7) low = Math.min(low, wires[i]), high = Math.max(high, wires[i]);
  g.boundingSphere = new Sphere(new Vector3(TILE_SIZE / 2, (low + high) / 2, TILE_SIZE / 2), TILE_SIZE * 0.75 + (high - low));
  return g;
}
