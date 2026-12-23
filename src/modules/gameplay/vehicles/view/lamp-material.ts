import { BufferAttribute, InstancedBufferAttribute, MeshStandardNodeMaterial, Vector4, type BufferGeometry, type Node, type Object3D } from 'three/webgpu';
import { attribute, dot, float, mix, sRGBTransferEOTF, step, uniform, varying, vec4 } from 'three/tsl';
import type { MeshData } from '@contracts';
import { globals } from '@kit/render/globals.ts';

/** How bright a lamp looks at full power, by kind: head, tail, left, right, reverse, siren-a, siren-b. */
const POWER = [9, 4.2, 5, 5, 5, 11, 11] as const;

/** Lamp states of one vehicle: kinds 0–3 and 4–6. Lives on `mesh.userData.lamps`. */
export type LampState = readonly [Vector4, Vector4];
export const lampState = (): LampState => [new Vector4(), new Vector4()];

let single: MeshStandardNodeMaterial | null = null;
let many: MeshStandardNodeMaterial | null = null;

/** Glass and bulbs of all lamps: a dull tint when off, light in the same tint when on. `copies` = state per instance. */
export function lampMaterial(copies: boolean): MeshStandardNodeMaterial {
  return copies ? (many ??= create(true)) : (single ??= create(false));
}

function create(copies: boolean): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ roughness: 0.18, metalness: 0 });
  m.name = copies ? 'vehicle lamps, instanced' : 'vehicle lamps';
  const state = (i: 0 | 1): Node<'vec4'> => (copies
    ? attribute<'vec4'>(i ? 'lampB' : 'lampA', 'vec4')
    : uniform(new Vector4()).onObjectUpdate(({ object }: { object?: Object3D | null }) => (object?.userData.lamps as LampState | undefined)?.[i]));
  const kind = attribute<'float'>('kind', 'float'), is = (n: number): Node<'float'> => step(kind.sub(n).abs(), 0.5) as Node<'float'>;
  const on = varying(dot(state(0), vec4(is(0), is(1), is(2), is(3)).mul(vec4(POWER[0], POWER[1], POWER[2], POWER[3])))
    .add(dot(state(1), vec4(is(4), is(5), is(6), 0).mul(vec4(POWER[4], POWER[5], POWER[6], 0)))));
  const tint = varying(sRGBTransferEOTF(attribute<'vec4'>('color', 'vec4').rgb) as Node<'vec3'>);
  m.colorNode = tint.mul(0.6);
  // The eye opens at night: the same lamp needs less.
  m.emissiveNode = tint.mul(on).mul(mix(float(1), float(0.55), globals.night));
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
