import { Color, DataTexture, DoubleSide, FloatType, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, NearestFilter, RGBAFormat, type Node, type NodeMaterial, type Object3D } from 'three/webgpu';
import { attribute, float, ivec2, mix, step, sRGBTransferEOTF, textureLoad, uniform, varying } from 'three/tsl';
import type { RenderClass } from '@contracts';
import { MATERIALS } from '../materials/table.ts';
import { globals } from './globals.ts';

/** Paint colours live on the mesh: `mesh.userData.paint = [primary, secondary]`. */
export type PaintPair = [Color, Color];

/** Material constants, one column per entry of the table. Row 0: layer, metres, roughness, metalness. Row 1: bump, emissive, night only. */
function createTable(): DataTexture {
  const w = MATERIALS.length;
  const data = new Float32Array(w * 2 * 4);
  MATERIALS.forEach((m, i) => {
    data.set([0, m.metres, m.roughness, m.metalness], i * 4);
    data.set([m.bump, m.emissive, m.glow === 'night' ? 1 : 0, 0], (w + i) * 4);
  });
  const t = new DataTexture(data, w, 2, RGBAFormat, FloatType);
  t.magFilter = t.minFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

const cache = new Map<RenderClass, NodeMaterial>();
let table: DataTexture | null = null;

/** One shared material per render class. */
export function classMaterial(cls: RenderClass): NodeMaterial {
  let m = cache.get(cls);
  if (!m) cache.set(cls, (m = create(cls)));
  return m;
}

function create(cls: RenderClass): NodeMaterial {
  table ??= createTable();
  const index = attribute<'float'>('material', 'float');
  const a = varying(textureLoad(table, ivec2(index.toInt(), 0)));
  const b = varying(textureLoad(table, ivec2(index.toInt(), 1)));
  const vertex = attribute<'vec4'>('color', 'vec4');
  const tint = varying(sRGBTransferEOTF(vertex.rgb) as Node<'vec3'>);
  const ao = varying(vertex.a);

  if (cls === 'paint') {
    const m = new MeshPhysicalNodeMaterial();
    const primary = uniform(new Color('#b02020')).onObjectUpdate(({ object }: { object?: Object3D | null }) => (object?.userData.paint as PaintPair | undefined)?.[0]);
    const secondary = uniform(new Color('#202020')).onObjectUpdate(({ object }: { object?: Object3D | null }) => (object?.userData.paint as PaintPair | undefined)?.[1]);
    const second = MATERIALS.findIndex((x) => x.id === 'paint-2');
    m.colorNode = mix(primary.rgb, secondary.rgb, step(float(second - 0.5), varying(index)).mul(step(varying(index), float(second + 0.5)))).mul(tint);
    m.roughnessNode = a.z;
    m.metalnessNode = float(0.25);
    m.clearcoatNode = float(1);
    m.clearcoatRoughnessNode = float(0.06);
    m.aoNode = ao;
    return m;
  }
  if (cls === 'glass') {
    const m = new MeshPhysicalNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
    m.colorNode = tint;
    m.roughnessNode = a.z;
    m.metalnessNode = float(0.1);
    m.opacityNode = float(0.42);
    return m;
  }
  const m = new MeshStandardNodeMaterial();
  if (cls === 'foliage') m.side = DoubleSide;
  m.colorNode = tint;
  m.roughnessNode = a.z;
  m.metalnessNode = a.w;
  m.aoNode = ao;
  m.emissiveNode = tint.mul(b.y).mul(mix(float(1), globals.night, b.z)).mul(2.5);
  return m;
}
