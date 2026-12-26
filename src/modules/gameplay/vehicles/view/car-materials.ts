import { Color, CustomBlending, DoubleSide, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, OneFactor, OneMinusSrcAlphaFactor, Vector2, type Node, type NodeMaterial, type Object3D } from 'three/webgpu';
import { attribute, cos, float, fwidth, mix, normalMap, normalView, normalWorldGeometry, positionLocal, positionView, positionViewDirection, sin, smoothstep, sRGBTransferEOTF, step, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { RenderClass } from '@contracts';
import { material } from '@kit/materials/table.ts';
import { classMaterial, type PaintPair } from '@kit/render/index.ts';
import { globals } from '@kit/render/globals.ts';
import { vertexSurface, type VertexSurface } from '@kit/render/material-table.ts';
import { blotches, hash2 } from '@kit/render/noise.ts';
import { sampleSurface } from '@kit/render/surface-textures.ts';
import { weather } from '@kit/render/weather.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/** `fine` = lacquer over flakes, for the few cars within reach; `plain` = one glossy layer. */
export type CarSurface = 'fine' | 'plain' | 'trim' | 'glass';

/** x = how dirty the sills are, y = 0..1 of its own. Lives on `mesh.userData.wear`. */
export type Wear = Vector2;

const DUST = vec3(0.2, 0.175, 0.145);
const cache = new Map<CarSurface, NodeMaterial>();

/** Shared by all vehicles close up. */
export function carMaterial(what: CarSurface): NodeMaterial {
  let m = cache.get(what);
  if (!m) {
    m = what === 'trim' ? trim() : what === 'glass' ? glass() : paint(what === 'fine');
    m.name = `vehicle ${what}`;
    cache.set(what, m);
  }
  return m;
}

/** What replaces the material of a model; the classes a vehicle does not treat specially keep theirs. */
export function carMaterialFor(cls: RenderClass, fine: boolean): NodeMaterial {
  return cls === 'paint' ? carMaterial(fine ? 'fine' : 'plain') : cls === 'solid' ? carMaterial('trim') : cls === 'glass' ? carMaterial('glass') : classMaterial(cls);
}

const wear = (): Node<'vec2'> => uniform(new Vector2(0.3, 0.5)).onObjectUpdate(({ object }: { object?: Object3D | null }) => object?.userData.wear as Wear | undefined) as unknown as Node<'vec2'>;

/** `vertexSurface` in fewer variables between the stages: together with skin, shadows and height the browser's limit of 16 is near. */
function packed(): VertexSurface & { height: F } {
  const raw = attribute<'float'>('material', 'float'), color = attribute<'vec4'>('color', 'vec4');
  const look = varying(vec4(sRGBTransferEOTF(color.rgb) as V3, color.a)), rest = varying(vec2(raw.floor(), positionLocal.y));
  return { ...vertexSurface(), tint: look.rgb as V3, ao: look.a as F, index: rest.x as F, height: rest.y as F };
}

/** Road dirt: thick at the sills, thin at the belt, in uneven patches. */
const dirt = (w: Node<'vec2'>, height: F): F => smoothstep(0.95, 0.12, height.add(blotches(0.6, 4).mul(0.5))).mul(w.x) as F;

/** Size of a pixel on the surface, metres. */
const pixel = (): F => fwidth(positionView).length() as F;

function paint(fine: boolean): NodeMaterial {
  const m = fine ? new MeshPhysicalNodeMaterial() : new MeshStandardNodeMaterial();
  const s = packed(), w = wear();
  const pick = (i: 0 | 1, fallback: string): V3 => uniform(new Color(fallback)).onObjectUpdate(({ object }: { object?: Object3D | null }) => (object?.userData.paint as PaintPair | undefined)?.[i]) as unknown as V3;
  const second = material('paint-2').index, isSecond = step(s.index.sub(second).abs(), 0.5);
  const own = mix(pick(0, '#ffffff'), pick(1, '#202020'), isSecond) as V3;
  // Panel gaps are the only painted faces with baked shade. Dark close up; before they get thinner than a pixel they melt into the panel.
  const gap = smoothstep(0.94, 0.86, s.ao), wide = smoothstep(0.0075, 0.0025, pixel());
  const base = own.mul(mix(s.tint, vec3(0.86), gap)).mul(mix(1, mix(0.94, 0.2, wide), gap));
  const soil = dirt(w, s.height), color = mix(base, DUST, soil.mul(0.75));

  if (!fine) {
    const snow = smoothstep(0.35, 0.8, normalWorldGeometry.y).mul(globals.snow);
    m.colorNode = mix(color, vec3(0.84, 0.87, 0.92), snow);
    m.roughnessNode = mix(mix(0.13, 0.6, soil), 0.8, snow);
    m.metalnessNode = float(0);
    m.aoNode = mix(1, s.ao, 0.5);
    return m;
  }

  // Silver, blue and grey are metallic lacquers; white, taxi yellow and signal red are not.
  const most = own.r.max(own.g).max(own.b), least = own.r.min(own.g).min(own.b);
  const metallic = smoothstep(0.55, 0.25, most.sub(least)).mul(smoothstep(0.75, 0.5, least)).mul(gap.oneMinus());
  // Flakes are 1.5 mm wide and fade out before they turn into noise on the screen.
  const grain = uv().mul(650), cell = grain.floor(), near = smoothstep(0.9, 0.25, fwidth(grain).length());
  const r = hash2(cell), a = hash2(cell.add(19.7)).mul(6.283);
  const flake = vec3(cos(a), sin(a), 0).mul(r.mul(r)).mul(near).mul(metallic).mul(0.2);

  const wet = weather({ color: color as V3, roughness: mix(0.42, 0.8, soil) as F, metalness: metallic.mul(soil.oneMinus()).mul(0.55) as F, normal: vec3(0, 0, 1) as V3 }, { height: float(0.5) as F, open: float(1) as F });
  m.colorNode = wet.color;
  m.roughnessNode = wet.roughness;
  m.metalnessNode = wet.metalness;
  m.normalNode = normalView.add(flake).normalize();
  m.aoNode = mix(1, s.ao, 0.5);

  // Lacquer is never flat: waves 9 mm long, a few thousandths of a radian deep.
  const p = uv().mul(700), waves = smoothstep(1.6, 0.4, fwidth(p).length());
  const peel = vec2(sin(p.x.add(sin(p.y.mul(0.63)).mul(1.7))), sin(p.y.mul(1.09).add(sin(p.x.mul(0.57)).mul(1.9)))).mul(waves).mul(0.006);
  // Beads of rain, 5 to 9 mm wide, each a small lens.
  const q = uv().mul(85), at = q.floor(), to = q.fract().sub(0.5).sub(vec2(hash2(at.add(3.1)), hash2(at.add(7.7))).sub(0.5).mul(0.4)), far = to.length(), size = hash2(at.add(1.3)).mul(0.2).add(0.12);
  const bead = smoothstep(size, size.mul(0.8), far).mul(step(0.35, hash2(at.add(11.9)))).mul(smoothstep(0.7, 0.25, fwidth(q).length())).mul(smoothstep(0.15, 0.6, globals.wetness));
  const coat = m as MeshPhysicalNodeMaterial;
  coat.clearcoatNode = wet.snow.oneMinus().mul(soil.mul(0.8).oneMinus()).mul(gap.oneMinus());
  coat.clearcoatRoughnessNode = mix(0.035, 0.3, soil);
  coat.clearcoatNormalNode = normalView.add(vec3(peel.add(to.div(size).mul(bead).mul(0.5)), 0)).normalize();
  return m;
}

/** Everything that is neither paint nor glass: tyres, plastic, chrome, seats. One texture read less than the material of the city. */
function trim(): NodeMaterial {
  const m = new MeshStandardNodeMaterial(), s = packed(), t = sampleSurface(s.layer, s.repeat), w = wear();
  const tyre = step(s.index.sub(material('rubber').index).abs(), 0.5);
  // Rubber is grey with dust and worn unevenly; it has no highlight of its own.
  const dusty = blotches(0.35, 7).mul(0.6).add(0.2).mul(w.x.add(0.12)), soil = mix(dirt(w, s.height).mul(0.7), dusty, tyre).mul(smoothstep(0.2, 0.6, s.ao)).clamp();
  // Lamps and screens shine and reflect little. No window lots as in houses: they would cost three more variables between the stages.
  const shade = mix(1, 0.3, smoothstep(0.15, 0.4, s.emissive));
  const wet = weather({
    color: mix(s.tint.mul(shade).mul(t.color).mul(mix(1, 1.35, tyre)), DUST, soil.mul(mix(0.6, 0.5, tyre))) as V3,
    roughness: mix(s.roughness.mul(t.roughness), 0.85, soil) as F, metalness: s.metalness.mul(soil.oneMinus()) as F,
    normal: vec3(t.normal.xy.mul(s.bump), t.normal.z) as V3,
  }, { height: t.height, open: s.ao });
  m.colorNode = wet.color;
  m.roughnessNode = wet.roughness;
  m.metalnessNode = wet.metalness;
  m.normalNode = normalMap(wet.normal.mul(0.5).add(0.5));
  m.aoNode = s.ao.mul(t.ao);
  m.emissiveNode = s.tint.mul(s.emissive).mul(mix(1, globals.night, s.nightOnly)).mul(step(0.999, s.lit)).mul(1.8);
  return m;
}

/**
 * Tinted panes, dark from outside because little light comes back out. Reflections are added on top of what lies behind
 * (`One, 1 - alpha`), so a clear lamp cover mirrors the sky as strongly as a dark window. Seen from the seat it is clear.
 */
function glass(): NodeMaterial {
  const m = new MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  m.forceSinglePass = true;
  m.blending = CustomBlending;
  m.blendSrc = OneFactor;
  m.blendDst = OneMinusSrcAlphaFactor;
  const s = packed(), facing = normalView.dot(positionViewDirection).abs(), clear = s.tint.r.max(s.tint.g).max(s.tint.b);
  // Window `#3c494f`, darker for the rear of a van, brighter tints are covers of lamps and windscreens of motorcycles.
  const pane = mix(mix(0.62, 0.4, smoothstep(0.045, 0.07, clear)), 0.13, smoothstep(0.09, 0.16, clear));
  const outside = smoothstep(0.7, 2.2, positionView.z.negate());
  const opacity = mix(pane.mul(mix(0.25, 1, outside)), 0.95, facing.oneMinus().pow(5).mul(outside));
  m.colorNode = s.tint.mul(0.3).mul(opacity);
  m.opacityNode = opacity;
  m.roughnessNode = float(0.04);
  m.metalnessNode = float(0);
  return m;
}
