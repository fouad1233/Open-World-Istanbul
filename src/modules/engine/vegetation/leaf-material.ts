/** Plants made of leaves: levels 0 and 1 in front of the camera, and level 1 as shadow. */
import { type Node } from 'three/webgpu';
import { attribute, cross, dFdx, dFdy, Fn, float, int, mix, normalLocal, normalViewGeometry, positionView, positionViewDirection, positionWorld, smoothstep, texture, varyingProperty, vec2, vec3, vec4, vertexIndex } from 'three/tsl';
import { LEAF_CUT } from '@kit/render/foliage.ts';
import { globals, surfaceArrays, weather } from '@kit/render/index.ts';
import { ALBEDO_SCALE, normalMaps } from '@kit/render/surface-textures.ts';
import { PlantMaterial } from './lamp-shade.ts';
import { cosSin, grain, grown, left, own, ownColor, readCard, readCode, readVertex, sway, turn, way, type F, type I, type PlantScene, type V2, type V3, type V4 } from './plant-nodes.ts';
import { FEWER, LEAVE, PICTURE, SHADOW } from './reach.ts';
import { QUADS, STRIDE } from './shapes.ts';

type Out<T> = T & { assign(v: T): void };
const out = <T>(type: string, name: string): Out<T> => varyingProperty(type as 'float', name) as unknown as Out<T>;
/**
 * Like `sampleSurface`, with a softer picture of the leaves: `blur` = how many sizes smaller than usual. Far away a leaf is smaller than a pixel and a crown
 * would be salt and pepper that sparkles with every movement; so it is made of patches of two or three pixels. The mask keeps its coverage in all sizes.
 */
function leaves(layer: I, uv: V2, blur: F | null): { color: V3; roughness: F; normal: V3; ao: F; height: F } {
  const { color, detail } = surfaceArrays(), read = (map: typeof color): V4 => {
    const t = texture(map, uv).depth(layer);
    return (blur ? t.bias(blur) : t) as unknown as V4;
  };
  const c = read(color), d = read(detail), tilt = d.xy.mul(2).sub(1).mul(normalMaps);
  return { color: c.rgb.div(ALBEDO_SCALE) as V3, roughness: c.a as F, normal: vec3(tilt, vec2(tilt).dot(tilt).oneMinus().max(0).sqrt()) as V3, ao: d.z as F, height: d.w as F };
}
/** How much softer the coarse level is where the picture takes over. */
const SOFT = 1.3;
/** Metres of the ground that a pixel of the shadow map covers, about. */
const SHADOW_PIXEL = 0.09;

/** `shadow`: drawn only into shadow maps; in the picture all its corners fall into one point. */
export function leafMaterial(scene: PlantScene, lod: 0 | 1, shadow = false): PlantMaterial {
  const uv = out<V2>('vec2', 'vPlantUv'), look = out<V4>('vec4', 'vPlantLook'), tint = out<V3>('vec3', 'vPlantTint'), share = out<V2>('vec2', 'vPlantShare');
  const leaf = look.y, m = new PlantMaterial(leaf.mul(look.z) as F);

  const place = Fn(() => {
    const plant = attribute<'vec4'>('plant', 'vec4'), coming = plant.w.lessThan(0), code = readCode(coming.select(plant.w.add(1).negate(), plant.w) as F), shape = scene.shape(code.shape).toVar();
    const v = readVertex(scene.vertices, code.shape.mul(int(STRIDE)).add(int(lod * QUADS[0] * 4)).add(int(vertexIndex)) as I);
    const card = readCard(scene.vertices, code.shape, int(vertexIndex).div(int(4)).add(int(lod * QUADS[0])) as I), stays = card.turn.greaterThan(0.995);
    const [c, s] = cosSin(code.yaw), seed = code.yaw.add(code.scale.mul(9.7)).toVar();
    const n = turn(v.normal, c, s).toVar();
    (normalLocal as unknown as Out<V3>).assign(n as unknown as V3);
    const metres = scene.eye.sub(vec3(plant.x, plant.y.add(shape.x.mul(code.scale).mul(0.4)), plant.z)).length().toVar(), far = metres.div(shape.w.mul(own(code.yaw))).toVar() as unknown as F;
    // Whoever is inside a crown would see its twigs as shreds in the air: they make room, the wood stays.
    const crown = scene.eye.sub(vec3(plant.x, plant.y.add(shape.x.mul(code.scale).mul(0.62)), plant.z)).length().div(shape.y.max(1).mul(code.scale));
    const there = coming.select(scene.coming, 1).toVar() as unknown as F, fewer = way(far, FEWER).toVar() as unknown as F, last = way(far, PICTURE).toVar() as unknown as F;
    // The picture comes first, then the leaves go.
    const going = (value: F): F => left(value.sub(LEAVE).div(1 - LEAVE).max(0) as F, card.turn), change = shadow ? going(way(far, SHADOW)) : lod === 0 ? left(fewer, card.turn) : grown(fewer, card.turn).mul(going(last));
    const wood = shadow ? float(1) : there.greaterThan(0).and(last.lessThan(1)).select(1, 0), size = stays.select(wood, change.mul(grown(there, card.turn)).mul(shadow ? 1 : smoothstep(0.55, 1, crown)));
    const grow = (p: V3): V3 => turn(p.mul(code.scale) as V3, c, s);
    const p = sway(grow(mix(card.at, v.p, size) as V3), grow(card.at), seed, v.leaf, shape.z, (shadow ? float(SHADOW_PIXEL) : metres.mul(scene.pixel)) as F);
    // Trunks and boughs stand in the same place in both levels. They share the pixels: it is wood in front of wood, so nobody sees the pattern.
    share.assign(vec2(stays.select(smoothstep(0.43, 0.57, fewer), lod === 0 ? -1 : 2), way(far, [FEWER[1], PICTURE[0]]).mul(SOFT)) as V2);
    uv.assign(v.uv);
    look.assign(vec4(v.layer, v.leaf, v.ao, v.leaf.mul(shape.y).mul(code.scale).mul(0.3)) as V4);
    tint.assign(v.tint.mul(mix(vec3(1), ownColor(seed, code.rank), v.leaf)) as V3);
    return p.add(plant.xyz);
  });

  const t = leaves(look.x.add(0.5).toInt() as I, uv, lod && !shadow ? share.y as F : null), wood = leaf.lessThan(0.5);
  if (shadow) {
    m.positionNode = vec3(0, 0, 0);
    (m as unknown as { castShadowPositionNode: Node }).castShadowPositionNode = place();
    (m as unknown as { maskShadowNode: Node }).maskShadowNode = wood.or(t.height.greaterThan(LEAF_CUT));
    m.colorNode = vec3(0.1);
    return m;
  }
  m.positionNode = place();
  // A card seen from its edge is only a bundle of lines; it thins out before that. `toVar`: slopes must be taken before any `and`. Behind one the neighbours of
  // a pixel have perhaps not been asked, and a real card (software does not show it) then takes every such leaf for one seen from its edge: holes.
  const face = cross(dFdx(positionView), dFdy(positionView)).normalize(), edgeOn = smoothstep(0.24, 0.06, face.dot(positionViewDirection).abs());
  // The softer the picture, the more of the thin tips it loses.
  const cut = mix(lod ? float(LEAF_CUT).sub(share.y.mul(0.032)) : LEAF_CUT, 1, edgeOn).toVar();
  m.maskNode = wood.or(t.height.greaterThan(cut)).and(lod === 0 ? grain().greaterThanEqual(share.x) : grain().lessThan(share.x));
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
