import { BufferAttribute, InstancedBufferAttribute, MeshStandardNodeMaterial, Vector4, type BufferGeometry, type Node, type Object3D } from 'three/webgpu';
import { attribute, dot, float, fwidth, mix, normalView, positionGeometry, positionViewDirection, sRGBTransferEOTF, sin, smoothstep, step, uniform, varying, vec4 } from 'three/tsl';
import type { MeshData } from '@contracts';
import { globals } from '@kit/render/globals.ts';

/** How bright a lamp looks at full power, by kind: head, tail, left, right, reverse, siren-a, siren-b. */
const POWER = [9, 4.2, 5, 5, 5, 11, 11] as const;

/** Lamp states of one vehicle: kinds 0–3 and 4–6. Lives on `mesh.userData.lamps`. */
export type LampState = readonly [Vector4, Vector4];
export const lampState = (): LampState => [new Vector4(), new Vector4()];

type States = readonly [Node<'vec4'>, Node<'vec4'>];

/** The two halves of the lamp state in the shader. `copies` = one state per instance. */
export const lampStates = (copies: boolean): States => {
  const state = (i: 0 | 1): Node<'vec4'> => (copies
    ? attribute<'vec4'>(i ? 'lampB' : 'lampA', 'vec4')
    : uniform(new Vector4()).onObjectUpdate(({ object }: { object?: Object3D | null }) => (object?.userData.lamps as LampState | undefined)?.[i]) as unknown as Node<'vec4'>);
  return [state(0), state(1)];
};

/** How bright a vertex of kind `kind` shines. The eye opens at night: the same lamp needs less. */
export function lampLight(kind: Node<'float'>, [a, b]: States): Node<'float'> {
  const is = (n: number): Node<'float'> => step(kind.sub(n).abs(), 0.5) as Node<'float'>;
  return dot(a, vec4(is(0), is(1), is(2), is(3)).mul(vec4(POWER[0], POWER[1], POWER[2], POWER[3])))
    .add(dot(b, vec4(is(4), is(5), is(6), 0).mul(vec4(POWER[4], POWER[5], POWER[6], 0)))).mul(mix(float(1), float(0.55), globals.night)) as Node<'float'>;
}

let shared: MeshStandardNodeMaterial | null = null;

/**
 * Bowls and bulbs of the lamps of one vehicle close up. A fluted reflector: bright where it looks at the eye, dark towards its
 * edges, with ribs 14 mm apart; switched on, the ribs carry the light and the middle is the hottest.
 */
export function lampMaterial(): MeshStandardNodeMaterial {
  if (shared) return shared;
  const m = (shared = new MeshStandardNodeMaterial());
  m.name = 'vehicle lamps';
  const kind = attribute<'float'>('kind', 'float'), on = varying(lampLight(kind, lampStates(false)));
  const tint = varying(sRGBTransferEOTF(attribute<'vec4'>('color', 'vec4').rgb) as Node<'vec3'>);
  const x = positionGeometry.x.mul(Math.PI * 2 / 0.014), ribs = mix(0.5, sin(x).mul(0.5).add(0.5), smoothstep(2.4, 0.9, fwidth(x)));
  const facing = normalView.dot(positionViewDirection).clamp(), bowl = facing.mul(facing).mul(ribs.mul(0.6).add(0.55));
  const clear = varying(step(kind, 0.5).add(step(kind.sub(4).abs(), 0.5)));
  m.colorNode = tint.mul(bowl.mul(0.7).add(0.14));
  m.metalnessNode = clear.mul(0.7);
  m.roughnessNode = ribs.mul(0.14).add(0.08);
  m.emissiveNode = tint.mul(on).mul(bowl.mul(1.15).add(0.25));
  return m;
}

export function lampGeometry(g: BufferGeometry, data: MeshData): BufferGeometry {
  g.setAttribute('position', new BufferAttribute(data.positions, 3));
  g.setAttribute('normal', new BufferAttribute(data.normals, 3));
  g.setAttribute('uv', new BufferAttribute(data.uvs, 2));
  g.setAttribute('color', new BufferAttribute(data.colors, 4, true));
  g.setAttribute('kind', new BufferAttribute(data.materials, 1));
  g.setIndex(new BufferAttribute(data.positions.length / 3 < 65536 ? Uint16Array.from(data.indices) : data.indices, 1));
  return g;
}

export const copiesOf = (values: Float32Array): InstancedBufferAttribute => new InstancedBufferAttribute(values, 4);
