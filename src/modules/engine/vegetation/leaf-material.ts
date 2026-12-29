/** Plants made of leaves: levels 0 and 1 in front of the camera, and level 1 as shadow. */
import { type Node } from 'three/webgpu';
import { attribute, cross, dFdx, dFdy, Fn, float, int, mix, normalLocal, normalViewGeometry, positionView, positionViewDirection, positionWorld, smoothstep, varyingProperty, vec2, vec3, vec4, vertexIndex } from 'three/tsl';
import { LEAF_CUT } from '@kit/render/foliage.ts';
import { globals, sampleSurface, weather } from '@kit/render/index.ts';
import { PlantMaterial } from './lamp-shade.ts';
import { cosSin, grain, ownColor, readCode, readVertex, sway, turn, type F, type I, type PlantScene, type V2, type V3, type V4 } from './plant-nodes.ts';
import { BLEND, TO_LOD1, TO_PICTURE } from './reach.ts';
import { QUADS, STRIDE } from './shapes.ts';

type Out<T> = T & { assign(v: T): void };
const out = <T>(type: string, name: string): Out<T> => varyingProperty(type as 'float', name) as unknown as Out<T>;

/** `shadow`: drawn only into shadow maps; in the picture all its corners fall into one point. */
export function leafMaterial(scene: PlantScene, lod: 0 | 1, shadow = false): PlantMaterial {
  const uv = out<V2>('vec2', 'vPlantUv'), look = out<V4>('vec4', 'vPlantLook'), tint = out<V3>('vec3', 'vPlantTint'), level = out<V3>('vec3', 'vPlantLevel');
  const leaf = look.y, m = new PlantMaterial(leaf.mul(look.z) as F);

  const place = Fn(() => {
    const plant = attribute<'vec4'>('plant', 'vec4'), coming = plant.w.lessThan(0), code = readCode(coming.select(plant.w.add(1).negate(), plant.w) as F), shape = scene.shape(code.shape).toVar();
    const v = readVertex(scene.vertices, code.shape.mul(int(STRIDE)).add(int(lod * QUADS[0] * 4)).add(int(vertexIndex)) as I);
    const [c, s] = cosSin(code.yaw), seed = code.yaw.add(code.scale.mul(9.7)).toVar();
    const n = turn(v.normal, c, s).toVar();
    (normalLocal as unknown as Out<V3>).assign(n as unknown as V3);
    const p = sway(turn(v.p.mul(code.scale) as V3, c, s), seed, v.leaf, shape.z).toVar();
    const far = scene.eye.sub(vec3(plant.x, plant.y.add(shape.x.mul(code.scale).mul(0.4)), plant.z)).length().div(shape.w);
    // Whoever is inside a crown would see its twigs as shreds in the air: they make room, the wood stays.
    const crown = scene.eye.sub(vec3(plant.x, plant.y.add(shape.x.mul(code.scale).mul(0.62)), plant.z)).length().div(shape.y.max(1).mul(code.scale));
    const inside = mix(float(1), smoothstep(0.55, 1, crown), v.leaf);
    level.assign(vec3(smoothstep(TO_LOD1 * (1 - BLEND), TO_LOD1, far), smoothstep(TO_PICTURE * (1 - BLEND), TO_PICTURE, far), coming.select(scene.coming, 1).mul(inside)) as V3);
    uv.assign(v.uv);
    look.assign(vec4(v.layer, v.leaf, v.ao, v.leaf.mul(shape.y).mul(code.scale).mul(0.3)) as V4);
    tint.assign(v.tint.mul(mix(vec3(1), ownColor(seed, code.rank), v.leaf)) as V3);
    return p.add(plant.xyz);
  });

  const t = sampleSurface(look.x.add(0.5).toInt() as Node<'int'>, uv), wood = leaf.lessThan(0.5), solid = wood.or(t.height.greaterThan(LEAF_CUT));
  if (shadow) {
    m.positionNode = vec3(0, 0, 0);
    (m as unknown as { castShadowPositionNode: Node }).castShadowPositionNode = place();
    (m as unknown as { maskShadowNode: Node }).maskShadowNode = solid;
    m.colorNode = vec3(0.1);
    return m;
  }
  m.positionNode = place();
  // A card seen from its edge is only a bundle of lines; it thins out before that.
  const face = cross(dFdx(positionView), dFdy(positionView)).normalize(), edge = smoothstep(0.24, 0.06, face.dot(positionViewDirection).abs()), edgeOn = new URLSearchParams(globalThis.location?.search ?? '').has('hoist') ? edge.toVar() : edge;
  const g = grain(), here = lod === 0 ? g.greaterThanEqual(level.x) : g.lessThan(level.x).and(g.greaterThanEqual(level.y));
  m.maskNode = here.and(g.lessThan(level.z)).and(wood.or(t.height.greaterThan(mix(LEAF_CUT, 1, edgeOn))));
  const w = weather({
    color: tint.mul(t.color) as V3, roughness: mix(0.95, 0.76, leaf).mul(t.roughness) as F, metalness: float(0), normal: vec3(t.normal.xy.mul(1.2), t.normal.z) as V3,
  }, { height: t.ao, open: look.z });
  m.colorNode = w.color;
  m.roughnessNode = w.roughness;
  m.metalnessNode = w.metalness;
  m.normalNode = normalViewGeometry.add(vec3(w.normal.xy, 0)).normalize();
  m.aoNode = look.z.mul(t.ao);
  // The first leaves in the light do not darken those right behind them: they let it through.
  (m as unknown as { receivedShadowPositionNode: Node }).receivedShadowPositionNode = positionWorld.add(globals.sunDirection.mul(look.w));
  return m;
}
