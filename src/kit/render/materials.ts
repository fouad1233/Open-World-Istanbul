import { Color, DoubleSide, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, type Node, type NodeMaterial, type Object3D } from 'three/webgpu';
import { cos, dFdx, dFdy, float, fwidth, mix, normalMap, normalView, positionViewDirection, sin, smoothstep, step, uniform, uv, vec2, vec3 } from 'three/tsl';
import type { RenderClass } from '@contracts';
import { material } from '../materials/table.ts';
import { foliageMaterial } from './foliage.ts';
import { glow } from './glow.ts';
import { vertexSurface, type VertexSurface } from './material-table.ts';
import { blotches, hash2 } from './noise.ts';
import { signClass } from './sign-material.ts';
import { sampleSurface, type SurfaceSample } from './surface-textures.ts';
import { weather } from './weather.ts';

/** Paint colours live on the mesh: `mesh.userData.paint = [primary, secondary]`. */
export type PaintPair = [Color, Color];

const cache = new Map<RenderClass, NodeMaterial>();

/** One shared material per render class. */
export function classMaterial(cls: RenderClass): NodeMaterial {
  let m = cache.get(cls);
  if (!m) cache.set(cls, (m = CREATE[cls]()));
  return m;
}

/** Turn and scale of the second copy; neither has a common multiple with the first. */
const TURN = 1.13, SECOND_SCALE = 0.79;

/**
 * Layers without joints show a turned copy of themselves in patches, so no feature returns at a regular step. The two are not mixed:
 * a ragged border hides better than a blur, and one read of each array is enough.
 */
function sampleWithoutRepeats(s: VertexSurface): SurfaceSample {
  const [c, k] = [Math.cos(TURN), Math.sin(TURN)];
  const p = s.repeat;
  const turned = vec2(p.x.mul(c).sub(p.y.mul(k)), p.x.mul(k).add(p.y.mul(c))).mul(SECOND_SCALE).add(0.37);
  // A few centimetres of white noise tear the border open.
  const torn = blotches(2.7, 1).add(hash2(p.mul(90).floor() as Node<'vec2'>).sub(0.5).mul(0.16));
  const other = step(0.5, torn).mul(s.loose);
  const at = (v: Node<'vec2'>, w: Node<'vec2'>): Node<'vec2'> => mix(v, w, other) as Node<'vec2'>;
  const t = sampleSurface(s.layer, at(p, turned as Node<'vec2'>), [at(dFdx(p), dFdx(turned)), at(dFdy(p), dFdy(turned))]);
  // The normal of the turned copy points in turned directions.
  const n = t.normal;
  const back = vec3(n.x.mul(c).add(n.y.mul(k)), n.y.mul(c).sub(n.x.mul(k)), n.z);
  return { ...t, normal: mix(n, back, other) as Node<'vec3'> };
}

function solid(): NodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const s = vertexSurface();
  const t = sampleWithoutRepeats(s);
  // Broad uneven fading of old surfaces. Smooth and metallic things stay clean.
  const old = smoothstep(0.5, 0.9, s.roughness);
  const fade = mix(1, blotches(6.5, 3).mul(0.22).add(0.89), old);
  // Occlusion only dims ambient light; a little of it in the colour keeps joints visible in the sun.
  const color = s.tint.mul(s.shade).mul(t.color).mul(fade).mul(mix(1, t.ao, 0.3));
  const w = weather({
    color: color as Node<'vec3'>,
    roughness: s.roughness.mul(t.roughness) as Node<'float'>,
    metalness: s.metalness,
    normal: vec3(t.normal.xy.mul(s.bump), t.normal.z) as Node<'vec3'>,
  }, { height: t.height, open: s.ao });
  m.colorNode = w.color;
  m.roughnessNode = w.roughness;
  m.metalnessNode = w.metalness;
  m.normalNode = normalMap(w.normal.mul(0.5).add(0.5));
  m.aoNode = s.ao.mul(t.ao);
  // Stained glass shines in the colours of its panes; plain layers are 1.
  m.emissiveNode = glow(s, t.height).mul(t.color).mul(w.snow.oneMinus());
  return m;
}

/** Tinted, more mirror the flatter you look at it. One pass, no refraction. */
function glass(): NodeMaterial {
  const m = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  m.forceSinglePass = true;
  const s = vertexSurface();
  const facing = normalView.dot(positionViewDirection).abs();
  const fresnel = facing.oneMinus().pow(4);
  m.colorNode = s.tint.mul(0.35);
  m.roughnessNode = s.roughness;
  m.metalnessNode = float(0.15);
  m.opacityNode = mix(0.38, 0.96, fresnel).add(smoothstep(0.3, 0.05, s.tint.g).mul(0.35)).clamp();
  return m;
}

/** Car paint: coloured base with metal flakes under a smooth clear coat. */
function paint(): NodeMaterial {
  const m = new MeshPhysicalNodeMaterial();
  const s = vertexSurface();
  const pick = (i: 0 | 1, fallback: string) => uniform(new Color(fallback)).onObjectUpdate(({ object }: { object?: Object3D | null }) => (object?.userData.paint as PaintPair | undefined)?.[i]);
  const isSecond = step(material('paint-2').index - 0.5, s.index).mul(step(s.index, material('paint-2').index + 0.5));
  const base = mix(pick(0, '#ffffff').rgb, pick(1, '#202020').rgb, isSecond).mul(s.tint);

  // Flakes are 1.5 mm wide and fade out before they turn into noise on the screen.
  const grain = uv().mul(650);
  const near = smoothstep(0.9, 0.25, fwidth(grain).length());
  const cell = grain.floor();
  const [r, a] = [hash2(cell), hash2(cell.add(19.7)).mul(6.283)];
  const flake = vec3(cos(a), sin(a), 0).mul(r.mul(r)).mul(near).mul(0.16);

  const w = weather({
    color: base as Node<'vec3'>, roughness: float(0.42), metalness: float(0.35), normal: vec3(0, 0, 1),
  }, { height: float(0.5), open: s.ao });
  m.colorNode = w.color;
  m.roughnessNode = w.roughness;
  m.metalnessNode = w.metalness;
  m.normalNode = normalView.add(flake).normalize();
  m.clearcoatNode = w.snow.oneMinus();
  m.clearcoatRoughnessNode = float(0.05);
  m.clearcoatNormalNode = normalView;
  m.aoNode = s.ao;
  return m;
}

const CREATE: Record<RenderClass, () => NodeMaterial> = { solid, glass, paint, foliage: foliageMaterial, sign: signClass };
