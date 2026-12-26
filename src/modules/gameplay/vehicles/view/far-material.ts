import { BufferAttribute, BufferGeometry, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { attribute, float, mix, normalWorldGeometry, positionGeometry, sRGBTransferEOTF, smoothstep, step, varying, vec3 } from 'three/tsl';
import type { MeshData, RenderClass } from '@contracts';
import { MATERIALS, material } from '@kit/materials/table.ts';
import { globals } from '@kit/render/globals.ts';
import { lampLight, lampStates } from './lamp-material.ts';

/** `part` of a vertex: lamps have their kind (0..6), the rest one of these. */
export const TRIM = -1, PAINT = -2, PAINT_2 = -3, GLASS = -4;

let shared: MeshStandardNodeMaterial | null = null;

/** Body, wheels, panes and lamps of a distant vehicle in one draw call: no texture at all, every choice is made per vertex. */
export function farMaterial(): MeshStandardNodeMaterial {
  if (shared) return shared;
  const m = (shared = new MeshStandardNodeMaterial());
  m.name = 'vehicle far';
  const look = attribute<'vec4'>('look', 'vec4'), part = look.w, is = (n: number): Node<'float'> => step(part.sub(n).abs(), 0.5) as Node<'float'>;
  const tint = sRGBTransferEOTF(attribute<'vec4'>('color', 'vec4').rgb) as Node<'vec3'>, own = attribute<'vec3'>('paint', 'vec3');
  const paint = is(PAINT), lamp = step(-0.5, part), glass = is(GLASS);
  const color = tint.mul(mix(vec3(1), own, paint)).mul(mix(float(1), 0.5, lamp)).mul(mix(float(1), 0.4, glass));
  const dust = smoothstep(0.75, 0.1, positionGeometry.y).mul(0.3).mul(glass.oneMinus()).mul(lamp.oneMinus());
  const snow = varying(smoothstep(0.35, 0.8, normalWorldGeometry.y).mul(globals.snow));
  m.colorNode = mix(varying(mix(color, vec3(0.2, 0.175, 0.145), dust)), vec3(0.84, 0.87, 0.92), snow);
  m.roughnessNode = mix(varying(mix(look.x, 0.7, dust)), 0.8, snow);
  m.metalnessNode = varying(look.y);
  m.aoNode = varying(attribute<'vec4'>('color', 'vec4').a);
  const sign = tint.mul(look.z);
  m.emissiveNode = varying(sign.add(tint.mul(lampLight(part, lampStates(true)))));
  return m;
}

/** All meshes of a level as one, with the constants of the material table written to the vertices. */
export function farGeometry(meshes: Partial<Record<RenderClass, MeshData>>, lamps: MeshData | null): BufferGeometry {
  const list = Object.entries(meshes).map(([cls, mesh]) => ({ cls, mesh: mesh as MeshData }));
  if (lamps) list.push({ cls: 'lamp', mesh: lamps });
  const vertices = list.reduce((n, l) => n + l.mesh.materials.length, 0), corners = list.reduce((n, l) => n + l.mesh.indices.length, 0);
  const position = new Float32Array(vertices * 3), normal = new Float32Array(vertices * 3), color = new Uint8Array(vertices * 4), look = new Float32Array(vertices * 4);
  const index = vertices < 65536 ? new Uint16Array(corners) : new Uint32Array(corners), second = material('paint-2').index;
  let v = 0, c = 0;
  for (const { cls, mesh } of list) {
    position.set(mesh.positions, v * 3);
    normal.set(mesh.normals, v * 3);
    color.set(mesh.colors, v * 4);
    mesh.materials.forEach((id, i) => {
      const m = MATERIALS[Math.floor(id)]!, at = (v + i) * 4;
      // An unlit lamp is a bright bowl behind glass.
      if (cls === 'lamp') look.set([0.16, id === 0 ? 0.45 : 0, 0, id], at);
      else if (cls === 'paint') look.set([0.2, 0, 0, Math.floor(id) === second ? PAINT_2 : PAINT], at);
      else if (cls === 'glass' || m.id === 'window') look.set([0.1, 0, 0, GLASS], at);
      else look.set([m.roughness, m.metalness, m.lit < 1 ? 0 : m.emissive, TRIM], at);
      if (cls === 'paint' && Math.floor(id) === second) color.set([27, 28, 30, 255], at);
    });
    for (let i = 0; i < mesh.indices.length; i++) index[c + i] = mesh.indices[i]! + v;
    v += mesh.materials.length;
    c += mesh.indices.length;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setAttribute('normal', new BufferAttribute(normal, 3));
  g.setAttribute('color', new BufferAttribute(color, 4, true));
  g.setAttribute('look', new BufferAttribute(look, 4));
  g.setIndex(new BufferAttribute(index, 1));
  return g;
}
